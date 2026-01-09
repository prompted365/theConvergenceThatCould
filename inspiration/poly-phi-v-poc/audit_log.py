import hashlib
import sqlite3
from datetime import datetime, timezone

DB_PATH = "phi_access_log.db"

def hash_pid(pid):
    """
    Hashes a patient ID using SHA-256 to anonymize log entries.

    Args:
        pid (str): Patient ID.

    Returns:
        str: Hexadecimal SHA-256 hash of the patient ID.
    """
    return hashlib.sha256(pid.encode()).hexdigest()


def log_event(pid, action):
    """
    Logs an event to the immutable audit log database.

    Args:
        pid (str): Patient ID (will be hashed).
        action (str): Action type, e.g. 'FETCH', 'FLUSH', 'DENIED', 'TAMPER_ATTEMPT'.

    Behavior:
        - Automatically creates the `audit_log` table if it doesn't exist.
        - Adds UPDATE/DELETE triggers to prevent tampering.
        - Logs a new row with hash(pid), UTC timestamp, and action.

    Note:
        The audit log is append-only and enforced by SQLite triggers.
    """
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # Ensure audit_log table and append-only triggers exist
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        hashed_pid TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        action TEXT NOT NULL
    );
    """)

    cursor.execute("""
    CREATE TRIGGER IF NOT EXISTS block_update
    BEFORE UPDATE ON audit_log
    BEGIN
        SELECT RAISE(FAIL, 'Audit logs are immutable');
    END;
    """)

    cursor.execute("""
    CREATE TRIGGER IF NOT EXISTS block_delete
    BEFORE DELETE ON audit_log
    BEGIN
        SELECT RAISE(FAIL, 'Audit logs are immutable');
    END;
    """)

    # Write the log entry
    hashed_id = hash_pid(pid)
    timestamp = datetime.now(timezone.utc).isoformat()
    cursor.execute(
        "INSERT INTO audit_log (hashed_pid, timestamp, action) VALUES (?, ?, ?)",
        (hashed_id, timestamp, action)
    )

    conn.commit()
    conn.close()