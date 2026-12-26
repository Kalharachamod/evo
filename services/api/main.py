"""EVO AI backend – FastAPI + Google Gemini (free tier, default) or Claude.

Run:  uvicorn main:app --reload --port 8787
Choose the AI with EVO_PROVIDER=gemini (default) or EVO_PROVIDER=claude in .env.
"""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import os
import re
from typing import Any, Literal

import anthropic
from anthropic import AsyncAnthropic, beta_async_tool
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

import gemini_provider as gemini  # noqa: E402  (reads settings from .env)
from evo_prompt import SYSTEM_PROMPT  # noqa: E402
from pests import PEST_SCHEMA, PEST_SYSTEM, TILE_SCHEMA, TILE_SYSTEM, clean as clean_pests, make_tiles, merge_tiles, needs_detail  # noqa: E402
from scan import SCAN_SCHEMA, SCAN_SYSTEM, clean as clean_scan  # noqa: E402
from treatment import TREATMENT_SCHEMA, TREATMENT_SYSTEM, PestTreatmentRequest, clean as clean_treatment, prompt_for as treatment_prompt  # noqa: E402

log = logging.getLogger("evo")
logging.basicConfig(level=logging.INFO)

PROVIDER = os.getenv("EVO_PROVIDER", "gemini").strip().lower()
MODEL = os.getenv("EVO_MODEL", "claude-opus-5-5")  # Claude model (EVO_PROVIDER=claude)
EFFORT = os.getenv("EVO_EFFORT", "low")
ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:4173").split(",") if o.strip()]
LANG_NAMES = {"en": "English", "si": "Sinhala", "ta": "Tamil"}
MAX_HISTORY = 12  # previous messages sent for context
TASK_KINDS = {"spray", "fertilizer", "weeding", "irrigation", "monitoring", "other"}

if PROVIDER not in {"gemini", "claude"}:
    raise SystemExit(f"EVO_PROVIDER must be 'gemini' or 'claude', not '{PROVIDER}'.")
log.info("EVO AI provider: %s (%s)", PROVIDER, gemini.MODEL if PROVIDER == "gemini" else MODEL)

claude = AsyncAnthropic() if PROVIDER == "claude" else None  # reads ANTHROPIC_API_KEY

app = FastAPI(title="EVO AI API", version="0.2.0")
# Any port on this computer is allowed (Vite moves to 5174, 5175… when 5173 is busy), plus ALLOWED_ORIGINS.
app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGINS,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------------------------------- models


class HistoryItem(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: str = Field(default="", max_length=4000)
    lang: Literal["en", "si", "ta"] = "en"
    history: list[HistoryItem] = Field(default_factory=list)
    image: str | None = Field(default=None, description="Optional crop photo as a data URL (data:image/jpeg;base64,...)")
    farm: dict[str, Any] | None = None


class TaskAction(BaseModel):
    type: Literal["create_task"] = "create_task"
    title: str
    due_date: str
    time: str = "08:00"
    field_code: str | None = None
    kind: str = "other"


class Source(BaseModel):
    title: str
    url: str


class ChatReply(BaseModel):
    text: str
    steps: list[str] | None = None
    note: str | None = None
    speech: str
    actions: list[TaskAction] = Field(default_factory=list)
    sources: list[Source] = Field(default_factory=list)
    model: str


class ScanRequest(BaseModel):
    image: str
    crop_hint: str | None = None
    part_hint: str | None = None
    lang: Literal["en", "si", "ta"] = "en"
    country: str = Field("Sri Lanka", max_length=60)
    organic_only: bool = False


def country_rule(country: str, organic_only: bool) -> str:
    """Advice must follow the farmer's own country (and organic farming, if chosen at registration)."""
    rule = (
        f"Farmer's country: {country}. All advice must fit {country}: chemicals only if registered there by its pesticide "
        f"authority (never banned there); organic options allowed under {country}'s organic standard and easy to get there; "
        f"local plant names, units, seasons, currency and advice contacts of {country}. This overrides any Sri Lanka-specific wording."
    )
    if organic_only:
        rule += (
            " This is an ORGANIC farm: never recommend synthetic pesticides. Leave all chemical fields empty and give only "
            "treatments allowed for organic farms (in cultural and biological)."
        )
    return rule


def drop_chemical(result: dict[str, Any]) -> dict[str, Any]:
    """Organic farms never get chemical advice, whatever the AI returned."""
    result.update(chemical_active_ingredient="", chemical_dosage="", chemical_phi_days=0, ppe="")
    return result


# --------------------------------------------------------------------------- helpers

IMAGE_RE = re.compile(r"^data:(image/(?:jpeg|png|webp|gif));base64,(.+)$", re.S)


def parse_image(data_url: str) -> dict[str, Any]:
    m = IMAGE_RE.match(data_url or "")
    if not m:
        raise HTTPException(400, "The photo must be a JPG, PNG, WebP or GIF image.")
    if len(m.group(2)) * 3 / 4 > 5 * 1024 * 1024:
        raise HTTPException(413, "The photo is too large. Please send a photo under 5 MB.")
    base64.b64decode(m.group(2)[:64] + "==", validate=False)  # cheap sanity check
    return {"type": "image", "source": {"type": "base64", "media_type": m.group(1), "data": m.group(2)}}


MIN_SCAN_SIDE = 224  # pixels; smaller photos are too small to judge leaf spots


def image_size(data: bytes) -> tuple[int, int] | None:
    """(width, height) of a JPEG or PNG from its header, without extra libraries. None if unknown."""
    if data[:8] == b"\x89PNG\r\n\x1a\n" and len(data) >= 24:
        return int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")
    if data[:2] == b"\xff\xd8":
        i = 2
        while i + 9 < len(data):
            if data[i] != 0xFF:
                i += 1
                continue
            marker = data[i + 1]
            if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
                i += 2
                continue
            seg_len = int.from_bytes(data[i + 2:i + 4], "big")
            if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):  # start of frame
                return int.from_bytes(data[i + 7:i + 9], "big"), int.from_bytes(data[i + 5:i + 7], "big")
            i += 2 + seg_len
    return None


def build_messages(req: ChatRequest) -> list[dict[str, Any]]:
    """Previous turns (text only) + the new user turn with farm context and optional photo."""
    history: list[dict[str, Any]] = []
    for item in req.history[-MAX_HISTORY:]:
        text = item.content.strip()
        if not text:
            continue
        if history and history[-1]["role"] == item.role:
            history[-1]["content"] += "\n\n" + text  # merge same-role neighbours
        else:
            history.append({"role": item.role, "content": text})
    while history and history[0]["role"] != "user":
        history.pop(0)  # the conversation must start with a user turn
    if history and history[-1]["role"] == "user":
        history.pop()  # the new message is appended below

    content: list[dict[str, Any]] = [parse_image(req.image)] if req.image else []
    parts = []
    if req.farm:
        parts.append(f"<farm_context>\n{json.dumps(req.farm, ensure_ascii=False, sort_keys=True)}\n</farm_context>")
        if req.farm.get("country"):
            rule = country_rule(str(req.farm["country"])[:60], bool(req.farm.get("organic_farm")))
            parts.append(f"<country_rule>{rule}</country_rule>")
    parts.append(f"<reply_language>{LANG_NAMES[req.lang]}</reply_language>")
    question = req.message.strip() or ("Please check this crop photo and tell me what you see and what I should do." if req.image else "")
    if not question:
        raise HTTPException(400, "Please type or say a question.")
    parts.append(question)
    content.append({"type": "text", "text": "\n\n".join(parts)})

    return history + [{"role": "user", "content": content}]


STEP_RE = re.compile(r"^\s*(\d+)[.)]\s+(.*)")


def split_reply(raw: str) -> tuple[str, list[str] | None, str | None]:
    """Split EVO's answer into intro text, numbered steps and a final note."""
    intro, steps, note = [], [], None
    for line in raw.strip().splitlines():
        s = line.strip()
        if not s:
            continue
        if m := STEP_RE.match(s):
            steps.append(m.group(2).strip())
        elif re.match(r"^\**(note|සටහන|குறிப்பு)\**\s*[:：]", s, re.I):
            note = s.split(":", 1)[1].strip(" *") if ":" in s else s
        elif steps and not note:
            steps[-1] += " " + s.lstrip("-•* ")  # continuation of the previous step
        else:
            intro.append(s.lstrip("-•* "))
    return "\n".join(intro).strip(), steps or None, note


def speech_text(intro: str, steps: list[str] | None) -> str:
    """Short version to read aloud: the direct answer plus the first step."""
    def plain(s: str) -> str:
        return re.sub(r"[*_`#]+", "", s).strip()  # markdown symbols shouldn't be read aloud

    out = plain(intro)[:400]
    if steps:
        first = plain(steps[0])
        out += " First, " + first[:1].lower() + first[1:]
        if len(steps) > 1:
            out += " The other steps are on your screen."
    return out


def add_task(actions: list[TaskAction], args: dict[str, Any]) -> str:
    """Validate a create_task tool call and collect it. Returns the tool result text."""
    title = str(args.get("title") or "").strip()[:120]
    due_date = str(args.get("due_date") or "")
    time = str(args.get("time") or "08:00")
    kind = str(args.get("kind") or "other")
    if not title:
        return "Error: title is required. Try again."
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", due_date):
        return "Error: due_date must be YYYY-MM-DD. Try again."
    actions.append(
        TaskAction(
            title=title,
            due_date=due_date,
            time=time if re.fullmatch(r"\d{1,2}:\d{2}", time) else "08:00",
            field_code=str(args.get("field_code") or "") or None,
            kind=kind if kind in TASK_KINDS else "other",
        )
    )
    return f"Task '{title}' added for {due_date} {time}."


def claude_errors(e: Exception) -> HTTPException:
    """Friendly messages for Claude API errors."""
    if isinstance(e, anthropic.AuthenticationError):
        return HTTPException(503, "EVO's AI key is missing or invalid. Add a valid ANTHROPIC_API_KEY to services/api/.env and restart the server.")
    if isinstance(e, anthropic.PermissionDeniedError):
        return HTTPException(503, "This API key can't use the EVO model. Check your Anthropic account.")
    if isinstance(e, anthropic.RateLimitError):
        return HTTPException(429, "EVO is getting too many requests right now. Please wait a few seconds and try again.")
    if isinstance(e, anthropic.BadRequestError):
        log.warning("bad request: %s", e.message)
        return HTTPException(400, f"The AI couldn't process that request: {e.message}")
    if isinstance(e, anthropic.APIStatusError):
        log.warning("api error %s: %s", e.status_code, e.message)
        return HTTPException(502, "EVO's AI service had a problem. Please try again in a moment.")
    return HTTPException(502, "EVO can't reach the AI service. Check the server's internet connection.")


# --------------------------------------------------------------------------- Claude provider


async def claude_structured(system: str, schema: dict[str, Any], image_block: dict[str, Any], prompt: str) -> tuple[str, str]:
    try:
        msg = await claude.beta.messages.create(
            model=MODEL,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            max_tokens=6000,
            system=[{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}],
            output_config={"effort": EFFORT, "format": {"type": "json_schema", "schema": schema}},
            messages=[{"role": "user", "content": ([image_block] if image_block else []) + [{"type": "text", "text": prompt}]}],
        )
    except (anthropic.APIStatusError, anthropic.APIConnectionError) as e:
        raise claude_errors(e)
    if msg.stop_reason == "refusal":
        raise HTTPException(422, "The AI couldn't analyse this photo. Please try a different photo of the crop.")
    if msg.stop_reason == "max_tokens":
        raise HTTPException(502, "The diagnosis was cut short. Please try again.")
    return next((b.text for b in msg.content if b.type == "text"), ""), msg.model


async def claude_chat(req: ChatRequest, actions: list[TaskAction]) -> tuple[str, str, bool, list[Source]]:
    @beta_async_tool
    async def create_task(title: str, due_date: str, time: str = "08:00", field_code: str = "", kind: str = "other") -> str:
        """Add a task to the farmer's EVO task calendar.

        Args:
            title: Short task name, e.g. "Spray neem on chili (F03)".
            due_date: Date in YYYY-MM-DD format. Work it out from today's date in the farm context.
            time: Time of day in 24-hour HH:MM format.
            field_code: The field code from the farm context, e.g. "F02", or empty if not field-specific.
            kind: One of spray, fertilizer, weeding, irrigation, monitoring, other.
        """
        return add_task(actions, {"title": title, "due_date": due_date, "time": time, "field_code": field_code, "kind": kind})

    tools = [
        create_task,
        {
            "type": "web_search_20260209",
            "name": "web_search",
            "max_uses": 3,
            "user_location": {"type": "approximate", "country": "LK", "timezone": "Asia/Colombo"},
        },
    ]
    try:
        runner = claude.beta.messages.tool_runner(
            model=MODEL,
            max_tokens=8000,
            system=[{"type": "text", "text": SYSTEM_PROMPT, "cache_control": {"type": "ephemeral"}}],
            tools=tools,
            messages=build_messages(req),
            output_config={"effort": EFFORT},
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            max_iterations=6,
        )
        final = await runner.until_done()
    except (anthropic.APIStatusError, anthropic.APIConnectionError) as e:
        raise claude_errors(e)
    except TypeError as e:  # credentials not configured at all
        if "api_key" in str(e) or "auth" in str(e).lower():
            raise HTTPException(503, "EVO's AI key is not set. Add ANTHROPIC_API_KEY to services/api/.env and restart the server.")
        raise

    if final.stop_reason == "refusal":
        return "", final.model, False, []
    raw = "".join(b.text for b in final.content if b.type == "text").strip()
    sources: dict[str, Source] = {}
    for b in final.content:
        if b.type == "text" and getattr(b, "citations", None):
            for c in b.citations:
                url = getattr(c, "url", None)
                if url and url not in sources and len(sources) < 4:
                    sources[url] = Source(title=getattr(c, "title", None) or url, url=url)
    return raw, final.model, final.stop_reason == "max_tokens", list(sources.values())


# --------------------------------------------------------------------------- routes


@app.get("/health")
async def health() -> dict[str, Any]:
    if PROVIDER == "gemini":
        return {"ok": True, "provider": "gemini", "model": gemini.MODEL, "api_key_configured": bool(gemini.api_key())}
    has_key = bool(os.getenv("ANTHROPIC_API_KEY") or os.getenv("ANTHROPIC_AUTH_TOKEN"))
    return {"ok": True, "provider": "claude", "model": MODEL, "effort": EFFORT, "api_key_configured": has_key}


async def structured(system: str, schema: dict[str, Any], image: dict[str, Any] | None, prompt: str) -> tuple[str, str]:
    """One photo (optional) + prompt → JSON text matching the schema, from the configured AI."""
    if PROVIDER == "gemini":
        return await gemini.scan(system, schema, image, prompt)
    return await claude_structured(system, schema, image, prompt)


async def analyse_photo(image_url: str, system: str, schema: dict[str, Any], prompt: str, clean, what: str) -> dict[str, Any]:
    """Shared photo pipeline for /scan and /pests: size check, AI call with a JSON schema, clean-up."""
    image = parse_image(image_url)
    size = image_size(base64.b64decode(image["source"]["data"]))
    if size and min(size) < MIN_SCAN_SIDE:
        raise HTTPException(
            422,
            f"This photo is too small ({size[0]}×{size[1]} pixels) to see {what} clearly. "
            "Please take a closer photo with your phone camera.",
        )
    text, model = await structured(system, schema, image, prompt)
    try:
        result = clean(text)
    except (ValueError, TypeError, KeyError, json.JSONDecodeError):
        log.warning("bad JSON from AI: %s", text[:300])
        raise HTTPException(502, "The AI returned an unreadable result. Please try again.")
    result["model"] = model
    return result


@app.post("/scan")
async def scan(req: ScanRequest) -> dict[str, Any]:
    """Diagnose a crop photo. Returns the structured fields defined in scan.SCAN_SCHEMA."""
    prompt = (
        f"Farmer's crop hint: {req.crop_hint or 'not given'}. Part hint: {req.part_hint or 'not given'}.\n"
        f"{country_rule(req.country, req.organic_only)}\n"
        f"Reply language: {LANG_NAMES[req.lang]}.\nDiagnose this photo."
    )
    result = await analyse_photo(req.image, SCAN_SYSTEM, SCAN_SCHEMA, prompt, clean_scan, "leaf spots")
    return drop_chemical(result) if req.organic_only else result


@app.post("/pests")
async def pests(req: ScanRequest) -> dict[str, Any]:
    """Find, count and locate pests in a crop photo. Returns the fields defined in pests.PEST_SCHEMA."""
    prompt = (
        f"Farmer's crop hint: {req.crop_hint or 'not given'}.\n"
        f"{country_rule(req.country, req.organic_only)}\n"
        f"Reply language: {LANG_NAMES[req.lang]}.\nFind and count the pests in this photo."
    )
    result = await analyse_photo(req.image, PEST_SYSTEM, PEST_SCHEMA, prompt, clean_pests, "small pests")
    if req.organic_only:
        drop_chemical(result)
    if not needs_detail(result):
        return result

    # crowded photo: take a close-up look at 4 zoomed-in parts, in parallel
    try:
        tiles = make_tiles(base64.b64decode(parse_image(req.image)["source"]["data"]))
    except Exception:  # unreadable for Pillow (e.g. unusual format): keep the first look
        log.warning("could not cut photo into parts", exc_info=True)
        return result
    names = ", ".join(f"{p['name']} ({p['known_id']})" for p in result["pests"])
    tile_prompt = f"Pest types found in the whole photo: {names}. Count the live pests in this zoomed-in part."

    async def look(jpeg: bytes) -> str | None:
        block = {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": base64.b64encode(jpeg).decode()}}
        try:
            return (await structured(TILE_SYSTEM, TILE_SCHEMA, block, tile_prompt))[0]
        except HTTPException as e:
            log.warning("close-up part failed: %s", e.detail)
            return None

    tile_jsons = await asyncio.gather(*(look(jpeg) for _, jpeg in tiles))
    return merge_tiles(result, [box for box, _ in tiles], list(tile_jsons))


@app.post("/treatment/pests")
async def pest_treatment(req: PestTreatmentRequest) -> dict[str, Any]:
    """A separate IPM treatment plan for each pest found by /pests."""
    prompt = treatment_prompt(req, LANG_NAMES[req.lang]) + "\n" + country_rule(req.country, req.organic_only)
    text, model = await structured(TREATMENT_SYSTEM, TREATMENT_SCHEMA, None, prompt)
    try:
        result = clean_treatment(text, req)
    except (ValueError, TypeError, KeyError, json.JSONDecodeError):
        log.warning("bad JSON from AI: %s", text[:300])
        raise HTTPException(502, "The AI returned an unreadable plan. Please try again.")
    result["model"] = model
    return result


@app.post("/assistant/chat", response_model=ChatReply)
async def chat(req: ChatRequest) -> ChatReply:
    actions: list[TaskAction] = []
    sources: list[Source] = []
    if PROVIDER == "gemini":
        raw, model, cut = await gemini.chat(SYSTEM_PROMPT, build_messages(req), lambda args: add_task(actions, args))
    else:
        raw, model, cut, sources = await claude_chat(req, actions)

    if not raw and not actions:
        text = "I can't help with that one. Please ask me something about your crops, soil, pests, animals or farm."
        return ChatReply(text=text, speech=text, model=model)
    raw = raw or "Done."
    if cut:
        raw += "\n\nNote: My answer was cut short. Ask me to continue."

    intro, steps, note = split_reply(raw)
    return ChatReply(
        text=intro or raw,
        steps=steps,
        note=note,
        speech=speech_text(intro or raw, steps),
        actions=actions,
        sources=sources,
        model=model,
    )
