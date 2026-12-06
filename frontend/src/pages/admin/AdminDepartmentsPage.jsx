import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';

const INITIAL_FORM = {
  name: '',
  code: '',
  description: '',
  countersText: 'Counter 1',
  defaultServiceMinutes: 5,
};

export default function AdminDepartmentsPage() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState('');
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadDepartments = useCallback(async () => {
    try {
      const res = await apiRequest('/departments?includeInactive=true');
      setDepartments(res.departments || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  const resetForm = () => {
    setEditingId('');
    setForm(INITIAL_FORM);
  };

  const handleEdit = (dept) => {
    setEditingId(dept._id);
    setForm({
      name: dept.name,
      code: dept.code,
      description: dept.description || '',
      countersText: (dept.counters || ['Counter 1']).join(', '),
      defaultServiceMinutes: dept.defaultServiceMinutes,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);

    const counters = form.countersText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      name: form.name,
      code: form.code.toUpperCase(),
      description: form.description,
      counters: counters.length > 0 ? counters : ['Counter 1'],
      defaultServiceMinutes: Number(form.defaultServiceMinutes),
    };

    try {
      if (editingId) {
        const res = await apiRequest(`/departments/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setSuccess(res.message);
      } else {
        const res = await apiRequest('/departments', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSuccess(res.message);
      }
      resetForm();
      await loadDepartments();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (dept) => {
    setError('');
    setSuccess('');
    try {
      const res = await apiRequest(`/departments/${dept._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !dept.isActive }),
      });
      setSuccess(res.message);
      await loadDepartments();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingSpinner label="Loading departments..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Department & Counter Management</h1>
          <p className="page-subtitle">Create, edit, configure service durations, or deactivate departments.</p>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="card mb-3">
        <div className="card-header">
          <h2 className="card-title">{editingId ? 'Edit Department' : 'Create New Department'}</h2>
          {editingId && (
            <button type="button" className="btn btn-outline btn-sm" onClick={resetForm}>
              Cancel Edit
            </button>
          )}
        </div>

        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="dept-name">Department Name</label>
              <input
                id="dept-name"
                className="form-input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="General Consultation"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="dept-code">Short Code (2-10 chars)</label>
              <input
                id="dept-code"
                className="form-input"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="GEN"
                minLength={2}
                maxLength={10}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="dept-mins">Default Service Minutes</label>
              <input
                id="dept-mins"
                type="number"
                min={1}
                max={240}
                className="form-input"
                value={form.defaultServiceMinutes}
                onChange={(e) => setForm({ ...form, defaultServiceMinutes: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="dept-counters">Service Counters (comma separated)</label>
              <input
                id="dept-counters"
                className="form-input"
                value={form.countersText}
                onChange={(e) => setForm({ ...form, countersText: e.target.value })}
                placeholder="Counter 1, Counter 2"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="dept-desc">Description</label>
              <input
                id="dept-desc"
                className="form-input"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Outpatient inquiries and general check-ins"
              />
            </div>
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Department' : 'Create Department'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">All Departments ({departments.length})</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Counters</th>
                <th>Default Avg</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {departments.map((dept) => (
                <tr key={dept._id}>
                  <td><span className="token-pill">{dept.code}</span></td>
                  <td>
                    <strong>{dept.name}</strong>
                    <div className="small muted">{dept.description}</div>
                  </td>
                  <td className="small">{(dept.counters || []).join(', ')}</td>
                  <td>{dept.defaultServiceMinutes} min</td>
                  <td><StatusBadge status={dept.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
                  <td>
                    <div className="btn-row">
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => handleEdit(dept)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${dept.isActive ? 'btn-danger' : 'btn-success'}`}
                        onClick={() => handleToggleStatus(dept)}
                      >
                        {dept.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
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
