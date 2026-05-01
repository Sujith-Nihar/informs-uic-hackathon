import { motion, AnimatePresence } from 'framer-motion'
import { Check, Loader2 } from 'lucide-react'

const STEPS = [
  { key: 'find_patient', label: 'Locate patient' },
  { key: 'pull_clinical_profile', label: 'Pull clinical profile' },
  { key: 'pull_sdoh_profile', label: 'Check social determinants' },
  { key: 'pull_financial_barriers', label: 'Analyze financial barriers' },
  { key: 'check_care_gaps', label: 'Check care gaps' },
  { key: 'get_encounter_timeline', label: 'Load encounter timeline' },
  { key: 'synthesis', label: 'Synthesize barrier-informed care plan' },
]

function fmtTime(date = new Date()) {
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}

export default function ProgressIndicator({ progress }) {
  const seen = new Set(progress.map((p) => p.step))
  const lastStep = progress.length ? progress[progress.length - 1].step : null

  // Build the visible "case file" entries: each step that has been seen,
  // PLUS the active step. Steps not yet reached aren't shown — they appear
  // as the model gets to them.
  const visibleKeys = STEPS.filter(
    (s) => seen.has(s.key) || s.key === lastStep,
  ).map((s) => s.key)

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-6 px-6 py-10">
      <div className="flex flex-col gap-1">
        <span className="eyebrow">Compiling case file</span>
        <h2 className="font-display text-2xl font-medium text-ink">
          Compiling the patient's barrier dossier
        </h2>
        <p className="font-display italic text-sm text-ink-3">
          The agent calls each clinical tool in sequence and pieces together
          the story.
        </p>
      </div>

      <div className="paper relative rounded-lg p-6">
        {/* Faux ruled-paper lines */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-6 bottom-6 opacity-30"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, transparent 0, transparent 27px, var(--color-rule) 27px, var(--color-rule) 28px)',
          }}
        />

        <div className="relative flex flex-col gap-3">
          <AnimatePresence initial={false}>
            {STEPS.filter((s) => visibleKeys.includes(s.key)).map((step) => {
              const isActive = step.key === lastStep
              const isDone = seen.has(step.key) && !isActive
              return (
                <motion.div
                  key={step.key}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                  className="flex items-baseline gap-3"
                >
                  <span className="w-16 shrink-0 font-mono text-[11px] tracking-wider text-ink-3">
                    {fmtTime()}
                  </span>
                  <span className="w-5 shrink-0">
                    {isDone ? (
                      <Check className="h-4 w-4 text-sage" />
                    ) : isActive ? (
                      <Loader2 className="h-4 w-4 animate-spin text-crimson" />
                    ) : null}
                  </span>
                  <span
                    className={
                      isActive
                        ? 'font-display text-[16px] text-ink'
                        : isDone
                          ? 'font-display text-[15px] text-ink-2 line-through decoration-sage/40 decoration-1'
                          : 'font-display text-[15px] text-ink-3'
                    }
                  >
                    {step.label}
                    {isActive && '...'}
                  </span>
                </motion.div>
              )
            })}
          </AnimatePresence>

          {visibleKeys.length === 0 && (
            <div className="flex items-baseline gap-3">
              <span className="w-16 shrink-0 font-mono text-[11px] tracking-wider text-ink-3">
                {fmtTime()}
              </span>
              <Loader2 className="h-4 w-4 animate-spin text-crimson" />
              <span className="font-display italic text-[15px] text-ink-2">
                opening case file...
              </span>
            </div>
          )}
        </div>
      </div>

      <p className="text-center font-mono text-[11px] tracking-widest text-ink-3">
        ··· {Math.min(visibleKeys.length, STEPS.length)} / {STEPS.length} ···
      </p>
    </div>
  )
}
