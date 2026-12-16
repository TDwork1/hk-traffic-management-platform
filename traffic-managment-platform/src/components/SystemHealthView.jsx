import React, { useState, useMemo } from 'react';
import {
  Activity,
  Server,
  Radio,
  Cpu,
  RefreshCw,
  Download,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Wifi,
} from 'lucide-react';
import {
  ADMIN_DATA_FEEDS,
  SYSTEM_TELEMETRY_24H,
  SYSTEM_CLUSTER_NODES,
  SYSTEM_AUDIT_EVENTS,
} from '../data/adminData';

function ClusterTelemetryChart({ metric }) {
  const [hoverIdx, setHoverIdx] = useState(9); // 18:00 peak
  const labels = SYSTEM_TELEMETRY_24H.labels;
  const primary =
    metric === 'latency'
      ? SYSTEM_TELEMETRY_24H.latency
      : metric === 'cpu'
      ? SYSTEM_TELEMETRY_24H.cpu
      : SYSTEM_TELEMETRY_24H.throughput;
  const secondary = metric === 'cpu' ? SYSTEM_TELEMETRY_24H.memory : null;

  const unit = metric === 'latency' ? 'ms' : metric === 'cpu' ? '%' : 'k req/m';
  const yMax = metric === 'latency' ? 80 : metric === 'cpu' ? 100 : 20;

  const width = 480;
  const height = 180;
  const padL = 36;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const n = labels.length;

  const getX = (i) => padL + (i / (n - 1)) * plotW;
  const getY = (v) => padT + plotH - (Math.min(yMax, Math.max(0, v)) / yMax) * plotH;
  const makePath = (arr) => arr.map((v, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`).join(' ');
  const areaPath = `${makePath(primary)} L ${getX(n - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${padL} ${(padT + plotH).toFixed(1)} Z`;

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        <defs>
          <linearGradient id="admHealthGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#36aec2" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#36aec2" stopOpacity="0.02" />
          </linearGradient>
        </defs>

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

        <path d={areaPath} fill="url(#admHealthGrad)" />
        {secondary && <path d={makePath(secondary)} fill="none" stroke="#9381f7" strokeWidth="1.7" strokeDasharray="4 3" />}
        <path d={makePath(primary)} fill="none" stroke="#36aec2" strokeWidth="2.2" />

        {labels.map((lbl, i) => {
          const x = getX(i);
          const isHot = hoverIdx === i;
          return (
            <g key={lbl} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoverIdx(i)}>
              {isHot && (
                <>
                  <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="var(--border-strong)" strokeDasharray="2 2" />
                  <circle cx={x} cy={getY(primary[i])} r="4" fill="#36aec2" stroke="#ffffff" strokeWidth="1.5" />
                  {secondary && <circle cx={x} cy={getY(secondary[i])} r="3.4" fill="#9381f7" stroke="#ffffff" strokeWidth="1.2" />}
                </>
              )}
              <rect x={x - plotW / (n * 2)} y={padT} width={plotW / n} height={plotH} fill="transparent" />
              {i % 2 === 0 && (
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
              )}
            </g>
          );
        })}
      </svg>

      <div
        className="mono"
        style={{
          marginTop: '6px',
          padding: '6px 10px',
          borderRadius: '8px',
          background: 'var(--bg-subcard)',
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '11px',
          color: 'var(--text-primary)',
        }}
      >
        <span>{labels[hoverIdx]} HKT</span>
        <span>
          {metric === 'cpu' ? 'CPU' : metric === 'latency' ? 'Avg Latency' : 'Throughput'}:{' '}
          <strong style={{ color: '#36aec2' }}>
            {primary[hoverIdx]} {unit}
          </strong>
          {secondary && (
            <>
              {' '}· Memory: <strong style={{ color: '#9381f7' }}>{secondary[hoverIdx]}%</strong>
            </>
          )}
        </span>
      </div>
    </div>
  );
}

export default function SystemHealthView({ onToast }) {
  const [feeds, setFeeds] = useState(ADMIN_DATA_FEEDS);
  const [statusFilter, setStatusFilter] = useState('All');
  const [telemetryTab, setTelemetryTab] = useState('latency'); // 'latency' | 'cpu' | 'throughput'
  const [events, setEvents] = useState(SYSTEM_AUDIT_EVENTS);

  const filteredFeeds = useMemo(() => {
    if (statusFilter === 'All') return feeds;
    return feeds.filter((f) => f.status === statusFilter);
  }, [feeds, statusFilter]);

  const healthyCount = feeds.filter((f) => f.status === 'Healthy').length;

  const handlePingFeed = (feedId) => {
    setFeeds((prev) =>
      prev.map((f) =>
        f.id === feedId
          ? {
              ...f,
              status: 'Healthy',
              latencyMs: Math.max(20, Math.min(72, Math.round(f.latencyMs * 0.45))),
              freshness: 'Just now',
              uptime: Math.min(99.99, Number((f.uptime + 0.35).toFixed(2))),
            }
          : f
      )
    );
    const target = feeds.find((f) => f.id === feedId);
    setEvents((prev) => [
      {
        id: `ev-${Date.now()}`,
        time: new Date().toTimeString().slice(0, 8),
        severity: 'Success',
        service: target?.name || 'Data Feed',
        message: 'Manual health ping succeeded; feed connection verified & latency stabilized.',
      },
      ...prev,
    ]);
    onToast?.(`Refreshed "${target?.name}" — status verified Healthy.`);
  };

  const handleRunFullCheck = () => {
    setFeeds((prev) =>
      prev.map((f) => ({
        ...f,
        status: 'Healthy',
        freshness: 'Just now',
        latencyMs: f.latencyMs > 120 ? 54 : f.latencyMs,
      }))
    );
    onToast?.('System-wide diagnostic health check passed across all 10 live HK feeds.');
  };

  const handleExportLogs = () => {
    const header = 'Time,Severity,Service,Message\n';
    const body = events.map((e) => `"${e.time}","${e.severity}","${e.service}","${e.message}"`).join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tdas_system_health_events.csv';
    a.click();
    URL.revokeObjectURL(url);
    onToast?.('Exported TDAS System Health & Audit Logs CSV.');
  };

  return (
    <div className="adm-scroll-page" id="page-admin-health">
      {/* Top Action Bar */}
      <div className="iw-toolbar">
        <div className="iw-toolbar-group">
          <span className="adm-status-pill healthy">
            <CheckCircle2 size={13} /> All Core TDAS Services Operational
          </span>
          <span style={{ fontSize: '12px', color: 'var(--text-tertiary)' }}>
            GovCloud HK Region · Last telemetry sync: <strong className="mono">Just now</strong>
          </span>
        </div>

        <div className="iw-toolbar-group">
          <button
            type="button"
            id="btn-run-health-check"
            className="btn-pill-outline"
            style={{ height: '32px', fontSize: '12px' }}
            onClick={handleRunFullCheck}
          >
            <RefreshCw size={13} /> Run Full Health Check
          </button>
          <button
            type="button"
            className="btn-pill-outline"
            style={{ height: '32px', fontSize: '12px' }}
            onClick={handleExportLogs}
          >
            <Download size={13} /> Export Diagnostics CSV
          </button>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="adm-kpi-grid-4">
        <div className="adm-kpi-card">
          <div className="iw-kpi-head">
            <span>Platform Uptime (30d)</span>
            <Activity size={14} color="#43c78f" />
          </div>
          <div className="iw-kpi-val-row">
            <span className="iw-kpi-val mono">99.94</span>
            <span className="iw-kpi-unit">%</span>
          </div>
          <div className="iw-kpi-meta">
            <span style={{ color: '#43c78f', fontWeight: 600 }}>Exceeds 99.9% SLA</span>
            <span className="iw-cv-badge">0 Sev-1</span>
          </div>
        </div>

        <div className="adm-kpi-card">
          <div className="iw-kpi-head">
            <span>Live Data Feeds Healthy</span>
            <Radio size={14} color="var(--text-accent)" />
          </div>
          <div className="iw-kpi-val-row">
            <span className="iw-kpi-val mono">
              {healthyCount} / {feeds.length}
            </span>
          </div>
          <div className="iw-kpi-meta">
            <span style={{ color: healthyCount === feeds.length ? '#43c78f' : '#f7bc2d', fontWeight: 600 }}>
              {healthyCount === feeds.length ? 'All feeds green' : `${feeds.length - healthyCount} Degraded`}
            </span>
            <span className="iw-cv-badge">CSDI · HKO · PT</span>
          </div>
        </div>

        <div className="adm-kpi-card">
          <div className="iw-kpi-head">
            <span>API Avg. Latency</span>
            <Cpu size={14} color="#38bdf8" />
          </div>
          <div className="iw-kpi-val-row">
            <span className="iw-kpi-val mono">42</span>
            <span className="iw-kpi-unit">ms</span>
          </div>
          <div className="iw-kpi-meta">
            <span style={{ color: 'var(--text-secondary)' }}>P95: 118 ms</span>
            <span className="iw-cv-badge">14.2k req/m</span>
          </div>
        </div>

        <div className="adm-kpi-card">
          <div className="iw-kpi-head">
            <span>IoT Sensors &amp; Detectors</span>
            <Wifi size={14} color="#9381f7" />
          </div>
          <div className="iw-kpi-val-row">
            <span className="iw-kpi-val mono">1,652</span>
            <span className="iw-kpi-unit">/ 1,664</span>
          </div>
          <div className="iw-kpi-meta">
            <span style={{ color: '#43c78f', fontWeight: 600 }}>99.3% online</span>
            <span className="iw-cv-badge">1,240 Det · 412 Lamp</span>
          </div>
        </div>
      </div>

      {/* Main 2-Col Section: Live Data Ingestion Table + Cluster Telemetry Chart */}
      <div className="adm-grid-main">
        <section className="iw-card">
          <div className="iw-card-header">
            <div className="iw-card-title">
              <Radio size={15} color="var(--text-accent)" />
              <span>Live Data Ingestion Pipelines</span>
              <span className="iw-count-pill">{filteredFeeds.length}</span>
            </div>
            <div className="iw-tabs">
              {['All', 'Healthy', 'Degraded'].map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`iw-tab-btn ${statusFilter === st ? 'active' : ''}`}
                  onClick={() => setStatusFilter(st)}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Feed Name &amp; Provider</th>
                  <th>Latency</th>
                  <th>Freshness</th>
                  <th>Rate</th>
                  <th>24h SLA</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredFeeds.map((f) => (
                  <tr key={f.id}>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: '12px' }}>{f.name}</div>
                      <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>{f.source}</div>
                    </td>
                    <td className="mono" style={{ color: f.latencyMs > 120 ? '#f7bc2d' : 'var(--text-primary)' }}>
                      {f.latencyMs} ms
                    </td>
                    <td className="mono" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      {f.freshness}
                    </td>
                    <td className="mono" style={{ fontSize: '11px' }}>
                      {f.rate}
                    </td>
                    <td>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <span className="adm-sparkbars">
                          {f.bars.map((b, i) => (
                            <span
                              key={i}
                              className="adm-sparkbar"
                              style={{
                                height: `${Math.max(4, ((b - 88) / 12) * 16)}px`,
                                background: b >= 98 ? '#43c78f' : '#f7bc2d',
                              }}
                            />
                          ))}
                        </span>
                        <span className="mono" style={{ fontSize: '10.5px' }}>
                          {f.uptime.toFixed(2)}%
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={`adm-status-pill ${f.status === 'Healthy' ? 'healthy' : 'degraded'}`}>
                        {f.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        id={`btn-ping-${f.id}`}
                        className="btn-pill-outline"
                        style={{ height: '26px', padding: '0 9px', fontSize: '11px' }}
                        onClick={() => handlePingFeed(f.id)}
                      >
                        Ping
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right: 24h Telemetry Chart + Cluster Nodes */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <section className="iw-card">
            <div className="iw-card-header">
              <div className="iw-card-title">24-Hour Cluster Telemetry</div>
              <div className="iw-tabs">
                {[
                  { id: 'latency', label: 'Latency' },
                  { id: 'cpu', label: 'CPU / Mem' },
                  { id: 'throughput', label: 'Throughput' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`iw-tab-btn ${telemetryTab === tab.id ? 'active' : ''}`}
                    onClick={() => setTelemetryTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            <ClusterTelemetryChart metric={telemetryTab} />
          </section>

          <section className="iw-card">
            <div className="iw-card-header">
              <div className="iw-card-title">
                <Server size={14} color="var(--text-accent)" />
                <span>Core Compute &amp; Storage Nodes</span>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {SYSTEM_CLUSTER_NODES.map((node) => (
                <div
                  key={node.id}
                  style={{
                    background: 'var(--bg-subcard)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '9px',
                    padding: '8px 11px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '5px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                    <span style={{ fontWeight: 600 }}>{node.name}</span>
                    <span className="mono" style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                      {node.region} · Pods {node.pods}
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '10.5px' }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                        <span style={{ color: 'var(--text-tertiary)' }}>CPU</span>
                        <span className="mono">{node.cpu}%</span>
                      </div>
                      <div className="pt-bar-track" style={{ height: '5px' }}>
                        <div className="pt-bar-fill" style={{ width: `${node.cpu}%`, background: node.cpu > 70 ? '#f7bc2d' : '#36aec2' }} />
                      </div>
                    </div>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                        <span style={{ color: 'var(--text-tertiary)' }}>Memory</span>
                        <span className="mono">{node.mem}%</span>
                      </div>
                      <div className="pt-bar-track" style={{ height: '5px' }}>
                        <div className="pt-bar-fill" style={{ width: `${node.mem}%`, background: '#9381f7' }} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Audit & System Event Stream */}
      <section className="iw-card">
        <div className="iw-card-header">
          <div className="iw-card-title">
            <Clock size={14} color="var(--text-accent)" />
            <span>Recent System Diagnostics &amp; Event Log</span>
          </div>
          <span className="iw-count-pill">{events.length} events</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
          {events.slice(0, 6).map((ev) => (
            <div
              key={ev.id}
              style={{
                background: 'var(--bg-subcard)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                padding: '8px 10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '3px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '11px' }}>
                {ev.severity === 'Warning' ? (
                  <AlertTriangle size={12} color="#f7bc2d" />
                ) : (
                  <CheckCircle2 size={12} color="#43c78f" />
                )}
                <strong style={{ color: 'var(--text-primary)' }}>{ev.service}</strong>
                <span className="mono" style={{ marginLeft: 'auto', color: 'var(--text-tertiary)', fontSize: '10.5px' }}>
                  {ev.time} HKT
                </span>
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', lineHeight: '16px' }}>{ev.message}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
