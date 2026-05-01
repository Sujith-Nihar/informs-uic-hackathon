import { ClipboardList, CheckCircle2, Pencil, StickyNote, X, MessageCircle } from 'lucide-react'

const ACTION_META = {
  approve: { icon: CheckCircle2, color: 'text-emerald-600', label: 'Plan approved' },
  edit: { icon: Pencil, color: 'text-sky-600', label: 'Recommendation edited' },
  note: { icon: StickyNote, color: 'text-amber-600', label: 'Note added' },
  dismiss_barrier: { icon: X, color: 'text-slate-500', label: 'Barrier dismissed' },
  follow_up: { icon: MessageCircle, color: 'text-indigo-600', label: 'Follow-up question' },
  analysis: { icon: ClipboardList, color: 'text-slate-700', label: 'Assessment generated' },
}

function fmtTime(ts) {
  if (!ts) return ''
  const d = new Date(ts.replace(' ', 'T') + 'Z')
  if (Number.isNaN(d.getTime())) return ts
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function AuditTrail({ entries }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2">
        <ClipboardList className="h-4 w-4 text-slate-500" />
        <h3 className="text-sm font-semibold text-slate-700">Audit trail</h3>
        <span className="ml-auto text-xs text-slate-400">{entries.length} entries</span>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        {entries.length === 0 ? (
          <p className="px-1 text-xs text-slate-400">
            Coordinator actions will be logged here in real time.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {entries.map((e) => {
              const meta = ACTION_META[e.action_type] || ACTION_META.note
              const Icon = meta.icon
              return (
                <li
                  key={e.id}
                  className="flex items-start gap-2 rounded-md border border-slate-200 bg-white p-2 text-xs shadow-sm"
                >
                  <Icon className={`mt-0.5 h-3.5 w-3.5 ${meta.color}`} />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-slate-800">{meta.label}</div>
                    <div className="text-slate-500">
                      {e.patient_name || e.patient_id?.slice(0, 8)}
                    </div>
                    {e.details?.summary && (
                      <div className="mt-0.5 text-slate-600">{e.details.summary}</div>
                    )}
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      {fmtTime(e.timestamp)}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
