import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';

const INITIAL_CREATE = {
  name: '',
  email: '',
  password: '',
  role: 'STAFF',
  assignedDepartments: [],
};

export default function AdminStaffPage() {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [form, setForm] = useState(INITIAL_CREATE);
  const [editingUser, setEditingUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = useCallback(async () => {
    try {
      const query = roleFilter ? `?role=${roleFilter}` : '';
      const [usersRes, deptRes] = await Promise.all([
        apiRequest(`/admin/users${query}`),
        apiRequest('/departments?includeInactive=true'),
      ]);
      setUsers(usersRes.users || []);
      setDepartments(deptRes.departments || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [roleFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleDeptSelection = (list, deptId) =>
    list.includes(deptId) ? list.filter((id) => id !== deptId) : [...list, deptId];

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const res = await apiRequest('/admin/staff', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setSuccess(res.message);
      setForm(INITIAL_CREATE);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (user) => {
    setEditingUser({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      assignedDepartments: (user.assignedDepartments || []).map((d) => d._id || d),
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const res = await apiRequest(`/admin/staff/${editingUser._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editingUser.name,
          role: editingUser.role,
          isActive: editingUser.isActive,
          assignedDepartments: editingUser.assignedDepartments,
        }),
      });
      setSuccess(res.message);
      setEditingUser(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading staff and user accounts..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Staff & User Management</h1>
          <p className="page-subtitle">Create staff accounts, assign departments, and manage access.</p>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      {editingUser ? (
        <div className="card mb-3" style={{ borderColor: '#bae6fd' }}>
          <div className="card-header">
            <h2 className="card-title">Edit Account: {editingUser.email}</h2>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingUser(null)}>
              Cancel
            </button>
          </div>
          <form className="form-stack" onSubmit={handleSaveEdit}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Name</label>
                <input
                  className="form-input"
                  value={editingUser.name}
                  onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Role</label>
                <select
                  className="form-select"
                  value={editingUser.role}
                  onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })}
                >
                  <option value="VISITOR">VISITOR</option>
                  <option value="STAFF">STAFF</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Account Status</label>
                <select
                  className="form-select"
                  value={String(editingUser.isActive)}
                  onChange={(e) => setEditingUser({ ...editingUser, isActive: e.target.value === 'true' })}
                >
                  <option value="true">Active</option>
                  <option value="false">Deactivated</option>
                </select>
              </div>
            </div>

            {editingUser.role === 'STAFF' && (
              <div className="form-group">
                <span className="form-label">Assigned Departments</span>
                <div className="checkbox-grid">
                  {departments.map((dept) => (
                    <label key={dept._id} className="checkbox-pill">
                      <input
                        type="checkbox"
                        checked={editingUser.assignedDepartments.includes(dept._id)}
                        onChange={() =>
                          setEditingUser({
                            ...editingUser,
                            assignedDepartments: toggleDeptSelection(editingUser.assignedDepartments, dept._id),
                          })
                        }
                      />
                      <span>{dept.name} ({dept.code})</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="card mb-3">
          <div className="card-header">
            <h2 className="card-title">Create Staff / Admin Account</h2>
          </div>
          <form className="form-stack" onSubmit={handleCreateStaff}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="staff-name">Full Name</label>
                <input
                  id="staff-name"
                  className="form-input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Rohan Sharma"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="staff-email">Email</label>
                <input
                  id="staff-email"
                  type="email"
                  className="form-input"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="staff@queueless.local"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="staff-pass">Initial Password</label>
                <input
                  id="staff-pass"
                  type="password"
                  className="form-input"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Minimum 6 chars"
                  minLength={6}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="staff-role">Role</label>
                <select
                  id="staff-role"
                  className="form-select"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                >
                  <option value="STAFF">STAFF</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
            </div>

            {form.role === 'STAFF' && (
              <div className="form-group">
                <span className="form-label">Assign Departments</span>
                <div className="checkbox-grid">
                  {departments.map((dept) => (
                    <label key={dept._id} className="checkbox-pill">
                      <input
                        type="checkbox"
                        checked={form.assignedDepartments.includes(dept._id)}
                        onChange={() =>
                          setForm({
                            ...form,
                            assignedDepartments: toggleDeptSelection(form.assignedDepartments, dept._id),
                          })
                        }
                      />
                      <span>{dept.name} ({dept.code})</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Creating...' : 'Create Account'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">User Directory ({users.length})</h2>
          <select
            className="form-select"
            style={{ width: 'auto' }}
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="">All Roles</option>
            <option value="STAFF">Staff</option>
            <option value="VISITOR">Visitors</option>
            <option value="ADMIN">Admins</option>
          </select>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Assigned Departments</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td><strong>{u.name}</strong></td>
                  <td className="small muted">{u.email}</td>
                  <td><span className="role-chip">{u.role}</span></td>
                  <td className="small">
                    {(u.assignedDepartments || []).length > 0
                      ? u.assignedDepartments.map((d) => `${d.name} (${d.code})`).join(', ')
                      : '—'}
                  </td>
                  <td><StatusBadge status={u.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
                  <td>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handleStartEdit(u)}>
                      Edit / Assign
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
