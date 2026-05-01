"""Thin wrapper around the hackathon's read-only D1 SQL API."""
from __future__ import annotations

import os
from typing import Any

import httpx

DATA_API_URL = os.getenv(
    "DATA_API_URL",
    "https://uic-hackathon-data.christian-7f4.workers.dev/query",
)


class DataAPIError(RuntimeError):
    pass


async def query(sql: str, *, client: httpx.AsyncClient | None = None) -> list[dict[str, Any]]:
    """Run a SELECT against the hackathon API, return rows."""
    payload = {"sql": sql}

    async def _post(c: httpx.AsyncClient) -> list[dict[str, Any]]:
        resp = await c.post(DATA_API_URL, json=payload, timeout=30.0)
        resp.raise_for_status()
        body = resp.json()
        if not body.get("success"):
            raise DataAPIError(body.get("error", "unknown data API error"))
        return body.get("results", []) or []

    if client is not None:
        return await _post(client)
    async with httpx.AsyncClient() as c:
        return await _post(c)
