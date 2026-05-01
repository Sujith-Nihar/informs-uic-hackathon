import { motion } from 'framer-motion'
import CountUp from 'react-countup'
import { AlertTriangle } from 'lucide-react'
import { computeRiskScore, riskBand, topRiskDrivers } from '../lib/riskScore'
import RiskGauge from './RiskGauge'

function fmtMoney(n) {
  if (n == null) return '—'
  if (Math.abs(n) >= 1000) return `$${Math.round(n / 1000).toLocaleString()}K`
  return `$${Math.round(n).toLocaleString()}`
}

function todayLabel() {
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ]
  const d = new Date()
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
}

function toneVar(tone) {
  switch (tone) {
    case 'crimson': return 'var(--color-crimson)'
    case 'ochre': return 'var(--color-ochre)'
    case 'sage': return 'var(--color-sage)'
    default: return 'var(--color-ink-3)'
  }
}

const fadeUp = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: 'easeOut' } },
}

const stripContainer = {
  hidden: {},
  show: {
    transition: { delayChildren: 0.2, staggerChildren: 0.08 },
  },
}

function VitalTile({ label, value, mono = true, color, prefix, suffix, isText, first }) {
  return (
    <motion.div
      variants={fadeUp}
      className={`flex min-w-0 flex-col px-5 ${first ? '' : 'border-l border-rule'}`}
    >
      <span className="eyebrow whitespace-nowrap">{label}</span>
      <span
        className={`mt-1 ${mono ? 'font-mono tabular-nums' : 'font-sans'}`}
        style={{
          fontSize: '32px',
          fontWeight: 600,
          lineHeight: 1.05,
          color: color || 'var(--color-ink)',
          letterSpacing: '-0.01em',
        }}
      >
        {isText || value == null || typeof value !== 'number' ? (
          value ?? '—'
        ) : (
          <>
            {prefix}
            <CountUp end={value} duration={1.2} separator="," />
            {suffix}
          </>
        )}
      </span>
    </motion.div>
  )
}

export default function PatientHero({ analysis }) {
  if (!analysis || !analysis.patient) return null

  const p = analysis.patient
  const score = computeRiskScore(analysis)
  const band = riskBand(score)
  const drivers = topRiskDrivers(analysis)

  const idShort = (p.id ? String(p.id).slice(0, 8) : '????????').toUpperCase()
  const subtitleParts = [
    p.gender,
    p.age != null ? `Age ${p.age}` : null,
    [p.city, p.state].filter(Boolean).join(', ') || null,
  ].filter(Boolean)

  const edRed = (p.ed_visits ?? 0) >= 10
  const condRed = (p.active_condition_count ?? 0) >= 5
  const debt = p.outstanding_debt
  const debtRed = (debt ?? 0) > 50000
  const hasPlan = !!p.has_active_careplan

  // ED visits & chronic conditions: numeric tile data.
  // Outstanding & income: pre-formatted text (we don't run countup on string).
  // CARE PLAN: text only.

  return (
    <motion.section
      className="paper relative rounded-lg"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      style={{ padding: '2rem 2.5rem' }}
    >
      {/* Top meta row */}
      <div className="flex items-center justify-between">
        <span className="eyebrow">
          CASE FILE — <span className="font-mono">{todayLabel()}</span>
        </span>
        <span className="font-mono text-xs" style={{ color: 'var(--color-ink-3)' }}>
          #PT-{idShort}
        </span>
      </div>

      {/* Crimson hairline */}
      <div
        className="mt-2"
        style={{
          height: '1px',
          background: 'var(--color-crimson)',
          width: '100%',
        }}
      />

      {/* Body grid 60/40 */}
      <div className="mt-7 grid gap-10" style={{ gridTemplateColumns: '6fr 4fr' }}>
        {/* LEFT */}
        <div className="min-w-0">
          <h1
            className="font-display"
            style={{
              fontSize: 'clamp(2.4rem, 5vw, 3.8rem)',
              fontWeight: 500,
              lineHeight: 1.02,
              color: 'var(--color-ink)',
              letterSpacing: '-0.02em',
              margin: 0,
            }}
          >
            <span className="swash">{p.name || 'Unknown patient'}</span>
          </h1>

          {subtitleParts.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: 'easeOut', delay: 0.5 }}
              className="font-display italic"
              style={{
                fontSize: '18px',
                color: 'var(--color-ink-2)',
                marginTop: '1.1rem',
              }}
            >
              {subtitleParts.join(' · ')}
            </motion.div>
          )}

          {/* Hairline */}
          <div
            className="my-6"
            style={{
              height: '1px',
              background: 'var(--color-ink-3)',
              opacity: 0.35,
              width: '100%',
            }}
          />

          {/* Vitals strip */}
          <motion.div
            className="flex flex-wrap items-stretch -mx-5"
            variants={stripContainer}
            initial="hidden"
            animate="show"
          >
            <VitalTile
              first
              label="ED VISITS"
              value={p.ed_visits ?? 0}
              color={edRed ? 'var(--color-crimson)' : 'var(--color-ink)'}
            />
            <VitalTile
              label="CHRONIC COND"
              value={p.active_condition_count ?? 0}
              color={condRed ? 'var(--color-crimson)' : 'var(--color-ink)'}
            />
            <VitalTile
              label="OUTSTANDING"
              value={fmtMoney(debt)}
              isText
              color={debtRed ? 'var(--color-crimson)' : 'var(--color-ink)'}
            />
            <VitalTile
              label="INCOME"
              value={fmtMoney(p.income)}
              isText
              color="var(--color-ink)"
            />
            <VitalTile
              label="CARE PLAN"
              value={hasPlan ? 'ACTIVE' : 'NONE'}
              isText
              color={hasPlan ? 'var(--color-sage)' : 'var(--color-crimson)'}
            />
          </motion.div>

          {/* Drivers line */}
          {drivers.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: 'easeOut', delay: 0.5 }}
              className="mt-6 flex items-center gap-2 font-display italic"
              style={{
                color: 'var(--color-ink-2)',
                fontSize: '15px',
              }}
            >
              <AlertTriangle
                className="h-4 w-4 shrink-0"
                style={{ color: 'var(--color-crimson)' }}
                strokeWidth={1.8}
              />
              <span>Driven by {drivers.join(' · ')}</span>
            </motion.div>
          )}
        </div>

        {/* RIGHT */}
        <div className="flex flex-col items-center justify-center">
          <span className="eyebrow mb-3">RISK SCORE</span>
          <RiskGauge score={score} band={band} />
          <div
            className="stamp mt-5"
            style={{
              color: toneVar(band.tone),
              fontFamily: 'var(--font-display)',
              letterSpacing: '0.22em',
              transform: 'rotate(-2deg)',
            }}
          >
            {band.label}
          </div>
        </div>
      </div>
    </motion.section>
  )
}
