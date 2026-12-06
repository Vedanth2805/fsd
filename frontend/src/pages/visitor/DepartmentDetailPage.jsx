import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import StatusBadge from '../../components/StatusBadge';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function DepartmentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [department, setDepartment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest(`/departments/${id}`)
      .then((res) => setDepartment(res.department))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleGenerate = async () => {
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/tokens', {
        method: 'POST',
        body: JSON.stringify({ departmentId: id }),
      });
      navigate(`/visitor/tokens/${res.token._id}?confirmed=1`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading department details..." />;
  if (!department) {
    return (
      <div className="card">
        <AlertBanner type="error" message={error || 'Department not found.'} />
        <Link to="/visitor" className="btn btn-outline">Back to Departments</Link>
      </div>
    );
  }

  const summary = department.queueSummary || {};

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="btn-row">
            <h1 className="page-title">{department.name}</h1>
            <span className="token-pill">{department.code}</span>
            <StatusBadge status={department.isActive ? 'ACTIVE' : 'INACTIVE'} />
          </div>
          <p className="page-subtitle">{department.description || 'Public service counter'}</p>
        </div>
        <Link to="/visitor" className="btn btn-outline">Back to Dashboard</Link>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Now Serving</div>
          <div className="stat-value">{summary.currentServingToken || '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Waiting in Queue</div>
          <div className="stat-value">{summary.waitingCount ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Avg Service Time</div>
          <div className="stat-value">{summary.averageServiceMinutes ?? department.defaultServiceMinutes} min</div>
          <div className="stat-hint">
            {summary.estimateSource === 'RECENT_AVERAGE'
              ? `Based on ${summary.completedSampleCount} completed today`
              : 'Department default'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Est. Wait for New Token</div>
          <div className="stat-value">
            {Math.round((summary.waitingCount ?? 0) * (summary.averageServiceMinutes ?? department.defaultServiceMinutes))} min
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Service Counters</h2>
        <p className="small muted mt-1">
          Counters configured: {(department.counters || ['Counter 1']).join(', ')}
        </p>

        <div className="btn-row mt-3">
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={!department.isActive || submitting}
            onClick={handleGenerate}
          >
            {!department.isActive
              ? 'Department Inactive'
              : submitting
                ? 'Generating Token...'
                : 'Generate Digital Token'}
          </button>
        </div>
      </div>
    </div>
  );
}
