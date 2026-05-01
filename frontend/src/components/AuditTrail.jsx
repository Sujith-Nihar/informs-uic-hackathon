import { motion, AnimatePresence } from 'framer-motion'
import {
  ClipboardList,
  CheckCircle2,
  Pencil,
  StickyNote,
  X,
  MessageCircle,
  FileSearch,
} from 'lucide-react'

const ACTION_META = {
  approve: { icon: CheckCircle2, tone: 'sage', label: 'Plan approved' },
  edit: { icon: Pencil, tone: 'ochre', label: 'Recommendation edited' },
  note: { icon: StickyNote, tone: 'ochre', label: 'Note added' },
  dismiss_barrier: { icon: X, tone: 'ink-3', label: 'Barrier dismissed' },
  follow_up: { icon: MessageCircle, tone: 'crimson', label: 'Follow-up question' },
  analysis: { icon: FileSearch, tone: 'crimson', label: 'Assessment generated' },
}

const TONE_TEXT = {
  sage: 'text-sage',
  ochre: 'text-ochre',
  crimson: 'text-crimson',
  'ink-3': 'text-ink-3',
}

const TONE_BG = {
  sage: 'bg-sage-pale',
  ochre: 'bg-ochre-pale',
  crimson: 'bg-crimson-pale',
  'ink-3': 'bg-paper-2',
}

function fmtTime(ts) {
  if (!ts) return ''
  const d = new Date(ts.replace(' ', 'T') + (ts.endsWith('Z') ? '' : 'Z'))
  if (Number.isNaN(d.getTime())) return ts
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export default function AuditTrail({ entries }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-baseline justify-between border-b border-rule px-6 py-4">
        <div>
          <span className="eyebrow">Audit trail</span>
          <h3 className="font-display text-xl font-medium text-ink">
            Coordinator decisions
          </h3>
        </div>
        <span className="font-mono text-[12px] tracking-wider text-ink-3">
          {entries.length} {entries.length === 1 ? 'ENTRY' : 'ENTRIES'}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5">
        {entries.length === 0 ? (
          <div className="mx-auto max-w-sm pt-8 text-center">
            <ClipboardList className="mx-auto h-8 w-8 text-ink-3 opacity-40" />
            <p className="mt-3 font-display italic text-[15px] text-ink-3">
              Coordinator decisions will appear here in real time.
            </p>
          </div>
        ) : (
          <ol className="relative ml-3">
            {/* Vertical thread */}
            <span
              aria-hidden="true"
              className="absolute left-0 top-2 bottom-2 w-px bg-rule"
            />
            <AnimatePresence initial={false}>
              {entries.map((e, idx) => {
                const meta = ACTION_META[e.action_type] || ACTION_META.note
                const Icon = meta.icon
                return (
                  <motion.li
                    key={e.id}
                    initial={{ opacity: 0, x: -4 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.28, delay: Math.min(idx * 0.03, 0.18) }}
                    className="relative pl-7 pb-5"
                  >
                    {/* Dot on the thread */}
                    <span
                      className={`absolute -left-[6px] top-1 grid h-3 w-3 place-items-center rounded-full ${TONE_BG[meta.tone]}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${TONE_TEXT[meta.tone]}`}
                        style={{ backgroundColor: 'currentColor' }}
                      />
                    </span>
                    <div className="flex items-baseline gap-2">
                      <Icon className={`h-3.5 w-3.5 ${TONE_TEXT[meta.tone]}`} />
                      <span className="font-display text-[15px] font-medium text-ink">
                        {meta.label}
                      </span>
                      <span className="ml-auto font-mono text-[10px] tracking-wider text-ink-3">
                        {fmtTime(e.timestamp)}
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] text-ink-2">
                      <span className="font-medium text-ink">{e.patient_name || (e.patient_id || '').slice(0, 8)}</span>
                      {e.details?.summary && (
                        <span className="text-ink-3"> — {e.details.summary}</span>
                      )}
                    </p>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </ol>
        )}
      </div>
    </div>
  )
}
