import { DollarSign, Users, HeartPulse, DoorOpen, X, MessageSquare } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

const CATEGORY_META = {
  FINANCIAL: { icon: DollarSign, barColor: 'var(--color-crimson)' },
  SOCIAL: { icon: Users, barColor: 'var(--color-ochre)' },
  CLINICAL: { icon: HeartPulse, barColor: 'var(--color-cat-clinical)' },
  ACCESS: { icon: DoorOpen, barColor: 'var(--color-cat-access)' },
}

const SEVERITY_RANK = { HIGH: 3, MEDIUM: 2, LOW: 1 }

const SEVERITY_COLOR = {
  HIGH: 'var(--color-crimson)',
  MEDIUM: 'var(--color-ochre)',
  LOW: 'var(--color-sage)',
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

function EmptyState() {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
      <span className="mx-auto block w-12 border-t border-rule" />
      <p
        className="mx-auto mt-3 mb-3 font-display italic text-ink-3"
        style={{ fontSize: '18px' }}
      >
        No barriers identified.
      </p>
      <span className="mx-auto block w-12 border-t border-rule" />
    </div>
  )
}

export default function BarrierCards({ barriers, dismissed, onDismiss, onAskFollowUp }) {
  if (!barriers || barriers.length === 0) {
    return <EmptyState />
  }

  const sorted = [...barriers].sort(
    (a, b) => (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0),
  )

  const total = sorted.length
  const active = sorted.reduce((acc, _b, idx) => {
    const id = `${sorted[idx].category}-${idx}`
    return acc + (dismissed.has(id) ? 0 : 1)
  }, 0)

  return (
    <div className="flex h-full flex-col overflow-y-auto p-5">
      {/* Header */}
      <div className="flex items-baseline justify-between pb-4">
        <div className="flex items-baseline gap-3">
          <span className="eyebrow">Identified Barriers</span>
          <span className="font-mono text-sm text-ink-2 tabular-nums">
            {pad2(active)}/{pad2(total)}
          </span>
        </div>
        <span className="font-display italic text-ink-3" style={{ fontSize: '13px' }}>
          sorted by severity
        </span>
      </div>

      {/* Cards */}
      <div className="flex flex-col gap-4">
        <AnimatePresence initial={false}>
          {sorted.map((barrier, idx) => {
            const meta = CATEGORY_META[barrier.category] || CATEGORY_META.CLINICAL
            const id = `${barrier.category}-${idx}`
            const isDismissed = dismissed.has(id)
            const Icon = meta.icon
            const severityColor = SEVERITY_COLOR[barrier.severity] || 'var(--color-ink-3)'

            return (
              <motion.article
                key={id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{
                  opacity: isDismissed ? 0.4 : 1,
                  y: 0,
                  scale: isDismissed ? 0.98 : 1,
                }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{
                  duration: 0.5,
                  ease: 'easeOut',
                  delay: idx * 0.1,
                }}
                className={`paper accent-bar relative overflow-hidden rounded-lg p-5 pl-6 ${
                  isDismissed ? 'opacity-50 grayscale' : ''
                }`}
                style={{ '--bar-color': meta.barColor }}
              >
                {/* Watermark icon */}
                <Icon
                  className="pointer-events-none absolute"
                  size={140}
                  strokeWidth={1.2}
                  style={{
                    right: '-12px',
                    bottom: '-18px',
                    color: meta.barColor,
                    opacity: 0.06,
                  }}
                />

                {/* Dismiss button */}
                <button
                  type="button"
                  title="Dismiss / mark not applicable"
                  onClick={() => onDismiss?.(id, barrier)}
                  className="absolute right-0 top-0 mr-3 mt-3 rounded p-1 text-ink-3 hover:bg-crimson-pale hover:text-crimson"
                >
                  <X className="h-4 w-4" />
                </button>

                {/* Top row: eyebrow + severity stamp */}
                <div className="relative flex items-start justify-between gap-4 pr-8">
                  <span className="eyebrow">
                    {barrier.category} — Barrier {pad2(idx + 1)}
                  </span>
                  {isDismissed ? (
                    <span className="stamp shrink-0" style={{ color: 'var(--color-ink-3)' }}>
                      Dismissed
                    </span>
                  ) : (
                    <span
                      className={`stamp shrink-0 ${barrier.severity === 'HIGH' ? 'pulse-high' : ''}`}
                      style={{ color: severityColor }}
                    >
                      {barrier.severity}
                    </span>
                  )}
                </div>

                {/* Title */}
                <h3
                  className="relative mt-4 font-display text-ink line-clamp-2"
                  style={{ fontSize: '22px', fontWeight: 600, lineHeight: 1.2 }}
                >
                  {barrier.title}
                </h3>

                {/* Evidence as a quote block */}
                {barrier.evidence && (
                  <div className="relative mt-4">
                    <span className="eyebrow">Evidence</span>
                    <blockquote
                      className="mt-1.5 border-l-2 border-crimson pl-3 font-display italic text-ink-2"
                      style={{ borderLeftWidth: '2px', fontSize: '16px', lineHeight: 1.45 }}
                    >
                      {barrier.evidence}
                    </blockquote>
                  </div>
                )}

                {/* Recommended intervention */}
                {barrier.recommended_intervention && (
                  <div className="relative mt-4">
                    <span className="eyebrow">Intervention</span>
                    <p
                      className="mt-1.5 font-sans text-ink-2"
                      style={{ fontSize: '14px', lineHeight: 1.5 }}
                    >
                      {barrier.recommended_intervention}
                    </p>
                  </div>
                )}

                {/* Coordinator question */}
                {barrier.coordinator_question && (
                  <div className="relative mt-4 flex items-center justify-between gap-3 border-t border-dashed border-rule pt-3">
                    <p
                      className="flex-1 truncate font-display italic text-ink-3"
                      style={{ fontSize: '14px' }}
                    >
                      {barrier.coordinator_question}
                    </p>
                    <button
                      type="button"
                      onClick={() => onAskFollowUp?.(barrier.coordinator_question)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1 text-paper uppercase tracking-widest"
                      style={{
                        backgroundColor: 'var(--color-ink-deep)',
                        fontSize: '11px',
                        fontWeight: 600,
                      }}
                    >
                      <MessageSquare className="h-3 w-3" />
                      Ask
                    </button>
                  </div>
                )}
              </motion.article>
            )
          })}
        </AnimatePresence>
      </div>
    </div>
  )
}
