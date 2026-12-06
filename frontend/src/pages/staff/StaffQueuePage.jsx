import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';

const POLL_INTERVAL_MS = 5000;

export default function StaffQueuePage() {
  const { departmentId } = useParams();
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadQueue = useCallback(async () => {
    try {
      const res = await apiRequest(`/staff/queue/${departmentId}`);
      setSnapshot(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [departmentId]);

  useEffect(() => {
    loadQueue();
    const timer = setInterval(loadQueue, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [loadQueue]);

  const handleCallNext = async () => {
    setError('');
    setSuccess('');
    setBusyAction('call-next');
    try {
      const res = await apiRequest(`/staff/queue/${departmentId}/call-next`, {
        method: 'POST',
      });
      setSuccess(res.message);
      await loadQueue();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const handleTokenAction = async (tokenId, action) => {
    setError('');
    setSuccess('');
    setBusyAction(`${action}-${tokenId}`);
    try {
      const res = await apiRequest(`/staff/tokens/${tokenId}/${action}`, {
        method: 'PATCH',
      });
      setSuccess(res.message);
      await loadQueue();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction('');
    }
  };

  if (loading) return <LoadingSpinner label="Loading department queue..." />;
  if (!snapshot) {
    return (
      <div className="card">
        <AlertBanner type="error" message={error || 'Unable to load department queue.'} />
        <Link to="/staff" className="btn btn-outline">Back to Staff Console</Link>
      </div>
    );
  }

  const { department, servingToken, waitingTokens, counts, serviceTimeStats } = snapshot;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="btn-row">
            <h1 className="page-title">{department.name} Queue</h1>
            <span className="token-pill">{department.code}</span>
          </div>
          <p className="page-subtitle">
            Service Date: {snapshot.serviceDate} &middot; <span className="live-dot" /> Auto-refreshing every 5s
          </p>
        </div>
        <div className="btn-row">
          <button type="button" className="btn btn-outline" onClick={loadQueue}>
            Refresh
          </button>
          <Link to={`/staff/history/${departmentId}`} className="btn btn-outline">
            Queue History
          </Link>
          <Link to="/staff" className="btn btn-outline">
            All Assigned Depts
          </Link>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Waiting</div>
          <div className="stat-value">{counts.waiting}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Serving</div>
          <div className="stat-value">{counts.serving}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Served</div>
          <div className="stat-value">{counts.served}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Absent</div>
          <div className="stat-value">{counts.absent}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Avg Service Time</div>
          <div className="stat-value">{serviceTimeStats.averageServiceMinutes} min</div>
          <div className="stat-hint">
            {serviceTimeStats.estimateSource === 'RECENT_AVERAGE'
              ? `From ${serviceTimeStats.completedSampleCount} served today`
              : 'Using dept default'}
          </div>
        </div>
      </div>

      <div className="card mb-3">
        <div className="card-header">
          <h2 className="card-title">Currently Serving Token</h2>
          <button
            type="button"
            className="btn btn-primary"
            disabled={Boolean(servingToken) || waitingTokens.length === 0 || busyAction === 'call-next'}
            onClick={handleCallNext}
          >
            {busyAction === 'call-next' ? 'Calling...' : 'Call Next Token'}
          </button>
        </div>

        {servingToken ? (
          <div className="btn-row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div className="token-display">{servingToken.tokenNumber}</div>
              <div className="mt-1">
                Visitor: <strong>{servingToken.user?.name || 'Visitor'}</strong> ({servingToken.user?.email})
              </div>
              <div className="small muted">
                Called at {new Date(servingToken.calledAt).toLocaleTimeString()}
              </div>
            </div>
            <div className="btn-row">
              <button
                type="button"
                className="btn btn-success btn-lg"
                disabled={Boolean(busyAction)}
                onClick={() => handleTokenAction(servingToken._id, 'served')}
              >
                {busyAction === `served-${servingToken._id}` ? 'Saving...' : 'Mark Served'}
              </button>
              <button
                type="button"
                className="btn btn-danger btn-lg"
                disabled={Boolean(busyAction)}
                onClick={() => handleTokenAction(servingToken._id, 'absent')}
              >
                {busyAction === `absent-${servingToken._id}` ? 'Saving...' : 'Mark Absent'}
              </button>
            </div>
          </div>
        ) : (
          <p className="muted">
            No token is currently being served. Click <strong>Call Next Token</strong> when ready.
          </p>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Waiting Queue (FIFO Order)</h2>
          <span className="small muted">{waitingTokens.length} waiting</span>
        </div>

        {waitingTokens.length === 0 ? (
          <p className="muted">No visitors are currently waiting in this department’s queue.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Position</th>
                  <th>Token</th>
                  <th>Visitor</th>
                  <th>Status</th>
                  <th>Created At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {waitingTokens.map((t, index) => (
                  <tr key={t._id}>
                    <td>#{index + 1}</td>
                    <td><span className="token-pill">{t.tokenNumber}</span></td>
                    <td>
                      <div>{t.user?.name || 'Visitor'}</div>
                      <div className="small muted">{t.user?.email}</div>
                    </td>
                    <td><StatusBadge status={t.status} /></td>
                    <td className="small muted">{new Date(t.createdAt).toLocaleTimeString()}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={Boolean(busyAction)}
                        onClick={() => handleTokenAction(t._id, 'absent')}
                      >
                        Mark Absent
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
