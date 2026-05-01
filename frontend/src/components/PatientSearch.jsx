import { useState } from 'react'
import { Search } from 'lucide-react'

const SUGGESTIONS = ['Lindsay Brekke', 'Soledad White', 'Giovanni Paucek']

export default function PatientSearch({ onSearch, loading }) {
  const [value, setValue] = useState('')

  function submit(e) {
    e?.preventDefault()
    const v = value.trim()
    if (!v) return
    onSearch(v)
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
          className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm shadow-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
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
      <div className="hidden gap-2 lg:flex">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setValue(s)
              onSearch(s)
            }}
            disabled={loading}
            className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-50"
          >
            {s}
          </button>
        ))}
      </div>
    </form>
  )
}
