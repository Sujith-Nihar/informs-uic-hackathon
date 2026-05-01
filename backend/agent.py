"""Agent loop driving Groq's chat completions through the 6 hackathon tools.

Uses the official `groq` SDK (OpenAI-compatible API). The model alternates
between requesting tool calls and producing a final structured-JSON synthesis;
we yield progress events as it goes so the FastAPI layer can stream them to
the frontend.
"""
from __future__ import annotations

import json
import os
import re
from typing import Any, AsyncIterator

import httpx
from groq import AsyncGroq

from system_prompt import CHAT_SYSTEM_PROMPT, SYSTEM_PROMPT
from tools import TOOL_DEFINITIONS, execute_tool

MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
MAX_AGENT_TURNS = 12

TOOL_PROGRESS_LABELS = {
    "find_patient": "Locating patient...",
    "pull_clinical_profile": "Pulling clinical profile...",
    "pull_sdoh_profile": "Checking social determinants...",
    "pull_financial_barriers": "Analyzing financial barriers...",
    "check_care_gaps": "Checking care gaps...",
    "get_encounter_timeline": "Loading encounter timeline...",
}


def _client() -> AsyncGroq:
    return AsyncGroq()


def _strip_code_fence(text: str) -> str:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    return text.strip()


def _extract_json(text: str) -> dict[str, Any]:
    cleaned = _strip_code_fence(text)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if match:
            return json.loads(match.group(0))
        raise


def _assistant_message_to_dict(msg: Any) -> dict[str, Any]:
    """Echo a Groq response message back into the messages list."""
    out: dict[str, Any] = {"role": "assistant", "content": msg.content or ""}
    if msg.tool_calls:
        out["tool_calls"] = [
            {
                "id": tc.id,
                "type": "function",
                "function": {
                    "name": tc.function.name,
                    "arguments": tc.function.arguments,
                },
            }
            for tc in msg.tool_calls
        ]
    return out


async def run_analysis(patient_name: str) -> AsyncIterator[dict[str, Any]]:
    """Run the full barrier-assessment workflow.

    Yields progress events while running; final yield is `{"type": "result",
    "result": <parsed JSON>, "conversation": <history>}`.
    """
    client = _client()
    user_prompt = (
        f"Analyze the patient named '{patient_name}'. Run the full workflow "
        "(find_patient → pull_clinical_profile → pull_sdoh_profile → "
        "pull_financial_barriers → check_care_gaps → get_encounter_timeline) "
        "and then return the barrier assessment JSON exactly as specified. "
        "Output ONLY the JSON object, no markdown."
    )
    messages: list[dict[str, Any]] = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_prompt},
    ]

    yield {"type": "progress", "label": "Starting analysis...", "step": "init"}

    async with httpx.AsyncClient() as http_client:
        for _ in range(MAX_AGENT_TURNS):
            response = await client.chat.completions.create(
                model=MODEL,
                messages=messages,
                tools=TOOL_DEFINITIONS,
                tool_choice="auto",
                max_tokens=4096,
                temperature=0.3,
            )
            choice = response.choices[0]
            msg = choice.message
            messages.append(_assistant_message_to_dict(msg))

            if msg.tool_calls:
                for tc in msg.tool_calls:
                    label = TOOL_PROGRESS_LABELS.get(
                        tc.function.name, f"Running {tc.function.name}..."
                    )
                    yield {
                        "type": "progress",
                        "label": label,
                        "step": tc.function.name,
                    }
                    try:
                        args = json.loads(tc.function.arguments or "{}")
                    except json.JSONDecodeError:
                        args = {}
                    result = await execute_tool(
                        tc.function.name, args, client=http_client
                    )
                    messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": tc.id,
                            "name": tc.function.name,
                            "content": json.dumps(result, default=str),
                        }
                    )
                continue

            # No tool calls — final synthesis turn.
            text = msg.content or ""
            try:
                payload = _extract_json(text)
            except (json.JSONDecodeError, AttributeError) as exc:
                yield {
                    "type": "error",
                    "error": f"Could not parse JSON from model: {exc}",
                    "raw_text": text,
                }
                return
            yield {
                "type": "result",
                "result": payload,
                "conversation": messages,
            }
            return

        yield {
            "type": "error",
            "error": f"Agent exceeded {MAX_AGENT_TURNS} turns without finishing.",
        }


async def run_chat(
    user_message: str, conversation_history: list[dict[str, Any]] | None = None
) -> dict[str, Any]:
    """Send a follow-up message; allow tool use; return final text."""
    client = _client()
    history = list(conversation_history or [])
    if not history or history[0].get("role") != "system":
        history.insert(0, {"role": "system", "content": CHAT_SYSTEM_PROMPT})
    history.append({"role": "user", "content": user_message})

    async with httpx.AsyncClient() as http_client:
        for _ in range(MAX_AGENT_TURNS):
            response = await client.chat.completions.create(
                model=MODEL,
                messages=history,
                tools=TOOL_DEFINITIONS,
                tool_choice="auto",
                max_tokens=2048,
                temperature=0.5,
            )
            msg = response.choices[0].message
            history.append(_assistant_message_to_dict(msg))

            if msg.tool_calls:
                for tc in msg.tool_calls:
                    try:
                        args = json.loads(tc.function.arguments or "{}")
                    except json.JSONDecodeError:
                        args = {}
                    result = await execute_tool(
                        tc.function.name, args, client=http_client
                    )
                    history.append(
                        {
                            "role": "tool",
                            "tool_call_id": tc.id,
                            "name": tc.function.name,
                            "content": json.dumps(result, default=str),
                        }
                    )
                continue

            reply_text = msg.content or ""
            edit_match = re.search(
                r"<edit>\s*(\{.*?\})\s*</edit>", reply_text, re.DOTALL
            )
            care_plan_edit: dict[str, Any] | None = None
            if edit_match:
                try:
                    care_plan_edit = json.loads(edit_match.group(1))
                except json.JSONDecodeError:
                    care_plan_edit = None
                if care_plan_edit is not None:
                    reply_text = (
                        reply_text[: edit_match.start()]
                        + reply_text[edit_match.end():]
                    ).strip()

            return {
                "reply": reply_text,
                "conversation": history,
                "care_plan_edit": care_plan_edit,
            }

    return {
        "reply": "[chat exceeded max turns]",
        "conversation": history,
        "care_plan_edit": None,
    }
