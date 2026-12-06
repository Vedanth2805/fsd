import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';

const POLL_INTERVAL_MS = 5000;

export default function TokenTrackingPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isConfirmed = searchParams.get('confirmed') === '1';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(
    isConfirmed ? 'Your digital token has been generated! Keep this page open for live queue updates.' : ''
  );

  const fetchStatus = useCallback(async () => {
    try {
      const res = await apiRequest(`/tokens/${id}/status`);
      setData(res);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (!data?.token) return undefined;
    if (!['WAITING', 'SERVING'].includes(data.token.status)) return undefined;

    const timer = setInterval(fetchStatus, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [data?.token?.status, fetchStatus]);

  const handleCancel = async () => {
    setError('');
    setSuccess('');
    setCancelling(true);
    try {
      const res = await apiRequest(`/tokens/${id}/cancel`, { method: 'PATCH' });
      setSuccess(res.message);
      await fetchStatus();
    } catch (err) {
      setError(err.message);
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading live token status..." />;
  if (!data) {
    return (
      <div className="card">
        <AlertBanner type="error" message={error || 'Unable to load token.'} />
        <Link to="/visitor/tokens" className="btn btn-outline">Back to My Tokens</Link>
      </div>
    );
  }

  const { token, department } = data;
  const isActive = ['WAITING', 'SERVING'].includes(token.status);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {isConfirmed ? 'Token Confirmation & Live Tracker' : 'Live Queue Status'}
          </h1>
          <p className="page-subtitle">
            {department?.name} ({department?.code}) &middot; Service Date: {data.serviceDate}
          </p>
        </div>
        <div className="btn-row">
          <button type="button" className="btn btn-outline" onClick={fetchStatus}>
            Refresh Now
          </button>
          <Link to="/visitor/tokens" className="btn btn-outline">
            My Tokens
          </Link>
        </div>
      </div>

      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />
      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {token.status === 'SERVING' && (
        <div className="alert alert-info">
          <strong>Your token is currently being served! Please proceed to the {department?.name} counter now.</strong>
        </div>
      )}

      <div className="card mb-3">
        <div className="btn-row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="stat-label">Your Token Number</div>
            <div className="token-display mt-1">{token.tokenNumber}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <StatusBadge status={token.status} />
            {isActive && (
              <div className="small muted mt-2">
                <span className="live-dot" />
                Auto-refreshing every 5s
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Currently Serving</div>
          <div className="stat-value">{data.currentServingToken || 'None'}</div>
          <div className="stat-hint">Active counter token</div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Waiting Ahead</div>
          <div className="stat-value">{data.waitingAhead}</div>
          <div className="stat-hint">
            {data.queuePosition ? `Queue position #${data.queuePosition}` : 'Not in waiting line'}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Estimated Wait Time</div>
          <div className="stat-value">
            {token.status === 'WAITING' ? `~${data.estimatedWaitMinutes} min` : '0 min'}
          </div>
          <div className="stat-hint">
            Avg: {data.averageServiceMinutes} min/token (
            {data.estimateSource === 'RECENT_AVERAGE'
              ? `last ${data.completedSampleCount} served`
              : 'dept default'}
            )
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-label">Last Updated</div>
          <div className="stat-value" style={{ fontSize: '1.15rem' }}>
            {new Date(data.lastUpdatedAt).toLocaleTimeString()}
          </div>
          <div className="stat-hint">Created {new Date(token.createdAt).toLocaleTimeString()}</div>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">How Wait Time Is Estimated</h2>
        <p className="small muted mt-1">
          Formula: <code>{data.waitingAhead} waiting ahead × {data.averageServiceMinutes} min avg service duration = {data.estimatedWaitMinutes} min</code>.
        </p>
        <p className="small muted mt-1">{data.estimateDisclaimer}</p>

        {token.status === 'WAITING' && (
          <div className="btn-row mt-3">
            <button
              type="button"
              className="btn btn-danger"
              disabled={cancelling}
              onClick={handleCancel}
            >
              {cancelling ? 'Cancelling...' : 'Cancel This Token'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
