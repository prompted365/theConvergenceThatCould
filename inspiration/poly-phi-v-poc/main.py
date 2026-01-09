import numpy as np
import hashlib
from crypto_utils import encrypt_fusion_vector, PHI_FETCH, PHI_FLUSH
from shard_index import ShardIndex
from audit_log import log_event

def cosine_similarity(a, b):
    """
    Computes the cosine similarity between two vectors.

    Args:
        a (np.ndarray): First vector.
        b (np.ndarray): Second vector.

    Returns:
        float: Similarity score between -1 and 1.
    """
    return np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b))


def vectorize(text, dim=128):
    """
    Deterministically generates a synthetic embedding for a given text input.

    Args:
        text (str): Input text (e.g., symptoms, diagnosis, demographics).
        dim (int): Embedding dimension (default 128).

    Returns:
        np.ndarray: A float32 embedding vector of specified dimension.
    """
    seed = int(hashlib.sha256(text.encode()).hexdigest(), 16) % (2**32)
    rng = np.random.default_rng(seed)
    return rng.normal(0, 1, dim).astype('float32')


def load_patients(patient_definitions):
    """
    Converts patient records into orthogonal embeddings, stores encrypted fusion vectors,
    and builds ANN shard indexes for secure triangulation.

    Args:
        patient_definitions (List[Dict]): List of patient records, each with:
            - id: Patient ID
            - E1: Diagnosis text
            - E2: Temporal symptoms text
            - E3: Demographic/risk text

    Side Effects:
        - Populates global variables: patients, id_map, reverse_map
        - Builds 3 ANN shard indexes
    """
    global patients, id_map, reverse_map, shard1, shard2, shard3

    patients = {}
    id_map = {}
    reverse_map = {}
    dim = 128

    shard1 = ShardIndex(dim)  # Diagnosis
    shard2 = ShardIndex(dim)  # Temporal symptoms
    shard3 = ShardIndex(dim)  # Demographics

    for idx, patient in enumerate(patient_definitions):
        pid = patient["id"]
        id_map[pid] = idx
        reverse_map[idx] = pid

        E1 = vectorize(patient["E1"])
        E2 = vectorize(patient["E2"])
        E3 = vectorize(patient["E3"])
        fusion = np.mean([E1, E2, E3], axis=0)

        patients[pid] = {
            'E1': E1, 'E2': E2, 'E3': E3, 'fusion': fusion,
            'encrypted_fusion': encrypt_fusion_vector(pid, fusion),
            'salt': 'deviceSalt42'
        }

        shard1.add_item(idx, E1)
        shard2.add_item(idx, E2)
        shard3.add_item(idx, E3)

    shard1.build()
    shard2.build()
    shard3.build()


def get_patients():
    """
    Returns the internal patient dictionary for inspection or testing.

    Returns:
        Dict[str, Dict]: Mapping of patient ID to embedded and encrypted data.
    """
    return patients


def secure_search(Q1, Q2, Q3, tau=0.85, top_n=2):
    """
    Performs triangulated patient search and conditional decryption.

    Args:
        Q1 (np.ndarray): Diagnosis query vector.
        Q2 (np.ndarray): Symptoms query vector.
        Q3 (np.ndarray): Demographics query vector.
        tau (float): Cosine similarity threshold for final match.
        top_n (int): Number of top neighbors to retrieve from each shard.

    Returns:
        List[str]: Sorted list of patient IDs that matched all 3 views and passed similarity check.

    Side Effects:
        - Decrypts vectors only after shard-level triangulation
        - Logs FETCH, FLUSH, DENIED, or MATCH actions to immutable audit log
        - Securely flushes decrypted vectors from memory
    """
    fusion_query = np.mean([Q1, Q2, Q3], axis=0)

    S1 = set(shard1.lookup(Q1, top_n))
    S2 = set(shard2.lookup(Q2, top_n))
    S3 = set(shard3.lookup(Q3, top_n))
    candidate_ids = S1 & S2 & S3

    final_matches = []
    for idx in candidate_ids:
        pid = reverse_map[idx]
        try:
            decrypted_fusion = PHI_FETCH(pid, patients)
            if decrypted_fusion is None:
                continue

            sim = cosine_similarity(fusion_query, decrypted_fusion)
            if sim >= tau:
                final_matches.append(pid)
                log_event(pid, "MATCH")
            else:
                log_event(pid, "DENIED")

            PHI_FLUSH(decrypted_fusion, pid)

        except Exception as e:
            print(f"Decryption failed for {pid}: {e}")
            log_event(pid, "DENIED")

    return sorted(final_matches)


__all__ = ["load_patients", "secure_search", "vectorize"]
