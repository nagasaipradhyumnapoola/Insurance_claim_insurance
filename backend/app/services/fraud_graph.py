"""Fraud-ring detection over an entity graph.

Per-claim rules catch a bad claim; they cannot see a bad *network*. This module links
every claim to its patient, doctor, hospital and invoice, then looks for structures that
only appear across claims: a doctor signing an implausible volume, one invoice shared by
several claims, a hospital with a cluster of high-risk submissions, or a patient filing
repeatedly. Kept separate so a graph database or ML model can replace it later.
"""
import networkx as nx
from sqlalchemy.orm import Session

from .. import models

DOCTOR_CLAIM_THRESHOLD = 5
PATIENT_CLAIM_THRESHOLD = 4
HOSPITAL_HIGHRISK_THRESHOLD = 3
HIGH_RISK_SCORE = 60


def build_graph(db: Session) -> nx.Graph:
    g = nx.Graph()
    for claim in db.query(models.Claim).all():
        node = f"claim:{claim.id}"
        g.add_node(node, type="claim", fraud_score=claim.fraud_score, amount=claim.claimed_amount)
        for key, prefix in ((claim.patient_abha, "patient"), (claim.doctor_license, "doctor"),
                            (claim.hospital_name, "hospital"), (claim.invoice_hash, "invoice")):
            if key:
                g.add_node(f"{prefix}:{key}", type=prefix, label=key)
                g.add_edge(f"{prefix}:{key}", node)
    return g


def detect_rings(db: Session) -> list[dict]:
    g = build_graph(db)
    findings: list[dict] = []

    for node, data in g.nodes(data=True):
        kind = data.get("type")
        neighbours = list(g.neighbors(node))

        if kind == "doctor" and len(neighbours) > DOCTOR_CLAIM_THRESHOLD:
            findings.append({"code": "DOCTOR_RING", "severity": "HIGH", "entity": node,
                             "message": f"Doctor {data.get('label')} is linked to {len(neighbours)} claims "
                                        f"(review threshold {DOCTOR_CLAIM_THRESHOLD})"})

        elif kind == "invoice" and len(neighbours) > 1:
            ids = sorted(int(n.split(":")[1]) for n in neighbours)
            findings.append({"code": "INVOICE_RING", "severity": "HIGH", "entity": node,
                             "message": f"Invoice {data.get('label')} is shared by claims {ids}"})

        elif kind == "patient" and len(neighbours) > PATIENT_CLAIM_THRESHOLD:
            findings.append({"code": "PATIENT_FREQUENCY", "severity": "MEDIUM", "entity": node,
                             "message": f"Patient has {len(neighbours)} claims on file"})

        elif kind == "hospital":
            high = [n for n in neighbours if g.nodes[n].get("fraud_score", 0) >= HIGH_RISK_SCORE]
            if len(high) >= HOSPITAL_HIGHRISK_THRESHOLD:
                findings.append({"code": "HOSPITAL_CLUSTER", "severity": "MEDIUM", "entity": node,
                                 "message": f"{len(high)} high-risk claims originate from "
                                            f"{data.get('label')}"})
    return findings


def graph_export(db: Session) -> dict:
    """Nodes/edges payload for the network view in the reviewer dashboard."""
    g = build_graph(db)
    return {
        "nodes": [{"id": n, "type": d.get("type"), "label": d.get("label", n.split(":")[1]),
                   "fraud_score": d.get("fraud_score", 0)} for n, d in g.nodes(data=True)],
        "edges": [{"source": a, "target": b} for a, b in g.edges()],
        "rings": detect_rings(db),
    }


def graph_stats(db: Session) -> dict:
    g = build_graph(db)
    return {"nodes": g.number_of_nodes(), "edges": g.number_of_edges(), "rings": detect_rings(db)}
