import React, { useState, useMemo } from 'react';
import {
  Target,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Download,
  Sliders,
  Activity,
  Gauge,
} from 'lucide-react';
import {
  ACCURACY_MODELS,
  ACCURACY_CORRIDORS,
  ACCURACY_RESIDUAL_BINS,
} from '../data/adminData';

// Predicted vs Observed Ground-Truth Validation SVG Chart
function AccuracyValidationChart({ corridor }) {
  const [hoverIdx, setHoverIdx] = useState(4); // 08:00 AM peak
  const labels = corridor.labels;
  const pred = corridor.predSeries;
  const obs = corridor.obsSeries;

  const width = 540;
  const height = 192;
  const padL = 36;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const n = labels.length;

  const yMax = Math.ceil((Math.max(...pred, ...obs, 60) * 1.12) / 10) * 10;
  const getX = (i) => padL + (i / (n - 1)) * plotW;
  const getY = (v) => padT + plotH - (Math.min(yMax, Math.max(0, v)) / yMax) * plotH;
  const makePath = (arr) => arr.map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`).join(' ');

  // Shaded polygon between Predicted and Observed (error band)
  const errPoly = [
    ...pred.map((v, i) => `${getX(i).toFixed(1)},${getY(v).toFixed(1)}`),
    ...[...obs].reverse().map((v, idx) => `${getX(n - 1 - idx).toFixed(1)},${getY(v).toFixed(1)}`),
  ].join(' ');

  const residual = Number((pred[hoverIdx] - obs[hoverIdx]).toFixed(1));

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const val = Math.round(yMax * f);
          const y = getY(val);
          return (
            <g key={f}>
              <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke="var(--border-subtle)" strokeWidth="0.7" />
              <text x={padL - 5} y={y + 3} textAnchor="end" fill="var(--text-tertiary)" fontSize="8.5" fontFamily="Roboto Mono, monospace">
                {val}
              </text>
            </g>
          );
        })}

        {/* Residual Error Band */}
        <polygon points={errPoly} fill="rgba(247, 188, 45, 0.22)" />

        {/* Observed Ground Truth solid emerald */}
        <path d={makePath(obs)} fill="none" stroke="#43c78f" strokeWidth="2.2" />

        {/* Predicted TDAS Model dashed cyan */}
        <path d={makePath(pred)} fill="none" stroke="#36aec2" strokeWidth="2.0" strokeDasharray="5 3" />

        {labels.map((lbl, i) => {
          const x = getX(i);
          const isHot = hoverIdx === i;
          return (
            <g key={lbl} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoverIdx(i)}>
              {isHot && (
                <>
                  <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="var(--border-strong)" strokeDasharray="2 2" />
                  <circle cx={x} cy={getY(obs[i])} r="4" fill="#43c78f" stroke="#ffffff" strokeWidth="1.4" />
                  <circle cx={x} cy={getY(pred[i])} r="4" fill="#36aec2" stroke="#ffffff" strokeWidth="1.4" />
                </>
              )}
              <rect x={x - plotW / (n * 2)} y={padT} width={plotW / n} height={plotH} fill="transparent" />
              <text
                x={x}
                y={padT + plotH + 15}
                textAnchor="middle"
                fill={isHot ? 'var(--text-primary)' : 'var(--text-tertiary)'}
                fontSize="8.5"
                fontFamily="Roboto Mono, monospace"
              >
                {lbl}
              </text>
            </g>
          );
        })}
      </svg>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          marginTop: '6px',
          padding: '7px 10px',
          borderRadius: '8px',
          background: 'var(--bg-subcard)',
          fontSize: '11px',
        }}
      >
        <div style={{ display: 'flex', gap: '12px', color: 'var(--text-secondary)' }}>
          <span style={{ color: '#43c78f', fontWeight: 600 }}>━━ Ground Truth ({corridor.groundTruth})</span>
          <span style={{ color: '#36aec2', fontWeight: 600 }}>-- TDAS Predicted</span>
        </div>
        <div className="mono" style={{ color: 'var(--text-primary)' }}>
          {labels[hoverIdx]} · Obs <strong style={{ color: '#43c78f' }}>{obs[hoverIdx]}</strong> vs Pred{' '}
          <strong style={{ color: '#36aec2' }}>{pred[hoverIdx]} km/h</strong> · Bias{' '}
          <strong style={{ color: Math.abs(residual) > 3 ? '#f7bc2d' : '#43c78f' }}>
            {residual > 0 ? '+' : ''}
            {residual} km/h
          </strong>
        </div>
      </div>
    </div>
  );
}

export default function AccuracyDashboardView({ onToast }) {
  const [selectedModelId, setSelectedModelId] = useState('all');
  const [dateWindow, setDateWindow] = useState('Last 7 Days');
  const [corridors, setCorridors] = useState(ACCURACY_CORRIDORS);
  const [selectedCorridorId, setSelectedCorridorId] = useState('cht');
  const [auditing, setAuditing] = useState(false);

  const activeModel = useMemo(
    () => ACCURACY_MODELS.find((m) => m.id === selectedModelId) || ACCURACY_MODELS[0],
    [selectedModelId]
  );

  const activeCorridor = useMemo(
    () => corridors.find((c) => c.id === selectedCorridorId) || corridors[0],
    [corridors, selectedCorridorId]
  );

  const handleRecalibrate = (corridorId) => {
    setCorridors((prev) =>
      prev.map((c) =>
        c.id === corridorId
          ? {
              ...c,
              mae: Number(Math.max(1.2, c.mae * 0.55).toFixed(1)),
              mape: Number(Math.max(3.8, c.mape * 0.52).toFixed(1)),
              status: 'Pass',
            }
          : c
      )
    );
    const target = corridors.find((c) => c.id === corridorId);
    onToast?.(`Triggered ML recalibration for ${target?.name} — MAPE now within <6% SLA.`);
  };

  const handleRunAudit = () => {
    setAuditing(true);
    setTimeout(() => {
      setAuditing(false);
      onToast?.(`Completed TDAS Accuracy QA Audit (${activeModel.name} · ${dateWindow}) across 1,240 detectors.`);
    }, 350);
  };

  const handleExportQaCsv = () => {
    const header = 'Corridor,RoadClass,GroundTruth,Predicted_kmh,Observed_kmh,MAE_kmh,MAPE_pct,Status\n';
    const body = corridors
      .map((c) => `"${c.name}","${c.roadClass}","${c.groundTruth}",${c.predicted},${c.observed},${c.mae},${c.mape},"${c.status}"`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tdas_accuracy_qa_${selectedModelId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast?.('Downloaded Accuracy QA Validation CSV report.');
  };

  const maxBinCount = Math.max(...ACCURACY_RESIDUAL_BINS.map((b) => b.count));

  return (
    <div className="adm-scroll-page" id="page-admin-accuracy">
      {/* Top Filter & Audit Toolbar */}
      <div className="iw-toolbar">
        <div className="iw-toolbar-group">
          <select
            id="accuracy-model-select"
            className="iw-select"
            value={selectedModelId}
            onChange={(e) => setSelectedModelId(e.target.value)}
            aria-label="Select analytics model"
          >
            {ACCURACY_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <div className="tp-time-pills">
            {['Last 7 Days', 'Last 30 Days', 'Quarterly Audit'].map((w) => (
              <button
                key={w}
                type="button"
                className={`tp-pill ${dateWindow === w ? 'active' : ''}`}
                onClick={() => setDateWindow(w)}
              >
                {w}
              </button>
            ))}
          </div>
        </div>

        <div className="iw-toolbar-group">
          <button
            type="button"
            id="btn-run-accuracy-audit"
            className="tp-pill active"
            style={{ height: '32px' }}
            onClick={handleRunAudit}
          >
            <RefreshCw size={13} />
            <span>{auditing ? 'Auditing...' : 'Run Accuracy Audit'}</span>
          </button>
          <button
            type="button"
            className="btn-pill-outline"
            style={{ height: '32px', fontSize: '12px' }}
            onClick={handleExportQaCsv}
          >
            <Download size={13} /> Export QA Report CSV
          </button>
        </div>
      </div>

      {/* 4 Accuracy QA KPI Cards */}
      <div className="adm-kpi-grid-4">
        <div className="adm-kpi-card">
          <div className="iw-kpi-head">
            <span>Overall Forecast Accuracy</span>
            <Target size={14} color="#43c78f" />
          </div>
          <div className="iw-kpi-val-row">
            <span className="iw-kpi-val mono">{activeModel.accuracy.toFixed(1)}</span>
            <span className="iw-kpi-unit">%</span>
          </div>
          <div className="iw-kpi-meta">
            <span style={{ color: '#43c78f', fontWeight: 600 }}>Target ≥ 90.0%</span>
            <span className="iw-cv-badge">MAPE: {activeModel.mape}%</span>
          </div>
        </div>

        <div className="adm-kpi-card">
          <div className="iw-kpi-head">
            <span>Speed RMSE vs Ground Truth</span>
            <Gauge size={14} color="#36aec2" />
          </div>
          <div className="iw-kpi-val-row">
            <span className="iw-kpi-val mono">{activeModel.rmse.toFixed(2)}</span>
            <span className="iw-kpi-unit">km/h</span>
          </div>
          <div className="iw-kpi-meta">
            <span style={{ color: 'var(--text-secondary)' }}>1,240 CSDI Detectors</span>
            <span className="iw-cv-badge">R²: {activeModel.r2}</span>
          </div>
        </div>

        <div className="adm-kpi-card">
          <div className="iw-kpi-head">
            <span>Incident Precision / Recall</span>
            <Activity size={14} color="#f7bc2d" />
          </div>
          <div className="iw-kpi-val-row">
            <span className="iw-kpi-val mono">{activeModel.precision}%</span>
            <span className="iw-kpi-unit">/ {activeModel.recall}%</span>
          </div>
          <div className="iw-kpi-meta">
            <span style={{ color: '#43c78f', fontWeight: 600 }}>F1 Score: 0.929</span>
            <span className="iw-cv-badge">Lead: 3.2m</span>
          </div>
        </div>

        <div className="adm-kpi-card">
          <div className="iw-kpi-head">
            <span>PT ETA Within ±2 Min</span>
            <CheckCircle2 size={14} color="#9381f7" />
          </div>
          <div className="iw-kpi-val-row">
            <span className="iw-kpi-val mono">{activeModel.etaWithin2m.toFixed(1)}</span>
            <span className="iw-kpi-unit">%</span>
          </div>
          <div className="iw-kpi-meta">
            <span style={{ color: 'var(--text-secondary)' }}>Bus 91.4% · GMB 93.2%</span>
            <span className="iw-cv-badge">QA Verified</span>
          </div>
        </div>
      </div>

      {/* Main 2-Col Section: Ground Truth Validation Curve + Corridor QA Table */}
      <div className="adm-grid-equal">
        <section className="iw-card">
          <div className="iw-card-header">
            <div>
              <div className="iw-card-title">Predicted vs. Ground-Truth Speed Validation</div>
              <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                {activeCorridor.name} · {activeCorridor.roadClass}
              </div>
            </div>
            <span
              className={`adm-status-pill ${
                activeCorridor.status === 'Pass'
                  ? 'pass'
                  : activeCorridor.status === 'Review Required'
                  ? 'review'
                  : 'recalibrate'
              }`}
            >
              MAPE {activeCorridor.mape}% · {activeCorridor.status}
            </span>
          </div>

          <AccuracyValidationChart corridor={activeCorridor} />

          <div className="iw-seg-chips">
            {corridors.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`iw-seg-chip ${c.id === selectedCorridorId ? 'active' : ''}`}
                onClick={() => setSelectedCorridorId(c.id)}
              >
                {c.name.split(' (')[0]}
              </button>
            ))}
          </div>
        </section>

        <section className="iw-card">
          <div className="iw-card-header">
            <div className="iw-card-title">Corridor Accuracy Audit Matrix</div>
            <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>Click a row to inspect curve</span>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>HK Corridor &amp; Ground Truth</th>
                  <th>Pred / Obs</th>
                  <th>MAE</th>
                  <th>MAPE</th>
                  <th>QA Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {corridors.map((c) => {
                  const isSel = c.id === selectedCorridorId;
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedCorridorId(c.id)}
                      style={{
                        cursor: 'pointer',
                        background: isSel ? 'rgba(10, 129, 155, 0.14)' : undefined,
                      }}
                    >
                      <td>
                        <div style={{ fontWeight: 600, fontSize: '12px' }}>{c.name}</div>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>{c.groundTruth}</div>
                      </td>
                      <td className="mono" style={{ fontSize: '11.5px' }}>
                        {c.predicted} / {c.observed}
                      </td>
                      <td className="mono">{c.mae}</td>
                      <td
                        className="mono"
                        style={{
                          fontWeight: 700,
                          color: c.mape >= 10 ? '#ef6572' : c.mape >= 8 ? '#f7bc2d' : '#43c78f',
                        }}
                      >
                        {c.mape}%
                      </td>
                      <td>
                        <span
                          className={`adm-status-pill ${
                            c.status === 'Pass' ? 'pass' : c.status === 'Review Required' ? 'review' : 'recalibrate'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {c.status !== 'Pass' ? (
                          <button
                            type="button"
                            id={`btn-recalibrate-${c.id}`}
                            className="btn-pill-outline"
                            style={{ height: '25px', padding: '0 8px', fontSize: '11px' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRecalibrate(c.id);
                            }}
                          >
                            <Sliders size={11} /> Recalibrate
                          </button>
                        ) : (
                          <span style={{ fontSize: '11px', color: '#43c78f' }}>✓ Verified</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Bottom Row: Residual Error Distribution + Drift Alerts */}
      <div className="adm-grid-equal">
        <section className="iw-card">
          <div className="iw-card-header">
            <div className="iw-card-title">Prediction Error Distribution (Residual Bias Check)</div>
            <span className="iw-count-pill">Mean Bias: +0.18 km/h</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${ACCURACY_RESIDUAL_BINS.length}, 1fr)`, gap: '8px', alignItems: 'end', height: '130px', paddingTop: '10px' }}>
            {ACCURACY_RESIDUAL_BINS.map((b) => {
              const hPct = Math.max(8, (b.count / maxBinCount) * 100);
              const isCenter = b.bin.includes('0');
              return (
                <div key={b.bin} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', height: '100%', justifyContent: 'flex-end' }}>
                  <span className="mono" style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                    {b.count}
                  </span>
                  <div
                    style={{
                      width: '100%',
                      height: `${hPct}%`,
                      borderRadius: '5px 5px 2px 2px',
                      background: isCenter
                        ? 'linear-gradient(180deg, #43c78f, #0a819b)'
                        : 'rgba(54, 174, 194, 0.42)',
                    }}
                  />
                  <span className="mono" style={{ fontSize: '9.5px', color: 'var(--text-tertiary)', whiteSpace: 'nowrap' }}>
                    {b.bin}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="iw-card">
          <div className="iw-card-header">
            <div className="iw-card-title">
              <AlertTriangle size={14} color="#f7bc2d" />
              <span>Model Drift &amp; Ground-Truth Calibration Notes</span>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px', color: 'var(--text-secondary)' }}>
            <div style={{ padding: '9px 11px', borderRadius: '8px', background: 'var(--bg-subcard)', border: '1px solid var(--border-subtle)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>Hiram&apos;s Highway (Rural Trunk · Sai Kung):</strong> Weekend leisure surge &amp; single-lane roadworks caused +5.4 km/h speed over-estimation. Recalibrating probe-vehicle weighting restores MAPE below 5.8%.
            </div>
            <div style={{ padding: '9px 11px', borderRadius: '8px', background: 'var(--bg-subcard)', border: '1px solid var(--border-subtle)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>Gloucester Road (Wan Chai):</strong> Heavy rainstorm glare affected CCTV optical flow detectors during Red Rainstorm hours; fallback fusion with HKeToll &amp; bus GPS probes active.
            </div>
            <div style={{ padding: '9px 11px', borderRadius: '8px', background: 'var(--bg-subcard)', border: '1px solid var(--border-subtle)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>Bus &amp; GMB ETA Validation:</strong> 92.1% of real-time stop ETAs landed within ±2.0 minutes across 712 bus and 354 GMB routes.
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
