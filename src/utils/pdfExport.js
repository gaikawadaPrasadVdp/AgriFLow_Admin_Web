import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import i18n from '../lib/i18n';
import { BRAND_NAME, BRAND_LOGO_DATA_URI } from './brandLogo';

function hasNonAscii(value) {
  return /[^\x00-\x7F]/.test(String(value || ''));
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openUnicodeReport({ title, filtersText, summary = [], columns, rows }, filename, locale) {
  if (typeof window === 'undefined') return;
  const intlLocale = locale === 'te' ? 'te-IN' : locale === 'hi' ? 'hi-IN' : 'en-IN';
  const generatedLabel = new Date().toLocaleString(intlLocale);
  const html = `<!doctype html>
<html lang="${escapeHtml(locale)}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;700&family=Noto+Sans+Telugu:wght@400;700&family=Inter:wght@400;600;700&display=swap" />
<style>
  body { font-family: 'Noto Sans Telugu', 'Noto Sans Devanagari', 'Inter', sans-serif; color: #1e293b; margin: 0; padding: 28px; }
  .top { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #16a34a; padding-bottom: 12px; margin-bottom: 16px; }
  .brand { font-size: 20px; font-weight: 700; color: #16a34a; }
  .title { font-size: 15px; font-weight: 700; margin-top: 4px; }
  .meta { font-size: 11px; color: #64748b; text-align: right; }
  .summary { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 14px; margin-bottom: 16px; font-size: 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th { background: #16a34a; color: #fff; text-align: left; padding: 8px; }
  td { border-bottom: 1px solid #e2e8f0; padding: 7px 8px; }
  tr:nth-child(even) td { background: #f8fafc; }
  .footer { margin-top: 16px; font-size: 11px; font-weight: 700; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  <div class="top">
    <div>
      <div class="brand">${escapeHtml(BRAND_NAME)}</div>
      <div class="title">${escapeHtml(title)}</div>
    </div>
    <div class="meta">
      <div>${escapeHtml(generatedLabel)}</div>
      ${filtersText ? `<div>${escapeHtml(filtersText)}</div>` : ''}
    </div>
  </div>
  ${summary.length ? `<div class="summary">${summary.map((s) => `<div>${escapeHtml(s)}</div>`).join('')}</div>` : ''}
  <table>
    <thead><tr>${columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table>
  <div class="footer">${escapeHtml(i18n.t('common.total', 'Total'))}: ${rows.length}</div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 300); };</script>
</body>
</html>`;
  const win = window.open('', '_blank', 'width=960,height=900');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  } else {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename.replace(/\.pdf$/i, '')}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }
}

/**
 * Builds a standardized Sri Siva Sai Seeds PDF report:
 * logo/title header, generated date, filters line, summary block,
 * data table, total record count, and a footer on every page.
 */
export function buildPDFReport({ title, filtersText, summary = [], columns, rows }) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  try {
    doc.addImage(BRAND_LOGO_DATA_URI, 'JPEG', 14, 8, 14, 14);
  } catch { /* logo optional — never block report generation */ }

  doc.setFont(undefined, 'bold');
  doc.setFontSize(18);
  doc.setTextColor(22, 163, 74);
  doc.text(BRAND_NAME, 32, 18);

  doc.setFontSize(12);
  doc.setTextColor(30, 41, 59);
  doc.text(title, 32, 27);

  doc.setFont(undefined, 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, pageWidth - 14, 15, { align: 'right' });
  if (filtersText) {
    doc.text(filtersText, pageWidth - 14, 21, { align: 'right' });
  }

  doc.setDrawColor(22, 163, 74);
  doc.setLineWidth(0.6);
  doc.line(14, 31, pageWidth - 14, 31);

  let cursorY = 38;
  if (summary.length) {
    doc.setFont(undefined, 'bold');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text('Summary', 14, cursorY);
    cursorY += 5;
    doc.setFont(undefined, 'normal');
    doc.setTextColor(71, 85, 105);
    summary.forEach(line => {
      doc.text(line, 14, cursorY);
      cursorY += 5;
    });
    cursorY += 2;
  }

  autoTable(doc, {
    startY: cursorY,
    head: [columns],
    body: rows,
    styles: { fontSize: 8, cellPadding: 3, overflow: 'linebreak' },
    headStyles: { fillColor: [22, 163, 74], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  const finalY = doc.lastAutoTable ? doc.lastAutoTable.finalY : cursorY;
  doc.setFont(undefined, 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(`Total Records: ${rows.length}`, 14, finalY + 8);

  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont(undefined, 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`${BRAND_NAME} — System Generated Report`, 14, pageHeight - 10);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - 14, pageHeight - 10, { align: 'right' });
  }

  return doc;
}

export function downloadPDFReport(opts, filename) {
  const locale = opts?.locale || i18n.language || 'en';
  const needsUnicode =
    locale === 'te' ||
    locale === 'hi' ||
    hasNonAscii(opts?.title) ||
    (opts?.columns || []).some(hasNonAscii) ||
    (opts?.rows || []).some((r) => Array.isArray(r) && r.some(hasNonAscii));

  if (needsUnicode) {
    openUnicodeReport(opts, filename, locale);
    return;
  }
  const doc = buildPDFReport(opts);
  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export default { buildPDFReport, downloadPDFReport };
