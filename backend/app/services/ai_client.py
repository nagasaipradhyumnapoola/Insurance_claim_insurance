"""Thin Gemini wrapper with a hard offline fallback.

Design rule (see context/decisions.md): the AI NEVER decides money. It only
(a) extracts structured entities from documents and (b) writes the natural-language
explanation of a decision the deterministic rule engine already made. If no API key
is set, or FORCE_MOCK_AI=1, every call returns a deterministic mock so the judged
demo always runs.
"""
import json

from ..config import settings

_model = None
_vision_model = None


def _lazy_models():
    global _model, _vision_model
    if _model is not None:
        return
    import google.generativeai as genai
    genai.configure(api_key=settings.gemini_api_key)
    _model = genai.GenerativeModel(settings.gemini_model)
    _vision_model = genai.GenerativeModel(settings.gemini_vision_model)


def _extract_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = text.split("```", 2)[1]
        if text.startswith("json"):
            text = text[4:]
    try:
        return json.loads(text)
    except Exception:
        start, end = text.find("{"), text.rfind("}")
        if start != -1 and end != -1:
            try:
                return json.loads(text[start:end + 1])
            except Exception:
                return {}
        return {}


def generate_json(prompt: str) -> dict:
    if not settings.use_live_ai:
        return {"_mock": True}
    _lazy_models()
    resp = _model.generate_content(prompt)
    return _extract_json(resp.text)


def generate_text(prompt: str) -> str:
    if not settings.use_live_ai:
        return ""
    _lazy_models()
    resp = _model.generate_content(prompt)
    return (resp.text or "").strip()


def vision_extract(prompt: str, image_bytes: bytes, mime: str = "image/png") -> dict:
    if not settings.use_live_ai:
        return {"_mock": True}
    _lazy_models()
    resp = _vision_model.generate_content([prompt, {"mime_type": mime, "data": image_bytes}])
    return _extract_json(resp.text)
