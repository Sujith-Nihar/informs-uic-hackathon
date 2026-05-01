import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend } from 'recharts'

const COLORS = {
  emergency: '#dc2626',
  inpatient: '#ea580c',
  ambulatory: '#0284c7',
  wellness: '#10b981',
  urgentcare: '#d97706',
  outpatient: '#7c3aed',
}

function bucketByMonth(timeline) {
  const buckets = new Map()
  for (const enc of timeline || []) {
    if (!enc.date) continue
    const month = enc.date.slice(0, 7) // YYYY-MM
    if (!buckets.has(month)) buckets.set(month, { month })
    const row = buckets.get(month)
    const cls = enc.encounter_class || 'other'
    row[cls] = (row[cls] || 0) + 1
  }
  return Array.from(buckets.values()).sort((a, b) =>
    a.month < b.month ? -1 : 1,
  )
}

export default function Timeline({ timeline }) {
  const data = bucketByMonth(timeline)
  if (data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-slate-400">
        No encounter timeline data.
      </div>
    )
  }
  const classes = new Set()
  for (const row of data) {
    for (const k of Object.keys(row)) if (k !== 'month') classes.add(k)
  }
  return (
    <div className="h-full p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        Encounter timeline
      </h3>
      <ResponsiveContainer width="100%" height="85%">
        <BarChart data={data}>
          <XAxis dataKey="month" stroke="#94a3b8" fontSize={10} />
          <YAxis stroke="#94a3b8" fontSize={10} allowDecimals={false} />
          <Tooltip
            contentStyle={{ fontSize: 12 }}
            cursor={{ fill: 'rgba(148,163,184,0.15)' }}
          />
          <Legend wrapperStyle={{ fontSize: 10 }} />
          {Array.from(classes).map((cls) => (
            <Bar
              key={cls}
              dataKey={cls}
              stackId="encounters"
              fill={COLORS[cls] || '#64748b'}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
