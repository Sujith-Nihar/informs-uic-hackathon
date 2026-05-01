import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  CheckCircle2,
  FileDown,
  FileText,
  Pencil,
  Save,
  X,
  MessageSquare,
  ExternalLink,
  Paperclip,
} from 'lucide-react'
import confetti from 'canvas-confetti'
import { exportCarePlanAsPdf, exportCarePlanAsDocx } from '../lib/exportCarePlan'

const CATEGORY_BAR = {
  FINANCIAL: 'var(--color-crimson)',
  SOCIAL: 'var(--color-ochre)',
  CLINICAL: 'var(--color-cat-clinical)',
  ACCESS: 'var(--color-cat-access)',
}

const PRIORITY_TONE = {
  HIGH: 'text-crimson',
  MEDIUM: 'text-ochre',
  LOW: 'text-ink-3',
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatStampDate(d = new Date()) {
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`
}

export default function CarePlan({
  carePlan,
  patient,
  noteValue,
  onNoteChange,
  onSaveNote,
  noteSavedAt,
  onApprove,
  onSaveEdit,
  onAskFollowUp,
  approved,
}) {
  const [expandedId, setExpandedId] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [draftAction, setDraftAction] = useState('')
  const [draftSpecifics, setDraftSpecifics] = useState('')

  if (!carePlan) {
    return (
      <div className="flex h-full items-center justify-center p-8">
        <p className="font-display italic text-[16px] text-ink-3">
          Care plan will compile after analysis.
        </p>
      </div>
    )
  }

  const recs = Array.isArray(carePlan.recommendations) ? carePlan.recommendations : []
  const highCount = recs.filter((r) => r?.priority === 'HIGH').length

  function toggleExpand(id) {
    setExpandedId((prev) => (prev === id ? null : id))
  }

  function startEdit(rec, e) {
    if (e) e.stopPropagation()
    setEditingId(rec.id)
    setExpandedId(rec.id)
    setDraftAction(rec.action || '')
    setDraftSpecifics(Array.isArray(rec.specifics) ? rec.specifics.join('\n') : '')
  }

  function cancelEdit(e) {
    if (e) e.stopPropagation()
    setEditingId(null)
    setDraftAction('')
    setDraftSpecifics('')
  }

  function commitEdit(rec, e) {
    if (e) e.stopPropagation()
    const specifics = draftSpecifics
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
    onSaveEdit?.(rec.id, { action: draftAction, specifics })
    setEditingId(null)
    setDraftAction('')
    setDraftSpecifics('')
  }

  async function handleExportPdf() {
    if (!carePlan || !patient) {
      alert('No care plan to export')
      return
    }
    try {
      await exportCarePlanAsPdf({ patient, carePlan })
    } catch (err) {
      console.error('PDF export failed', err)
      alert('Failed to export PDF')
    }
  }

  async function handleExportDocx() {
    if (!carePlan || !patient) {
      alert('No care plan to export')
      return
    }
    try {
      await exportCarePlanAsDocx({ patient, carePlan })
    } catch (err) {
      console.error('DOCX export failed', err)
      alert('Failed to export DOCX')
    }
  }

  function handleApprove() {
    if (approved) return
    onApprove?.()
    try {
      confetti({ particleCount: 70, spread: 50, origin: { y: 0.7 } })
    } catch (_) {
      /* no-op */
    }
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-paper">
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-7 px-6 py-8 md:px-10 md:py-10">
        {/* HEADER */}
        <header className="flex flex-col gap-3 border-b border-rule pb-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-2">
              <h1
                className="font-display text-ink"
                style={{ fontSize: '28px', fontWeight: 500, lineHeight: 1.15 }}
              >
                Barrier-Informed Care Plan
              </h1>
              <div className="flex items-center gap-3">
                <span className="eyebrow">Recommendations</span>
                <span className="font-mono text-[12px] text-ink-3 tracking-wide">
                  {recs.length} TOTAL
                  {highCount > 0 && (
                    <>
                      {' · '}
                      <span className="text-crimson">{highCount} HIGH PRIORITY</span>
                    </>
                  )}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 rounded-md border border-rule bg-paper px-2.5 py-1.5 text-[12px] text-ink-2 hover:bg-paper-2 transition-colors"
              >
                <FileDown className="h-3.5 w-3.5" />
                Export PDF
              </button>
              <button
                type="button"
                onClick={handleExportDocx}
                className="inline-flex items-center gap-1.5 rounded-md border border-rule bg-paper px-2.5 py-1.5 text-[12px] text-ink-2 hover:bg-paper-2 transition-colors"
              >
                <FileText className="h-3.5 w-3.5" />
                Export DOCX
              </button>
            </div>
          </div>
        </header>

        {/* SUMMARY */}
        {carePlan.summary && (
          <section className="relative pl-8 py-3">
            <span
              aria-hidden="true"
              className="absolute font-display text-ochre select-none"
              style={{
                left: '-8px',
                top: '-6px',
                fontSize: '36px',
                lineHeight: 1,
                fontWeight: 500,
              }}
            >
              {'❝'}
            </span>
            <p
              className="font-display italic text-ink-2"
              style={{ fontSize: '17px', lineHeight: 1.55 }}
            >
              {carePlan.summary}
            </p>
          </section>
        )}

        {/* RECOMMENDATIONS */}
        <section className="flex flex-col gap-3">
          {recs.map((rec, idx) => {
            const isExpanded = expandedId === rec.id
            const isEditing = editingId === rec.id
            const specifics = Array.isArray(rec.specifics) ? rec.specifics : []
            const recNum = String(idx + 1).padStart(2, '0')
            const barColor = CATEGORY_BAR[rec.category] || 'var(--color-ink-3)'
            const tone = PRIORITY_TONE[rec.priority] || PRIORITY_TONE.LOW

            return (
              <motion.div
                key={rec.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, delay: idx * 0.08, ease: 'easeOut' }}
                className="paper accent-bar relative rounded-lg pl-5 pr-4 py-4 cursor-pointer"
                style={{ '--bar-color': barColor }}
                onClick={() => !isEditing && toggleExpand(rec.id)}
              >
                {/* Top row */}
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[13px] text-ink-3 tracking-wider">
                    Rec {recNum}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="eyebrow">{rec.category || 'GENERAL'}</span>
                    <span className={`font-mono text-[11px] tracking-widest uppercase ${tone}`}>
                      {rec.priority || 'LOW'}
                    </span>
                  </div>
                </div>

                {/* Action heading */}
                <div className="mt-2">
                  {isEditing ? (
                    <textarea
                      value={draftAction}
                      onChange={(e) => setDraftAction(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      rows={2}
                      className="w-full rounded border border-rule bg-card p-2 font-display text-ink resize-none focus:outline-none focus:border-ink-3"
                      style={{ fontSize: '16px', lineHeight: 1.4 }}
                    />
                  ) : (
                    <h3
                      className="font-display text-ink"
                      style={{ fontSize: '18px', fontWeight: 500, lineHeight: 1.35 }}
                    >
                      {rec.action}
                    </h3>
                  )}
                </div>

                {/* Edit button — top right corner when expanded */}
                {isExpanded && !isEditing && (
                  <button
                    type="button"
                    onClick={(e) => startEdit(rec, e)}
                    className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-md border border-rule bg-paper px-2 py-1 text-[11px] text-ink-2 hover:bg-paper-2 transition-colors"
                    aria-label="Edit recommendation"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                )}

                {/* Expanded body */}
                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      key="expanded"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: 'easeOut' }}
                      style={{ overflow: 'hidden' }}
                    >
                      <div className="pt-3 flex flex-col gap-4">
                        {/* Rationale */}
                        {rec.rationale && !isEditing && (
                          <p
                            className="font-display italic text-ink-2"
                            style={{ fontSize: '15px', lineHeight: 1.55 }}
                          >
                            {rec.rationale}
                          </p>
                        )}

                        {/* Specifics */}
                        {isEditing ? (
                          <div className="flex flex-col gap-1.5">
                            <span className="eyebrow">Specifics</span>
                            <textarea
                              value={draftSpecifics}
                              onChange={(e) => setDraftSpecifics(e.target.value)}
                              onClick={(e) => e.stopPropagation()}
                              rows={Math.max(3, draftSpecifics.split('\n').length)}
                              placeholder="One concrete next step per line"
                              className="w-full rounded border border-rule bg-card p-2 font-sans text-[14px] text-ink resize-none focus:outline-none focus:border-ink-3"
                            />
                          </div>
                        ) : (
                          specifics.length > 0 && (
                            <ol className="flex flex-col gap-1.5">
                              {specifics.map((step, i) => (
                                <li key={i} className="flex items-start gap-2.5">
                                  <span className="font-mono text-[12px] text-ink-3 pt-[2px] shrink-0">
                                    {String(i + 1).padStart(2, '0')}
                                    {'·'}
                                  </span>
                                  <span
                                    className="font-sans text-ink-2"
                                    style={{ fontSize: '14px', lineHeight: 1.5 }}
                                  >
                                    {step}
                                  </span>
                                </li>
                              ))}
                            </ol>
                          )
                        )}

                        {/* Resource link */}
                        {!isEditing && rec.resource_url && (
                          <div>
                            <a
                              href={rec.resource_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1.5 rounded-md border border-rule bg-paper-2 px-2.5 py-1.5 text-[13px] text-ink-2 hover:bg-paper-3 transition-colors"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              {rec.resource_label || 'Resource'}
                            </a>
                          </div>
                        )}

                        {/* Coordinator question */}
                        {!isEditing && rec.coordinator_question && (
                          <div
                            className="flex items-start justify-between gap-3 pt-3"
                            style={{ borderTop: '1px dashed var(--color-rule)' }}
                          >
                            <p
                              className="font-display italic text-ink-3 flex-1"
                              style={{ fontSize: '14px', lineHeight: 1.5 }}
                            >
                              {rec.coordinator_question}
                            </p>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                onAskFollowUp?.(rec.coordinator_question)
                              }}
                              className="shrink-0 inline-flex items-center gap-1.5 rounded-md bg-ink-deep text-paper px-2.5 py-1.5 text-[11px] uppercase tracking-widest font-semibold hover:opacity-90 transition-opacity"
                            >
                              <MessageSquare className="h-3 w-3" />
                              Ask
                            </button>
                          </div>
                        )}

                        {/* Edit save/cancel buttons */}
                        {isEditing && (
                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={(e) => cancelEdit(e)}
                              className="inline-flex items-center gap-1 rounded-md border border-rule bg-paper px-2.5 py-1.5 text-[12px] text-ink-2 hover:bg-paper-2 transition-colors"
                            >
                              <X className="h-3 w-3" />
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={(e) => commitEdit(rec, e)}
                              className="inline-flex items-center gap-1 rounded-md bg-ink-deep text-paper px-2.5 py-1.5 text-[12px] hover:opacity-90 transition-opacity"
                            >
                              <Save className="h-3 w-3" />
                              Save
                            </button>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )
          })}
        </section>

        {/* COORDINATOR NOTES — Post-it */}
        <section className="pt-2 pb-2">
          <div
            className="relative rounded-sm px-6 py-5"
            style={{
              backgroundColor: '#fdf2c1',
              transform: 'rotate(-1.2deg)',
              boxShadow: '0 6px 22px -8px rgba(0,0,0,0.18)',
            }}
          >
            <Paperclip
              className="absolute h-4 w-4 text-ink-deep"
              style={{ top: '10px', left: '10px', transform: 'rotate(-25deg)' }}
              aria-hidden="true"
            />
            <div className="pl-6">
              <span className="eyebrow" style={{ color: 'rgba(26,24,22,0.6)' }}>
                Coordinator Notes
              </span>
              <textarea
                value={noteValue || ''}
                onChange={(e) => onNoteChange?.(e.target.value)}
                rows={3}
                placeholder="Neighbor drives her to dialysis on Thursdays. PCP at the clinic on Halsted..."
                className="mt-2 block w-full bg-transparent border-none font-display italic text-ink-2 placeholder:italic placeholder:text-ink-3/70 resize-none focus:outline-none focus:ring-0"
                style={{ fontSize: '15.5px', lineHeight: 1.5 }}
              />
              <div className="mt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={onSaveNote}
                  disabled={!noteValue || !noteValue.trim()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-ink-deep text-paper px-3 py-1.5 text-[12px] hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save note
                </button>
                {noteSavedAt && (
                  <span className="font-mono text-[11px] text-sage tracking-wide">
                    {'✓'} Saved at {new Date(noteSavedAt).toLocaleTimeString()}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* APPROVE / STAMP */}
        <section className="mt-2">
          {approved ? (
            <div className="flex items-center justify-center py-6">
              <span
                className="stamp"
                style={{ color: 'var(--color-sage)', fontSize: '1.05rem' }}
              >
                <CheckCircle2 className="h-4 w-4" />
                Approved {'·'} {formatStampDate()}
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleApprove}
              className="group flex w-full items-center justify-center gap-2.5 rounded-lg bg-crimson text-paper py-3 font-display uppercase tracking-widest hover:bg-ink-deep transition-colors"
              style={{ fontWeight: 600, fontSize: '14px', letterSpacing: '0.18em' }}
            >
              <CheckCircle2 className="h-4 w-4" />
              Approve Care Plan
            </button>
          )}
        </section>
      </div>
    </div>
  )
}
