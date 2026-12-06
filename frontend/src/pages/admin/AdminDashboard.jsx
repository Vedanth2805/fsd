import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function AdminDashboard() {
  const [serviceDate, setServiceDate] = useState(() => new Intl.DateTimeFormat('en-CA').format(new Date()));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/admin/dashboard?serviceDate=${serviceDate}`);
      setData(res);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [serviceDate]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading && !data) return <LoadingSpinner label="Loading admin dashboard..." />;

  const summary = data?.summary || {};
  const breakdown = data?.departmentBreakdown || [];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Administrator Overview</h1>
          <p className="page-subtitle">Monitor daily token volume, department queues, and system configuration.</p>
        </div>
        <div className="btn-row">
          <input
            type="date"
            className="form-input"
            style={{ width: 'auto' }}
            value={serviceDate}
            onChange={(e) => setServiceDate(e.target.value)}
          />
          <button type="button" className="btn btn-outline" onClick={loadDashboard}>
            Refresh
          </button>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Tokens</div>
          <div className="stat-value">{summary.totalTokens ?? 0}</div>
          <div className="stat-hint">Date: {serviceDate}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Waiting</div>
          <div className="stat-value">{summary.waiting ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Serving</div>
          <div className="stat-value">{summary.serving ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Served</div>
          <div className="stat-value">{summary.served ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Departments</div>
          <div className="stat-value">
            {summary.activeDepartments ?? 0}/{summary.totalDepartments ?? 0}
          </div>
          <div className="stat-hint">Active / Total</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Accounts</div>
          <div className="stat-value">{summary.totalVisitors ?? 0}</div>
          <div className="stat-hint">{summary.totalStaff ?? 0} staff members</div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Queue Counts by Department</h2>
          <div className="btn-row">
            <Link to="/admin/departments" className="btn btn-outline btn-sm">Manage Departments</Link>
            <Link to="/admin/staff" className="btn btn-outline btn-sm">Manage Staff</Link>
            <Link to="/admin/tokens" className="btn btn-primary btn-sm">Search Token Records</Link>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Department</th>
                <th>Status</th>
                <th>Now Serving</th>
                <th>Waiting</th>
                <th>Served</th>
                <th>Absent</th>
                <th>Cancelled</th>
                <th>Total</th>
                <th>Avg Service</th>
              </tr>
            </thead>
            <tbody>
              {breakdown.map((row) => (
                <tr key={row.departmentId}>
                  <td>
                    <strong>{row.name}</strong>{' '}
                    <span className="token-pill">{row.code}</span>
                  </td>
                  <td><StatusBadge status={row.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
                  <td>{row.currentServingToken || '—'}</td>
                  <td>{row.waiting}</td>
                  <td>{row.served}</td>
                  <td>{row.absent}</td>
                  <td>{row.cancelled}</td>
                  <td><strong>{row.total}</strong></td>
                  <td>
                    {row.averageServiceMinutes} min{' '}
                    <span className="small muted">
                      ({row.estimateSource === 'RECENT_AVERAGE' ? 'live' : 'default'})
                    </span>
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
