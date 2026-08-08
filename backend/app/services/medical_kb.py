"""Small clinical knowledge base for diagnosis/treatment consistency checks.

Deterministic and auditable. In production this is replaced by an ICD-10 + drug
formulary mapping; the interface (`consistency_check`) stays identical.
"""

# diagnosis keyword -> plausible drug/procedure keywords
EXPECTED = {
    "typhoid": {"ceftriaxone", "azithromycin", "cefixime", "paracetamol", "ors", "ondansetron"},
    "dengue": {"paracetamol", "ors", "platelet", "fluids"},
    "malaria": {"artemether", "chloroquine", "primaquine", "paracetamol"},
    "knee replacement": {"diclofenac", "tranexamic", "cefuroxime", "enoxaparin", "physiotherapy",
                          "paracetamol", "prosthesis"},
    "cardiac": {"aspirin", "clopidogrel", "atorvastatin", "heparin", "metoprolol", "stent"},
    "cardiac surgery": {"aspirin", "clopidogrel", "heparin", "atorvastatin", "stent", "bypass"},
    "diabetes": {"metformin", "insulin", "glimepiride"},
    "hypertension": {"amlodipine", "telmisartan", "losartan", "metoprolol"},
    "cancer": {"chemotherapy", "cisplatin", "paclitaxel", "ondansetron", "radiotherapy"},
    "appendicitis": {"appendectomy", "ceftriaxone", "metronidazole", "paracetamol"},
}

# high-cost treatments that must never appear against a trivial diagnosis
HIGH_COST_MARKERS = {"chemotherapy", "radiotherapy", "bypass", "transplant", "stent", "prosthesis",
                     "dialysis", "icu", "ventilator"}

MINOR_DIAGNOSES = {"fever", "cold", "cough", "viral fever", "gastritis", "headache", "typhoid"}


def _norm(items: list[str]) -> set[str]:
    return {i.strip().lower() for i in items if i and i.strip()}


def consistency_check(diagnosis: str, medicines: list[str], procedure: str = "") -> list[dict]:
    """Flag treatments that do not belong to the claimed diagnosis."""
    diag = (diagnosis or "").strip().lower()
    given = _norm(list(medicines or []) + ([procedure] if procedure else []))
    if not diag or not given:
        return []

    findings: list[dict] = []

    # 1. Expensive treatment against a minor diagnosis — classic upcoding
    if any(d in diag for d in MINOR_DIAGNOSES):
        costly = {g for g in given if any(m in g for m in HIGH_COST_MARKERS)}
        if costly:
            findings.append({
                "code": "DIAGNOSIS_INCONSISTENCY", "severity": "HIGH",
                "message": f"High-cost treatment ({', '.join(sorted(costly))}) billed against minor "
                           f"diagnosis '{diagnosis}'",
                "evidence": f"diagnosis={diagnosis}; treatment={sorted(costly)}",
            })

    # 2. None of the billed treatments are plausible for the diagnosis
    expected = next((v for k, v in EXPECTED.items() if k in diag or diag in k), None)
    if expected:
        matched = {g for g in given if any(e in g for e in expected)}
        if not matched:
            findings.append({
                "code": "TREATMENT_MISMATCH", "severity": "MEDIUM",
                "message": f"None of the billed treatments ({', '.join(sorted(given))}) are typical "
                           f"for '{diagnosis}'",
                "evidence": f"expected any of: {sorted(expected)[:5]}",
            })
    return findings
