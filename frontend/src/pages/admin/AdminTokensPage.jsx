import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function AdminTokensPage() {
  const [tokens, setTokens] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    departmentId: '',
    status: '',
    serviceDate: new Intl.DateTimeFormat('en-CA').format(new Date()),
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTokens = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.search) params.set('search', filters.search);
      if (filters.departmentId) params.set('departmentId', filters.departmentId);
      if (filters.status) params.set('status', filters.status);
      if (filters.serviceDate) params.set('serviceDate', filters.serviceDate);

      const res = await apiRequest(`/admin/tokens?${params.toString()}`);
      setTokens(res.tokens || []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    apiRequest('/departments?includeInactive=true')
      .then((res) => setDepartments(res.departments || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadTokens();
  }, [loadTokens]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Token Records</h1>
          <p className="page-subtitle">Search and filter token history across departments, dates, and statuses.</p>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <div className="card mb-3">
        <div className="form-row">
          <div className="form-group">
            <label className="form-label" htmlFor="tok-search">Token Number</label>
            <input
              id="tok-search"
              className="form-input"
              placeholder="e.g. GEN-001"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="tok-dept">Department</label>
            <select
              id="tok-dept"
              className="form-select"
              value={filters.departmentId}
              onChange={(e) => setFilters({ ...filters, departmentId: e.target.value })}
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="tok-status">Status</label>
            <select
              id="tok-status"
              className="form-select"
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <option value="">All Statuses</option>
              <option value="WAITING">WAITING</option>
              <option value="SERVING">SERVING</option>
              <option value="SERVED">SERVED</option>
              <option value="CANCELLED">CANCELLED</option>
              <option value="ABSENT">ABSENT</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="tok-date">Service Date</label>
            <input
              id="tok-date"
              type="date"
              className="form-input"
              value={filters.serviceDate}
              onChange={(e) => setFilters({ ...filters, serviceDate: e.target.value })}
            />
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Searching token records..." />
      ) : (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Matching Tokens ({tokens.length})</h2>
          </div>
          {tokens.length === 0 ? (
            <p className="muted">No token records matched the selected filters.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Token</th>
                    <th>Department</th>
                    <th>Visitor</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Last Action By</th>
                  </tr>
                </thead>
                <tbody>
                  {tokens.map((t) => (
                    <tr key={t._id}>
                      <td><span className="token-pill">{t.tokenNumber}</span></td>
                      <td>{t.department?.name || '—'}</td>
                      <td>
                        <div>{t.user?.name || 'Visitor'}</div>
                        <div className="small muted">{t.user?.email}</div>
                      </td>
                      <td>{t.serviceDate}</td>
                      <td><StatusBadge status={t.status} /></td>
                      <td className="small muted">{new Date(t.createdAt).toLocaleTimeString()}</td>
                      <td className="small muted">{t.lastActionBy?.name || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
