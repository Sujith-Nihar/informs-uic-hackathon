import { useEffect, useState } from 'react'
import { Search, AlertTriangle } from 'lucide-react'

const FALLBACK_PATIENTS = [
  { id: 'fallback-lindsay', name: 'Lindsay Brekke' },
  { id: 'fallback-soledad', name: 'Soledad White' },
  { id: 'fallback-giovanni', name: 'Giovanni Paucek' },
]

export default function PatientSearch({ onSearch, loading }) {
  const [value, setValue] = useState('')
  const [patients, setPatients] = useState([])
  const [usedFallback, setUsedFallback] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await fetch('/api/patients')
        if (!res.ok) throw new Error(`status ${res.status}`)
        const json = await res.json()
        const list = Array.isArray(json?.patients) ? json.patients : []
        if (cancelled) return
        if (list.length === 0) {
          setPatients(FALLBACK_PATIENTS)
          setUsedFallback(true)
        } else {
          setPatients(list)
          setUsedFallback(false)
        }
      } catch (err) {
        if (cancelled) return
        setPatients(FALLBACK_PATIENTS)
        setUsedFallback(true)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  function submit(e) {
    e?.preventDefault()
    const v = value.trim()
    if (!v) return
    onSearch(v)
  }

  function handleSelect(e) {
    const name = e.target.value
    if (!name) return
    setValue(name)
    onSearch(name)
  }

  function optionLabel(p) {
    const visits = typeof p.ed_visits === 'number' ? `${p.ed_visits} ED visits` : null
    const conds =
      typeof p.chronic_condition_count === 'number'
        ? `${p.chronic_condition_count} conditions`
        : null
    const parts = [visits, conds].filter(Boolean)
    return parts.length ? `${p.name} — ${parts.join(' · ')}` : p.name
  }

  return (
    <form onSubmit={submit} className="flex flex-1 items-center gap-3">
      <div className="relative flex-1 max-w-xl">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Search patient by name..."
          className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
          disabled={loading}
        />
      </div>
      <button
        type="submit"
        disabled={loading || !value.trim()}
        className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? 'Analyzing…' : 'Analyze'}
      </button>
      <div className="hidden items-center gap-2 lg:flex">
        <select
          onChange={handleSelect}
          disabled={loading}
          defaultValue=""
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <option value="" disabled>
            Choose a demo patient…
          </option>
          {patients.map((p) => (
            <option key={p.id || p.name} value={p.name}>
              {optionLabel(p)}
            </option>
          ))}
        </select>
        {usedFallback && (
          <span
            className="flex items-center text-amber-600"
            title="Could not load patient list from API; showing fallback options."
          >
            <AlertTriangle className="h-4 w-4" />
          </span>
        )}
      </div>
    </form>
  )
}
