import { useState } from 'react'
import {
  CheckCircle2,
  FileDown,
  FileText,
  Pencil,
  Save,
  X,
  MessageSquare,
  ExternalLink,
} from 'lucide-react'
import { exportCarePlanAsPdf, exportCarePlanAsDocx } from '../lib/exportCarePlan'

const PRIORITY_PILL = {
  HIGH: 'bg-red-100 text-red-700',
  MEDIUM: 'bg-amber-100 text-amber-700',
  LOW: 'bg-slate-100 text-slate-700',
}

const CATEGORY_DOT = {
  FINANCIAL: 'bg-red-500',
  SOCIAL: 'bg-amber-500',
  CLINICAL: 'bg-sky-500',
  ACCESS: 'bg-orange-500',
}

export default function CarePlan({
  carePlan,
  patient,
  noteValue,
  onNoteChange,
  onApprove,
  onSaveEdit,
  onAskFollowUp,
  approved,
}) {
  const [editingId, setEditingId] = useState(null)
  const [draftAction, setDraftAction] = useState('')
  const [draftSpecifics, setDraftSpecifics] = useState('')

  if (!carePlan) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-sm text-slate-400">
        Care plan will appear here after analysis.
      </div>
    )
  }

  const recs = carePlan.recommendations || []

  function startEdit(rec) {
    setEditingId(rec.id)
    setDraftAction(rec.action || '')
    setDraftSpecifics(Array.isArray(rec.specifics) ? rec.specifics.join('\n') : '')
  }

  function commitEdit(rec) {
    const specifics = draftSpecifics
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.trim())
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

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-5">
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Barrier-informed care plan
        </h2>
        <p className="mt-2 text-sm text-slate-700 leading-relaxed">
          {carePlan.summary || 'No summary provided.'}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {recs.map((rec) => {
          const isEditing = editingId === rec.id
          const specifics = Array.isArray(rec.specifics) ? rec.specifics : []
          return (
            <div
              key={rec.id}
              className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm"
            >
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${CATEGORY_DOT[rec.category] || 'bg-slate-400'}`} />
                <span className="text-xs uppercase tracking-wide text-slate-500">
                  {rec.category}
                </span>
                <span
                  className={`ml-auto rounded-full px-2 py-0.5 text-xs font-medium ${
                    PRIORITY_PILL[rec.priority] || PRIORITY_PILL.LOW
                  }`}
                >
                  {rec.priority}
                </span>
              </div>
              <div className="mt-2">
                {isEditing ? (
                  <textarea
                    value={draftAction}
                    onChange={(e) => setDraftAction(e.target.value)}
                    className="w-full rounded border border-slate-300 p-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                    rows={2}
                  />
                ) : (
                  <p className="text-sm font-medium text-slate-900">{rec.action}</p>
                )}
              </div>
              {rec.rationale && !isEditing && (
                <p className="mt-1 text-xs text-slate-500">{rec.rationale}</p>
              )}
              {isEditing ? (
                <div className="mt-2">
                  <label className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-slate-500">
                    Specifics (one step per line)
                  </label>
                  <textarea
                    value={draftSpecifics}
                    onChange={(e) => setDraftSpecifics(e.target.value)}
                    rows={Math.max(3, draftSpecifics.split('\n').length)}
                    placeholder="Step 1&#10;Step 2&#10;Step 3"
                    className="w-full rounded border border-slate-300 p-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                  />
                </div>
              ) : (
                specifics.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs text-slate-700">
                    {specifics.map((step, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-0.5 text-slate-400">•</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                )
              )}
              {!isEditing && rec.resource_url && (
                <div className="mt-2">
                  <a
                    href={rec.resource_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs text-sky-700 hover:bg-slate-200"
                  >
                    <ExternalLink className="h-3 w-3" />
                    {rec.resource_label || 'Resource'}
                  </a>
                </div>
              )}
              {rec.coordinator_question && !isEditing && (
                <div className="mt-2 flex items-start gap-2 rounded-md border border-dashed border-slate-300 bg-slate-50 p-2 text-xs text-slate-600">
                  <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <div className="flex-1">{rec.coordinator_question}</div>
                  <button
                    type="button"
                    onClick={() => onAskFollowUp?.(rec.coordinator_question)}
                    className="shrink-0 rounded bg-slate-900 px-2 py-0.5 text-xs text-white hover:bg-slate-700"
                  >
                    Ask
                  </button>
                </div>
              )}
              <div className="mt-2 flex justify-end gap-2 text-xs">
                {isEditing ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="flex items-center gap-1 rounded px-2 py-1 text-slate-500 hover:bg-slate-100"
                    >
                      <X className="h-3 w-3" /> Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => commitEdit(rec)}
                      className="flex items-center gap-1 rounded bg-sky-700 px-2 py-1 text-white hover:bg-sky-800"
                    >
                      <Save className="h-3 w-3" /> Save edit
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => startEdit(rec)}
                    className="flex items-center gap-1 rounded px-2 py-1 text-slate-600 hover:bg-slate-100"
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="border-t border-slate-200 pt-4">
        <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">
          Coordinator notes
        </label>
        <textarea
          value={noteValue}
          onChange={(e) => onNoteChange?.(e.target.value)}
          rows={3}
          placeholder="e.g. Neighbor drives her to dialysis on Thursdays. PCP at the clinic on Halsted."
          className="w-full rounded-md border border-slate-300 p-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30"
        />
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onApprove}
          disabled={approved}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-emerald-700 disabled:bg-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4" />
          {approved ? 'Plan approved' : 'Approve plan'}
        </button>
        <button
          type="button"
          onClick={handleExportPdf}
          className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
        >
          <FileDown className="h-4 w-4" /> Export PDF
        </button>
        <button
          type="button"
          onClick={handleExportDocx}
          className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
        >
          <FileText className="h-4 w-4" /> Export DOCX
        </button>
      </div>
    </div>
  )
}
