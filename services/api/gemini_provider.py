"""Google Gemini provider for EVO (free tier from Google AI Studio).

Used when EVO_PROVIDER=gemini (the default). Gives the same features as the Claude provider:
chat with photos, the create_task tool, and structured crop-photo diagnosis.
Web search is not used here, because the free tier can't combine it with the task tool.
"""

from __future__ import annotations

import base64
import copy
import logging
import os
from typing import Any, Callable

from fastapi import HTTPException
from google import genai
from google.genai import errors, types

try:  # newer google-genai versions use httpx2, older ones httpx
    import httpx2 as _http
except ImportError:
    import httpx as _http

NETWORK_ERRORS = (_http.HTTPError, OSError)

log = logging.getLogger("evo.gemini")

MODEL = os.getenv("EVO_GEMINI_MODEL", "gemini-flash-lite-latest")
TIMEOUT_MS = int(os.getenv("GEMINI_TIMEOUT_MS", "90000"))  # give up on a slow reply after this long
THINKING = os.getenv("EVO_GEMINI_THINKING", "").strip().upper()  # optional: MINIMAL / LOW / MEDIUM / HIGH
MAX_TOOL_ROUNDS = 4

_client: genai.Client | None = None


def api_key() -> str | None:
    return os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or None


def client() -> genai.Client:
    global _client
    if _client is None:
        key = api_key()
        if not key:
            raise HTTPException(503, "EVO's AI key is not set. Add GEMINI_API_KEY to services/api/.env and restart the server.")
        # v1beta has the "-latest" model aliases (e.g. gemini-flash-latest); v1 does not.
        opts = types.HttpOptions(api_version=os.getenv("GEMINI_API_VERSION", "v1beta"), timeout=TIMEOUT_MS)
        if base_url := os.getenv("GEMINI_BASE_URL"):  # only for local testing with a mock server
            opts.base_url = base_url
        _client = genai.Client(api_key=key, http_options=opts)
    return _client


def _config(**kwargs: Any) -> types.GenerateContentConfig:
    if THINKING:
        kwargs["thinking_config"] = types.ThinkingConfig(thinking_level=THINKING)
    return types.GenerateContentConfig(**kwargs)


async def _generate(contents: list[types.Content], config: types.GenerateContentConfig) -> types.GenerateContentResponse:
    """One Gemini call with friendly error messages."""
    try:
        return await client().aio.models.generate_content(model=MODEL, contents=contents, config=config)
    except errors.ClientError as e:
        msg = str(e.message or e)
        log.warning("gemini client error %s: %s", e.code, msg)
        if e.code in (401, 403) or "API key" in msg or "API_KEY" in msg:
            raise HTTPException(503, "EVO's Gemini key is missing or invalid. Check GEMINI_API_KEY in services/api/.env and restart the server.")
        if e.code == 429:
            raise HTTPException(429, "EVO has reached the free AI limit for now. Please wait a minute and try again.")
        if e.code == 404:
            raise HTTPException(503, f"The Gemini model '{MODEL}' isn't available for this key. Set EVO_GEMINI_MODEL in .env to another model.")
        raise HTTPException(400, f"The AI couldn't process that request: {msg}")
    except errors.ServerError as e:
        log.warning("gemini server error %s: %s", e.code, e.message)
        if e.code == 504:
            raise HTTPException(504, "The AI took too long to answer. Please try again.")
        raise HTTPException(502, "EVO's AI service is busy. Please try again in a moment.")
    except NETWORK_ERRORS:
        raise HTTPException(502, "EVO can't reach the AI service. Check the server's internet connection.")


def to_contents(messages: list[dict[str, Any]]) -> list[types.Content]:
    """Convert EVO's message list (text strings or image/text blocks) to Gemini contents."""
    out: list[types.Content] = []
    for m in messages:
        role = "model" if m["role"] == "assistant" else "user"
        blocks = m["content"] if isinstance(m["content"], list) else [{"type": "text", "text": m["content"]}]
        parts: list[types.Part] = []
        for b in blocks:
            if b["type"] == "image":
                parts.append(types.Part.from_bytes(data=base64.b64decode(b["source"]["data"]), mime_type=b["source"]["media_type"]))
            elif b["type"] == "text":
                parts.append(types.Part(text=b["text"]))
        out.append(types.Content(role=role, parts=parts))
    return out


def _blocked(resp: types.GenerateContentResponse) -> bool:
    if resp.prompt_feedback and resp.prompt_feedback.block_reason:
        return True
    cand = resp.candidates[0] if resp.candidates else None
    return cand is None or cand.finish_reason in {
        types.FinishReason.SAFETY, types.FinishReason.PROHIBITED_CONTENT, types.FinishReason.BLOCKLIST,
        types.FinishReason.SPII, types.FinishReason.IMAGE_SAFETY,
    }


def _text(resp: types.GenerateContentResponse) -> str:
    cand = resp.candidates[0] if resp.candidates else None
    if not cand or not cand.content or not cand.content.parts:
        return ""
    return "".join(p.text for p in cand.content.parts if p.text and not p.thought).strip()


CREATE_TASK = types.FunctionDeclaration(
    name="create_task",
    description="Add a task to the farmer's EVO task calendar.",
    parameters_json_schema={
        "type": "object",
        "properties": {
            "title": {"type": "string", "description": 'Short task name, e.g. "Spray neem on chili (F03)".'},
            "due_date": {"type": "string", "description": "Date in YYYY-MM-DD format. Work it out from today's date in the farm context."},
            "time": {"type": "string", "description": "Time of day in 24-hour HH:MM format."},
            "field_code": {"type": "string", "description": 'Field code from the farm context, e.g. "F02", or empty.'},
            "kind": {"type": "string", "enum": ["spray", "fertilizer", "weeding", "irrigation", "monitoring", "other"]},
        },
        "required": ["title", "due_date"],
    },
)

NO_SEARCH_NOTE = (
    "\n\nNote for this deployment: web search is not available. For current market prices, new schemes or outbreak news, "
    "give what you know, say it may have changed, and suggest checking with the Department of Agriculture (1920 hotline) or HARTI."
)


async def chat(system: str, messages: list[dict[str, Any]], on_task: Callable[[dict[str, Any]], str]) -> tuple[str, str, bool]:
    """Run a chat turn. Returns (reply text, model name, cut_short). Tool calls go to on_task."""
    contents = to_contents(messages)
    config = _config(
        system_instruction=system + NO_SEARCH_NOTE,
        tools=[types.Tool(function_declarations=[CREATE_TASK])],
        max_output_tokens=8192,
    )
    resp = None
    for _ in range(MAX_TOOL_ROUNDS):
        resp = await _generate(contents, config)
        if _blocked(resp):
            return "", resp.model_version or MODEL, False
        cand = resp.candidates[0]
        calls = [p.function_call for p in (cand.content.parts if cand.content and cand.content.parts else []) if p.function_call]
        if not calls:
            break
        contents.append(cand.content)  # keep the model turn as-is (it carries thought signatures)
        results = []
        for fc in calls:
            result = on_task(dict(fc.args or {})) if fc.name == "create_task" else f"Unknown tool {fc.name}."
            results.append(types.Part(function_response=types.FunctionResponse(id=fc.id, name=fc.name, response={"result": result})))
        contents.append(types.Content(role="user", parts=results))
    assert resp is not None
    cut = bool(resp.candidates) and resp.candidates[0].finish_reason == types.FinishReason.MAX_TOKENS
    return _text(resp), resp.model_version or MODEL, cut


def _gemini_schema(schema: dict[str, Any]) -> dict[str, Any]:
    """Gemini's JSON-schema support is a subset; drop keywords it may reject."""
    def strip(node: Any) -> Any:
        if isinstance(node, dict):
            return {k: strip(v) for k, v in node.items() if k != "additionalProperties"}
        if isinstance(node, list):
            return [strip(v) for v in node]
        return node

    return strip(copy.deepcopy(schema))


async def scan(system: str, schema: dict[str, Any], image_block: dict[str, Any], prompt: str) -> tuple[str, str]:
    """Structured photo diagnosis. Returns (JSON text, model name)."""
    blocks = ([image_block] if image_block else []) + [{"type": "text", "text": prompt}]
    contents = to_contents([{"role": "user", "content": blocks}])
    resp = await _generate(
        contents,
        _config(
            system_instruction=system,
            response_mime_type="application/json",
            response_json_schema=_gemini_schema(schema),
            max_output_tokens=8192,
        ),
    )
    if _blocked(resp):
        raise HTTPException(422, "The AI couldn't analyse this photo. Please try a different photo of the crop.")
    if resp.candidates and resp.candidates[0].finish_reason == types.FinishReason.MAX_TOKENS:
        raise HTTPException(502, "The diagnosis was cut short. Please try again.")
    return _text(resp), resp.model_version or MODEL
