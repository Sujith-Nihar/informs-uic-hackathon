import { useEffect, useRef, useState } from 'react'
import { Send, MessageSquare } from 'lucide-react'

export default function ChatInterface({ onSend, history, sending, suggestion, onSuggestionConsumed }) {
  const [value, setValue] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    if (suggestion) {
      setValue(suggestion)
      inputRef.current?.focus()
      onSuggestionConsumed?.()
    }
  }, [suggestion, onSuggestionConsumed])

  function submit(e) {
    e?.preventDefault()
    const v = value.trim()
    if (!v || sending) return
    onSend(v)
    setValue('')
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2">
        <MessageSquare className="h-4 w-4 text-slate-500" />
        <h3 className="text-sm font-semibold text-slate-700">Follow-up chat</h3>
      </div>
      <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-4">
        {history.length === 0 && (
          <p className="text-xs text-slate-400">
            Ask a follow-up question about this patient. The agent has full context of
            the analysis it just ran.
          </p>
        )}
        {history.map((m, i) => (
          <div
            key={i}
            className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
              m.role === 'user'
                ? 'self-end bg-sky-700 text-white'
                : 'self-start bg-slate-100 text-slate-800'
            }`}
          >
            {m.text}
          </div>
        ))}
        {sending && (
          <div className="self-start rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-500">
            Thinking…
          </div>
        )}
      </div>
      <form
        onSubmit={submit}
        className="flex gap-2 border-t border-slate-200 bg-white p-3"
      >
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Ask a follow-up question…"
          disabled={sending}
          className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30"
        />
        <button
          type="submit"
          disabled={sending || !value.trim()}
          className="rounded-md bg-slate-900 px-3 py-2 text-sm text-white hover:bg-slate-700 disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  )
}
