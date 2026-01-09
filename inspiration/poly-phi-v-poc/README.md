# Triangulated PHI Vault (TPHIV) — Proof of Concept

A security-first AI infrastructure component for safely handling patient embeddings in real-time AI systems. Built for EirCare, but modular and extensible.

## What It Does

- Stores each patient as 3 lossy, orthogonal embeddings (diagnosis, symptoms, demographics)
- Uses triangulated ANN search across shards to securely match a patient
- Only decrypts fusion vector when all 3 views match and pass a similarity threshold
- Fusion vectors are:
  - Encrypted using PBKDF2-derived AES-256 keys
  - Time-locked to a 1-hour window
  - Flushed from memory immediately after use
- Every access (`FETCH`, `FLUSH`, `MATCH`, `DENIED`, `TAMPER_ATTEMPT`) is logged to an immutable SQLite audit trail

##  How to Run It

1. **Create a virtual environment and install dependencies**
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   pip install -r requirements.txt
   
2. **Set Salt (in your environment)**

    Either export manually:
   ```bash
   export PHI_SALT="your_device_salt_here"
   ```
    Or create a .env file in the root directory.
    The system will automatically load this file using python-dotenv:
   ```bash
   PHI_SALT=your_device_salt_here

3. **Test standard match logic**
   
   ```bash
   python test_matches.py

4. **Run edge-case security tests**

   ```bash
   python test_edge_cases.py

5. **View audit log**
   ```bash
   sqlite3 phi_access_log.db
   SELECT * FROM audit_log;

## How It Keeps Data Secure
- No PHI or identifiable data is ever stored

- Patient records are split into 3 non-reconstructable embeddings

- Fusion vectors are time-locked with hourly AES keys

- Memory is flushed immediately after reasoning

- All access is logged to a tamper-proof database (with update/delete triggers disabled)

## Vault Flow

```plaintext
                      [Patient Intake / Data Entry]
                                 |
                    ┌───────────▼────────────┐
                    │  3 Views per Patient   │
                    │  ────────────────────  │
                    │  E1: symptoms          │
                    │  E2: duration/context  │
                    │  E3: demographic       │
                    └───────────┬────────────┘
                                ▼
                    [Deterministic Embedding]
                                ▼
                  [Encrypted Embedding Storage]
                      (via AES or similar)
                                ▼
                ┌────────────Search Flow────────────┐
                │                                   │
                │  Q1, Q2, Q3 (triangulated views)  │
                │       → Vectorized →              │
                │   ANN Search across Vault Vectors │
                │      (per view, then intersected) │
                └────────────┬────────────┬─────────┘
                             ▼            ▼
                    If match in all 3 → Decrypt match
                                     → Audit log access
                                     → Return patient ID
                                Else → Return None
```


## Audit Log Overview
All access to sensitive data is tracked in an immutable SQLite database called phi_access_log.db. This audit log helps meet security, traceability, and compliance goals.

**Schema:**

Each row includes:

- hashed_pid – SHA-256 hash of the patient ID

- timestamp – UTC timestamp of the event

- action – one of the secure vault actions

**Logged Actions:**

- FETCH — A fusion vector was decrypted for reasoning

- MATCH — Decrypted vector passed cosine similarity threshold

- FLUSH — Decrypted vector was zeroed and deleted from memory

- DENIED — Similarity check failed or decryption failed

- TAMPER_ATTEMPT — Timestamp or salt mismatch triggered security rejection

**Example Audit Log Output:**

| hashed_pid                             | timestamp           | action          |
|----------------------------------------|----------------------|-----------------|
| 9c8d...e2ff                            | 2025-05-09T01:12:45Z | FETCH           |
| 9c8d...e2ff                            | 2025-05-09T01:12:46Z | MATCH           |
| 9c8d...e2ff                            | 2025-05-09T01:12:48Z | FLUSH           |
| f7b1...a1d9                            | 2025-05-09T01:15:02Z | DENIED          |
| e12a...c0aa                            | 2025-05-09T01:16:30Z | TAMPER_ATTEMPT  |


**Immutability:**

UPDATE and DELETE operations are blocked via SQLite triggers.

This guarantees a tamper-proof audit history.

**Future Improvement:**

Introduce hash-chained log entries to detect log truncation or reordering.

## Files
main.py	
- Core logic for triangulation + secure search

crypto_utils.py
- Encryption/decryption + memory flush

audit_log.py
- Immutable logging using SQLite

test_matches.py	
- Validates standard matching logic: exact match, partial match (2/3 shards), and cosine similarity threshold behavior.

test_edge_cases.py	
- Tests security and edge behavior: successful and failed decryption (salt/timestamp tampering), ANN index roundtrip accuracy, tamper logging, and correctness under concurrent secure search.

phi_access_log.db	
- Audit log (generated)

export_logs.py
- Export Audit log to csv file

requirements.txt	
- Python package list

.env (optional)	
- Stores PHI_SALT value for local use (auto-loaded by `python-dotenv`)
