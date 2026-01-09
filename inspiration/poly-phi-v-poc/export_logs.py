import sqlite3
import csv
import os

"""
Export Audit Logs from SQLite to CSV

This script connects to the 'phi_access_log.db' SQLite database,
retrieves all rows from the 'audit_log' table, and exports them
to a CSV file located at 'test_outputs/audit_log_export.csv'.

Usage:
    python export_logs.py

Ensure the database exists and the 'test_outputs/' directory is created.
"""

DB_PATH = "phi_access_log.db"
EXPORT_PATH = "test_outputs/audit_log_export.csv"

def export_logs():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM audit_log")
    rows = cursor.fetchall()

    with open(EXPORT_PATH, mode="w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["id", "hashed_pid", "timestamp", "action"])  # Header
        writer.writerows(rows)

    print(f"Exported {len(rows)} rows to {EXPORT_PATH}")
    conn.close()


if __name__ == "__main__":
    export_logs()
