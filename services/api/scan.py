"""Crop photo diagnosis with Claude vision + structured JSON output."""

from __future__ import annotations

import json
from typing import Any

SCAN_SYSTEM = """You are EVO's plant-health expert for Sri Lankan farmers. You examine one crop photo and return a careful diagnosis as JSON.

Rules:
- First decide if the photo shows a plant (leaf, stem, fruit, whole plant or field). If not, set is_plant=false, status="not_plant", and leave the treatment lists empty.
- Judge photo quality honestly (blur, darkness, too far away). If it is too poor to judge, set status="uncertain" and explain in photo_issue what to retake.
- Identify the crop from the photo itself. The farmer's crop hint may be wrong; trust what you see, and mention the mismatch in description if there is one.
- status: "healthy", "disease", "pest", "deficiency" (nutrient), "abiotic" (sunburn, water stress, chemical injury), "uncertain", or "not_plant".
- Only report a disease, pest or deficiency if you can actually see its symptoms in the photo. A leaf that is evenly green with normal veins and no spots is healthy: never invent lesions, and don't let the crop hint or the list of known problems push you towards a disease.
- confidence is your real probability (0 to 1) that problem_name is correct. Do not inflate it. Guide:
  - 0.85-0.95 only when the symptoms are clearly visible AND typical of one cause (e.g. target-ring spots of early blight).
  - 0.6-0.8 when the symptoms fit but another cause is possible.
  - at most 0.6 for look-alike problems you can't separate from a photo: viruses (mosaic, mottling, yellowing, curling look alike between viruses and mites/thrips damage), nutrient deficiencies vs. disease, and early or tiny symptoms. Name these broadly, e.g. "Viral disease (likely chilli veinal mottle virus)", and list the other causes.
  - Below 0.6 means you are unsure: say so and always fill other_possibilities.
- affected_percent: your visual estimate of the visible plant tissue that is damaged (0-100).
- severity: none (healthy), low (<10% affected, early), medium (10-30%), high (>30% or spreading fast / whole plant at risk).
- known_id: if the problem is one of these, use its id; otherwise "none": tomato-early-blight, tomato-late-blight, tomato-healthy, paddy-leaf-blast, paddy-brown-spot, chili-leaf-spot, chili-leaf-curl, banana-sigatoka, potato-late-blight.
- Treatment must be IPM-first: cultural steps, then biological, then chemical only if needed. Chemical advice: only active ingredients registered for that use in Sri Lanka, with label dosage per litre, pre-harvest interval (days) and protective equipment. Leave chemical fields empty ("" / 0) if no chemical is appropriate.
- Set consult_officer=true for serious, spreading or uncertain cases (contact the local Agriculture Instructor).
- Write problem_name and scientific_name in English. Write description, signs, steps, photo_issue, ppe and summary in the requested reply language, in plain farmer-friendly words.
- summary: 1-2 short sentences to be read aloud to the farmer."""

_str = {"type": "string"}
_str_list = {"type": "array", "items": {"type": "string"}}

SCAN_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "is_plant": {"type": "boolean"},
        "photo_ok": {"type": "boolean"},
        "photo_issue": _str,
        "crop": _str,
        "crop_id": {"type": "string", "enum": ["paddy", "tomato", "chili", "banana", "potato", "brinjal", "beans", "maize", "other", "none"]},
        "plant_part": {"type": "string", "enum": ["leaf", "stem", "fruit", "plant", "other"]},
        "status": {"type": "string", "enum": ["healthy", "disease", "pest", "deficiency", "abiotic", "uncertain", "not_plant"]},
        "problem_name": _str,
        "scientific_name": _str,
        "known_id": _str,
        "confidence": {"type": "number"},
        "severity": {"type": "string", "enum": ["none", "low", "medium", "high"]},
        "affected_percent": {"type": "integer"},
        "description": _str,
        "signs": _str_list,
        "cultural": _str_list,
        "biological": _str_list,
        "chemical_active_ingredient": _str,
        "chemical_dosage": _str,
        "chemical_phi_days": {"type": "integer"},
        "ppe": _str,
        "consult_officer": {"type": "boolean"},
        "other_possibilities": _str_list,
        "summary": _str,
    },
    "required": [
        "is_plant", "photo_ok", "photo_issue", "crop", "crop_id", "plant_part", "status", "problem_name", "scientific_name",
        "known_id", "confidence", "severity", "affected_percent", "description", "signs", "cultural", "biological",
        "chemical_active_ingredient", "chemical_dosage", "chemical_phi_days", "ppe", "consult_officer", "other_possibilities", "summary",
    ],
    "additionalProperties": False,
}

KNOWN_IDS = {
    "tomato-early-blight", "tomato-late-blight", "tomato-healthy", "paddy-leaf-blast", "paddy-brown-spot",
    "chili-leaf-spot", "chili-leaf-curl", "banana-sigatoka", "potato-late-blight",
}


def clean(raw_json: str) -> dict[str, Any]:
    """Parse the model's JSON and clamp numbers into range."""
    d = json.loads(raw_json)
    d["confidence"] = max(0.0, min(1.0, float(d.get("confidence", 0))))
    d["affected_percent"] = max(0, min(100, int(d.get("affected_percent", 0))))
    d["chemical_phi_days"] = max(0, int(d.get("chemical_phi_days", 0)))
    if d.get("known_id") not in KNOWN_IDS:
        d["known_id"] = "none"
    if not d.get("is_plant"):
        d["status"] = "not_plant"
    return d
