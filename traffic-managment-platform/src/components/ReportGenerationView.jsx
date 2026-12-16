import React, { useState, useEffect } from 'react';
import {
  FileText,
  Printer,
  Download,
  Clock,
  ChevronUp,
  ChevronDown,
  Plus,
  CheckCircle2,
  Sun,
  Moon,
  Sparkles,
  Calendar,
  Mail,
  Save,
  Trash2,
} from 'lucide-react';
import { TdasLogo } from './Icons';
import { REPORT_TEMPLATES, SAVED_REPORTS_HISTORY } from '../data/analyticsReportData';

// Inline Print-Safe SVG Trend Chart inside the Live Report Paper Preview
function ReportPreviewChart({ template, paperTheme }) {
  const isLight = paperTheme === 'light';
  const primary = template.trendPrimary;
  const baseline = template.trendBaseline;
  const labels = template.trendLabels;
  const n = labels.length;

  const width = 680;
  const height = 164;
  const padL = 36;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const rawMax = Math.max(...primary, ...baseline);
  const yMax = rawMax <= 10 ? 10 : Math.ceil((rawMax * 1.15) / 10) * 10;
  const getX = (i) => padL + (i / (n - 1)) * plotW;
  const getY = (v) => padT + plotH - (Math.min(yMax, Math.max(0, v)) / yMax) * plotH;

  const pPath = primary.map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`).join(' ');
  const bPath = baseline.map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`).join(' ');
  const area = `${pPath} L ${getX(n - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${padL} ${(padT + plotH).toFixed(1)} Z`;

  const strokeGrid = isLight ? '#e2e8eb' : '#2c3e47';
  const textFill = isLight ? '#6c7d86' : '#aebcc3';
  const yTicks = [0, yMax * 0.25, yMax * 0.5, yMax * 0.75, yMax].map((v) => Number(v.toFixed(1)));

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', fontSize: '11px' }}>
        <span style={{ color: textFill, fontWeight: 600 }}>{template.trendMetric}</span>
        <div style={{ display: 'flex', gap: '12px', color: textFill }}>
          <span>
            <span style={{ color: template.accent, fontWeight: 700 }}>━━</span> Observed
          </span>
          <span>
            <span style={{ color: '#9381f7', fontWeight: 700 }}>- -</span> Typical Baseline
          </span>
        </div>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {yTicks.map((tk) => {
          const y = getY(tk);
          return (
            <g key={tk}>
              <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke={strokeGrid} strokeWidth="0.9" />
              <text x={padL - 6} y={y + 3} textAnchor="end" fill={textFill} fontSize="9" fontFamily="Roboto Mono, monospace">
                {tk}
              </text>
            </g>
          );
        })}
        <path d={area} fill={template.accent} fillOpacity="0.16" />
        <path d={bPath} fill="none" stroke="#9381f7" strokeWidth="1.6" strokeDasharray="4 3" />
        <path d={pPath} fill="none" stroke={template.accent} strokeWidth="2.4" />
        {labels.map((lbl, i) => (
          <g key={lbl}>
            <circle cx={getX(i)} cy={getY(primary[i])} r="3" fill={template.accent} />
            <text
              x={getX(i)}
              y={padT + plotH + 16}
              textAnchor="middle"
              fill={textFill}
              fontSize="9"
              fontFamily="Roboto Mono, monospace"
            >
              {lbl}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function ReportGenerationView({
  initialCustomBlock = null,
  onClearInitialCustomBlock,
  onToast,
}) {
  const [templateId, setTemplateId] = useState('daily_monitoring');
  const activeTemplate =
    REPORT_TEMPLATES.find((t) => t.id === templateId) || REPORT_TEMPLATES[0];

  const [reportTitle, setReportTitle] = useState(activeTemplate.defaultTitle);
  const [reportScope, setReportScope] = useState(activeTemplate.defaultScope);
  const [dateFrom, setDateFrom] = useState('2026-12-13');
  const [dateTo, setDateTo] = useState('2026-12-14');
  const [authorName, setAuthorName] = useState('William Chan · ETCC Operations');
  const [schedule, setSchedule] = useState(activeTemplate.defaultSchedule);
  const [summaryText, setSummaryText] = useState(activeTemplate.defaultSummary);
  const [sections, setSections] = useState(activeTemplate.sections);
  const [customBlocks, setCustomBlocks] = useState([]);
  const [paperTheme, setPaperTheme] = useState('light'); // 'light' | 'dark'
  const [historyList, setHistoryList] = useState(SAVED_REPORTS_HISTORY);

  // If user clicked "Add Query to 5.2 Report" from 5.1 Data Analytics
  useEffect(() => {
    if (!initialCustomBlock) return;
    const blockId = `custom-${Date.now()}`;
    const nextBlock = {
      id: blockId,
      title: `Data Query Extract: ${initialCustomBlock.indicatorName}`,
      scope: initialCustomBlock.spatialScope,
      value: initialCustomBlock.value,
      note: `Imported live from 5.1 Data Analytics flexible query (${initialCustomBlock.spatialScope}).`,
    };
    setCustomBlocks((prev) => [...prev, nextBlock]);
    setSections((prev) => [
      ...prev,
      { id: blockId, title: nextBlock.title, enabled: true, type: 'custom_block' },
    ]);
    onClearInitialCustomBlock?.();
  }, [initialCustomBlock, onClearInitialCustomBlock]);

  const handleSelectTemplate = (tpl) => {
    setTemplateId(tpl.id);
    setReportTitle(tpl.defaultTitle);
    setReportScope(tpl.defaultScope);
    setSchedule(tpl.defaultSchedule);
    setSummaryText(tpl.defaultSummary);
    setSections(tpl.sections.map((s) => ({ ...s })));
    setCustomBlocks([]);
    onToast?.(`Loaded premade template: ${tpl.name}`);
  };

  const toggleSection = (secId) => {
    setSections((prev) =>
      prev.map((s) => (s.id === secId ? { ...s, enabled: !s.enabled } : s))
    );
  };

  const moveSection = (idx, dir) => {
    setSections((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const addCustomIndicatorBlock = () => {
    const id = `custom-${Date.now()}`;
    const block = {
      id,
      title: `Custom Analytics Addendum #${customBlocks.length + 1}`,
      scope: reportScope,
      value: '99.4% Telemetry Uptime · 1,240 Detectors',
      note: 'Supplemental Hong Kong CSDI traffic detector & public transport corridor verification block.',
    };
    setCustomBlocks((prev) => [...prev, block]);
    setSections((prev) => [
      ...prev,
      { id, title: block.title, enabled: true, type: 'custom_block' },
    ]);
    onToast?.('Appended custom analytics block to report.');
  };

  const removeCustomBlock = (id) => {
    setCustomBlocks((prev) => prev.filter((b) => b.id !== id));
    setSections((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSaveToArchive = () => {
    const entry = {
      id: `rep-${Date.now()}`,
      templateId: activeTemplate.id,
      title: reportTitle.slice(0, 48),
      date: '14 Dec 2026, Just now',
      status: schedule.includes('Daily') ? 'Scheduled Daily' : 'Ready',
      format: 'PDF + HTML',
    };
    setHistoryList((prev) => [entry, ...prev]);
    onToast?.(`Saved "${activeTemplate.name}" to Reports Archive.`);
  };

  const handleExportHtml = () => {
    const kpiHtml = activeTemplate.kpis
      .map(
        (k) =>
          `<div style="flex:1;padding:10px;border:1px solid #d3dde2;border-radius:8px;background:#f5f8fa"><div style="font-size:11px;color:#52656e">${k.label}</div><div style="font-size:20px;font-weight:700;margin-top:4px">${k.value} <span style="font-size:11px;font-weight:500">${k.unit}</span></div><div style="font-size:11px;color:#0a819b">${k.delta}</div></div>`
      )
      .join('');

    const tableRowsHtml = activeTemplate.tableRows
      .map((r) => `<tr>${r.map((c) => `<td style="padding:7px 8px;border-bottom:1px solid #e2e8eb">${c}</td>`).join('')}</tr>`)
      .join('');

    const htmlDoc = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${reportTitle}</title></head><body style="font-family:Roboto,Arial,sans-serif;max-width:860px;margin:24px auto;color:#18242a;line-height:1.5">
      <div style="border-bottom:3px solid ${activeTemplate.accent};padding-bottom:12px;margin-bottom:18px">
        <div style="font-size:11px;font-weight:700;color:${activeTemplate.accent};letter-spacing:0.06em">TRANSPORT DEPARTMENT · HKSAR GOVERNMENT · TDAS (${activeTemplate.code})</div>
        <h1 style="margin:6px 0 4px;font-size:22px">${reportTitle}</h1>
        <div style="font-size:12px;color:#52656e">Period: ${dateFrom} to ${dateTo} &nbsp;|&nbsp; Scope: ${reportScope} &nbsp;|&nbsp; Prepared by: ${authorName}</div>
      </div>
      <div style="background:#f5f8fa;border-left:4px solid ${activeTemplate.accent};padding:12px 14px;border-radius:6px;margin-bottom:16px"><strong>Executive Summary:</strong> ${summaryText}</div>
      <div style="display:flex;gap:10px;margin-bottom:18px">${kpiHtml}</div>
      <h3 style="margin-bottom:8px">${activeTemplate.sections[3]?.title || 'Key Data Summary'}</h3>
      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:18px"><thead><tr>${activeTemplate.tableColumns
        .map((h) => `<th style="text-align:left;padding:7px 8px;background:#f1f5f7;border-bottom:1px solid #cbd5da">${h}</th>`)
        .join('')}</tr></thead><tbody>${tableRowsHtml}</tbody></table>
      <h3>Operational Recommendations</h3><ul>${activeTemplate.recommendations
        .map((rec) => `<li>${rec}</li>`)
        .join('')}</ul>
      <footer style="margin-top:24px;padding-top:10px;border-top:1px solid #e2e8eb;font-size:11px;color:#6c7d86">Generated by Hong Kong Traffic Data Analytics System (TDAS 5.2 Report Builder)</footer>
    </body></html>`;

    const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTemplate.code.toLowerCase()}_${dateTo}.html`;
    a.click();
    URL.revokeObjectURL(url);
    onToast?.(`Exported standalone HTML report (${activeTemplate.code}).`);
  };

  const handleExportCsvBundle = () => {
    const header = activeTemplate.tableColumns.join(',') + '\n';
    const rows = activeTemplate.tableRows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTemplate.code.toLowerCase()}_data.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast?.(`Downloaded CSV data tables for ${activeTemplate.name}.`);
  };

  const isLightPaper = paperTheme === 'light';
  const mutedPaperText = isLightPaper ? '#52656e' : '#aebcc3';
  const subBorder = isLightPaper ? '#e2e8eb' : '#2c3e47';

  return (
    <div className="tp-page" id="page-report-generation">
      <div className="rg-studio">
        {/* ================= LEFT COLUMN: 4 PREMADE TEMPLATES + ARCHIVE ================= */}
        <aside className="rg-col" aria-label="Report Templates">
          <div className="iw-card-header">
            <div className="iw-card-title">
              <Sparkles size={14} color="var(--text-accent)" />
              <span>Premade Templates</span>
            </div>
            <span className="iw-count-pill">4</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {REPORT_TEMPLATES.map((tpl) => {
              const isSel = tpl.id === templateId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  id={`rg-template-${tpl.id}`}
                  className={`rg-template-card ${isSel ? 'active' : ''}`}
                  onClick={() => handleSelectTemplate(tpl)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <span
                      className="mono"
                      style={{
                        fontSize: '10px',
                        fontWeight: 700,
                        padding: '1px 6px',
                        borderRadius: '4px',
                        background: `${tpl.accent}26`,
                        color: tpl.accent,
                      }}
                    >
                      {tpl.code}
                    </span>
                    <span style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>{tpl.badge}</span>
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginTop: '2px' }}>
                    {tpl.name}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: '15px' }}>
                    {tpl.sections.length} modular sections · {tpl.defaultSchedule}
                  </div>
                </button>
              );
            })}
          </div>

          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <div className="iw-filter-section-title">
              <span>Saved &amp; Scheduled Archive</span>
              <span className="mono">{historyList.length}</span>
            </div>
            {historyList.map((item) => (
              <button
                key={item.id}
                type="button"
                className="rg-section-item"
                style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '3px', cursor: 'pointer', textAlign: 'left', width: '100%' }}
                onClick={() => {
                  const found = REPORT_TEMPLATES.find((t) => t.id === item.templateId);
                  if (found) handleSelectTemplate(found);
                }}
              >
                <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-primary)' }}>{item.title}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                  <span>{item.date}</span>
                  <span style={{ color: 'var(--text-accent)', fontWeight: 600 }}>{item.status}</span>
                </div>
              </button>
            ))}
          </div>
        </aside>

        {/* ================= MIDDLE COLUMN: REPORT BUILDER CONFIGURATOR ================= */}
        <section className="rg-col" aria-label="Report Configuration">
          <div className="iw-card-header">
            <div className="iw-card-title">
              <FileText size={14} color="var(--text-accent)" />
              <span>Report Builder</span>
            </div>
            <button
              type="button"
              id="rg-btn-save-archive"
              className="news-link"
              style={{ fontSize: '11.5px' }}
              onClick={handleSaveToArchive}
            >
              <Save size={12} /> Save Draft
            </button>
          </div>

          <div>
            <label className="rg-field-label" htmlFor="rg-title-input">
              Report Title
            </label>
            <input
              id="rg-title-input"
              type="text"
              className="rg-input"
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div>
              <label className="rg-field-label">Period From</label>
              <input type="date" className="rg-input" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
            <div>
              <label className="rg-field-label">Period To</label>
              <input type="date" className="rg-input" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="rg-field-label">Geographic / Corridor Scope</label>
            <input
              type="text"
              className="rg-input"
              value={reportScope}
              onChange={(e) => setReportScope(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div>
              <label className="rg-field-label">Prepared By</label>
              <input
                type="text"
                className="rg-input"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
              />
            </div>
            <div>
              <label className="rg-field-label">Auto-Schedule</label>
              <select
                className="iw-select"
                style={{ width: '100%', height: '31px', fontSize: '11.5px' }}
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
              >
                <option value="Daily · 08:00 HKT">Daily · 08:00 HKT</option>
                <option value="Weekly · Mon 08:30 HKT">Weekly · Mon 08:30 HKT</option>
                <option value="Monthly · HKO Event Summary">Monthly · HKO Event Summary</option>
                <option value="On-Demand · Post-Event">On-Demand · Post-Event</option>
                <option value="Triggered · Post-Clearance">Triggered · Post-Clearance</option>
              </select>
            </div>
          </div>

          <div>
            <label className="rg-field-label">Executive Summary &amp; Commentary</label>
            <textarea
              className="rg-textarea"
              value={summaryText}
              onChange={(e) => setSummaryText(e.target.value)}
            />
          </div>

          {/* Modular Sections Reorder & Toggle */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div className="iw-filter-section-title">
              <span>Report Sections ({sections.filter((s) => s.enabled).length}/{sections.length})</span>
              <button
                type="button"
                id="rg-btn-add-block"
                onClick={addCustomIndicatorBlock}
                style={{ color: 'var(--text-accent)', fontSize: '11px', textTransform: 'none', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
              >
                <Plus size={12} /> Add Block
              </button>
            </div>

            {sections.map((sec, idx) => (
              <div key={sec.id} className="rg-section-item">
                <label style={{ display: 'flex', alignItems: 'center', gap: '7px', cursor: 'pointer', minWidth: 0, flex: 1 }}>
                  <input
                    type="checkbox"
                    checked={sec.enabled}
                    onChange={() => toggleSection(sec.id)}
                    style={{ accentColor: 'var(--primary-400)', flexShrink: 0 }}
                  />
                  <span
                    style={{
                      fontSize: '11.5px',
                      color: sec.enabled ? 'var(--text-primary)' : 'var(--text-tertiary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {sec.title}
                  </span>
                </label>

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
                  <button
                    type="button"
                    className="widget-menu-btn"
                    onClick={() => moveSection(idx, -1)}
                    disabled={idx === 0}
                    title="Move up"
                  >
                    <ChevronUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="widget-menu-btn"
                    onClick={() => moveSection(idx, 1)}
                    disabled={idx === sections.length - 1}
                    title="Move down"
                  >
                    <ChevronDown size={13} />
                  </button>
                  {sec.type === 'custom_block' && (
                    <button
                      type="button"
                      className="widget-menu-btn"
                      onClick={() => removeCustomBlock(sec.id)}
                      title="Remove custom block"
                    >
                      <Trash2 size={12} color="#ef6572" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              padding: '8px 10px',
              borderRadius: '8px',
              background: 'var(--bg-subcard)',
              border: '1px solid var(--border-subtle)',
              fontSize: '11px',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
            }}
          >
            <Mail size={13} color="var(--text-accent)" />
            <span>Distribution: etcc-ops@td.gov.hk, td-directorate@td.gov.hk</span>
          </div>
        </section>

        {/* ================= RIGHT COLUMN: LIVE WYSIWYG REPORT PREVIEW ================= */}
        <section className="rg-preview-shell" id="rg-live-preview">
          <div className="rg-preview-toolbar">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '12.5px', fontWeight: 700 }}>Live Document Preview</span>
              <div className="iw-tabs">
                <button
                  type="button"
                  className={`iw-tab-btn ${paperTheme === 'light' ? 'active' : ''}`}
                  onClick={() => setPaperTheme('light')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <Sun size={11} /> Paper
                </button>
                <button
                  type="button"
                  className={`iw-tab-btn ${paperTheme === 'dark' ? 'active' : ''}`}
                  onClick={() => setPaperTheme('dark')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <Moon size={11} /> Dark Brief
                </button>
              </div>
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
              <button
                type="button"
                id="rg-btn-export-csv"
                className="btn-pill-outline"
                style={{ height: '30px', fontSize: '11.5px', padding: '0 10px' }}
                onClick={handleExportCsvBundle}
              >
                <Download size={12} /> CSV Data
              </button>
              <button
                type="button"
                id="rg-btn-export-html"
                className="btn-pill-outline"
                style={{ height: '30px', fontSize: '11.5px', padding: '0 10px' }}
                onClick={handleExportHtml}
              >
                <Download size={12} /> Export HTML
              </button>
              <button
                type="button"
                id="rg-btn-print-pdf"
                className="tp-pill active"
                style={{ height: '30px', fontSize: '11.5px', padding: '0 12px' }}
                onClick={() => {
                  onToast?.('Opening print dialog to save PDF report.');
                  window.print();
                }}
              >
                <Printer size={12} /> Print / Save PDF
              </button>
            </div>
          </div>

          <div className="rg-preview-scroll">
            <article className={`rg-paper ${isLightPaper ? 'paper-light' : 'paper-dark'}`}>
              {/* Official TDAS Report Masthead */}
              <header
                style={{
                  borderBottom: `3px solid ${activeTemplate.accent}`,
                  paddingBottom: '12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                  <TdasLogo size={32} />
                  <div>
                    <div
                      className="mono"
                      style={{ fontSize: '10px', fontWeight: 700, color: activeTemplate.accent, letterSpacing: '0.05em' }}
                    >
                      TRANSPORT DEPARTMENT · HKSAR GOVERNMENT · {activeTemplate.code}
                    </div>
                    <h2 style={{ fontSize: '18px', fontWeight: 700, lineHeight: 1.25, marginTop: '3px' }}>
                      {reportTitle}
                    </h2>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '11px', color: mutedPaperText, marginTop: '5px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Calendar size={11} /> {dateFrom} to {dateTo}
                      </span>
                      <span>Scope: {reportScope}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={11} /> {schedule}
                      </span>
                    </div>
                  </div>
                </div>

                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: '999px',
                    background: `${activeTemplate.accent}22`,
                    color: activeTemplate.accent,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {activeTemplate.badge}
                </span>
              </header>

              {/* Dynamic Ordered Sections */}
              {sections
                .filter((sec) => sec.enabled)
                .map((sec, idx) => {
                  const secNum = `${idx + 1}.`;
                  if (sec.type === 'summary') {
                    return (
                      <div key={sec.id}>
                        <h3 style={{ fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}>
                          {secNum} {sec.title}
                        </h3>
                        <div
                          style={{
                            borderLeft: `3.5px solid ${activeTemplate.accent}`,
                            background: isLightPaper ? '#f5f8fa' : '#1e2c33',
                            padding: '10px 13px',
                            borderRadius: '0 8px 8px 0',
                            fontSize: '12px',
                            lineHeight: 1.55,
                          }}
                        >
                          {summaryText}
                        </div>
                      </div>
                    );
                  }

                  if (sec.type === 'kpis') {
                    return (
                      <div key={sec.id}>
                        <h3 style={{ fontSize: '13px', fontWeight: 700, marginBottom: '7px' }}>
                          {secNum} {sec.title}
                        </h3>
                        <div className="rg-paper-kpi-grid">
                          {activeTemplate.kpis.map((kpi) => (
                            <div key={kpi.label} className="rg-paper-kpi">
                              <div style={{ fontSize: '10.5px', color: mutedPaperText }}>{kpi.label}</div>
                              <div style={{ display: 'flex', alignItems: 'baseline', gap: '3px', marginTop: '4px' }}>
                                <span className="mono" style={{ fontSize: '19px', fontWeight: 700 }}>
                                  {kpi.value}
                                </span>
                                <span style={{ fontSize: '10.5px', color: mutedPaperText }}>{kpi.unit}</span>
                              </div>
                              <div
                                className="mono"
                                style={{
                                  fontSize: '10px',
                                  marginTop: '3px',
                                  fontWeight: 600,
                                  color: kpi.positive ? '#20a974' : '#ef6572',
                                }}
                              >
                                {kpi.delta}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }

                  if (sec.type === 'chart_trend') {
                    return (
                      <div key={sec.id}>
                        <h3 style={{ fontSize: '13px', fontWeight: 700, marginBottom: '7px' }}>
                          {secNum} {sec.title}
                        </h3>
                        <div
                          style={{
                            border: `1px solid ${subBorder}`,
                            borderRadius: '8px',
                            padding: '10px 12px',
                          }}
                        >
                          <ReportPreviewChart template={activeTemplate} paperTheme={paperTheme} />
                        </div>
                      </div>
                    );
                  }

                  if (sec.type === 'table_tunnels') {
                    return (
                      <div key={sec.id}>
                        <h3 style={{ fontSize: '13px', fontWeight: 700, marginBottom: '7px' }}>
                          {secNum} {sec.title}
                        </h3>
                        <table className="rg-paper-table">
                          <thead>
                            <tr>
                              {activeTemplate.tableColumns.map((col) => (
                                <th key={col}>{col}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {activeTemplate.tableRows.map((row, rIdx) => (
                              <tr key={rIdx}>
                                {row.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className={cIdx > 0 ? 'mono' : undefined}
                                    style={{ fontWeight: cIdx === 0 ? 600 : 400 }}
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  }

                  if (sec.type === 'table_pt') {
                    return (
                      <div key={sec.id}>
                        <h3 style={{ fontSize: '13px', fontWeight: 700, marginBottom: '7px' }}>
                          {secNum} {sec.title}
                        </h3>
                        <table className="rg-paper-table">
                          <thead>
                            <tr>
                              {activeTemplate.secondaryColumns.map((col) => (
                                <th key={col}>{col}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {activeTemplate.secondaryRows.map((row, rIdx) => (
                              <tr key={rIdx}>
                                {row.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className={cIdx > 0 ? 'mono' : undefined}
                                    style={{ fontWeight: cIdx === 0 ? 600 : 400 }}
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  }

                  if (sec.type === 'notes_recs') {
                    return (
                      <div key={sec.id}>
                        <h3 style={{ fontSize: '13px', fontWeight: 700, marginBottom: '7px' }}>
                          {secNum} {sec.title}
                        </h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {activeTemplate.recommendations.map((rec, rIdx) => (
                            <div
                              key={rIdx}
                              style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '7px',
                                fontSize: '11.5px',
                                lineHeight: 1.5,
                              }}
                            >
                              <CheckCircle2 size={13} color={activeTemplate.accent} style={{ marginTop: '2px', flexShrink: 0 }} />
                              <span>{rec}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }

                  if (sec.type === 'custom_block') {
                    const blk = customBlocks.find((b) => b.id === sec.id);
                    if (!blk) return null;
                    return (
                      <div key={sec.id}>
                        <h3 style={{ fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}>
                          {secNum} {blk.title}
                        </h3>
                        <div
                          style={{
                            border: `1px dashed ${activeTemplate.accent}`,
                            borderRadius: '8px',
                            padding: '10px 12px',
                            fontSize: '12px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '10px',
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 600 }}>{blk.scope}</div>
                            <div style={{ fontSize: '11px', color: mutedPaperText, marginTop: '2px' }}>{blk.note}</div>
                          </div>
                          <span className="mono" style={{ fontSize: '14px', fontWeight: 700, color: activeTemplate.accent }}>
                            {blk.value}
                          </span>
                        </div>
                      </div>
                    );
                  }

                  return null;
                })}

              {/* Official Report Footer */}
              <footer
                style={{
                  borderTop: `1px solid ${subBorder}`,
                  paddingTop: '10px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '10.5px',
                  color: mutedPaperText,
                }}
              >
                <span>Prepared by: {authorName}</span>
                <span className="mono">TDAS 5.2 · Hong Kong Transport Department</span>
              </footer>
            </article>
          </div>
        </section>
      </div>
    </div>
  );
}
