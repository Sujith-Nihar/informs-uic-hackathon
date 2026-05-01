import { User, MapPin, DollarSign, Activity, Pill, AlertCircle } from 'lucide-react'

function fmtMoney(n) {
  if (n == null) return '—'
  if (typeof n === 'string') return n
  if (Math.abs(n) >= 1000) return `$${Math.round(n / 1000).toLocaleString()}K`
  return `$${Math.round(n).toLocaleString()}`
}

export default function PatientProfile({ patient }) {
  if (!patient) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-sm text-slate-400">
        No patient selected.
      </div>
    )
  }

  const stats = [
    {
      icon: AlertCircle,
      label: 'ED visits',
      value: patient.ed_visits ?? '—',
      color: 'text-red-600',
    },
    {
      icon: Activity,
      label: 'Inpatient',
      value: patient.inpatient_visits ?? '—',
      color: 'text-orange-600',
    },
    {
      icon: DollarSign,
      label: 'ED+IP cost',
      value: fmtMoney(patient.ed_inpatient_total_cost),
      color: 'text-emerald-700',
    },
    {
      icon: Pill,
      label: 'Active meds',
      value: patient.active_medication_count ?? '—',
      color: 'text-indigo-600',
    },
  ]

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-5">
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 place-items-center rounded-full bg-sky-700 text-white">
          <User className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-base font-semibold text-slate-900">
            {patient.name || 'Unknown'}
          </div>
          <div className="text-xs text-slate-500">
            {patient.gender ? `${patient.gender} · ` : ''}
            {patient.age != null ? `Age ${patient.age}` : ''}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm"
          >
            <div className={`flex items-center gap-1 text-xs ${s.color}`}>
              <s.icon className="h-3.5 w-3.5" />
              {s.label}
            </div>
            <div className="mt-1 text-lg font-semibold text-slate-900">{s.value}</div>
          </div>
        ))}
      </div>

      <DetailRow label="Race / Ethnicity">
        {[patient.race, patient.ethnicity].filter(Boolean).join(' · ') || '—'}
      </DetailRow>
      <DetailRow label="Address" icon={MapPin}>
        {patient.address || '—'}
      </DetailRow>
      <DetailRow label="Annual income">{fmtMoney(patient.income)}</DetailRow>
      <DetailRow label="Outstanding debt">
        {fmtMoney(patient.outstanding_debt)}
      </DetailRow>
      <DetailRow label="Active conditions">
        {patient.active_condition_count ?? '—'}
      </DetailRow>
      <DetailRow label="Active care plan">
        {patient.has_active_careplan ? (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
            Yes
          </span>
        ) : (
          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
            None
          </span>
        )}
      </DetailRow>
    </div>
  )
}

function DetailRow({ label, children, icon: Icon }) {
  return (
    <div className="border-t border-slate-100 pt-3">
      <div className="flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-slate-500">
        {Icon && <Icon className="h-3 w-3" />}
        {label}
      </div>
      <div className="mt-1 text-sm text-slate-800">{children}</div>
    </div>
  )
}
