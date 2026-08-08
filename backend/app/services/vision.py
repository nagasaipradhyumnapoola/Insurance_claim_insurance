"""Medical Knowledge Extractor — unstructured document to structured medical fields.

Live path: Gemini Vision for scans/images, PDF text + Gemini for PDFs.
Offline path: returns a mock marker, and the caller falls back to the structured claim
payload. The judged demo therefore never depends on live OCR succeeding.
"""
import io

from . import ai_client

EXTRACT_PROMPT = """You are a medical-claim document extractor. Return ONLY a JSON object
with these keys (empty string or null when unknown, no prose, no markdown):
patient_name, patient_abha, hospital_name, doctor_name, doctor_license, diagnosis,
procedure, admission_date (YYYY-MM-DD), discharge_date (YYYY-MM-DD),
claimed_amount (number), medicines (list of strings), lab_tests (list of strings)."""


def extract_from_image(image_bytes: bytes, mime: str = "image/png") -> dict:
    data = ai_client.vision_extract(EXTRACT_PROMPT, image_bytes, mime)
    if data.get("_mock"):
        return {"_mock": True, "note": "offline mode — structured claim payload used instead"}
    return data


def pdf_text(content: bytes, max_chars: int = 12000) -> str:
    try:
        from pypdf import PdfReader
        reader = PdfReader(io.BytesIO(content))
        return "\n".join((p.extract_text() or "") for p in reader.pages)[:max_chars]
    except Exception:
        return ""


def extract_from_pdf(content: bytes) -> dict:
    text = pdf_text(content)
    if not text.strip():
        return {"_mock": True, "note": "no extractable text layer"}
    data = ai_client.generate_json(f"{EXTRACT_PROMPT}\n\nDocument text:\n{text}")
    if data.get("_mock"):
        return {"_mock": True, "text_preview": text[:400]}
    return data


def tamper_signals(documents: list[str]) -> list[dict]:
    """Tag-based tamper signals used by seeded demo fixtures.

    Demo claim payloads label documents like 'bill:edited' or 'discharge_summary:unsigned';
    real uploads are analysed byte-wise in services/documents.inspect_integrity.
    """
    signals = []
    for d in documents:
        tag = d.lower()
        name = d.split(":")[0]
        if "edited" in tag or "modified" in tag:
            signals.append({"code": "EDITED_PDF", "severity": "HIGH",
                            "message": f"Document '{name}' shows edit/revision markers",
                            "evidence": d})
        if "missing" in tag:
            signals.append({"code": "MISSING_PAGE", "severity": "MEDIUM",
                            "message": f"Document '{name}' has missing pages", "evidence": d})
        if "unsigned" in tag or "no_sign" in tag:
            signals.append({"code": "MISSING_SIGNATURE", "severity": "MEDIUM",
                            "message": f"Document '{name}' is missing a required signature",
                            "evidence": d})
    return signals
