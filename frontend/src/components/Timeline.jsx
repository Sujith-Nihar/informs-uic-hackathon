import { useMemo } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts'

const CLASS_COLORS = {
  emergency: 'var(--color-crimson)',
  inpatient: 'var(--color-cat-access)',
  ambulatory: 'var(--color-cat-clinical)',
  wellness: 'var(--color-sage)',
  urgentcare: 'var(--color-ochre)',
  outpatient: 'var(--color-ink-3)',
}

const CLASS_LABELS = {
  emergency: 'Emergency',
  inpatient: 'Inpatient',
  ambulatory: 'Ambulatory',
  wellness: 'Wellness',
  urgentcare: 'Urgent care',
  outpatient: 'Outpatient',
}

function bucketByMonth(timeline) {
  const buckets = new Map()
  for (const enc of timeline || []) {
    if (!enc.date) continue
    const month = enc.date.slice(0, 7)
    if (!buckets.has(month)) buckets.set(month, { month })
    const row = buckets.get(month)
    const cls = enc.encounter_class || 'other'
    row[cls] = (row[cls] || 0) + 1
  }
  return Array.from(buckets.values()).sort((a, b) => (a.month < b.month ? -1 : 1))
}

function deriveStats(timeline) {
  if (!timeline || timeline.length === 0) return null
  const counts = { emergency: 0, inpatient: 0, ambulatory: 0, wellness: 0, urgentcare: 0 }
  let lastWellness = null
  let firstDate = null
  let lastDate = null
  for (const enc of timeline) {
    const cls = enc.encounter_class
    if (cls in counts) counts[cls] += 1
    if (cls === 'wellness' && enc.date) {
      if (!lastWellness || enc.date > lastWellness) lastWellness = enc.date
    }
    if (enc.date) {
      if (!firstDate || enc.date < firstDate) firstDate = enc.date
      if (!lastDate || enc.date > lastDate) lastDate = enc.date
    }
  }
  // Months since last wellness, vs latest encounter
  let wellnessGap = null
  if (lastWellness && lastDate) {
    const a = new Date(lastWellness)
    const b = new Date(lastDate)
    if (!Number.isNaN(a.getTime()) && !Number.isNaN(b.getTime())) {
      wellnessGap = Math.max(
        0,
        (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()),
      )
    }
  } else if (!lastWellness && counts.wellness === 0) {
    wellnessGap = -1 // never had a wellness visit
  }
  return { counts, wellnessGap, firstDate, lastDate }
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="paper rounded-md p-3 text-[12px] shadow-md">
      <div className="font-mono text-ink-3 tracking-wider mb-1">{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: p.fill }}
          />
          <span className="text-ink-2">{CLASS_LABELS[p.dataKey] || p.dataKey}</span>
          <span className="ml-auto font-mono text-ink">{p.value}</span>
        </div>
      ))}
    </div>
  )
}

export default function Timeline({ timeline }) {
  const data = useMemo(() => bucketByMonth(timeline), [timeline])
  const stats = useMemo(() => deriveStats(timeline), [timeline])

  if (data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="font-display italic text-[15px] text-ink-3">
          No encounter timeline data yet.
        </p>
      </div>
    )
  }

  const classes = new Set()
  for (const row of data) {
    for (const k of Object.keys(row)) if (k !== 'month') classes.add(k)
  }

  return (
    <div className="flex h-full flex-col gap-4 px-6 py-6">
      <div className="flex flex-col gap-1">
        <span className="eyebrow">Encounter timeline</span>
        <h2 className="font-display text-2xl font-medium text-ink">
          The pattern of care
        </h2>
        {stats && (
          <p className="font-display italic text-[15px] text-ink-2">
            {stats.counts.emergency} emergency · {stats.counts.inpatient} inpatient ·{' '}
            {stats.counts.ambulatory} ambulatory · {stats.counts.wellness} wellness
            {stats.wellnessGap === -1 && (
              <span className="text-crimson"> — no wellness visits on record</span>
            )}
            {typeof stats.wellnessGap === 'number' && stats.wellnessGap > 6 && (
              <span className="text-crimson">
                {' '}— {stats.wellnessGap}-month gap since last wellness visit
              </span>
            )}
          </p>
        )}
      </div>
      <div className="paper flex-1 rounded-lg p-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 12, left: -8, bottom: 8 }}>
            <CartesianGrid stroke="var(--color-rule)" strokeDasharray="2 4" vertical={false} />
            <XAxis
              dataKey="month"
              stroke="var(--color-ink-3)"
              fontSize={11}
              tick={{ fontFamily: 'var(--font-mono)' }}
              axisLine={{ stroke: 'var(--color-rule)' }}
              tickLine={false}
            />
            <YAxis
              stroke="var(--color-ink-3)"
              fontSize={11}
              tick={{ fontFamily: 'var(--font-mono)' }}
              axisLine={{ stroke: 'var(--color-rule)' }}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--color-paper-2)' }} />
            <Legend
              wrapperStyle={{
                fontSize: 11,
                fontFamily: 'var(--font-sans)',
                color: 'var(--color-ink-3)',
                paddingTop: 6,
              }}
              iconType="circle"
              iconSize={8}
              formatter={(value) => CLASS_LABELS[value] || value}
            />
            {Array.from(classes).map((cls) => (
              <Bar
                key={cls}
                dataKey={cls}
                stackId="encounters"
                fill={CLASS_COLORS[cls] || 'var(--color-ink-3)'}
                radius={[1, 1, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
