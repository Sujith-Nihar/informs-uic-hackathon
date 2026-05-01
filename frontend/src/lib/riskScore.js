// Composite risk score (0-100) derived from the analysis JSON.
// Weighted to reflect what drives ED bouncing in real coordinator practice.

const WEIGHTS = {
  edUtilization: 0.32,    // 0..40+ ED visits maps to 0..1
  chronicLoad: 0.20,      // 0..20+ chronic conditions maps to 0..1
  noActivePlan: 0.12,     // boolean
  debtToIncome: 0.18,     // 0..5 ratio maps to 0..1
  highSeverityCount: 0.18,// HIGH-severity barriers (0..6) maps to 0..1
}

function clamp01(n) { return Math.max(0, Math.min(1, n)) }

export function computeRiskScore(analysis) {
  if (!analysis) return null
  const p = analysis.patient || {}
  const barriers = analysis.barriers || []

  const ed = clamp01((p.ed_visits ?? 0) / 40)
  const conds = clamp01((p.active_condition_count ?? 0) / 20)
  const noPlan = p.has_active_careplan ? 0 : 1
  const ratio = (() => {
    if (!p.income || !p.outstanding_debt) return 0
    return clamp01((p.outstanding_debt / Math.max(1, p.income)) / 5)
  })()
  const high = clamp01(
    barriers.filter((b) => (b?.severity || '').toUpperCase() === 'HIGH').length / 6,
  )

  const composite =
    WEIGHTS.edUtilization * ed +
    WEIGHTS.chronicLoad * conds +
    WEIGHTS.noActivePlan * noPlan +
    WEIGHTS.debtToIncome * ratio +
    WEIGHTS.highSeverityCount * high

  return Math.round(composite * 100)
}

export function riskBand(score) {
  if (score == null) return { label: '—', tone: 'neutral' }
  if (score >= 75) return { label: 'CRITICAL', tone: 'crimson' }
  if (score >= 55) return { label: 'HIGH', tone: 'crimson' }
  if (score >= 35) return { label: 'ELEVATED', tone: 'ochre' }
  if (score >= 15) return { label: 'MODERATE', tone: 'ochre' }
  return { label: 'LOW', tone: 'sage' }
}

export function topRiskDrivers(analysis) {
  if (!analysis) return []
  const p = analysis.patient || {}
  const drivers = []
  if ((p.ed_visits ?? 0) >= 10) drivers.push(`${p.ed_visits} ED visits`)
  if ((p.active_condition_count ?? 0) >= 5) drivers.push(`${p.active_condition_count} chronic conditions`)
  if (!p.has_active_careplan) drivers.push('No active care plan')
  if (p.income && p.outstanding_debt && p.outstanding_debt > p.income) {
    const x = (p.outstanding_debt / p.income).toFixed(1)
    drivers.push(`${x}× debt-to-income`)
  }
  const high = (analysis.barriers || []).filter(
    (b) => (b?.severity || '').toUpperCase() === 'HIGH',
  ).length
  if (high) drivers.push(`${high} HIGH-severity barriers`)
  return drivers.slice(0, 3)
}
