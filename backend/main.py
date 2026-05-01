"""FastAPI app for the Care Barrier Agent."""
from __future__ import annotations

import asyncio
import json
import os
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from pathlib import Path

# Load .env from this file's directory regardless of CWD.
load_dotenv(dotenv_path=Path(__file__).parent / ".env")

import db  # noqa: E402
from agent import run_analysis, run_chat  # noqa: E402

db.init_db()

app = FastAPI(title="Care Barrier Agent")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Request/response models
# ---------------------------------------------------------------------------


class AnalyzeRequest(BaseModel):
    patient_name: str = Field(..., min_length=1)


class ChatRequest(BaseModel):
    message: str
    conversation_history: list[dict[str, Any]] = Field(default_factory=list)


class CoordinatorEditRequest(BaseModel):
    patient_id: str
    patient_name: str | None = None
    action_type: str  # 'approve', 'edit', 'note', 'dismiss_barrier', 'follow_up'
    details: dict[str, Any] = Field(default_factory=dict)


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@app.get("/api/health")
async def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "provider": "groq",
        "model": os.getenv("GROQ_MODEL", "openai/gpt-oss-120b"),
        "groq_key_configured": bool(os.getenv("GROQ_API_KEY"))
        and os.getenv("GROQ_API_KEY") != "your_groq_key_here",
    }


@app.post("/api/analyze")
async def analyze(req: AnalyzeRequest) -> dict[str, Any]:
    """Run the full barrier assessment agent for a patient by name."""
    final_result: dict[str, Any] | None = None
    error: str | None = None
    progress: list[dict[str, Any]] = []

    async for event in run_analysis(req.patient_name):
        if event["type"] == "progress":
            progress.append(event)
        elif event["type"] == "result":
            final_result = event
        elif event["type"] == "error":
            error = event.get("error", "unknown error")

    if error and final_result is None:
        raise HTTPException(status_code=500, detail=error)
    if final_result is None:
        raise HTTPException(status_code=500, detail="agent produced no result")

    return {
        "result": final_result["result"],
        "conversation": final_result["conversation"],
        "progress": progress,
    }


@app.post("/api/analyze/stream")
async def analyze_stream(req: AnalyzeRequest) -> StreamingResponse:
    """SSE-style streaming variant: emits progress + final result line by line."""

    async def gen() -> Any:
        try:
            async for event in run_analysis(req.patient_name):
                yield f"data: {json.dumps(event, default=str)}\n\n"
        except asyncio.CancelledError:
            return
        except Exception as exc:  # noqa: BLE001
            yield f"data: {json.dumps({'type': 'error', 'error': str(exc)})}\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream")


@app.post("/api/chat")
async def chat(req: ChatRequest) -> dict[str, Any]:
    return await run_chat(req.message, req.conversation_history)


@app.post("/api/coordinator/edit")
async def coordinator_edit(req: CoordinatorEditRequest) -> dict[str, Any]:
    entry = db.log_decision(
        patient_id=req.patient_id,
        patient_name=req.patient_name,
        action_type=req.action_type,
        details=req.details,
    )
    return {"ok": True, "entry": entry}


@app.get("/api/coordinator/log")
async def coordinator_log(limit: int = 100) -> dict[str, Any]:
    return {"entries": db.list_decisions(limit=limit)}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
