import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function VisitorDashboard() {
  const navigate = useNavigate();
  const [departments, setDepartments] = useState([]);
  const [myTokens, setMyTokens] = useState([]);
  const [todayDate, setTodayDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyDeptId, setBusyDeptId] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [deptRes, tokenRes] = await Promise.all([
        apiRequest('/departments'),
        apiRequest('/tokens/my'),
      ]);
      setDepartments(deptRes.departments || []);
      setMyTokens(tokenRes.tokens || []);
      setTodayDate(tokenRes.serviceDate || deptRes.serviceDate || '');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeTokens = myTokens.filter(
    (t) => t.serviceDate === todayDate && ['WAITING', 'SERVING'].includes(t.status)
  );

  const activeByDeptId = new Map(
    activeTokens.map((t) => [t.department?._id || t.department, t])
  );

  const handleGenerateToken = async (departmentId) => {
    setError('');
    setBusyDeptId(departmentId);
    try {
      const res = await apiRequest('/tokens', {
        method: 'POST',
        body: JSON.stringify({ departmentId }),
      });
      navigate(`/visitor/tokens/${res.token._id}?confirmed=1`);
    } catch (err) {
      setError(err.message);
      loadData();
    } finally {
      setBusyDeptId('');
    }
  };

  if (loading) return <LoadingSpinner label="Loading departments and active tokens..." />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Visitor Dashboard</h1>
          <p className="page-subtitle">
            Select a service department to generate a digital token for today ({todayDate}).
          </p>
        </div>
        <Link to="/visitor/tokens" className="btn btn-outline">
          View All My Tokens
        </Link>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {activeTokens.length > 0 && (
        <div className="card mb-3" style={{ borderColor: '#bae6fd', background: '#f0f9ff' }}>
          <div className="card-header">
            <h2 className="card-title">Your Active Tokens Today</h2>
            <span className="small muted">{activeTokens.length} active</span>
          </div>
          <div className="grid-2">
            {activeTokens.map((t) => (
              <div key={t._id} className="stat-card" style={{ background: '#fff' }}>
                <div className="btn-row" style={{ justifyContent: 'space-between' }}>
                  <span className="token-pill" style={{ fontSize: '1.1rem' }}>{t.tokenNumber}</span>
                  <StatusBadge status={t.status} />
                </div>
                <div className="mt-2">
                  <strong>{t.department?.name}</strong>
                </div>
                <div className="btn-row mt-2">
                  <Link to={`/visitor/tokens/${t._id}`} className="btn btn-primary btn-sm">
                    Track Live Status
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Available Departments</h2>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadData}>
            Refresh
          </button>
        </div>

        {departments.length === 0 ? (
          <p className="muted">No active departments available right now.</p>
        ) : (
          <div className="grid-2">
            {departments.map((dept) => {
              const existing = activeByDeptId.get(dept._id);
              const waitingCount = dept.queueSummary?.waitingCount ?? 0;
              const avgMins = dept.queueSummary?.averageServiceMinutes ?? dept.defaultServiceMinutes;
              return (
                <div key={dept._id} className="card" style={{ padding: '16px' }}>
                  <div className="btn-row" style={{ justifyContent: 'space-between' }}>
                    <h3 className="card-title">{dept.name}</h3>
                    <span className="token-pill">{dept.code}</span>
                  </div>
                  <p className="small muted mt-1">{dept.description || 'Service counter'}</p>

                  <div className="small mt-2">
                    <div>
                      Now Serving: <strong>{dept.queueSummary?.currentServingToken || 'None'}</strong> | Waiting:{' '}
                      <strong>{waitingCount}</strong>
                    </div>
                    <div className="muted">
                      Avg service duration: ~{avgMins} min ({dept.queueSummary?.estimateSource === 'RECENT_AVERAGE' ? 'live avg' : 'default'})
                    </div>
                  </div>

                  <div className="btn-row mt-3">
                    {existing ? (
                      <Link to={`/visitor/tokens/${existing._id}`} className="btn btn-accent btn-sm">
                        View Active Token ({existing.tokenNumber})
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={busyDeptId === dept._id}
                        onClick={() => handleGenerateToken(dept._id)}
                      >
                        {busyDeptId === dept._id ? 'Generating...' : 'Generate Token'}
                      </button>
                    )}
                    <Link to={`/visitor/departments/${dept._id}`} className="btn btn-outline btn-sm">
                      Details
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
