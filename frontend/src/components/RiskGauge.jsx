import { motion } from 'framer-motion'
import CountUp from 'react-countup'

// 270° sweep gauge from 7 o'clock around the bottom to 5 o'clock.
// Geometry: center (110,110), radius 88, stroke 14.
// Start angle = 135°, end angle = 135° + 270° = 405° (i.e. 45°).
// We arrange the SVG path going counter-clockwise sweep so animation reads
// "fills from the left side upward".

const SIZE = 220
const CENTER = SIZE / 2
const RADIUS = 88
const STROKE = 14
const START_ANGLE = 135 // degrees, 7-o'clock-ish (lower-left)
const SWEEP = 270

function polar(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
}

function arcPath(cx, cy, r, startDeg, endDeg) {
  const start = polar(cx, cy, r, startDeg)
  const end = polar(cx, cy, r, endDeg)
  const largeArc = endDeg - startDeg > 180 ? 1 : 0
  return `M ${start.x.toFixed(3)} ${start.y.toFixed(3)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`
}

const TONE_COLOR = {
  crimson: 'var(--color-crimson)',
  ochre: 'var(--color-ochre)',
  sage: 'var(--color-sage)',
  neutral: 'var(--color-ink-3)',
}

export default function RiskGauge({ score, band }) {
  if (score == null) return null

  const tone = (band && band.tone) || 'neutral'
  const label = (band && band.label) || '—'
  const color = TONE_COLOR[tone] || TONE_COLOR.neutral

  const fullPath = arcPath(CENTER, CENTER, RADIUS, START_ANGLE, START_ANGLE + SWEEP)
  const target = Math.max(0, Math.min(1, score / 100))

  // Tick marks every 10 units along the gauge.
  const ticks = []
  for (let i = 0; i <= 10; i += 1) {
    const deg = START_ANGLE + (SWEEP * i) / 10
    const inner = polar(CENTER, CENTER, RADIUS - STROKE / 2 - 4, deg)
    const outer = polar(CENTER, CENTER, RADIUS + STROKE / 2 + 4, deg)
    ticks.push(
      <line
        key={i}
        x1={inner.x}
        y1={inner.y}
        x2={outer.x}
        y2={outer.y}
        stroke="var(--color-rule)"
        strokeWidth={1}
        strokeLinecap="round"
        opacity={0.7}
      />,
    )
  }

  return (
    <div className="relative inline-flex flex-col items-center">
      <div className="relative" style={{ width: SIZE, height: SIZE }}>
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          aria-hidden="true"
        >
          {/* Tick marks (subtle) */}
          <g>{ticks}</g>

          {/* Background arc */}
          <path
            d={fullPath}
            fill="none"
            stroke="var(--color-rule)"
            strokeWidth={STROKE}
            strokeLinecap="round"
          />

          {/* Progress arc — animated pathLength 0 → score/100 */}
          <motion.path
            d={fullPath}
            fill="none"
            stroke={color}
            strokeWidth={STROKE}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: target }}
            transition={{ duration: 1.4, ease: 'easeOut' }}
            style={{ pathLength: target }}
          />
        </svg>

        {/* Center label stack */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="flex items-baseline">
            <span
              className="font-display tabular-nums"
              style={{
                fontSize: '64px',
                fontWeight: 600,
                lineHeight: 1,
                color: 'var(--color-ink)',
                letterSpacing: '-0.02em',
              }}
            >
              <CountUp end={score} duration={1.4} />
            </span>
            <span
              className="font-display italic"
              style={{
                fontSize: '22px',
                color: 'var(--color-ink-3)',
                marginLeft: '4px',
                fontWeight: 400,
              }}
            >
              /100
            </span>
          </div>

          <div className="eyebrow mt-2" style={{ color: 'var(--color-ink-3)' }}>
            {label}
          </div>

          <span
            aria-hidden="true"
            className="mt-1.5 inline-block rounded-full"
            style={{
              width: 8,
              height: 8,
              background: color,
            }}
          />
        </div>
      </div>
    </div>
  )
}
