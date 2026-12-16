import React, { useState } from 'react';
import {
  LayoutDashboard,
  Gauge,
  TrainFront,
  CloudLightning,
  BarChart3,
  UserCog,
  Bell,
  HelpCircle,
  ChevronRight,
  CheckCheck,
} from 'lucide-react';
import { TdasLogo } from './Icons';

const ADMIN_SUBMENU = [
  { id: 'health', code: '6.1', label: 'System Health Dashboard' },
  { id: 'accuracy', code: '6.2', label: 'Accuracy Dashboard' },
  { id: 'users', code: '6.3', label: 'User Management' },
  { id: 'roles', code: '6.4', label: 'Role Management' },
];

const TRAFFIC_PERF_SUBMENU = [
  { id: 'area', code: '2.1', label: 'Area Traffic Details' },
  { id: 'road', code: '2.2', label: 'Road Traffic Details' },
  { id: 'strategic', code: '2.3', label: 'Strategic Road Overview' },
  { id: 'infrastructure', code: '2.4', label: 'Traffic Infrastructure' },
  { id: 'comparison', code: '2.5', label: 'Traffic Comparison' },
];

const PUBLIC_TRANSPORT_SUBMENU = [
  { id: 'overview', code: '3.1', label: 'General PT Overview' },
  { id: 'bus', code: '3.2', label: 'Bus Services' },
  { id: 'gmb', code: '3.3', label: 'GMB Services' },
  { id: 'taxi', code: '3.4', label: 'Taxi Analytics' },
];

const INCIDENT_WEATHER_SUBMENU = [
  { id: 'incidents', code: '4.1', label: 'Incidents & Impact' },
  { id: 'risk', code: '4.2', label: 'Historic & Accident Risks' },
  { id: 'weather', code: '4.3', label: 'Weather & Impact' },
];

const ANALYTICS_SUBMENU = [
  { id: 'query', code: '5.1', label: 'Data Analytics (Query)' },
  { id: 'reports', code: '5.2', label: 'Report Generation' },
];

export default function Sidebar({
  t,
  activeNav,
  activeTrafficTab,
  activePtTab,
  activeIncidentTab,
  activeAnalyticsTab,
  activeAdminTab,
  onSelectNav,
  onSelectTrafficTab,
  onSelectPtTab,
  onSelectIncidentTab,
  onSelectAnalyticsTab,
  onSelectAdminTab,
  notifications,
  onMarkAllRead,
  onSelectNotification,
  onToast,
}) {
  const [trafficMenuOpen, setTrafficMenuOpen] = useState(false);
  const [ptMenuOpen, setPtMenuOpen] = useState(false);
  const [incidentMenuOpen, setIncidentMenuOpen] = useState(false);
  const [analyticsMenuOpen, setAnalyticsMenuOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const navItems = [
    { id: 'dashboard', label: t.navDashboard, icon: LayoutDashboard },
    { id: 'traffic', label: t.navTraffic, icon: Gauge },
    { id: 'transit', label: t.navTransit, icon: TrainFront },
    { id: 'incident', label: t.navIncident, icon: CloudLightning },
    { id: 'analytics', label: t.navAnalytics, icon: BarChart3 },
    { id: 'admin', label: t.navAdmin, icon: UserCog },
  ];

  const handleNavClick = (id) => {
    setNotifOpen(false);
    setHelpOpen(false);
    if (id === 'traffic') {
      setPtMenuOpen(false);
      setIncidentMenuOpen(false);
      setAnalyticsMenuOpen(false);
      setAdminOpen(false);
      setTrafficMenuOpen((v) => !v);
      return;
    }
    if (id === 'transit') {
      setTrafficMenuOpen(false);
      setIncidentMenuOpen(false);
      setAnalyticsMenuOpen(false);
      setAdminOpen(false);
      setPtMenuOpen((v) => !v);
      return;
    }
    if (id === 'incident') {
      setTrafficMenuOpen(false);
      setPtMenuOpen(false);
      setAnalyticsMenuOpen(false);
      setAdminOpen(false);
      setIncidentMenuOpen((v) => !v);
      return;
    }
    if (id === 'analytics') {
      setTrafficMenuOpen(false);
      setPtMenuOpen(false);
      setIncidentMenuOpen(false);
      setAdminOpen(false);
      setAnalyticsMenuOpen((v) => !v);
      return;
    }
    if (id === 'admin') {
      setTrafficMenuOpen(false);
      setPtMenuOpen(false);
      setIncidentMenuOpen(false);
      setAnalyticsMenuOpen(false);
      setAdminOpen((v) => !v);
      return;
    }
    setTrafficMenuOpen(false);
    setPtMenuOpen(false);
    setIncidentMenuOpen(false);
    setAnalyticsMenuOpen(false);
    setAdminOpen(false);
    onSelectNav(id);
  };

  return (
    <aside className="sidebar" aria-label="Primary Navigation">
      <button
        type="button"
        className="sidebar-logo"
        onClick={() => {
          setTrafficMenuOpen(false);
          setPtMenuOpen(false);
          setIncidentMenuOpen(false);
          setAnalyticsMenuOpen(false);
          onSelectNav('dashboard');
        }}
        title="Traffic Data Analytics System (TDAS)"
      >
        <TdasLogo size={34} />
      </button>

      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeNav === item.id ||
            (item.id === 'admin' && adminOpen) ||
            (item.id === 'traffic' && trafficMenuOpen) ||
            (item.id === 'transit' && ptMenuOpen) ||
            (item.id === 'incident' && incidentMenuOpen) ||
            (item.id === 'analytics' && analyticsMenuOpen);
          return (
            <button
              key={item.id}
              type="button"
              id={`nav-${item.id}`}
              className={`sidebar-item ${isActive ? 'active' : ''}`}
              onClick={() => handleNavClick(item.id)}
              title={item.label}
            >
              <span className="sidebar-item-icon">
                <Icon size={20} strokeWidth={1.85} />
              </span>
              <span className="sidebar-item-label">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <button
          type="button"
          id="btn-notifications"
          className="sidebar-util-btn"
          onClick={() => {
            setNotifOpen((v) => !v);
            setTrafficMenuOpen(false);
            setPtMenuOpen(false);
            setIncidentMenuOpen(false);
            setAdminOpen(false);
            setHelpOpen(false);
          }}
          title="Traffic Notifications"
        >
          <Bell size={20} strokeWidth={1.8} />
          {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
        </button>

        <button
          type="button"
          id="btn-help"
          className="sidebar-util-btn"
          onClick={() => {
            setHelpOpen((v) => !v);
            setTrafficMenuOpen(false);
            setPtMenuOpen(false);
            setIncidentMenuOpen(false);
            setAdminOpen(false);
            setNotifOpen(false);
          }}
          title="Help & Documentation"
        >
          <HelpCircle size={20} strokeWidth={1.8} />
        </button>
      </div>

      {/* 2.0 Traffic Performance Submenu Popover */}
      {trafficMenuOpen && (
        <div className="sidebar-popover" style={{ top: '124px', minWidth: '250px' }}>
          <div className="sidebar-popover-title">2.0 Traffic Performance</div>
          {TRAFFIC_PERF_SUBMENU.map((sub) => {
            const isSubActive = activeNav === 'traffic' && activeTrafficTab === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                id={`nav-tp-${sub.id}`}
                className="sidebar-popover-item"
                style={{
                  background: isSubActive ? 'rgba(10, 129, 155, 0.18)' : undefined,
                  color: isSubActive ? 'var(--text-accent)' : undefined,
                  fontWeight: isSubActive ? 600 : 400,
                }}
                onClick={() => {
                  setTrafficMenuOpen(false);
                  onSelectTrafficTab(sub.id);
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <span className="tp-subnav-code">{sub.code}</span>
                  <span>{sub.label}</span>
                </span>
                <ChevronRight size={14} opacity={0.65} />
              </button>
            );
          })}
        </div>
      )}

      {/* 3.0 Public Transport Submenu Popover */}
      {ptMenuOpen && (
        <div className="sidebar-popover" style={{ top: '192px', minWidth: '250px' }}>
          <div className="sidebar-popover-title">3.0 Public Transport</div>
          {PUBLIC_TRANSPORT_SUBMENU.map((sub) => {
            const isSubActive = activeNav === 'transit' && activePtTab === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                id={`nav-pt-${sub.id}`}
                className="sidebar-popover-item"
                style={{
                  background: isSubActive ? 'rgba(10, 129, 155, 0.18)' : undefined,
                  color: isSubActive ? 'var(--text-accent)' : undefined,
                  fontWeight: isSubActive ? 600 : 400,
                }}
                onClick={() => {
                  setPtMenuOpen(false);
                  onSelectPtTab(sub.id);
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <span className="tp-subnav-code">{sub.code}</span>
                  <span>{sub.label}</span>
                </span>
                <ChevronRight size={14} opacity={0.65} />
              </button>
            );
          })}
        </div>
      )}

      {/* 4.0 Incident & Weather Submenu Popover */}
      {incidentMenuOpen && (
        <div className="sidebar-popover" style={{ top: '254px', minWidth: '262px' }}>
          <div className="sidebar-popover-title">4.0 Incident &amp; Weather</div>
          {INCIDENT_WEATHER_SUBMENU.map((sub) => {
            const isSubActive = activeNav === 'incident' && activeIncidentTab === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                id={`nav-iw-${sub.id}`}
                className="sidebar-popover-item"
                style={{
                  background: isSubActive ? 'rgba(10, 129, 155, 0.18)' : undefined,
                  color: isSubActive ? 'var(--text-accent)' : undefined,
                  fontWeight: isSubActive ? 600 : 400,
                }}
                onClick={() => {
                  setIncidentMenuOpen(false);
                  onSelectIncidentTab(sub.id);
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <span className="tp-subnav-code">{sub.code}</span>
                  <span>{sub.label}</span>
                </span>
                <ChevronRight size={14} opacity={0.65} />
              </button>
            );
          })}
        </div>
      )}

      {/* 5.0 Data Query & Report Generation Submenu Popover */}
      {analyticsMenuOpen && (
        <div className="sidebar-popover" style={{ top: '312px', minWidth: '254px' }}>
          <div className="sidebar-popover-title">5.0 Data Query &amp; Reports</div>
          {ANALYTICS_SUBMENU.map((sub) => {
            const isSubActive = activeNav === 'analytics' && activeAnalyticsTab === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                id={`nav-an-${sub.id}`}
                className="sidebar-popover-item"
                style={{
                  background: isSubActive ? 'rgba(10, 129, 155, 0.18)' : undefined,
                  color: isSubActive ? 'var(--text-accent)' : undefined,
                  fontWeight: isSubActive ? 600 : 400,
                }}
                onClick={() => {
                  setAnalyticsMenuOpen(false);
                  onSelectAnalyticsTab(sub.id);
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <span className="tp-subnav-code">{sub.code}</span>
                  <span>{sub.label}</span>
                </span>
                <ChevronRight size={14} opacity={0.65} />
              </button>
            );
          })}
        </div>
      )}

      {/* 6.0 Administrative Submenu Popover */}
      {adminOpen && (
        <div className="sidebar-popover" style={{ top: '348px', minWidth: '264px' }}>
          <div className="sidebar-popover-title">6.0 Administrative</div>
          {ADMIN_SUBMENU.map((sub) => {
            const isSubActive = activeNav === 'admin' && activeAdminTab === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                id={`nav-adm-${sub.id}`}
                className="sidebar-popover-item"
                style={{
                  background: isSubActive ? 'rgba(10, 129, 155, 0.18)' : undefined,
                  color: isSubActive ? 'var(--text-accent)' : undefined,
                  fontWeight: isSubActive ? 600 : 400,
                }}
                onClick={() => {
                  setAdminOpen(false);
                  onSelectAdminTab(sub.id);
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <span className="tp-subnav-code">{sub.code}</span>
                  <span>{sub.label}</span>
                </span>
                <ChevronRight size={14} opacity={0.65} />
              </button>
            );
          })}
        </div>
      )}

      {/* Notifications Popover */}
      {notifOpen && (
        <div className="sidebar-popover" style={{ bottom: '62px', minWidth: '310px' }}>
          <div
            className="sidebar-popover-title"
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <span>Notifications ({unreadCount} unread)</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                style={{
                  color: 'var(--text-accent)',
                  fontSize: '11px',
                  textTransform: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                }}
              >
                <CheckCheck size={13} /> Mark all read
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '280px', overflowY: 'auto' }}>
            {notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                className="sidebar-popover-item"
                style={{
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: '3px',
                  background: n.unread ? 'rgba(10, 129, 155, 0.1)' : 'transparent',
                }}
                onClick={() => {
                  setNotifOpen(false);
                  onSelectNotification(n);
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', width: '100%' }}>
                  <span className={`tdas-tag ${n.severity === 'High' ? 'high' : 'medium'}`}>
                    {n.severity}
                  </span>
                  <span style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginLeft: 'auto' }}>
                    {n.time}
                  </span>
                </div>
                <span style={{ fontSize: '12.5px', lineHeight: '17px' }}>{n.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Help Popover */}
      {helpOpen && (
        <div className="sidebar-popover" style={{ bottom: '18px', minWidth: '270px' }}>
          <div className="sidebar-popover-title">TDAS Quick Guide (Part 1)</div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: '18px', padding: '4px 8px' }}>
            <p style={{ marginBottom: '6px' }}>• Click any <strong>Special Traffic News</strong> card or red map marker to inspect CCTV & incident details.</p>
            <p style={{ marginBottom: '6px' }}>• Search <strong>West Kowloon Highway</strong> or any HK corridor to inspect segment IDs & road KPIs.</p>
            <p style={{ marginBottom: '6px' }}>• Open the <strong>Layers</strong> button on the map to toggle Heatmap, MTR, Live Taxis, Trams, and Parking.</p>
            <p>• Use <strong>Customize</strong> or <strong>AI Mode</strong> in the header bar.</p>
          </div>
        </div>
      )}
    </aside>
  );
}
