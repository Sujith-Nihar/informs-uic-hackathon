import { jsPDF } from 'jspdf'
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  ExternalHyperlink,
  AlignmentType,
} from 'docx'
import { saveAs } from 'file-saver'

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

function formatDateLong(d = new Date()) {
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
}

function formatDateIso(d = new Date()) {
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function formatCurrency(n) {
  if (typeof n !== 'number' || Number.isNaN(n)) return ''
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  })
}

function slugify(s) {
  return String(s || 'patient')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'patient'
}

function buildPatientSummary(patient) {
  const parts = []
  if (patient?.age != null) parts.push(`Age ${patient.age}`)
  if (patient?.gender) parts.push(String(patient.gender))
  if (patient?.ed_visits != null) parts.push(`${patient.ed_visits} ED visits`)
  if (patient?.ed_inpatient_total_cost != null) {
    const c = formatCurrency(patient.ed_inpatient_total_cost)
    if (c) parts.push(c)
  }
  return parts.join(' · ')
}

function ensurePatientAndPlan(patient, carePlan) {
  if (!patient || !carePlan) {
    alert('No care plan to export')
    return false
  }
  return true
}

// ---------- PDF ----------

export async function exportCarePlanAsPdf({ patient, carePlan }) {
  if (!ensurePatientAndPlan(patient, carePlan)) return

  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const marginX = 54
  const marginY = 54
  const contentWidth = pageWidth - marginX * 2
  let y = marginY

  function addLines(text, opts = {}) {
    const {
      size = 11,
      style = 'normal',
      color = [30, 41, 59],
      indent = 0,
      gap = 4,
    } = opts
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    doc.setTextColor(color[0], color[1], color[2])
    const wrapped = doc.splitTextToSize(text, contentWidth - indent)
    for (const line of wrapped) {
      if (y > pageHeight - marginY) {
        doc.addPage()
        y = marginY
      }
      doc.text(line, marginX + indent, y)
      y += size + gap
    }
  }

  function addSpace(px = 8) {
    y += px
  }

  // Title
  addLines(`Care Plan — ${patient.name || 'Patient'}`, {
    size: 20,
    style: 'bold',
    color: [15, 23, 42],
    gap: 6,
  })
  // Subtitle
  addLines(`Generated ${formatDateLong()}`, {
    size: 10,
    color: [100, 116, 139],
    gap: 4,
  })
  // Patient summary
  const summaryLine = buildPatientSummary(patient)
  if (summaryLine) {
    addLines(summaryLine, { size: 10, color: [71, 85, 105], gap: 4 })
  }
  addSpace(10)

  // Summary section
  addLines('Summary', { size: 14, style: 'bold', color: [15, 23, 42], gap: 6 })
  addLines(carePlan.summary || 'No summary provided.', { size: 11, gap: 4 })
  addSpace(10)

  // Recommendations
  addLines('Recommendations', {
    size: 14,
    style: 'bold',
    color: [15, 23, 42],
    gap: 6,
  })
  addSpace(2)

  const recs = Array.isArray(carePlan.recommendations) ? carePlan.recommendations : []
  if (recs.length === 0) {
    addLines('No recommendations.', { size: 11, color: [100, 116, 139] })
  }

  recs.forEach((rec, idx) => {
    if (y > pageHeight - marginY - 60) {
      doc.addPage()
      y = marginY
    }
    const header = `${idx + 1}. [${rec.priority || 'LOW'} · ${rec.category || 'GENERAL'}] ${
      rec.action || ''
    }`
    addLines(header, { size: 12, style: 'bold', color: [15, 23, 42], gap: 4 })
    if (rec.rationale) {
      addLines(rec.rationale, {
        size: 10,
        color: [71, 85, 105],
        indent: 12,
        gap: 3,
      })
    }
    if (Array.isArray(rec.specifics) && rec.specifics.length > 0) {
      rec.specifics.forEach((step) => {
        addLines(`• ${step}`, { size: 10, indent: 18, gap: 3 })
      })
    }
    if (rec.resource_url) {
      const label = rec.resource_label || 'Resource'
      // No leading Unicode arrow — jsPDF's default WinAnsi font has no glyph
      // for U+2197 and would corrupt the rest of the line into UTF-16 garbage.
      const linkText = `${label}: ${rec.resource_url}`
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      doc.setTextColor(2, 132, 199)
      const wrapped = doc.splitTextToSize(linkText, contentWidth - 18)
      for (const line of wrapped) {
        if (y > pageHeight - marginY) {
          doc.addPage()
          y = marginY
        }
        doc.textWithLink(line, marginX + 18, y, { url: rec.resource_url })
        y += 10 + 3
      }
    }
    addSpace(8)
  })

  const filename = `care-plan-${slugify(patient.name)}-${formatDateIso()}.pdf`
  doc.save(filename)
}

// ---------- DOCX ----------

export async function exportCarePlanAsDocx({ patient, carePlan }) {
  if (!ensurePatientAndPlan(patient, carePlan)) return

  const children = []

  children.push(
    new Paragraph({
      alignment: AlignmentType.LEFT,
      children: [
        new TextRun({
          text: `Care Plan — ${patient.name || 'Patient'}`,
          bold: true,
          size: 40,
        }),
      ],
    })
  )

  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `Generated ${formatDateLong()}`,
          italics: true,
          color: '64748B',
          size: 20,
        }),
      ],
    })
  )

  const summaryLine = buildPatientSummary(patient)
  if (summaryLine) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: summaryLine, color: '475569', size: 20 })],
      })
    )
  }

  children.push(new Paragraph({ children: [new TextRun({ text: '' })] }))

  // Summary heading
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      children: [new TextRun({ text: 'Summary', bold: true })],
    })
  )
  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: carePlan.summary || 'No summary provided.',
          size: 22,
        }),
      ],
    })
  )
  children.push(new Paragraph({ children: [new TextRun({ text: '' })] }))

  // Recommendations heading
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      children: [new TextRun({ text: 'Recommendations', bold: true })],
    })
  )

  const recs = Array.isArray(carePlan.recommendations) ? carePlan.recommendations : []
  if (recs.length === 0) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({ text: 'No recommendations.', italics: true, color: '64748B' }),
        ],
      })
    )
  }

  recs.forEach((rec, idx) => {
    children.push(
      new Paragraph({
        spacing: { before: 200 },
        children: [
          new TextRun({
            text: `${idx + 1}. [${rec.priority || 'LOW'} · ${rec.category || 'GENERAL'}] `,
            bold: true,
          }),
          new TextRun({ text: rec.action || '', bold: true }),
        ],
      })
    )
    if (rec.rationale) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: rec.rationale, italics: true, color: '475569', size: 20 }),
          ],
        })
      )
    }
    if (Array.isArray(rec.specifics) && rec.specifics.length > 0) {
      rec.specifics.forEach((step) => {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            children: [new TextRun({ text: step, size: 22 })],
          })
        )
      })
    }
    if (rec.resource_url) {
      const label = rec.resource_label || 'Resource'
      children.push(
        new Paragraph({
          children: [
            new ExternalHyperlink({
              link: rec.resource_url,
              children: [
                new TextRun({
                  text: `↗ ${label}`,
                  style: 'Hyperlink',
                  color: '0284C7',
                  underline: {},
                }),
              ],
            }),
            new TextRun({ text: ` — ${rec.resource_url}`, color: '64748B', size: 18 }),
          ],
        })
      )
    }
  })

  const doc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  })

  const blob = await Packer.toBlob(doc)
  const filename = `care-plan-${slugify(patient.name)}-${formatDateIso()}.docx`
  saveAs(blob, filename)
}
