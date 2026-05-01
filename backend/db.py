"""Local SQLite store for the coordinator audit trail (closed-loop writeback)."""
from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

DB_PATH = Path(__file__).parent / "audit.db"


SCHEMA = """
CREATE TABLE IF NOT EXISTS decisions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id TEXT NOT NULL,
    patient_name TEXT,
    action_type TEXT NOT NULL,
    details TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
);
"""


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    with connect() as conn:
        conn.executescript(SCHEMA)


def log_decision(
    *,
    patient_id: str,
    action_type: str,
    patient_name: str | None = None,
    details: dict[str, Any] | None = None,
) -> dict[str, Any]:
    payload = json.dumps(details or {})
    with connect() as conn:
        cur = conn.execute(
            "INSERT INTO decisions (patient_id, patient_name, action_type, details) "
            "VALUES (?, ?, ?, ?)",
            (patient_id, patient_name, action_type, payload),
        )
        row = conn.execute(
            "SELECT * FROM decisions WHERE id = ?", (cur.lastrowid,)
        ).fetchone()
    return _serialize(row)


def list_decisions(limit: int = 100) -> list[dict[str, Any]]:
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM decisions ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
    return [_serialize(r) for r in rows]


def _serialize(row: sqlite3.Row) -> dict[str, Any]:
    d = dict(row)
    if d.get("details"):
        try:
            d["details"] = json.loads(d["details"])
        except json.JSONDecodeError:
            pass
    return d
