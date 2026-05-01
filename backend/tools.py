"""Tool definitions and executors for the Care Barrier Agent.

Each tool wraps a SQL query (or set of queries) against the hackathon's
read-only patient-data API. Names map 1:1 with the hackathon spec.

Critical SQL gotchas baked into these queries:
  - patient name search uses LOWER(...) LIKE '%...%' (names have numeric suffixes)
  - claims_transactions joins on PATIENTID, every other table uses PATIENT
  - STOP IS NULL means "currently active"
"""
from __future__ import annotations

from typing import Any

import httpx

from data_api import query


# ---------------------------------------------------------------------------
# Anthropic tool schemas (passed verbatim to the API)
# ---------------------------------------------------------------------------

def _tool(name: str, description: str, parameters: dict[str, Any]) -> dict[str, Any]:
    """OpenAI-style tool spec used by the Groq SDK."""
    return {
        "type": "function",
        "function": {
            "name": name,
            "description": description,
            "parameters": parameters,
        },
    }


_PID_PARAMS = {
    "type": "object",
    "properties": {"patient_id": {"type": "string"}},
    "required": ["patient_id"],
}

TOOL_DEFINITIONS: list[dict[str, Any]] = [
    _tool(
        "find_patient",
        "Find patient by name (LIKE match - names have numeric suffixes).",
        {
            "type": "object",
            "properties": {"name": {"type": "string"}},
            "required": ["name"],
        },
    ),
    _tool(
        "pull_clinical_profile",
        "Active conditions, medications, and care plans.",
        _PID_PARAMS,
    ),
    _tool(
        "pull_sdoh_profile",
        "Social determinants: SDOH conditions, PRAPARE observations, demographics.",
        _PID_PARAMS,
    ),
    _tool(
        "pull_financial_barriers",
        "Outstanding debt, claims totals, income vs healthcare expenses.",
        _PID_PARAMS,
    ),
    _tool(
        "check_care_gaps",
        "Active care plan presence, recent procedures, encounter class mix.",
        _PID_PARAMS,
    ),
    _tool(
        "get_encounter_timeline",
        "Last 50 encounters with class, date, cost, reason.",
        _PID_PARAMS,
    ),
]


# ---------------------------------------------------------------------------
# Tool implementations
# ---------------------------------------------------------------------------


def _sanitize(value: str) -> str:
    """Defensive: strip single quotes to keep the SQL well-formed.

    The hackathon API only accepts SELECT statements, so the blast radius is
    limited, but quoting still matters for query correctness.
    """
    return value.replace("'", "''")


async def find_patient(name: str, *, client: httpx.AsyncClient) -> dict[str, Any]:
    """Search by name. Splits on whitespace and ORs each part across first|last
    so 'Lindsay Brekke' matches both 'Lindsay928 ...' and '... Brekke496'.
    """
    parts = [p.strip() for p in name.lower().split() if p.strip()]
    if not parts:
        return {"matches": [], "count": 0}
    clauses = []
    for p in parts:
        ps = _sanitize(p)
        clauses.append(f"LOWER(first) LIKE '%{ps}%'")
        clauses.append(f"LOWER(last) LIKE '%{ps}%'")
    where = " OR ".join(clauses)
    sql = (
        "SELECT id, first, last, age, gender, race, ethnicity, "
        "city, state, zip, income, ed_visits, inpatient_visits, "
        "ed_inpatient_total_cost, total_cost, chronic_condition_count, "
        "has_active_careplan "
        f"FROM patient_summary WHERE {where} LIMIT 10"
    )
    rows = await query(sql, client=client)
    return {"matches": rows, "count": len(rows)}


async def pull_clinical_profile(
    patient_id: str, *, client: httpx.AsyncClient
) -> dict[str, Any]:
    pid = _sanitize(patient_id)
    conds_sql = (
        "SELECT DESCRIPTION, START FROM conditions "
        f"WHERE PATIENT = '{pid}' AND STOP IS NULL ORDER BY START LIMIT 15"
    )
    meds_sql = (
        "SELECT DESCRIPTION, START FROM medications "
        f"WHERE PATIENT = '{pid}' AND STOP IS NULL LIMIT 15"
    )
    plans_sql = (
        "SELECT DESCRIPTION FROM careplans "
        f"WHERE PATIENT = '{pid}' AND STOP IS NULL LIMIT 5"
    )
    cnt_conds = await query(
        f"SELECT COUNT(*) c FROM conditions WHERE PATIENT='{pid}' AND STOP IS NULL",
        client=client,
    )
    cnt_meds = await query(
        f"SELECT COUNT(*) c FROM medications WHERE PATIENT='{pid}' AND STOP IS NULL",
        client=client,
    )
    cnt_plans = await query(
        f"SELECT COUNT(*) c FROM careplans WHERE PATIENT='{pid}' AND STOP IS NULL",
        client=client,
    )
    conditions = await query(conds_sql, client=client)
    medications = await query(meds_sql, client=client)
    careplans = await query(plans_sql, client=client)
    return {
        "active_conditions": [{"d": r["DESCRIPTION"], "start": r["START"]} for r in conditions],
        "active_medications": [{"d": r["DESCRIPTION"], "start": r["START"]} for r in medications],
        "active_careplans": [r["DESCRIPTION"] for r in careplans],
        "active_condition_count": (cnt_conds[0]["c"] if cnt_conds else 0),
        "active_medication_count": (cnt_meds[0]["c"] if cnt_meds else 0),
        "active_careplan_count": (cnt_plans[0]["c"] if cnt_plans else 0),
    }


async def pull_sdoh_profile(
    patient_id: str, *, client: httpx.AsyncClient
) -> dict[str, Any]:
    pid = _sanitize(patient_id)
    sdoh_conds_sql = (
        "SELECT DESCRIPTION FROM conditions "
        f"WHERE PATIENT = '{pid}' AND ("
        "DESCRIPTION LIKE '%Social%' OR DESCRIPTION LIKE '%Housing%' "
        "OR DESCRIPTION LIKE '%Employ%' OR DESCRIPTION LIKE '%Transport%' "
        "OR DESCRIPTION LIKE '%Education%' OR DESCRIPTION LIKE '%Food%' "
        "OR DESCRIPTION LIKE '%stress%' OR DESCRIPTION LIKE '%isolation%' "
        "OR DESCRIPTION LIKE '%abuse%' OR DESCRIPTION LIKE '%drug%' "
        "OR DESCRIPTION LIKE '%opioid%') LIMIT 15"
    )
    prapare_sql = (
        "SELECT DESCRIPTION, VALUE FROM observations "
        f"WHERE PATIENT = '{pid}' AND ("
        "DESCRIPTION LIKE '%PRAPARE%' OR DESCRIPTION LIKE '%housing%' "
        "OR DESCRIPTION LIKE '%food%' OR DESCRIPTION LIKE '%transport%' "
        "OR DESCRIPTION LIKE '%stress%' OR DESCRIPTION LIKE '%safety%' "
        "OR DESCRIPTION LIKE '%social%') ORDER BY DATE DESC LIMIT 12"
    )
    demo_sql = (
        "SELECT RACE, ETHNICITY, GENDER, BIRTHDATE, INCOME, "
        "HEALTHCARE_EXPENSES, ADDRESS, CITY, STATE, ZIP "
        f"FROM patients WHERE Id = '{pid}'"
    )
    sdoh_conditions = await query(sdoh_conds_sql, client=client)
    prapare_observations = await query(prapare_sql, client=client)
    demo_rows = await query(demo_sql, client=client)
    demo = demo_rows[0] if demo_rows else {}
    return {
        "sdoh_conditions": [r["DESCRIPTION"] for r in sdoh_conditions],
        "prapare": [{"d": r["DESCRIPTION"], "v": r.get("VALUE")} for r in prapare_observations],
        "demographics": demo,
    }


async def pull_financial_barriers(
    patient_id: str, *, client: httpx.AsyncClient
) -> dict[str, Any]:
    pid = _sanitize(patient_id)
    totals_sql = (
        "SELECT SUM(OUTSTANDING) as total_outstanding, "
        "SUM(AMOUNT) as total_charges, SUM(PAYMENTS) as total_payments, "
        "COUNT(*) as claim_count FROM claims_transactions "
        f"WHERE PATIENTID = '{pid}'"
    )
    top_outstanding_sql = (
        "SELECT OUTSTANDING, FROMDATE FROM claims_transactions "
        f"WHERE PATIENTID = '{pid}' AND OUTSTANDING > 0 "
        "ORDER BY OUTSTANDING DESC LIMIT 5"
    )
    income_sql = (
        "SELECT INCOME, HEALTHCARE_EXPENSES, HEALTHCARE_COVERAGE "
        f"FROM patients WHERE Id = '{pid}'"
    )
    totals = await query(totals_sql, client=client)
    top_outstanding = await query(top_outstanding_sql, client=client)
    income_rows = await query(income_sql, client=client)
    return {
        "totals": totals[0] if totals else {},
        "top_outstanding_claims": top_outstanding,
        "patient_finances": income_rows[0] if income_rows else {},
    }


async def check_care_gaps(
    patient_id: str, *, client: httpx.AsyncClient
) -> dict[str, Any]:
    pid = _sanitize(patient_id)
    plan_sql = (
        "SELECT COUNT(*) as active_plans FROM careplans "
        f"WHERE PATIENT = '{pid}' AND STOP IS NULL"
    )
    procedures_sql = (
        "SELECT DESCRIPTION, DATE FROM procedures "
        f"WHERE PATIENT = '{pid}' ORDER BY DATE DESC LIMIT 8"
    )
    encounter_mix_sql = (
        "SELECT ENCOUNTERCLASS, COUNT(*) as visit_count, MAX(START) as last_visit "
        f"FROM encounters WHERE PATIENT = '{pid}' GROUP BY ENCOUNTERCLASS"
    )
    plan_rows = await query(plan_sql, client=client)
    procedures = await query(procedures_sql, client=client)
    encounter_mix = await query(encounter_mix_sql, client=client)

    by_class = {row["ENCOUNTERCLASS"]: row for row in encounter_mix}
    ed = by_class.get("emergency", {}).get("visit_count", 0) or 0
    urgent = by_class.get("urgentcare", {}).get("visit_count", 0) or 0
    ambulatory = by_class.get("ambulatory", {}).get("visit_count", 0) or 0
    wellness = by_class.get("wellness", {}).get("visit_count", 0) or 0
    high_acuity = ed + urgent
    preventive = ambulatory + wellness
    ratio = (high_acuity / preventive) if preventive else None

    active_plans = plan_rows[0]["active_plans"] if plan_rows else 0
    return {
        "active_careplan_count": active_plans,
        "has_active_careplan": bool(active_plans),
        "recent_procedures": procedures,
        "encounter_mix": encounter_mix,
        "ed_plus_urgentcare_visits": high_acuity,
        "ambulatory_plus_wellness_visits": preventive,
        "high_acuity_to_preventive_ratio": ratio,
        "appears_ed_dominant": bool(ratio and ratio > 1.0),
    }


async def get_encounter_timeline(
    patient_id: str, *, client: httpx.AsyncClient
) -> dict[str, Any]:
    pid = _sanitize(patient_id)
    sql = (
        "SELECT ENCOUNTERCLASS, START, TOTAL_CLAIM_COST, REASONDESCRIPTION "
        f"FROM encounters WHERE PATIENT = '{pid}' ORDER BY START DESC LIMIT 25"
    )
    rows = await query(sql, client=client)
    encounters = [
        {
            "cls": r.get("ENCOUNTERCLASS"),
            "date": (r.get("START") or "")[:10],
            "cost": r.get("TOTAL_CLAIM_COST"),
            "reason": r.get("REASONDESCRIPTION"),
        }
        for r in rows
    ]
    return {"encounters": encounters, "count": len(encounters)}


TOOL_EXECUTORS = {
    "find_patient": find_patient,
    "pull_clinical_profile": pull_clinical_profile,
    "pull_sdoh_profile": pull_sdoh_profile,
    "pull_financial_barriers": pull_financial_barriers,
    "check_care_gaps": check_care_gaps,
    "get_encounter_timeline": get_encounter_timeline,
}


async def execute_tool(
    name: str, tool_input: dict[str, Any], *, client: httpx.AsyncClient
) -> dict[str, Any]:
    fn = TOOL_EXECUTORS.get(name)
    if fn is None:
        return {"error": f"unknown tool: {name}"}
    try:
        return await fn(**tool_input, client=client)
    except Exception as exc:  # noqa: BLE001 - surface to model
        return {"error": f"{type(exc).__name__}: {exc}"}
