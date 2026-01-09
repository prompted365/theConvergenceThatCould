import json
import os
import numpy as np
from unittest.mock import patch
from concurrent.futures import ThreadPoolExecutor, as_completed
from main import load_patients, get_patients, vectorize, secure_search
from crypto_utils import PHI_FETCH, decrypt_fusion_vector, log_event
from dotenv import load_dotenv
from shard_index import ShardIndex
from tempfile import NamedTemporaryFile

"""
These test verify:
- Successful decryption of a valid patient fusion vector.
- Failure cases: outdated/future timestamp and tampered salt.
- ANN index save/load behavior.
- Logging of tamper attempts and denied events.
- Correctness and thread safety of concurrent secure search queries.
"""


# Sample patient to test against
test_patient = {
    "id": "p001",
    "name": "John Smith",
    "E1": "chest tightness, diabetes",
    "E2": "shortness of breath for 2 days",
    "E3": "54-year-old male smoker"
}

# Load into system
load_patients([test_patient])
# Get salt
load_dotenv()
true_salt = os.environ.get("PHI_SALT")
# Store the original payload for testing
original_payload = get_patients()["p001"]["encrypted_fusion"]

# === Test 1: Success Test ===
def test_decrypt_success():
    print("\n[Test] Decrypt fusion vector and compare with original")
    patients = get_patients()

    # Extract original and encrypted vectors
    original = patients["p001"]["fusion"]
    payload = patients["p001"]["encrypted_fusion"]

    # Decrypt it
    decrypted = decrypt_fusion_vector("p001", payload)

    # Check if they match
    if decrypted is None:
        print("[FAIL] Decryption returned None.")
    elif np.allclose(original, decrypted):
        print("[PASS] Decrypted vector matches original.")
    else:
        print("[FAIL] Decrypted vector does not match.")


# === Test 2: Wrong Timestamp Bucket ===
def test_wrong_timestamp_bucket():

    # === Test 2.1: Outdated Timestamp Bucket ====
    def test_outdated_timestamp_bucket():
        print("\n[Test] Decrypt with outdated timestamp")
        # Tamper with the internal timestamp of the payload
        tampered_obj_past = json.loads(original_payload.decode())
        tampered_obj_past["timestamp"] -= 1  # simulate outdated time bucket
        # Re-encode back to a tampered payload
        tampered_payload_past = json.dumps(tampered_obj_past).encode()

        try:
            decrypt_fusion_vector("p001", tampered_payload_past)
            print("[FAIL] Decryption succeeded with outdated timestamp!")
        except Exception as e:
            print(f"[PASS] Decryption failed as expected:  {e}")
            log_event("p001", "TAMPER_ATTEMPT")

    # === Test 2.2: Future-skewed Timestamp Bucket ====
    def test_future_skewed_timestamp_bucket():
        print("\n[Test] Decrypt with future-skewed timestamp")
        # Tamper with the internal timestamp of the payload
        tampered_obj_future = json.loads(original_payload.decode())
        tampered_obj_future["timestamp"] += 1  # simulate future time bucket
        # Re-encode back to a tampered payload
        tampered_payload_future = json.dumps(tampered_obj_future).encode()

        try:
            decrypt_fusion_vector("p001", tampered_payload_future)
            print("[FAIL] Decryption succeeded with future-skewed timestamp!")
        except Exception as e:
            print(f"[PASS] Decryption failed as expected:  {e}")
            log_event("p001", "TAMPER_ATTEMPT")

    # Call both tampered timestamp tests
    test_outdated_timestamp_bucket()
    test_future_skewed_timestamp_bucket()


# === Test 3: Tamper with salt ===
def test_tamper_with_salt():
    print("\n[Test] Decrypt with wrong salt")
    # Simulate changing the salt without tampering os.environ
    with patch.dict(os.environ, {"PHI_SALT": "wrongSalt123"}):

        try:
            result = PHI_FETCH("p001", get_patients())
            if result is not None:
                print("[FAIL] Decryption succeeded with tampered salt!")
            else:
                print("[PASS] Decryption failed as expected (None returned)")
            log_event("p001", "TAMPER_ATTEMPT")
        except Exception as e:
            print(f"[PASS] Decryption failed as expected: {e}")
            log_event("p001", "TAMPER_ATTEMPT")

# === Test 4: Test that ANN Index saves/loads properly ====
def test_index_roundtrip():
    print("\n[Test] ANN Index Save/Load roundtrip")
    # Create an index
    index = ShardIndex(dim=3)
    index.add_item(0, [1, 0, 0])
    index.add_item(1, [0, 1, 0])
    index.add_item(2, [0, 0, 1])
    index.build()

    # Save to temp file
    with NamedTemporaryFile(delete=False) as tmp:
        path = tmp.name
        index.save(path)

    # Create new instance and load
    new_index = ShardIndex(dim=3)
    new_index.load(path)

    # Test lookup
    results = new_index.lookup([1, 0, 0], top_n=2)

    if 0 in results:
        print(f"[PASS] Nearest neighbors include expected ID: {results}")  # Should include 0
    else:
        print(f"[FAIL] Nearest neighbors wrong: {results}")


# === Test 5: Concurrent secure search queries ===
def test_concurrent_search_queries():
    print("\n[Test] Concurrent secure search queries")
# Define 5 distinct query triplets and expected results
    queries = [
        ("chest tightness, diabetes", "shortness of breath for 2 days", "54-year-old male smoker", "p001"),
        ("asthma", "persistent cough", "teenage girl", None),
        ("abdominal pain", "nausea for 4 days", "22-year-old college student", None),
        ("rash", "itchy skin for 2 days", "young male athlete", None),
        ("joint stiffness", "pain while walking", "elderly woman", None)
    ]

    def run_query(query_set):
        q1 = vectorize(query_set[0])
        q2 = vectorize(query_set[1])
        q3 = vectorize(query_set[2])
        result = secure_search(q1, q2, q3)
        expected = query_set[3]

        if expected is None and not result:
            return f"[PASS] Correctly returned no match: {result}"
        elif expected in result:
            return f"[PASS] Found expected match: {result}"
        else:
            return f"[FAIL] Unexpected result. Expected: {expected}, Got: {result}"

    # Use ThreadPoolExecutor to run queries in parallel
    with ThreadPoolExecutor(max_workers=5) as executor:
        futures = [executor.submit(run_query, q) for q in queries]
        for future in as_completed(futures):
            result = future.result()
            print(f"[Result] {result}\n")

# === Run all tests ====
def run_tests():
    test_decrypt_success()
    test_wrong_timestamp_bucket()
    test_tamper_with_salt()
    test_index_roundtrip()
    test_concurrent_search_queries()

if __name__ == "__main__":
    run_tests()