import { Loader2, CheckCircle2 } from 'lucide-react'

const STEPS = [
  { key: 'find_patient', label: 'Locating patient' },
  { key: 'pull_clinical_profile', label: 'Pulling clinical profile' },
  { key: 'pull_sdoh_profile', label: 'Checking social determinants' },
  { key: 'pull_financial_barriers', label: 'Analyzing financial barriers' },
  { key: 'check_care_gaps', label: 'Checking care gaps' },
  { key: 'get_encounter_timeline', label: 'Loading encounter timeline' },
  { key: 'synthesis', label: 'Synthesizing barrier-informed care plan' },
]

export default function ProgressIndicator({ progress }) {
  const seen = new Set(progress.map((p) => p.step))
  const lastStep = progress.length ? progress[progress.length - 1].step : null
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="mb-3 text-sm font-semibold text-slate-800">
        Running barrier assessment…
      </h3>
      <ul className="flex flex-col gap-2">
        {STEPS.map((step) => {
          const done = seen.has(step.key) && step.key !== lastStep
          const active = step.key === lastStep
          return (
            <li
              key={step.key}
              className={`flex items-center gap-2 text-sm ${
                done
                  ? 'text-emerald-700'
                  : active
                  ? 'text-slate-900'
                  : 'text-slate-400'
              }`}
            >
              {done ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : active ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <span className="h-2 w-2 rounded-full bg-slate-300" />
              )}
              {step.label}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
