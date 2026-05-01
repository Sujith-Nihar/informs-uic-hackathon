import { DollarSign, Users, HeartPulse, DoorOpen, X, MessageSquare } from 'lucide-react'

const CATEGORY_META = {
  FINANCIAL: {
    label: 'Financial',
    icon: DollarSign,
    bg: 'bg-red-50',
    border: 'border-red-200',
    pill: 'bg-red-100 text-red-700',
    dot: 'text-red-500',
  },
  SOCIAL: {
    label: 'Social / SDOH',
    icon: Users,
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    pill: 'bg-amber-100 text-amber-700',
    dot: 'text-amber-500',
  },
  CLINICAL: {
    label: 'Clinical complexity',
    icon: HeartPulse,
    bg: 'bg-sky-50',
    border: 'border-sky-200',
    pill: 'bg-sky-100 text-sky-700',
    dot: 'text-sky-500',
  },
  ACCESS: {
    label: 'Access',
    icon: DoorOpen,
    bg: 'bg-orange-50',
    border: 'border-orange-200',
    pill: 'bg-orange-100 text-orange-700',
    dot: 'text-orange-500',
  },
}

const SEVERITY_RANK = { HIGH: 3, MEDIUM: 2, LOW: 1 }

function SeverityIcon({ severity }) {
  const fill =
    severity === 'HIGH' ? 'fill-red-500' : severity === 'MEDIUM' ? 'fill-amber-400' : 'fill-slate-300'
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4">
      <circle cx="8" cy="8" r="6" className={`${fill} stroke-slate-700 stroke-1`} />
    </svg>
  )
}

export default function BarrierCards({ barriers, dismissed, onDismiss, onAskFollowUp }) {
  if (!barriers || barriers.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-400">
        No barriers identified yet.
      </div>
    )
  }

  const sorted = [...barriers].sort(
    (a, b) => (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0),
  )

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Identified barriers
        </h2>
        <span className="text-xs text-slate-400">
          {barriers.length - dismissed.size} active · {dismissed.size} dismissed
        </span>
      </div>
      {sorted.map((barrier, idx) => {
        const meta = CATEGORY_META[barrier.category] || CATEGORY_META.CLINICAL
        const id = `${barrier.category}-${idx}`
        const isDismissed = dismissed.has(id)
        const Icon = meta.icon
        return (
          <div
            key={id}
            className={`relative rounded-lg border ${meta.border} ${meta.bg} p-4 shadow-sm transition ${
              isDismissed ? 'opacity-50' : ''
            }`}
          >
            <div className="flex items-start gap-3">
              <div className={`mt-0.5 grid h-8 w-8 place-items-center rounded-full bg-white ${meta.dot}`}>
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full ${meta.pill} px-2 py-0.5 text-xs font-medium`}>
                    {meta.label}
                  </span>
                  <span className="flex items-center gap-1 text-xs font-medium text-slate-700">
                    <SeverityIcon severity={barrier.severity} /> {barrier.severity}
                  </span>
                  {isDismissed && (
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-600">
                      dismissed
                    </span>
                  )}
                </div>
                <h3 className="mt-2 text-sm font-semibold text-slate-900">
                  {barrier.title}
                </h3>
                <p className="mt-1 text-sm text-slate-700">{barrier.evidence}</p>
                {barrier.recommended_intervention && (
                  <p className="mt-2 text-sm">
                    <span className="font-medium text-slate-700">Suggested: </span>
                    <span className="text-slate-600">{barrier.recommended_intervention}</span>
                  </p>
                )}
                {barrier.coordinator_question && (
                  <div className="mt-2 flex items-start gap-2 rounded-md border border-dashed border-slate-300 bg-white/70 p-2 text-xs text-slate-600">
                    <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <div className="flex-1">{barrier.coordinator_question}</div>
                    <button
                      type="button"
                      onClick={() => onAskFollowUp?.(barrier.coordinator_question)}
                      className="shrink-0 rounded bg-slate-900 px-2 py-0.5 text-xs text-white hover:bg-slate-700"
                    >
                      Ask
                    </button>
                  </div>
                )}
              </div>
              {!isDismissed && (
                <button
                  type="button"
                  title="Dismiss / mark not applicable"
                  onClick={() => onDismiss?.(id, barrier)}
                  className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
