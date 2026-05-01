import { useEffect, useState } from 'react'
import { Hospital, AlertTriangle } from 'lucide-react'

import PatientSearch from './components/PatientSearch.jsx'
import PatientProfile from './components/PatientProfile.jsx'
import BarrierCards from './components/BarrierCards.jsx'
import CarePlan from './components/CarePlan.jsx'
import ChatInterface from './components/ChatInterface.jsx'
import AuditTrail from './components/AuditTrail.jsx'
import Timeline from './components/Timeline.jsx'
import ProgressIndicator from './components/ProgressIndicator.jsx'
import {
  analyzePatientStream,
  chat,
  fetchAuditLog,
  logCoordinatorAction,
} from './api.js'

export default function App() {
  const [analysis, setAnalysis] = useState(null)
  const [conversation, setConversation] = useState([])
  const [progress, setProgress] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [auditEntries, setAuditEntries] = useState([])
  const [chatHistory, setChatHistory] = useState([])
  const [chatSending, setChatSending] = useState(false)
  const [chatSuggestion, setChatSuggestion] = useState(null)
  const [coordinatorNote, setCoordinatorNote] = useState('')
  const [dismissed, setDismissed] = useState(new Set())
  const [edits, setEdits] = useState({})
  const [approved, setApproved] = useState(false)

  useEffect(() => {
    refreshAudit()
  }, [])

  async function refreshAudit() {
    try {
      const data = await fetchAuditLog(50)
      setAuditEntries(data.entries)
    } catch (e) {
      // ignore
    }
  }

  async function handleSearch(name) {
    setLoading(true)
    setError(null)
    setAnalysis(null)
    setConversation([])
    setProgress([])
    setChatHistory([])
    setCoordinatorNote('')
    setDismissed(new Set())
    setEdits({})
    setApproved(false)
    try {
      let final = null
      for await (const event of analyzePatientStream(name)) {
        if (event.type === 'progress') {
          setProgress((p) => [...p, event])
        } else if (event.type === 'result') {
          final = event
        } else if (event.type === 'error') {
          setError(event.error || 'Unknown error.')
          if (event.raw_text) {
            console.warn('Raw model text:', event.raw_text)
          }
        }
      }
      if (final) {
        setAnalysis(final.result)
        setConversation(final.conversation || [])
        // Mark synthesis step done.
        setProgress((p) => [...p, { type: 'progress', step: 'synthesis' }])
        // Log it on the closed-loop audit DB.
        await logCoordinatorAction({
          patient_id: final.result.patient?.id || 'unknown',
          patient_name: final.result.patient?.name,
          action_type: 'analysis',
          details: {
            summary: `Identified ${final.result.barriers?.length || 0} barriers.`,
            barriers: final.result.barriers?.length || 0,
          },
        })
        await refreshAudit()
      }
    } catch (e) {
      setError(e.message || String(e))
    } finally {
      setLoading(false)
    }
  }

  async function handleDismissBarrier(id, barrier) {
    setDismissed((s) => new Set(s).add(id))
    if (!analysis?.patient) return
    await logCoordinatorAction({
      patient_id: analysis.patient.id,
      patient_name: analysis.patient.name,
      action_type: 'dismiss_barrier',
      details: {
        summary: `${barrier.category} · ${barrier.title}`,
        barrier_id: id,
      },
    })
    refreshAudit()
  }

  async function handleSaveEdit(recId, changes) {
    setEdits((m) => ({ ...m, [recId]: { ...(m[recId] || {}), ...changes } }))
    if (!analysis?.patient) return
    await logCoordinatorAction({
      patient_id: analysis.patient.id,
      patient_name: analysis.patient.name,
      action_type: 'edit',
      details: {
        summary: `Edited recommendation ${recId}`,
        recommendation_id: recId,
        changes,
      },
    })
    refreshAudit()
    // Mutate care plan in place so UI reflects edits.
    setAnalysis((a) =>
      a
        ? {
            ...a,
            care_plan: {
              ...a.care_plan,
              recommendations: a.care_plan.recommendations.map((r) =>
                r.id === recId ? { ...r, ...changes } : r,
              ),
            },
          }
        : a,
    )
  }

  async function handleNoteCommit() {
    if (!coordinatorNote.trim() || !analysis?.patient) return
    await logCoordinatorAction({
      patient_id: analysis.patient.id,
      patient_name: analysis.patient.name,
      action_type: 'note',
      details: { summary: coordinatorNote.trim() },
    })
    refreshAudit()
  }

  async function handleApprove() {
    if (!analysis?.patient || approved) return
    if (coordinatorNote.trim()) {
      await handleNoteCommit()
    }
    setApproved(true)
    await logCoordinatorAction({
      patient_id: analysis.patient.id,
      patient_name: analysis.patient.name,
      action_type: 'approve',
      details: {
        summary: `Approved care plan with ${analysis.care_plan?.recommendations?.length || 0} recommendations`,
        edits,
        dismissed_barriers: Array.from(dismissed),
      },
    })
    refreshAudit()
  }

  async function handleSendChat(message) {
    setChatSending(true)
    setChatHistory((h) => [...h, { role: 'user', text: message }])
    try {
      const res = await chat(message, conversation)
      setConversation(res.conversation)
      setChatHistory((h) => [...h, { role: 'assistant', text: res.reply }])
      if (analysis?.patient) {
        await logCoordinatorAction({
          patient_id: analysis.patient.id,
          patient_name: analysis.patient.name,
          action_type: 'follow_up',
          details: { summary: message },
        })
        refreshAudit()
      }
    } catch (e) {
      setChatHistory((h) => [
        ...h,
        { role: 'assistant', text: `Error: ${e.message}` },
      ])
    } finally {
      setChatSending(false)
    }
  }

  function handleAskFollowUp(question) {
    setChatSuggestion(question)
  }

  return (
    <div className="flex h-screen flex-col bg-slate-50">
      <header className="flex items-center gap-4 bg-slate-900 px-5 py-3 text-white shadow">
        <div className="flex items-center gap-2">
          <Hospital className="h-6 w-6 text-sky-300" />
          <h1 className="text-lg font-semibold tracking-tight">Care Barrier Agent</h1>
        </div>
        <div className="ml-4 flex-1">
          <PatientSearch onSearch={handleSearch} loading={loading} />
        </div>
      </header>

      {error && (
        <div className="flex items-center gap-2 border-b border-red-300 bg-red-50 px-5 py-2 text-sm text-red-700">
          <AlertTriangle className="h-4 w-4" />
          {error}
        </div>
      )}

      <main className="grid flex-1 min-h-0 grid-cols-12 gap-3 overflow-hidden p-3">
        <aside className="col-span-3 flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          <PatientProfile patient={analysis?.patient} />
        </aside>

        <section className="col-span-5 flex min-h-0 flex-col gap-3 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
            {loading ? (
              <div className="flex h-full items-center justify-center p-5">
                <ProgressIndicator progress={progress} />
              </div>
            ) : (
              <BarrierCards
                barriers={analysis?.barriers || []}
                dismissed={dismissed}
                onDismiss={handleDismissBarrier}
                onAskFollowUp={handleAskFollowUp}
              />
            )}
          </div>
          <div className="h-44 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
            <Timeline timeline={analysis?.timeline} />
          </div>
        </section>

        <section className="col-span-4 flex min-h-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          <CarePlan
            carePlan={analysis?.care_plan}
            noteValue={coordinatorNote}
            onNoteChange={setCoordinatorNote}
            onApprove={handleApprove}
            onSaveEdit={handleSaveEdit}
            onAskFollowUp={handleAskFollowUp}
            approved={approved}
          />
        </section>
      </main>

      <footer className="grid h-56 shrink-0 grid-cols-12 gap-3 border-t border-slate-200 bg-white p-3">
        <div className="col-span-7 overflow-hidden rounded-lg border border-slate-200">
          <ChatInterface
            onSend={handleSendChat}
            history={chatHistory}
            sending={chatSending}
            suggestion={chatSuggestion}
            onSuggestionConsumed={() => setChatSuggestion(null)}
          />
        </div>
        <div className="col-span-5 overflow-hidden rounded-lg border border-slate-200">
          <AuditTrail entries={auditEntries} />
        </div>
      </footer>
    </div>
  )
}
