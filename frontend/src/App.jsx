import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  User,
  ClipboardCheck,
  Activity,
  MessageSquare,
  ClipboardList,
} from 'lucide-react'

import PatientSearch from './components/PatientSearch.jsx'
import PatientHero from './components/PatientHero.jsx'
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

  const [noteSavedAt, setNoteSavedAt] = useState(null)
  async function handleNoteCommit() {
    if (!coordinatorNote.trim() || !analysis?.patient) return
    await logCoordinatorAction({
      patient_id: analysis.patient.id,
      patient_name: analysis.patient.name,
      action_type: 'note',
      details: { summary: coordinatorNote.trim() },
    })
    setNoteSavedAt(Date.now())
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
          <div className="grid h-full grid-cols-1 gap-6 md:grid-cols-3">
            <div className="paper md:col-span-2 rounded-lg p-6">
              <span className="eyebrow">Top barriers</span>
              <h3 className="mt-1 font-display text-xl font-medium text-ink">
                Where the system is failing this patient
              </h3>
              <div className="mt-4 flex flex-col gap-3">
                {(analysis?.barriers || []).slice(0, 3).map((b, i) => (
                  <div
                    key={i}
                    className="accent-bar relative rounded-md bg-paper-2 p-3 pl-4"
                    style={{
                      '--bar-color': {
                        FINANCIAL: 'var(--color-crimson)',
                        SOCIAL: 'var(--color-ochre)',
                        CLINICAL: 'var(--color-cat-clinical)',
                        ACCESS: 'var(--color-cat-access)',
                      }[b.category] || 'var(--color-ink-3)',
                    }}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="eyebrow">{b.category}</span>
                      <span className="font-mono text-[11px] tracking-wider text-ink-3">
                        {b.severity}
                      </span>
                    </div>
                    <p className="mt-1 font-display text-[15px] font-medium text-ink">
                      {b.title}
                    </p>
                    <p className="mt-0.5 text-[12px] italic text-ink-3 line-clamp-1">
                      {b.evidence}
                    </p>
                  </div>
                ))}
                {(analysis?.barriers || []).length === 0 && (
                  <p className="font-display italic text-[14px] text-ink-3">
                    No barriers identified yet.
                  </p>
                )}
              </div>
              {(analysis?.barriers || []).length > 3 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('barriers')}
                  className="mt-4 font-mono text-[11px] tracking-wider text-ink-3 hover:text-ink"
                >
                  ··· VIEW ALL {analysis.barriers.length} BARRIERS →
                </button>
              )}
            </div>

            <div className="paper flex flex-col rounded-lg p-6">
              <span className="eyebrow">Severity breakdown</span>
              <ul className="mt-3 flex flex-col gap-2.5">
                <li className="flex items-center gap-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-crimson" />
                  <span className="font-display text-[15px] text-ink-2">High</span>
                  <span className="ml-auto font-mono text-[14px] tabular-nums text-ink">
                    {String(severityCounts.HIGH).padStart(2, '0')}
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-ochre" />
                  <span className="font-display text-[15px] text-ink-2">Medium</span>
                  <span className="ml-auto font-mono text-[14px] tabular-nums text-ink">
                    {String(severityCounts.MEDIUM).padStart(2, '0')}
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-sage" />
                  <span className="font-display text-[15px] text-ink-2">Low</span>
                  <span className="ml-auto font-mono text-[14px] tabular-nums text-ink">
                    {String(severityCounts.LOW).padStart(2, '0')}
                  </span>
                </li>
              </ul>
              <div className="mt-5 border-t border-rule pt-4">
                <span className="eyebrow">Care plan</span>
                <p className="mt-1 font-display italic text-[14px] text-ink-2 line-clamp-3">
                  {carePlanSummary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('careplan')}
                disabled={!analysis?.care_plan}
                className="mt-auto self-start rounded-md bg-ink-deep px-3.5 py-1.5 text-[12px] font-medium uppercase tracking-widest text-paper hover:bg-ink disabled:opacity-30"
              >
                Open care plan →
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
              onNoteChange={(v) => {
                setCoordinatorNote(v)
                if (noteSavedAt) setNoteSavedAt(null)
              }}
              onSaveNote={handleNoteCommit}
              noteSavedAt={noteSavedAt}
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
    <div className="flex h-screen flex-col bg-paper">
      {/* Editorial masthead */}
      <header className="app-header bg-ink-deep text-paper">
        <div className="mx-auto flex max-w-[1480px] items-center gap-6 px-6 py-3">
          <div className="flex shrink-0 flex-col leading-tight">
            <span className="font-mono text-[10px] tracking-[0.22em] text-paper-2 opacity-60">
              ISSUE №01
            </span>
            <h1 className="font-display text-[20px] font-medium tracking-tight">
              Care Barrier Agent
            </h1>
          </div>
          <div className="ml-2 hidden h-9 w-px bg-paper opacity-20 md:block" />
          <div className="flex-1">
            <PatientSearch onSearch={handleSearch} loading={loading} />
          </div>
        </div>
      </header>

      {error && (
        <div className="flex items-center gap-2 border-b border-crimson bg-crimson-pale px-6 py-2 text-[12px] text-crimson">
          <AlertTriangle className="h-3.5 w-3.5" />
          <span className="font-medium">{error}</span>
        </div>
      )}

      {/* Tab bar */}
      <nav className="app-tabs sticky top-0 z-10 border-b border-rule bg-paper">
        <div className="mx-auto flex max-w-[1480px] items-end gap-1 px-6 pt-3">
          {TABS.map((t) => {
            const Icon = t.icon
            const isActive = activeTab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`group flex items-center gap-2 px-4 py-2.5 text-[13px] tracking-wide transition-colors ${
                  isActive
                    ? 'border-b-2 border-crimson font-display font-medium text-ink'
                    : 'border-b-2 border-transparent font-display text-ink-3 hover:text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="uppercase" style={{ letterSpacing: '0.08em', fontSize: '11px' }}>
                  {t.label}
                </span>
              </button>
            )
          })}
        </div>
      </nav>

      <main className="flex min-h-0 flex-1 flex-col">
        <div className="mx-auto flex min-h-0 w-full max-w-[1480px] flex-1 flex-col gap-5 overflow-auto px-6 py-5">
          {/* Patient hero — only when patient is loaded and not loading */}
          {!loading && analysis && <PatientHero analysis={analysis} />}

          {/* Empty state */}
          {!loading && !analysis && !error && (
            <div className="paper flex flex-1 flex-col items-center justify-center rounded-lg p-12 text-center">
              <span className="eyebrow">Empty case file</span>
              <h2 className="mt-2 font-display text-3xl font-medium text-ink">
                Select a patient to begin
              </h2>
              <p className="mt-3 max-w-md font-display italic text-[15px] text-ink-2">
                Use the dropdown in the header to choose a demo patient. The
                agent will compile their barrier dossier — clinical, social,
                financial, and access — in about 90 seconds.
              </p>
              <div className="mt-6 h-px w-12 bg-rule" />
            </div>
          )}

          {/* Tab content panel */}
          <div className="paper flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg">
            <AnimatePresence mode="wait">
              <motion.div
                key={loading ? '__loading__' : activeTab}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="flex h-full flex-col overflow-hidden"
              >
                {renderTab()}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>
    </div>
  )
}
