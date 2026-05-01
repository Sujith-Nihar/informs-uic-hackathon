// Thin wrapper around the FastAPI backend.
const BASE = ''

async function jsonOrThrow(res) {
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText)
    throw new Error(`${res.status} ${res.statusText}: ${text}`)
  }
  return res.json()
}

export async function analyzePatient(patientName) {
  const res = await fetch(`${BASE}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ patient_name: patientName }),
  })
  return jsonOrThrow(res)
}

// SSE-style stream of progress + result events.
export async function* analyzePatientStream(patientName) {
  const res = await fetch(`${BASE}/api/analyze/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ patient_name: patientName }),
  })
  if (!res.ok || !res.body) {
    throw new Error(`stream failed: ${res.status} ${res.statusText}`)
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const events = buffer.split('\n\n')
    buffer = events.pop() ?? ''
    for (const evt of events) {
      const line = evt.split('\n').find((l) => l.startsWith('data: '))
      if (!line) continue
      try {
        yield JSON.parse(line.slice(6))
      } catch {
        // ignore malformed event
      }
    }
  }
}

export async function chat(message, conversationHistory) {
  const res = await fetch(`${BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      conversation_history: conversationHistory,
    }),
  })
  return jsonOrThrow(res)
}

export async function logCoordinatorAction(payload) {
  const res = await fetch(`${BASE}/api/coordinator/edit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return jsonOrThrow(res)
}

export async function fetchAuditLog(limit = 100) {
  const res = await fetch(`${BASE}/api/coordinator/log?limit=${limit}`)
  return jsonOrThrow(res)
}
