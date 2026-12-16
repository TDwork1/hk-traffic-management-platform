import React, { useState, useMemo } from 'react';
import {
  Shield,
  Plus,
  Save,
  Copy,
  Trash2,
  Eye,
  Lock,
  CheckCircle2,
  Camera,
  Sparkles,
  Database,
  FileClock,
} from 'lucide-react';
import { RBAC_MODULES } from '../data/adminData';

const ACTION_COLS = [
  { id: 'view', label: 'View Module' },
  { id: 'analyze', label: 'Analyze & Query' },
  { id: 'export', label: 'Export CSV/PDF' },
  { id: 'manage', label: 'Edit / Manage' },
];

export default function RoleManagementView({
  roles,
  users,
  onUpdateRole,
  onCreateRole,
  onDeleteRole,
  onToast,
}) {
  const [selectedRoleId, setSelectedRoleId] = useState(roles[0]?.id || 'super_admin');
  const activeRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || roles[0],
    [roles, selectedRoleId]
  );

  // Local editable draft synced when switching roles
  const [draft, setDraft] = useState(activeRole);
  const [lastSyncedId, setLastSyncedId] = useState(activeRole?.id);

  if (activeRole && activeRole.id !== lastSyncedId) {
    setDraft(activeRole);
    setLastSyncedId(activeRole.id);
  }

  const userCountByRole = useMemo(() => {
    const map = {};
    users.forEach((u) => {
      map[u.roleId] = (map[u.roleId] || 0) + 1;
    });
    return map;
  }, [users]);

  const togglePerm = (moduleId, actionId) => {
    setDraft((prev) => {
      const curMod = prev.permissions[moduleId] || { view: false, analyze: false, export: false, manage: false };
      const nextVal = !curMod[actionId];
      const nextMod = { ...curMod, [actionId]: nextVal };
      // If enabling analyze/export/manage, auto-enable view; if disabling view, disable higher perms
      if (actionId !== 'view' && nextVal) {
        nextMod.view = true;
      }
      if (actionId === 'view' && !nextVal) {
        nextMod.analyze = false;
        nextMod.export = false;
        nextMod.manage = false;
      }
      return {
        ...prev,
        permissions: { ...prev.permissions, [moduleId]: nextMod },
      };
    });
  };

  const toggleFeature = (featKey) => {
    setDraft((prev) => ({
      ...prev,
      features: { ...prev.features, [featKey]: !prev.features[featKey] },
    }));
  };

  const applyPreset = (presetType) => {
    const nextPerms = {};
    RBAC_MODULES.forEach((m) => {
      if (presetType === 'all') {
        nextPerms[m.id] = { view: true, analyze: true, export: true, manage: true };
      } else {
        nextPerms[m.id] = { view: m.id !== 'admin', analyze: false, export: false, manage: false };
      }
    });
    setDraft((prev) => ({
      ...prev,
      permissions: nextPerms,
      features:
        presetType === 'all'
          ? { cctv: true, aiMode: true, rawDetectors: true, scheduledReports: true }
          : { cctv: false, aiMode: false, rawDetectors: false, scheduledReports: false },
    }));
  };

  const handleSaveRole = () => {
    onUpdateRole(draft);
    onToast?.(`Saved access rights & content permissions for "${draft.name}".`);
  };

  const handleCreateCustomRole = () => {
    const newId = `custom_role_${Date.now()}`;
    const newRole = {
      id: newId,
      name: `Custom Role #${roles.length + 1}`,
      tier: 'Custom Access',
      color: '#38bdf8',
      builtIn: false,
      geoScope: 'Selected HK Districts',
      exportLimit: 'Up to 25,000 rows · CSV / PDF',
      desc: 'Custom role created by TDAS Administrator with tailored module and dataset visibility.',
      features: { cctv: true, aiMode: true, rawDetectors: false, scheduledReports: false },
      permissions: {
        dashboard: { view: true, analyze: true, export: false, manage: false },
        traffic: { view: true, analyze: true, export: true, manage: false },
        transit: { view: true, analyze: true, export: false, manage: false },
        incident: { view: true, analyze: true, export: false, manage: false },
        analytics: { view: true, analyze: true, export: true, manage: false },
        admin: { view: false, analyze: false, export: false, manage: false },
      },
    };
    onCreateRole(newRole);
    setSelectedRoleId(newId);
    setDraft(newRole);
    setLastSyncedId(newId);
    onToast?.(`Created new custom role "${newRole.name}".`);
  };

  const handleDuplicateRole = () => {
    const newId = `copy_${Date.now()}`;
    const clone = {
      ...JSON.parse(JSON.stringify(draft)),
      id: newId,
      name: `${draft.name} (Copy)`,
      builtIn: false,
      tier: 'Custom Cloned',
    };
    onCreateRole(clone);
    setSelectedRoleId(newId);
    setDraft(clone);
    setLastSyncedId(newId);
    onToast?.(`Duplicated "${draft.name}" into new custom role.`);
  };

  const countEnabledPerms = (role) => {
    let n = 0;
    RBAC_MODULES.forEach((m) => {
      const p = role.permissions?.[m.id] || {};
      if (p.view) n++;
      if (p.analyze) n++;
      if (p.export) n++;
      if (p.manage) n++;
    });
    return n;
  };

  return (
    <div className="tp-page" id="page-admin-roles">
      <div className="adm-role-layout">
        {/* ================= LEFT COLUMN: ROLE LIST ================= */}
        <aside className="adm-role-list-col" aria-label="TDAS Roles">
          <div className="iw-card-header">
            <div className="iw-card-title">
              <Shield size={15} color="var(--text-accent)" />
              <span>Defined Roles</span>
              <span className="iw-count-pill">{roles.length}</span>
            </div>
            <button
              type="button"
              id="btn-create-role"
              className="news-link"
              style={{ fontSize: '11.5px' }}
              onClick={handleCreateCustomRole}
            >
              <Plus size={13} /> New Role
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {roles.map((r) => {
              const isSel = r.id === draft?.id;
              const uCount = userCountByRole[r.id] || 0;
              const pCount = countEnabledPerms(r);
              return (
                <button
                  key={r.id}
                  type="button"
                  id={`role-card-${r.id}`}
                  className={`rg-template-card ${isSel ? 'active' : ''}`}
                  onClick={() => setSelectedRoleId(r.id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 700,
                        padding: '1px 7px',
                        borderRadius: '4px',
                        background: `${r.color}24`,
                        color: r.color,
                      }}
                    >
                      {r.tier}
                    </span>
                    <span className="mono" style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>
                      {uCount} {uCount === 1 ? 'user' : 'users'}
                    </span>
                  </div>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '2px' }}>
                    {r.name}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: '15px' }}>
                    {pCount} / 24 rights enabled · {r.geoScope}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* ================= RIGHT COLUMN: RIGHTS & CONTENT ACCESS CONFIGURATOR ================= */}
        {draft && (
          <section className="adm-role-editor-col" id="role-permission-editor">
            <div className="iw-card-header">
              <div>
                <div className="iw-card-title" style={{ fontSize: '16px' }}>
                  <span>{draft.name}</span>
                  <span
                    style={{
                      fontSize: '10.5px',
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background: `${draft.color}24`,
                      color: draft.color,
                    }}
                  >
                    {draft.tier}
                  </span>
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                  Configure module access rights, geographic data scope, and sensitive content visibility.
                </div>
              </div>

              <div className="iw-toolbar-group">
                <button
                  type="button"
                  className="btn-pill-outline"
                  style={{ height: '30px', fontSize: '11.5px' }}
                  onClick={handleDuplicateRole}
                >
                  <Copy size={12} /> Duplicate
                </button>
                {!draft.builtIn && (
                  <button
                    type="button"
                    className="btn-pill-outline"
                    style={{ height: '30px', fontSize: '11.5px', color: '#fa8b94' }}
                    onClick={() => {
                      const nextFallback = roles.find((r) => r.id !== draft.id)?.id || 'super_admin';
                      onDeleteRole(draft.id);
                      setSelectedRoleId(nextFallback);
                    }}
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                )}
                <button
                  type="button"
                  id="btn-save-role-perms"
                  className="tp-pill active"
                  style={{ height: '30px', fontSize: '12px' }}
                  onClick={handleSaveRole}
                >
                  <Save size={13} /> Save Permissions
                </button>
              </div>
            </div>

            {/* Role Identity & Data Scope Controls */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
              <div>
                <label className="rg-field-label">Role Name</label>
                <input
                  type="text"
                  className="rg-input"
                  value={draft.name}
                  onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div>
                <label className="rg-field-label">Geographic Data Scope</label>
                <select
                  className="iw-select"
                  style={{ width: '100%', height: '31px', fontSize: '12px' }}
                  value={draft.geoScope}
                  onChange={(e) => setDraft((p) => ({ ...p, geoScope: e.target.value }))}
                >
                  <option value="All 18 Hong Kong Districts">All 18 Hong Kong Districts</option>
                  <option value="Hong Kong Island Only">Hong Kong Island Only</option>
                  <option value="Kowloon Districts Only">Kowloon Districts Only</option>
                  <option value="New Territories Only">New Territories Only</option>
                  <option value="All 18 Districts · PT Corridors">All 18 Districts · PT Corridors</option>
                  <option value="Territory Summary Only (No CCTV)">Territory Summary Only (No CCTV)</option>
                  <option value="Selected HK Districts">Selected HK Districts</option>
                </select>
              </div>
              <div>
                <label className="rg-field-label">Export Quota &amp; Format Rights</label>
                <input
                  type="text"
                  className="rg-input"
                  value={draft.exportLimit}
                  onChange={(e) => setDraft((p) => ({ ...p, exportLimit: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <label className="rg-field-label">Role Description</label>
              <input
                type="text"
                className="rg-input"
                value={draft.desc}
                onChange={(e) => setDraft((p) => ({ ...p, desc: e.target.value }))}
              />
            </div>

            {/* Module & Rights Permission Matrix (1.0 - 6.0) */}
            <div
              style={{
                border: '1px solid var(--border-subtle)',
                borderRadius: '10px',
                padding: '12px',
                background: 'var(--bg-subcard)',
              }}
            >
              <div className="iw-card-header" style={{ marginBottom: '8px' }}>
                <div className="iw-card-title">Module Access Rights Matrix (Parts 1.0 – 6.0)</div>
                <div style={{ display: 'inline-flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="news-link"
                    style={{ fontSize: '11.5px' }}
                    onClick={() => applyPreset('all')}
                  >
                    Grant All
                  </button>
                  <button
                    type="button"
                    className="news-link"
                    style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}
                    onClick={() => applyPreset('readonly')}
                  >
                    Read-Only Preset
                  </button>
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table className="adm-perm-matrix">
                  <thead>
                    <tr>
                      <th>TDAS Platform Module</th>
                      {ACTION_COLS.map((col) => (
                        <th key={col.id}>{col.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {RBAC_MODULES.map((mod) => {
                      const perms = draft.permissions?.[mod.id] || {};
                      return (
                        <tr key={mod.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                              <span className="tp-subnav-code">{mod.code}</span>
                              <div>
                                <div style={{ fontWeight: 600, fontSize: '12.5px' }}>{mod.name}</div>
                                <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)' }}>{mod.desc}</div>
                              </div>
                            </div>
                          </td>
                          {ACTION_COLS.map((col) => (
                            <td key={col.id}>
                              <input
                                id={`perm-${mod.id}-${col.id}`}
                                type="checkbox"
                                className="adm-perm-check"
                                checked={Boolean(perms[col.id])}
                                onChange={() => togglePerm(mod.id, col.id)}
                                aria-label={`${mod.name} — ${col.label}`}
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Sensitive Content & Feature Visibility Controls */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div
                style={{
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '10px',
                  padding: '12px',
                  background: 'var(--bg-subcard)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div className="iw-card-title" style={{ fontSize: '12.5px' }}>
                  Sensitive Content &amp; Feature Gates
                </div>
                {[
                  { key: 'cctv', label: 'Live Road CCTV Camera Snapshots', icon: Camera },
                  { key: 'aiMode', label: 'AI Mode Natural-Language Assistant', icon: Sparkles },
                  { key: 'rawDetectors', label: 'Raw CSDI Detector & Telemetry Streams', icon: Database },
                  { key: 'scheduledReports', label: 'Automated Scheduled PDF Distribution', icon: FileClock },
                ].map((feat) => {
                  const Icon = feat.icon;
                  const on = Boolean(draft.features?.[feat.key]);
                  return (
                    <div
                      key={feat.key}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 8px',
                        borderRadius: '7px',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '12px' }}>
                        <Icon size={13} color={on ? 'var(--text-accent)' : 'var(--text-muted)'} />
                        <span>{feat.label}</span>
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={on}
                        className={`tdas-switch ${on ? 'on' : ''}`}
                        onClick={() => toggleFeature(feat.key)}
                      >
                        <span className="tdas-switch-thumb" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Effective Navigation Visibility Preview */}
              <div
                style={{
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '10px',
                  padding: '12px',
                  background: 'var(--bg-subcard)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div className="iw-card-title" style={{ fontSize: '12.5px' }}>
                  <Eye size={13} color="var(--text-accent)" />
                  <span>Effective Content Visibility Preview</span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                  Navigation modules visible to users assigned <strong style={{ color: 'var(--text-primary)' }}>{draft.name}</strong>:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {RBAC_MODULES.map((mod) => {
                    const allowed = Boolean(draft.permissions?.[mod.id]?.view);
                    const canManage = Boolean(draft.permissions?.[mod.id]?.manage);
                    return (
                      <span
                        key={mod.id}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '5px 9px',
                          borderRadius: '8px',
                          fontSize: '11.5px',
                          fontWeight: 500,
                          background: allowed ? 'rgba(32, 169, 116, 0.16)' : 'rgba(138, 154, 162, 0.1)',
                          border: `1px solid ${allowed ? 'rgba(67, 199, 143, 0.4)' : 'var(--border-subtle)'}`,
                          color: allowed ? 'var(--text-primary)' : 'var(--text-muted)',
                          textDecoration: allowed ? 'none' : 'line-through',
                        }}
                      >
                        {allowed ? <CheckCircle2 size={12} color="#43c78f" /> : <Lock size={11} />}
                        <span>
                          {mod.code} {mod.name.split(' (')[0]}
                        </span>
                        {canManage && (
                          <span className="mono" style={{ fontSize: '9.5px', color: 'var(--text-accent)' }}>
                            ADMIN
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
