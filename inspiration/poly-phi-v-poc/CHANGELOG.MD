# Changelog

## [v1.0.0] - 2025-05-09

### Added
- PBKDF2 key derivation using SHA-256 with 100,000 iterations for secure password-based key generation.
- AES-256 encryption (EAX mode) with time-bucketed key validity for patient data encryption.
- JSON-based encrypted payloads (base64-encoded), replacing insecure pickle format.
- Immutable audit log via SQLite with new MATCH event logging, ensuring tamper-proof logs.
- Decryption error handling for malformed payloads, timestamp mismatch, or salt tampering, enhancing security and robustness.
- Concurrency test for secure_search() using ThreadPoolExecutor to test parallel execution of search queries, ensuring thread safety and log accuracy.

### Changed
- Decryption logic now depends on the PHI_SALT environment variable (eliminating manual salt passing).
- Payload format changed to human-readable JSON with encoded fields for better readability and safety.
- Audit logging now supports additional event types: FETCH, FLUSH, DENIED, MATCH, and TAMPER_ATTEMPT for comprehensive logging of user actions and security-related events.

