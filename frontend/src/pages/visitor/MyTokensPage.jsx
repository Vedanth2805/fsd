import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function MyTokensPage() {
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadTokens = useCallback(async () => {
    try {
      const res = await apiRequest('/tokens/my');
      setTokens(res.tokens || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTokens();
  }, [loadTokens]);

  const handleCancel = async (tokenId) => {
    setError('');
    setSuccess('');
    setBusyId(tokenId);
    try {
      const res = await apiRequest(`/tokens/${tokenId}/cancel`, { method: 'PATCH' });
      setSuccess(res.message);
      await loadTokens();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  };

  if (loading) return <LoadingSpinner label="Loading your token history..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Tokens</h1>
          <p className="page-subtitle">Track active queues or review your past service tokens.</p>
        </div>
        <Link to="/visitor" className="btn btn-primary">Generate New Token</Link>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="card">
        {tokens.length === 0 ? (
          <p className="muted">
            You have not generated any tokens yet. <Link to="/visitor">Select a department</Link> to get started.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Token</th>
                  <th>Department</th>
                  <th>Service Date</th>
                  <th>Status</th>
                  <th>Created At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {tokens.map((t) => (
                  <tr key={t._id}>
                    <td><span className="token-pill">{t.tokenNumber}</span></td>
                    <td>{t.department?.name || 'Department'}</td>
                    <td>{t.serviceDate}</td>
                    <td><StatusBadge status={t.status} /></td>
                    <td className="small muted">{new Date(t.createdAt).toLocaleString()}</td>
                    <td>
                      <div className="btn-row">
                        <Link to={`/visitor/tokens/${t._id}`} className="btn btn-outline btn-sm">
                          Track Status
                        </Link>
                        {t.status === 'WAITING' && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={busyId === t._id}
                            onClick={() => handleCancel(t._id)}
                          >
                            {busyId === t._id ? 'Cancelling...' : 'Cancel'}
                          </button>
                        )}
                      </div>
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
