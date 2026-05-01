import { useEffect, useRef, useState } from 'react'
import { Send, MessageSquare } from 'lucide-react'

export default function ChatInterface({
  onSend,
  history,
  sending,
  suggestion,
  onSuggestionConsumed,
}) {
  const [value, setValue] = useState('')
  const inputRef = useRef(null)
  const scrollRef = useRef(null)

  useEffect(() => {
    if (suggestion) {
      setValue(suggestion)
      inputRef.current?.focus()
      onSuggestionConsumed?.()
    }
  }, [suggestion, onSuggestionConsumed])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [history.length, sending])

  function submit(e) {
    e?.preventDefault()
    const v = value.trim()
    if (!v || sending) return
    onSend(v)
    setValue('')
  }

  return (
    <div className="chat-panel flex h-full flex-col">
      <div className="flex items-baseline justify-between border-b border-rule px-6 py-4">
        <div>
          <span className="eyebrow">Follow-up chat</span>
          <h3 className="font-display text-xl font-medium text-ink">
            Ask the agent
          </h3>
        </div>
        <MessageSquare className="h-4 w-4 text-ink-3" />
      </div>

      <div ref={scrollRef} className="flex flex-1 flex-col gap-2.5 overflow-y-auto px-6 py-5">
        {history.length === 0 && (
          <div className="mx-auto max-w-md text-center">
            <p className="font-display italic text-[15px] text-ink-3">
              Ask a follow-up question. Try:
            </p>
            <ul className="mt-3 flex flex-col gap-1.5 text-[13px] text-ink-2">
              <li>"What's their last ED visit reason?"</li>
              <li>"Make rec-2 more specific."</li>
              <li>"Are there any active opioid prescriptions?"</li>
            </ul>
          </div>
        )}
        {history.map((m, i) => (
          <div
            key={i}
            className={`max-w-[80%] rounded-md px-3.5 py-2 text-[14px] leading-snug ${
              m.role === 'user'
                ? 'self-end bg-ink-deep text-paper'
                : 'self-start border border-rule bg-paper-2 text-ink-2'
            }`}
          >
            {m.text}
          </div>
        ))}
        {sending && (
          <div className="self-start rounded-md border border-rule bg-paper-2 px-3.5 py-2 text-[13px] italic text-ink-3">
            <span className="inline-block animate-pulse">Thinking…</span>
          </div>
        )}
      </div>

      <form
        onSubmit={submit}
        className="flex items-center gap-2 border-t border-rule bg-paper px-6 py-4"
      >
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Ask a follow-up question…"
          disabled={sending}
          className="flex-1 rounded-md border border-paper-3 bg-card px-3 py-2 text-[14px] text-ink placeholder:italic placeholder:text-ink-3 focus:border-crimson focus:outline-none focus:ring-2 focus:ring-crimson/20"
        />
        <button
          type="submit"
          disabled={sending || !value.trim()}
          className="grid h-10 w-10 place-items-center rounded-md bg-crimson text-paper hover:bg-ink-deep disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  )
}
