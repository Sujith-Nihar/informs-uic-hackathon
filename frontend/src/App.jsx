import { useEffect, useState } from 'react'
import {
  Hospital,
  AlertTriangle,
  User,
  ClipboardCheck,
  Activity,
  MessageSquare,
  ClipboardList,
} from 'lucide-react'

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

const TABS = [
  { id: 'overview', label: 'Overview', icon: User },
  { id: 'barriers', label: 'Barriers', icon: AlertTriangle },
  { id: 'careplan', label: 'Care Plan', icon: ClipboardCheck },
  { id: 'timeline', label: 'Timeline', icon: Activity },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'audit', label: 'Audit', icon: ClipboardList },
]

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
  const [activeTab, setActiveTab] = useState('overview')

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
    setActiveTab('overview')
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
      if (res.care_plan_edit && res.care_plan_edit.recommendation_id) {
        await handleSaveEdit(
          res.care_plan_edit.recommendation_id,
          res.care_plan_edit.changes || {},
        )
        setChatHistory((h) => [
          ...h,
          {
            role: 'assistant',
            text: 'Applied edit to ' + res.care_plan_edit.recommendation_id,
          },
        ])
      }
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
    setActiveTab('chat')
  }

  const barriers = analysis?.barriers || []
  const severityCounts = barriers.reduce(
    (acc, b) => {
      const sev = (b.severity || '').toUpperCase()
      if (sev === 'HIGH') acc.HIGH += 1
      else if (sev === 'MEDIUM') acc.MEDIUM += 1
      else if (sev === 'LOW') acc.LOW += 1
      return acc
    },
    { HIGH: 0, MEDIUM: 0, LOW: 0 },
  )
  const carePlanSummary =
    analysis?.care_plan?.summary ||
    (analysis?.care_plan?.recommendations?.length
      ? `${analysis.care_plan.recommendations.length} recommendation${
          analysis.care_plan.recommendations.length === 1 ? '' : 's'
        } proposed`
      : 'No care plan yet.')

  function renderTab() {
    if (loading) {
      return (
        <div className="flex h-full items-center justify-center p-5">
          <ProgressIndicator progress={progress} />
        </div>
      )
    }

    switch (activeTab) {
      case 'overview':
        return (
          <div className="grid h-full grid-cols-1 gap-4 md:grid-cols-2">
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <PatientProfile patient={analysis?.patient} />
            </div>
            <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-700">
                Barrier severity
              </h3>
              <ul className="flex flex-col gap-2 text-sm text-slate-700">
                <li className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
                  <span className="font-medium">HIGH</span>
                  <span className="ml-auto tabular-nums text-slate-500">
                    {severityCounts.HIGH}
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  <span className="font-medium">MEDIUM</span>
                  <span className="ml-auto tabular-nums text-slate-500">
                    {severityCounts.MEDIUM}
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  <span className="font-medium">LOW</span>
                  <span className="ml-auto tabular-nums text-slate-500">
                    {severityCounts.LOW}
                  </span>
                </li>
              </ul>
              <div className="mt-2 border-t border-slate-200 pt-3">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Care plan
                </h4>
                <p className="mt-1 line-clamp-1 text-sm text-slate-700">
                  {carePlanSummary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('careplan')}
                disabled={!analysis?.care_plan}
                className="mt-auto self-start rounded-md bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-40"
              >
                Jump to Care Plan
              </button>
            </div>
          </div>
        )
      case 'barriers':
        return (
          <div className="h-full overflow-hidden">
            <BarrierCards
              barriers={analysis?.barriers || []}
              dismissed={dismissed}
              onDismiss={handleDismissBarrier}
              onAskFollowUp={handleAskFollowUp}
            />
          </div>
        )
      case 'careplan':
        return (
          <div className="h-full overflow-hidden">
            <CarePlan
              carePlan={analysis?.care_plan}
              patient={analysis?.patient}
              noteValue={coordinatorNote}
              onNoteChange={setCoordinatorNote}
              onApprove={handleApprove}
              onSaveEdit={handleSaveEdit}
              onAskFollowUp={handleAskFollowUp}
              approved={approved}
            />
          </div>
        )
      case 'timeline':
        return (
          <div className="h-96">
            <Timeline timeline={analysis?.timeline} />
          </div>
        )
      case 'chat':
        return (
          <div className="flex h-full flex-1 flex-col">
            <ChatInterface
              onSend={handleSendChat}
              history={chatHistory}
              sending={chatSending}
              suggestion={chatSuggestion}
              onSuggestionConsumed={() => setChatSuggestion(null)}
            />
          </div>
        )
      case 'audit':
        return (
          <div className="h-full overflow-hidden">
            <AuditTrail entries={auditEntries} />
          </div>
        )
      default:
        return null
    }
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

      <div className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50">
        <nav className="flex flex-row gap-1 px-3 pt-2">
          {TABS.map((t) => {
            const Icon = t.icon
            const isActive = activeTab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'border-b-2 border-sky-700 bg-white text-sky-700'
                    : 'border-b-2 border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            )
          })}
        </nav>
      </div>

      <main className="flex min-h-0 flex-1 flex-col p-3">
        <div className="flex min-h-0 flex-1 flex-col overflow-auto rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          {renderTab()}
        </div>
      </main>
    </div>
  )
}
