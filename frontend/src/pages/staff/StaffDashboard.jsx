import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function StaffDashboard() {
  const { user, refreshMe } = useAuth();
  const [snapshots, setSnapshots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const freshUser = await refreshMe();
        const assigned = freshUser?.assignedDepartments || user?.assignedDepartments || [];
        const results = await Promise.all(
          assigned.map((dept) => apiRequest(`/staff/queue/${dept._id || dept}`))
        );
        if (active) setSnapshots(results);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [refreshMe]);

  if (loading) return <LoadingSpinner label="Loading assigned department queues..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Staff Queue Console</h1>
          <p className="page-subtitle">Manage queues for the departments assigned to your account.</p>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {snapshots.length === 0 ? (
        <div className="card">
          <p className="muted">
            No departments are currently assigned to your staff account. Please ask an administrator to assign you to one or more departments.
          </p>
        </div>
      ) : (
        <div className="grid-2">
          {snapshots.map((snap) => (
            <div key={snap.department._id} className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">{snap.department.name}</h2>
                  <span className="small muted">{snap.department.description}</span>
                </div>
                <span className="token-pill">{snap.department.code}</span>
              </div>

              <div className="stats-grid" style={{ marginBottom: 14 }}>
                <div className="stat-card">
                  <div className="stat-label">Now Serving</div>
                  <div className="stat-value" style={{ fontSize: '1.3rem' }}>
                    {snap.servingToken ? snap.servingToken.tokenNumber : '—'}
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">Waiting</div>
                  <div className="stat-value" style={{ fontSize: '1.3rem' }}>
                    {snap.counts.waiting}
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">Served Today</div>
                  <div className="stat-value" style={{ fontSize: '1.3rem' }}>
                    {snap.counts.served}
                  </div>
                </div>
              </div>

              <div className="btn-row" style={{ justifyContent: 'space-between' }}>
                <StatusBadge status={snap.department.isActive ? 'ACTIVE' : 'INACTIVE'} />
                <div className="btn-row">
                  <Link to={`/staff/history/${snap.department._id}`} className="btn btn-outline btn-sm">
                    History
                  </Link>
                  <Link to={`/staff/queue/${snap.department._id}`} className="btn btn-primary btn-sm">
                    Open Queue
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
