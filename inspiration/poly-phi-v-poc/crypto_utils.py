import os
import time
import gc
import json
import base64
import numpy as np
from hashlib import pbkdf2_hmac
from dotenv import load_dotenv
from Crypto.Cipher import AES
from audit_log import log_event


"""
Key derivation using PBKDF2 + AES-256 encryption

- Uses PBKDF2-HMAC-SHA256 with 100,000 iterations
- 32-byte derived key (AES-256)
- Salt is pulled from the PHI_SALT environment variable
- Ensures strong, time-bounded, patient-specific encryption
"""

def encrypt_fusion_vector(patient_id, fusion_vector):
    """
    Encrypts a patient's fusion vector using a time-locked AES key.

    Args:
        patient_id (str): Unique patient identifier.
        salt (str): Device-specific or app-specific salt value.
        fusion_vector (np.ndarray): 128- or 384-dim float32 vector.

    Returns:
        bytes: Serialized, encrypted payload with timestamp and AES nonce.
    """
    # Load environment variables from .env file
    load_dotenv()

    salt = os.environ.get("PHI_SALT")
    if not salt:
        raise ValueError("Missing PHI_SALT environment variable")
    salt_bytes = salt.encode()

    ts_bucket = int(time.time() // 3600)  # One-hour time window
    key_str = f"{patient_id}:{ts_bucket}"
    key = pbkdf2_hmac(
        'sha256',  # Hash function
        key_str.encode(),  # Password input
        salt_bytes,  # Salt (bytes)
        100_000,  # Iterations
        dklen=32  # Desired key length: 256-bit AES
    )
    assert len(key) == 32

    cipher = AES.new(key, AES.MODE_EAX)
    ciphertext, tag = cipher.encrypt_and_digest(fusion_vector.tobytes())

    payload_dict = {
        "nonce": base64.b64encode(cipher.nonce).decode(),
        "tag": base64.b64encode(tag).decode(),
        "ciphertext": base64.b64encode(ciphertext).decode(),
        "timestamp": ts_bucket
    }
    payload = json.dumps(payload_dict).encode()
    return payload


def decrypt_fusion_vector(patient_id, payload):
    """
    Decrypts a time-locked fusion vector payload.

    Args:
        patient_id (str): Patient ID used to regenerate key.
        salt (str): Salt used during encryption.
        payload (bytes): encrypted payload serialized using JSON + Base64 encoding.

    Returns:
        np.ndarray: Decrypted float32 vector.
    """

    # Load environment variables from .env file
    load_dotenv()

    salt = os.environ.get("PHI_SALT")
    if not salt:
        raise ValueError("Missing PHI_SALT environment variable")
    salt_bytes = salt.encode()

    try:
        payload_dict = json.loads(payload.decode())
        nonce = base64.b64decode(payload_dict["nonce"])
        tag = base64.b64decode(payload_dict["tag"])
        ciphertext = base64.b64decode(payload_dict["ciphertext"])
        ts_bucket = payload_dict["timestamp"]
    except (KeyError, ValueError, json.JSONDecodeError) as e:
        raise ValueError("Malformed payload") from e

    key_str = f"{patient_id}:{ts_bucket}"
    key = pbkdf2_hmac('sha256', key_str.encode(), salt_bytes, 100_000, dklen=32)
    cipher = AES.new(key, AES.MODE_EAX, nonce=nonce)
    fusion_bytes = cipher.decrypt_and_verify(ciphertext, tag)
    return np.frombuffer(fusion_bytes, dtype="float32")

def PHI_FETCH(pid, patients):
    """
    Decrypts the patient's fusion vector for secure, time-bound use.
    Logs the access as a FETCH or DENIED event.

    Returns:
        np.ndarray or None: Decrypted vector or None if decryption fails.
    """
    encrypted_fusion = patients[pid]['encrypted_fusion']
    try:
        decrypted_fusion = decrypt_fusion_vector(pid, encrypted_fusion)
        log_event(pid, "FETCH")
    except Exception as e:
        print(f"Decryption failed for {pid}: {e}")
        log_event(pid, "DENIED")
        return None

    return decrypted_fusion.copy()  # Safe for downstream use


def PHI_FLUSH(fusion_vector, pid):
    """
    Zeroes out and deletes a fusion vector from memory after use.
    Logs the flush event.

    Args:
        fusion_vector (np.ndarray): The sensitive vector to destroy.
        pid (str): Patient ID (for logging).
    """
    if fusion_vector is not None:
        fusion_vector.fill(0)

    del fusion_vector
    gc.collect()
    log_event(pid, "FLUSH")
