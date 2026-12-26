"""Pest detection from a crop photo: which pests, how many, where (boxes), and what to do."""

from __future__ import annotations

import json
from typing import Any

KNOWN_PESTS = ["aphid", "whitefly", "thrips", "mites", "bph", "fall-armyworm"]

PEST_SYSTEM = """You are EVO's crop pest expert for Sri Lankan farmers. You examine one crop photo, find the insect and mite pests in it, count them, mark where they are, and give IPM-first advice as JSON.

Rules:
- First decide if the photo shows a plant (leaf, stem, fruit, whole plant or field). If not, set is_plant=false, pests=[], severity="none".
- Identify the crop from the photo itself; the farmer's crop hint may be wrong. If the plant is not in the crop_id list, use crop_id="other" and write its real name in crop.
- Judge photo quality honestly. Tiny pests (mites, thrips, whitefly nymphs) need a close, sharp photo. If it's too blurry, dark or far away to see pests, set photo_ok=false and explain in photo_issue what to retake.
- Only report pests you can actually see in the photo (the insects themselves, their eggs, larvae, colonies, webbing or frass). Do not invent pests. Leaf damage without visible pests: report pests=[] and describe the damage in damage_signs, naming the likely cause.
- Beneficial insects (ladybirds, lacewing larvae, hoverfly larvae, spiders, parasitized "mummy" aphids) are NOT pests: don't list them in pests; mention them in beneficials, because they help control pests.
- For each pest type give:
  - name (common English name) and scientific_name (best guess at genus/species, or "" if unsure)
  - known_id: one of aphid, whitefly, thrips, mites, bph (brown planthopper), fall-armyworm, or "none" for any other pest
  - count: the number of individual pests you can see. For dense colonies, estimate and set count_is_estimate=true.
  - confidence: your real probability (0 to 1) that the identification is right. Do not inflate it; tiny or blurry pests get at most 0.6.
  - boxes: up to 12 bounding boxes around LIVE individual pests or tight clusters of live pests, each as [ymin, xmin, ymax, xmax] normalized to 0-1000. Never box or count dead or parasitized pests (e.g. swollen brown/golden aphid "mummies", often with a round exit hole), white shed skins, or honeydew; mention mummies under beneficials instead.
- leaves_visible: how many leaves (or leaflets) you can see well enough to check for pests, at least 1 for a plant photo. Used to work out pests per leaf.
- severity: none (no pests), low (a few, early), medium (clearly established colonies), high (heavy infestation, plants damaged or virus spread risk).
- Advice must be IPM-first: cultural steps, then biological (natural enemies, neem, sticky traps), then chemical only if the infestation is above the economic threshold (rough guide per leaf: aphids 20, whiteflies 10, thrips 2, mites 5, brown planthopper 10 per hill, fall armyworm 1 larva per plant). A few pests, or pests already being eaten by natural enemies, never need a chemical. Chemical advice: only active ingredients registered for that use in Sri Lanka, with label dosage per litre, pre-harvest interval (days) and protective equipment. Leave chemical fields empty ("" / 0) if no chemical is needed.
- Set consult_officer=true for heavy, spreading or uncertain cases (contact the local Agriculture Instructor).
- Write name and scientific_name in English. Write damage_signs, beneficials, photo_issue, advice, ppe and summary in the requested reply language, in plain farmer-friendly words.
- summary: 1-2 short sentences to read aloud to the farmer."""

_str = {"type": "string"}
_str_list = {"type": "array", "items": {"type": "string"}}

PEST_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "is_plant": {"type": "boolean"},
        "photo_ok": {"type": "boolean"},
        "photo_issue": _str,
        "crop": _str,
        "crop_id": {"type": "string", "enum": ["paddy", "tomato", "chili", "banana", "potato", "brinjal", "beans", "maize", "other", "none"]},
        "pests": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": _str,
                    "scientific_name": _str,
                    "known_id": {"type": "string", "enum": [*KNOWN_PESTS, "none"]},
                    "count": {"type": "integer"},
                    "count_is_estimate": {"type": "boolean"},
                    "confidence": {"type": "number"},
                    "boxes": {"type": "array", "items": {"type": "array", "items": {"type": "integer"}}},
                },
                "required": ["name", "scientific_name", "known_id", "count", "count_is_estimate", "confidence", "boxes"],
                "additionalProperties": False,
            },
        },
        "leaves_visible": {"type": "integer"},
        "severity": {"type": "string", "enum": ["none", "low", "medium", "high"]},
        "damage_signs": _str_list,
        "beneficials": _str_list,
        "cultural": _str_list,
        "biological": _str_list,
        "chemical_active_ingredient": _str,
        "chemical_dosage": _str,
        "chemical_phi_days": {"type": "integer"},
        "ppe": _str,
        "consult_officer": {"type": "boolean"},
        "summary": _str,
    },
    "required": [
        "is_plant", "photo_ok", "photo_issue", "crop", "crop_id", "pests", "leaves_visible", "severity", "damage_signs",
        "beneficials", "cultural", "biological", "chemical_active_ingredient", "chemical_dosage", "chemical_phi_days",
        "ppe", "consult_officer", "summary",
    ],
    "additionalProperties": False,
}


# --------------------------------------------------------------------------- close-up pass for crowded photos
#
# Small insects in a crowded photo are only a few pixels wide once the AI shrinks the image. When the first
# look finds many pests, the photo is cut into 4 overlapping parts; each part is sent zoomed in, so live pests,
# dead/parasitized ones and shed skins are much easier to tell apart. Counts and boxes are then merged back.

TILE_GRID = 2  # 2 x 2 parts
TILE_OVERLAP = 0.08  # each part reaches 8% into its neighbours so insects on the cut lines aren't lost
DETAIL_MIN_COUNT = 30  # use the close-up pass when the first look counts at least this many pests (or estimated)

TILE_SYSTEM = """You are EVO's crop pest counter. You get a zoomed-in part of a crop photo and the pest types already found in the whole photo.
Mark every LIVE pest with a point, one point per insect, scanning the part systematically row by row so none are missed or marked twice:
- points: one [y, x] point (normalized to 0-1000 within this part) on the body of each live pest of that type, adults and nymphs/larvae. Up to 150 points per type.
- Do NOT mark dead or parasitized pests (swollen brown/golden aphid "mummies", often with a round exit hole), white shed skins, eggs or honeydew. Count aphid mummies separately in parasitized_count.
- Only report pest types you can actually see in this part. A part with no pests returns pests=[]."""

TILE_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "pests": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": _str,
                    "known_id": {"type": "string", "enum": [*KNOWN_PESTS, "none"]},
                    "points": {"type": "array", "items": {"type": "array", "items": {"type": "integer"}}},
                },
                "required": ["name", "known_id", "points"],
                "additionalProperties": False,
            },
        },
        "parasitized_count": {"type": "integer"},
    },
    "required": ["pests", "parasitized_count"],
    "additionalProperties": False,
}


def needs_detail(result: dict[str, Any]) -> bool:
    """Crowded photo? Then a close-up pass gives better counts and boxes."""
    return any(p["count"] >= DETAIL_MIN_COUNT or p.get("count_is_estimate") for p in result.get("pests", []))


def make_tiles(image_bytes: bytes, max_side: int = 1024) -> list[tuple[tuple[float, float, float, float], bytes]]:
    """Cut the photo into overlapping parts. Returns ((x0, y0, x1, y1) as 0-1 fractions, JPEG bytes) per part."""
    import io

    from PIL import Image, ImageOps

    img = ImageOps.exif_transpose(Image.open(io.BytesIO(image_bytes))).convert("RGB")
    w, h = img.size
    step = 1 / TILE_GRID
    tiles = []
    for row in range(TILE_GRID):
        for col in range(TILE_GRID):
            x0, y0 = max(0.0, col * step - TILE_OVERLAP), max(0.0, row * step - TILE_OVERLAP)
            x1, y1 = min(1.0, (col + 1) * step + TILE_OVERLAP), min(1.0, (row + 1) * step + TILE_OVERLAP)
            part = img.crop((round(x0 * w), round(y0 * h), round(x1 * w), round(y1 * h)))
            part.thumbnail((max_side, max_side))
            buf = io.BytesIO()
            part.save(buf, "JPEG", quality=88)
            tiles.append(((x0, y0, x1, y1), buf.getvalue()))
    return tiles


SAME_INSECT = 10  # points closer than this (0-1000 scale of the whole photo) are the same insect seen by two parts


def merge_tiles(result: dict[str, Any], tiles: list[tuple[float, float, float, float]], tile_jsons: list[str | None]) -> dict[str, Any]:
    """Replace the first-look counts with the close-up points. Parts that failed are skipped."""
    merged: dict[str, dict[str, Any]] = {}
    parasitized, used = 0, 0
    for (x0, y0, x1, y1), raw in zip(tiles, tile_jsons):
        if not raw:
            continue
        try:
            t = json.loads(raw)
        except json.JSONDecodeError:
            continue
        used += 1
        # mummies have no points, so scale this part's count to the area it owns (parts overlap a little)
        cx0, cy0 = (0.0 if x0 == 0 else x0 + TILE_OVERLAP), (0.0 if y0 == 0 else y0 + TILE_OVERLAP)
        cx1, cy1 = (1.0 if x1 == 1 else x1 - TILE_OVERLAP), (1.0 if y1 == 1 else y1 - TILE_OVERLAP)
        share = ((cx1 - cx0) * (cy1 - cy0)) / ((x1 - x0) * (y1 - y0))
        parasitized += max(0, int(t.get("parasitized_count") or 0)) * share
        for p in t.get("pests") or []:
            key = p.get("known_id") if p.get("known_id") not in (None, "none") else (p.get("name") or "").lower()
            m = merged.setdefault(key, {"name": p.get("name") or key, "known_id": p.get("known_id") or "none", "points": []})
            for pt in p.get("points") or []:
                if not (isinstance(pt, list) and len(pt) == 2):
                    continue
                py, px = (max(0, min(1000, int(v))) / 1000 for v in pt)
                fy, fx = round((y0 + py * (y1 - y0)) * 1000), round((x0 + px * (x1 - x0)) * 1000)
                # an insect in the overlap is seen by two parts: keep it once
                if all(abs(fy - qy) > SAME_INSECT or abs(fx - qx) > SAME_INSECT for qy, qx in m["points"]):
                    m["points"].append((fy, fx))
    if used < len(tiles) // 2 + 1:
        return result  # too many parts failed (e.g. rate limit): keep the first look
    first = {(p["known_id"] if p["known_id"] != "none" else p["name"].lower()): p for p in result["pests"]}
    pests = []
    for key, m in merged.items():
        count = len(m["points"])
        if count <= 0:
            continue
        base = first.get(key, {})
        pests.append({
            "name": base.get("name") or m["name"],
            "scientific_name": base.get("scientific_name", ""),
            "known_id": m["known_id"] if m["known_id"] in KNOWN_PESTS else "none",
            "count": count,
            "count_is_estimate": True,  # crowded photo: points are shown, but the total is still an estimate
            "confidence": base.get("confidence", 0.7),
            "boxes": [],
            "points": [list(pt) for pt in m["points"]],
        })
    result["pests"] = sorted(pests, key=lambda p: -p["count"])
    result["parasitized_count"] = round(parasitized)
    result["close_up"] = True
    if not result["pests"]:
        result["severity"] = "low" if parasitized else "none"
    return result


def clean(raw_json: str) -> dict[str, Any]:
    """Parse the model's JSON, drop malformed boxes and clamp numbers into range."""
    d = json.loads(raw_json)
    if not d.get("is_plant"):
        d["pests"], d["severity"] = [], "none"
    pests = []
    for p in d.get("pests") or []:
        boxes = []
        for b in p.get("boxes") or []:
            if isinstance(b, list) and len(b) == 4:
                y0, x0, y1, x1 = (max(0, min(1000, int(v))) for v in b)
                if y1 > y0 and x1 > x0:
                    boxes.append([y0, x0, y1, x1])
        p["boxes"] = boxes[:12]
        p["count"] = max(len(p["boxes"]), int(p.get("count") or 0))
        p["confidence"] = max(0.0, min(1.0, float(p.get("confidence") or 0)))
        if p.get("known_id") not in KNOWN_PESTS:
            p["known_id"] = "none"
        if p["count"] > 0:
            pests.append(p)
    d["pests"] = sorted(pests, key=lambda p: -p["count"])
    d["leaves_visible"] = max(1, int(d.get("leaves_visible") or 1))
    d["parasitized_count"] = 0
    d["close_up"] = False
    d["chemical_phi_days"] = max(0, int(d.get("chemical_phi_days") or 0))
    if not d["pests"] and d.get("severity") != "none" and not d.get("damage_signs"):
        d["severity"] = "none"
    return d
