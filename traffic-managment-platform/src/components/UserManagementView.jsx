import React, { useState, useMemo } from 'react';
import {
  Users,
  UserPlus,
  Search,
  ShieldCheck,
  Edit3,
  Trash2,
  Download,
  KeyRound,
  CheckCircle2,
  UserX,
  X,
} from 'lucide-react';

const AVATAR_PALETTE = ['#0a819b', '#36aec2', '#20a974', '#9381f7', '#ef6572', '#f2a93b', '#38bdf8'];

export default function UserManagementView({
  users,
  roles,
  onSaveUser,
  onToggleStatus,
  onDeleteUser,
  onOpenRoleManagement,
  onToast,
}) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Add / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    department: 'Smart Mobility Division',
    roleId: 'traffic_engineer',
    status: 'Active',
    mfa: true,
  });

  const roleMap = useMemo(() => {
    const map = {};
    roles.forEach((r) => {
      map[r.id] = r;
    });
    return map;
  }, [roles]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'All' && u.roleId !== roleFilter) return false;
      if (statusFilter !== 'All' && u.status !== statusFilter) return false;
      if (
        q &&
        !u.name.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q) &&
        !u.department.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [users, roleFilter, statusFilter, search]);

  const activeCount = users.filter((u) => u.status === 'Active').length;
  const pendingOrLocked = users.filter((u) => u.status !== 'Active').length;
  const mfaPct = users.length ? Math.round((users.filter((u) => u.mfa).length / users.length) * 100) : 0;

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      name: '',
      email: '',
      department: 'Traffic Engineering (HK)',
      roleId: roles[2]?.id || roles[0]?.id || 'traffic_engineer',
      status: 'Active',
      mfa: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (user) => {
    setEditingId(user.id);
    setForm({
      name: user.name,
      email: user.email,
      department: user.department,
      roleId: user.roleId,
      status: user.status,
      mfa: user.mfa,
    });
    setModalOpen(true);
  };

  const handleSubmitForm = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      onToast?.('Please enter both Full Name and Email.');
      return;
    }
    const initials = form.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');

    onSaveUser(
      {
        id: editingId || `usr-${Date.now()}`,
        name: form.name.trim(),
        email: form.email.trim(),
        department: form.department.trim(),
        roleId: form.roleId,
        status: form.status,
        mfa: form.mfa,
        lastLogin: editingId ? users.find((u) => u.id === editingId)?.lastLogin || 'Just now' : 'Invite sent',
        initials: initials || 'TD',
        color: editingId
          ? users.find((u) => u.id === editingId)?.color || '#0a819b'
          : AVATAR_PALETTE[users.length % AVATAR_PALETTE.length],
      },
      Boolean(editingId)
    );
    setModalOpen(false);
  };

  const handleExportDirectory = () => {
    const header = 'Name,Email,Department,Role,Status,MFA_Enabled,LastLogin\n';
    const body = filteredUsers
      .map(
        (u) =>
          `"${u.name}","${u.email}","${u.department}","${roleMap[u.roleId]?.name || u.roleId}","${u.status}",${u.mfa},"${u.lastLogin}"`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tdas_user_directory.csv';
    a.click();
    URL.revokeObjectURL(url);
    onToast?.('Exported TDAS User Directory CSV.');
  };

  return (
    <div className="adm-scroll-page" id="page-admin-users">
      {/* 4 Summary KPI Cards */}
      <div className="adm-kpi-grid-4">
        <div className="adm-kpi-card">
          <div className="iw-kpi-head">
            <span>Total Registered Users</span>
            <Users size={14} color="var(--text-accent)" />
          </div>
          <div className="iw-kpi-val-row">
            <span className="iw-kpi-val mono">{users.length}</span>
            <span className="iw-kpi-unit">accounts</span>
          </div>
          <div className="iw-kpi-meta">
            <span style={{ color: 'var(--text-secondary)' }}>Across {roles.length} RBAC roles</span>
          </div>
        </div>

        <div className="adm-kpi-card">
          <div className="iw-kpi-head">
            <span>Active Accounts</span>
            <CheckCircle2 size={14} color="#43c78f" />
          </div>
          <div className="iw-kpi-val-row">
            <span className="iw-kpi-val mono">{activeCount}</span>
            <span className="iw-kpi-unit">verified</span>
          </div>
          <div className="iw-kpi-meta">
            <span style={{ color: '#43c78f', fontWeight: 600 }}>GovSSO Linked</span>
          </div>
        </div>

        <div className="adm-kpi-card">
          <div className="iw-kpi-head">
            <span>Pending / Suspended</span>
            <UserX size={14} color="#f7bc2d" />
          </div>
          <div className="iw-kpi-val-row">
            <span className="iw-kpi-val mono">{pendingOrLocked}</span>
            <span className="iw-kpi-unit">accounts</span>
          </div>
          <div className="iw-kpi-meta">
            <span style={{ color: 'var(--text-secondary)' }}>Review access status</span>
          </div>
        </div>

        <div className="adm-kpi-card">
          <div className="iw-kpi-head">
            <span>2FA / MFA Compliance</span>
            <ShieldCheck size={14} color="#36aec2" />
          </div>
          <div className="iw-kpi-val-row">
            <span className="iw-kpi-val mono">{mfaPct}</span>
            <span className="iw-kpi-unit">%</span>
          </div>
          <div className="iw-kpi-meta">
            <span style={{ color: mfaPct >= 80 ? '#43c78f' : '#f7bc2d', fontWeight: 600 }}>
              TD Security Policy
            </span>
          </div>
        </div>
      </div>

      {/* Filter & Actions Toolbar */}
      <div className="iw-toolbar">
        <div className="iw-toolbar-group">
          <div style={{ position: 'relative' }}>
            <Search
              size={14}
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }}
            />
            <input
              id="admin-user-search"
              type="text"
              className="iw-search-input"
              style={{ width: '250px' }}
              placeholder="Search name, email, department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="iw-select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter users by role"
          >
            <option value="All">All Roles</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>

          <div className="iw-tabs">
            {['All', 'Active', 'Pending', 'Suspended'].map((st) => (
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

        <div className="iw-toolbar-group">
          <button
            type="button"
            className="btn-pill-outline"
            style={{ height: '32px', fontSize: '12px' }}
            onClick={handleExportDirectory}
          >
            <Download size={13} /> Export Directory CSV
          </button>
          <button
            type="button"
            id="btn-add-user"
            className="tp-pill active"
            style={{ height: '32px' }}
            onClick={openAddModal}
          >
            <UserPlus size={14} /> Add User Account
          </button>
        </div>
      </div>

      {/* User Directory Table */}
      <section className="iw-card">
        <div className="iw-card-header">
          <div className="iw-card-title">
            <span>TDAS User Accounts Directory</span>
            <span className="iw-count-pill">{filteredUsers.length}</span>
          </div>
          <button
            type="button"
            className="news-link"
            style={{ fontSize: '12px' }}
            onClick={() => onOpenRoleManagement?.()}
          >
            Configure Role Rights (6.4) →
          </button>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="adm-table">
            <thead>
              <tr>
                <th>User Account</th>
                <th>Department / Agency</th>
                <th>Assigned Role</th>
                <th>2FA / MFA</th>
                <th>Last Login</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Manage</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((u) => {
                const role = roleMap[u.roleId];
                return (
                  <tr key={u.id} id={`user-row-${u.id}`}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span className="adm-user-avatar" style={{ background: u.color }}>
                          {u.initials}
                        </span>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '12.5px' }}>{u.name}</div>
                          <div className="mono" style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                            {u.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{u.department}</td>
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '3px 9px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: 600,
                          background: `${role?.color || '#36aec2'}24`,
                          color: role?.color || '#36aec2',
                          border: `1px solid ${role?.color || '#36aec2'}55`,
                        }}
                      >
                        {role?.name || u.roleId}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontSize: '11.5px', color: u.mfa ? '#43c78f' : '#f7bc2d', fontWeight: 600 }}>
                        {u.mfa ? '✓ Enabled' : 'Not set'}
                      </span>
                    </td>
                    <td className="mono" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      {u.lastLogin}
                    </td>
                    <td>
                      <span
                        className={`adm-status-pill ${
                          u.status === 'Active' ? 'active' : u.status === 'Pending' ? 'pending' : 'suspended'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <button
                          type="button"
                          id={`btn-edit-${u.id}`}
                          className="btn-pill-outline"
                          style={{ height: '26px', padding: '0 8px', fontSize: '11px' }}
                          onClick={() => openEditModal(u)}
                          title="Edit user account"
                        >
                          <Edit3 size={12} /> Edit
                        </button>
                        <button
                          type="button"
                          className="btn-pill-outline"
                          style={{ height: '26px', padding: '0 8px', fontSize: '11px' }}
                          onClick={() => onToggleStatus(u.id)}
                          title={u.status === 'Suspended' ? 'Reactivate user' : 'Suspend user'}
                        >
                          {u.status === 'Suspended' ? 'Activate' : 'Suspend'}
                        </button>
                        <button
                          type="button"
                          className="widget-menu-btn"
                          onClick={() => onToast?.(`Password / GovSSO reset link dispatched to ${u.email}`)}
                          title="Send password reset"
                        >
                          <KeyRound size={13} />
                        </button>
                        {u.id !== 'usr-01' && (
                          <button
                            type="button"
                            className="widget-menu-btn"
                            onClick={() => onDeleteUser(u.id)}
                            title="Delete user account"
                          >
                            <Trash2 size={13} color="#ef6572" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add / Edit User Account Modal */}
      {modalOpen && (
        <div className="adm-modal-backdrop" role="dialog" aria-modal="true" aria-label="Manage User Account">
          <form className="adm-modal-card" onSubmit={handleSubmitForm}>
            <div className="iw-card-header">
              <div className="iw-card-title" style={{ fontSize: '15px' }}>
                <UserPlus size={16} color="var(--text-accent)" />
                <span>{editingId ? 'Edit User Account' : 'Create New TDAS User'}</span>
              </div>
              <button type="button" className="widget-menu-btn" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <div>
              <label className="rg-field-label">Full Name</label>
              <input
                id="modal-user-name"
                type="text"
                className="rg-input"
                placeholder="e.g. Alex Lau"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </div>

            <div>
              <label className="rg-field-label">Government / Agency Email</label>
              <input
                id="modal-user-email"
                type="email"
                className="rg-input"
                placeholder="e.g. alau@td.gov.hk"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                required
              />
            </div>

            <div>
              <label className="rg-field-label">Department / Division</label>
              <input
                type="text"
                className="rg-input"
                value={form.department}
                onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label className="rg-field-label">Assigned Role</label>
                <select
                  id="modal-user-role"
                  className="iw-select"
                  style={{ width: '100%' }}
                  value={form.roleId}
                  onChange={(e) => setForm((f) => ({ ...f, roleId: e.target.value }))}
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="rg-field-label">Account Status</label>
                <select
                  className="iw-select"
                  style={{ width: '100%' }}
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                >
                  <option value="Active">Active</option>
                  <option value="Pending">Pending</option>
                  <option value="Suspended">Suspended</option>
                </select>
              </div>
            </div>

            <label className="iw-check-row" style={{ paddingTop: '4px' }}>
              <input
                type="checkbox"
                checked={form.mfa}
                onChange={(e) => setForm((f) => ({ ...f, mfa: e.target.checked }))}
              />
              <span>Require GovSSO Two-Factor Authentication (2FA)</span>
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button
                type="button"
                className="btn-pill-outline"
                style={{ height: '32px' }}
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" id="modal-user-submit" className="tp-pill active" style={{ height: '32px' }}>
                {editingId ? 'Save Changes' : 'Create User'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
