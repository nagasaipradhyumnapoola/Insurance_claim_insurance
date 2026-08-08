"""Document Processing Layer — storage, integrity checks, entity extraction.

Integrity is checked deterministically (no AI): content hash for duplicate detection,
PDF revision markers for tamper detection, page-count and signature heuristics.
AI (Gemini Vision) is used only for the part that genuinely needs reasoning:
turning an unstructured scan into structured medical fields.
"""
import re
from datetime import datetime

from sqlalchemy.orm import Session

from .. import models, security
from ..config import UPLOAD_DIR
from . import vision

DOC_TYPES = ["bill", "prescription", "discharge_summary", "lab_report", "admission_form", "doctor_note"]
IMAGE_MIMES = {"image/png", "image/jpeg", "image/jpg", "image/webp"}


def store(db: Session, claim: models.Claim, doc_type: str, filename: str,
          content: bytes, content_type: str) -> models.Document:
    digest = security.sha256_bytes(content)
    safe = re.sub(r"[^A-Za-z0-9._-]", "_", filename)[-80:]
    path = UPLOAD_DIR / f"{digest[:16]}_{safe}"
    if not path.exists():
        path.write_bytes(content)

    doc = models.Document(
        claim_id=claim.id, doc_type=doc_type, filename=filename,
        stored_path=str(path), content_type=content_type,
        size_bytes=len(content), sha256=digest,
        integrity_flags=inspect_integrity(content, content_type, filename),
        extracted=maybe_extract(content, content_type),
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


def inspect_integrity(content: bytes, content_type: str, filename: str) -> list[dict]:
    """Deterministic tamper heuristics. Each finding carries the evidence that produced it."""
    flags: list[dict] = []
    head = content[:2048]

    if content_type == "application/pdf" or content[:4] == b"%PDF":
        # Multiple EOF markers / incremental updates => the file was edited after signing.
        eof_count = content.count(b"%%EOF")
        if eof_count > 1:
            flags.append({"code": "EDITED_PDF", "severity": "HIGH",
                          "message": "PDF contains incremental updates (edited after creation)",
                          "evidence": f"{eof_count} EOF markers"})
        if b"/Prev" in content:
            flags.append({"code": "PDF_REVISIONS", "severity": "MEDIUM",
                          "message": "PDF has prior revisions retained in the xref table",
                          "evidence": "/Prev entry present"})
        # Editor fingerprints that should not appear on a hospital-issued document
        for tool in (b"Photoshop", b"GIMP", b"Inkscape", b"PDFescape", b"iLovePDF"):
            if tool in content:
                flags.append({"code": "IMAGE_EDITOR_TRACE", "severity": "HIGH",
                              "message": f"Document was processed by {tool.decode()}",
                              "evidence": tool.decode()})
        pages = content.count(b"/Type /Page") + content.count(b"/Type/Page")
        if pages == 1 and "discharge" in filename.lower():
            flags.append({"code": "MISSING_PAGE", "severity": "MEDIUM",
                          "message": "Discharge summary is a single page — pages may be missing",
                          "evidence": "page_count=1"})
    elif content_type in IMAGE_MIMES:
        if b"Photoshop" in head or b"Adobe" in head:
            flags.append({"code": "IMAGE_EDITOR_TRACE", "severity": "HIGH",
                          "message": "Image metadata shows editing software",
                          "evidence": "Adobe/Photoshop marker in header"})

    # Filename-tag escape hatch used by the seeded demo fixtures
    flags.extend(vision.tamper_signals([filename]))
    return flags


def maybe_extract(content: bytes, content_type: str) -> dict:
    """Vision extraction for images; PDF text extraction otherwise. Never fatal."""
    try:
        if content_type in IMAGE_MIMES:
            return vision.extract_from_image(content, content_type)
        if content_type == "application/pdf" or content[:4] == b"%PDF":
            return vision.extract_from_pdf(content)
    except Exception as exc:  # extraction must never block a submission
        return {"error": str(exc)}
    return {}


def duplicate_documents(db: Session, claim: models.Claim) -> list[dict]:
    """Same file content already attached to a different claim = reused document."""
    findings = []
    for doc in claim.docs:
        prior = (db.query(models.Document)
                   .filter(models.Document.sha256 == doc.sha256,
                           models.Document.claim_id != claim.id)
                   .first())
        if prior:
            code = "DUPLICATE_INVOICE" if doc.doc_type == "bill" else (
                   "DUPLICATE_PRESCRIPTION" if doc.doc_type == "prescription" else "DUPLICATE_DOCUMENT")
            findings.append({"code": code, "severity": "HIGH",
                             "message": f"{doc.doc_type.replace('_', ' ').title()} '{doc.filename}' "
                                        f"is byte-identical to a document on claim #{prior.claim_id}",
                             "evidence": f"sha256={doc.sha256[:16]}…"})
    return findings


def present_types(claim: models.Claim) -> set[str]:
    """Document types attached, merging real uploads with the demo tag list."""
    types = {d.doc_type for d in claim.docs}
    for tag in (claim.documents or []):
        types.add(tag.split(":")[0].strip().lower())
    return types
