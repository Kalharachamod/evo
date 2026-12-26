"""Per-pest treatment plan: takes what /pests found and gives an IPM plan for each pest."""

from __future__ import annotations

import json
from typing import Any, Literal

from pydantic import BaseModel, Field

from pests import KNOWN_PESTS


class FoundPest(BaseModel):
    name: str
    scientific: str = ""
    known_id: str = "none"
    count: int = 0
    estimate: bool = False
    confidence: float = 0
    per_leaf: float = 0
    et_per_leaf: float | None = None  # economic threshold from EVO's library, if known


class PestTreatmentRequest(BaseModel):
    crop: str
    country: str = Field("Sri Lanka", max_length=60)
    organic_only: bool = False
    lang: Literal["en", "si", "ta"] = "en"
    leaves: int = 1
    stage: str = ""
    pests: list[FoundPest] = Field(min_length=1, max_length=8)
    beneficials: list[str] = []
    parasitized: int = 0
    damage_signs: list[str] = []


TREATMENT_SYSTEM = """You are EVO's IPM (integrated pest management) advisor for Sri Lankan farmers. You get the pests that EVO's pest detector found in one crop photo, with counts per leaf and, when known, the economic threshold (ET). Give a separate, practical treatment plan for EACH pest, as JSON.

Rules for each pest (same order as given, same name):
- analysis: 2-3 short sentences: what this pest does to this crop, and what the current number means (compare per_leaf with et_per_leaf when given). Mention virus spread risk for vectors (whitefly, aphid, thrips).
- decision:
  - "monitor": below ET, few pests, or natural enemies are already controlling it. No spraying.
  - "ipm": established but not above ET: cultural + biological control now.
  - "chemical": ONLY when per_leaf is at or above et_per_leaf, or (if no ET is given) the infestation is clearly heavy and damaging.
  If beneficial insects or parasitized pests are present, prefer monitor/ipm and say that sprays would kill them.
- decision_reason: one short sentence the farmer understands.
- cultural: 2-4 specific steps for THIS pest on THIS crop (traps, removal, water jets, weeding, spacing, irrigation, resistant varieties).
- biological: 1-3 steps (natural enemies to protect or release, neem/azadirachtin, Beauveria, Bt for caterpillars), with doses where usual.
- organic: 2-4 organic treatments for this pest that are ALLOWED under the organic farming rules of the farmer's country (its national organic standard, e.g. Sri Lanka SLS 1324, India NPOP, USA USDA NOP, EU 2018/848, or IFOAM where there is none) and EASY TO GET there. Prefer home-made recipes from local plants and materials (give the local plant name in brackets, e.g. neem (kohomba) in Sri Lanka, neem (vepa) in India), then commercial organic products sold in that country. For each: name, recipe (ingredients and amount per litre of water or per tank), how_to_use (when, how often, which part of the plant), where_to_get (in that country: own garden, local market, agrarian service centre, agro shop). Never list anything banned for organic use in that country (e.g. synthetic pesticides, nicotine/tobacco extract where prohibited). Give organic options for every decision, including "monitor" (as prevention).
- chemical: fill ONLY when decision="chemical", else empty strings and 0. Use active ingredients registered for this pest and crop in the farmer's country (its national pesticide registration authority). Give the active ingredient with concentration and formulation (e.g. "Imidacloprid 200 g/L SL"), dose per litre of water as text, dose_per_litre as a number, unit ml or g, PHI days, IRAC mode-of-action group, and spray interval. Never suggest banned or highly hazardous products. If you are not sure a product is registered, leave chemical empty and set consult_officer=true.
- recheck_days: when to check again (e.g. 3 for fast pests like mites/aphids, 7 for others).
- watch_for: 1-3 signs that the problem is getting worse.

Overall:
- priority: pest names in order of what to treat first.
- combined: 1-3 tips when pests are treated together (e.g. one neem spray covers aphid and whitefly; don't mix products; rotate IRAC groups). Empty if only one pest.
- organic_standard: the name of the organic standard or authority in the farmer's country that the organic options follow (e.g. "Sri Lanka Standard SLS 1324 (Sri Lanka Standards Institution)").
- ppe: protective equipment if any chemical is recommended, else "".
- consult_officer: true for heavy, spreading, virus-risk or uncertain cases.
- summary: 1-2 short sentences to read aloud.
- Write names in English. Write all other text in the requested reply language, in plain farmer-friendly words."""

_str = {"type": "string"}
_str_list = {"type": "array", "items": {"type": "string"}}

TREATMENT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "plans": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": _str,
                    "known_id": {"type": "string", "enum": [*KNOWN_PESTS, "none"]},
                    "analysis": _str,
                    "decision": {"type": "string", "enum": ["monitor", "ipm", "chemical"]},
                    "decision_reason": _str,
                    "cultural": _str_list,
                    "biological": _str_list,
                    "chemical_active_ingredient": _str,
                    "chemical_dosage": _str,
                    "chemical_dose_per_litre": {"type": "number"},
                    "chemical_unit": {"type": "string", "enum": ["ml", "g"]},
                    "chemical_phi_days": {"type": "integer"},
                    "chemical_moa_group": _str,
                    "chemical_interval": _str,
                    "organic": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {"name": _str, "recipe": _str, "how_to_use": _str, "where_to_get": _str},
                            "required": ["name", "recipe", "how_to_use", "where_to_get"],
                            "additionalProperties": False,
                        },
                    },
                    "recheck_days": {"type": "integer"},
                    "watch_for": _str_list,
                },
                "required": [
                    "name", "known_id", "analysis", "decision", "decision_reason", "cultural", "biological", "organic",
                    "chemical_active_ingredient", "chemical_dosage", "chemical_dose_per_litre", "chemical_unit",
                    "chemical_phi_days", "chemical_moa_group", "chemical_interval", "recheck_days", "watch_for",
                ],
                "additionalProperties": False,
            },
        },
        "organic_standard": _str,
        "priority": _str_list,
        "combined": _str_list,
        "ppe": _str,
        "consult_officer": {"type": "boolean"},
        "summary": _str,
    },
    "required": ["plans", "organic_standard", "priority", "combined", "ppe", "consult_officer", "summary"],
    "additionalProperties": False,
}


def prompt_for(req: PestTreatmentRequest, lang_name: str) -> str:
    lines = [f"Farmer's country: {req.country}.", f"Crop: {req.crop}." + (f" Growth stage: {req.stage}." if req.stage else ""), f"Leaves checked in the photo: {req.leaves}.", "Pests found:"]
    for p in req.pests:
        et = f"ET {p.et_per_leaf:g} per leaf" if p.et_per_leaf else "ET not known"
        lines.append(
            f"- {p.name} ({p.scientific or 'species unsure'}, known_id {p.known_id}): {'about ' if p.estimate else ''}{p.count} seen, "
            f"{p.per_leaf:.1f} per leaf, {et}, ID confidence {round(p.confidence * 100)}%."
        )
    if req.beneficials:
        lines.append("Beneficial insects seen: " + "; ".join(req.beneficials) + ".")
    if req.parasitized:
        lines.append(f"Parasitized (mummy) pests seen: {req.parasitized}.")
    if req.damage_signs:
        lines.append("Damage seen: " + "; ".join(req.damage_signs) + ".")
    lines.append(f"Reply language: {lang_name}. Give the treatment plan for each pest.")
    return "\n".join(lines)


def clean(text: str, req: PestTreatmentRequest) -> dict[str, Any]:
    d = json.loads(text)
    by_name = {p.name.lower(): p for p in req.pests}
    for i, plan in enumerate(d["plans"]):
        found = by_name.get(plan["name"].lower()) or (req.pests[i] if i < len(req.pests) else None)
        # safety: never a chemical below a known economic threshold
        if found and found.et_per_leaf and found.per_leaf < found.et_per_leaf and plan["decision"] == "chemical":
            plan["decision"] = "ipm"
        if req.organic_only and plan["decision"] == "chemical":
            plan["decision"] = "ipm"  # organic farm: treat with organic options instead
        if plan["decision"] != "chemical":
            plan.update(chemical_active_ingredient="", chemical_dosage="", chemical_dose_per_litre=0, chemical_phi_days=0, chemical_moa_group="", chemical_interval="")
        plan["organic"] = [o for o in plan.get("organic", []) if o.get("name", "").strip()][:4]
        plan["recheck_days"] = max(1, min(14, int(plan["recheck_days"] or 7)))
        plan["chemical_dose_per_litre"] = max(0.0, float(plan["chemical_dose_per_litre"] or 0))
    if not any(p["decision"] == "chemical" for p in d["plans"]):
        d["ppe"] = ""
    return d
