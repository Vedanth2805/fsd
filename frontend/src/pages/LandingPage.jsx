import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { getHomePathForRole } from '../components/ProtectedRoute';

export default function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/departments')
      .then((res) => setDepartments(res.departments || []))
      .catch(() => setDepartments([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <section className="hero-section">
        <h1>Skip Physical Waiting Lines with QueueLess</h1>
        <p>
          Generate digital service tokens from anywhere, watch the live serving token, and view
          dynamic waiting-time estimates updated from real counter service durations.
        </p>
        <div className="btn-row">
          {isAuthenticated ? (
            <Link to={getHomePathForRole(user.role)} className="btn btn-lg" style={{ background: '#fff', color: '#0f4c81' }}>
              Go to My Dashboard
            </Link>
          ) : (
            <>
              <Link to="/register" className="btn btn-lg" style={{ background: '#fff', color: '#0f4c81' }}>
                Register as Visitor
              </Link>
              <Link to="/login" className="btn btn-lg btn-outline" style={{ borderColor: 'rgba(255,255,255,0.65)', color: '#fff' }}>
                Sign In
              </Link>
            </>
          )}
        </div>
      </section>

      <div className="grid-3 mb-3">
        <div className="card">
          <h3 className="card-title">1. Pick a Department</h3>
          <p className="muted small mt-1">
            View active service counters, current waiting counts, and estimated service duration before requesting a token.
          </p>
        </div>
        <div className="card">
          <h3 className="card-title">2. Track Live Progress</h3>
          <p className="muted small mt-1">
            Auto-refreshing queue status displays the currently serving token, people ahead, and dynamic wait estimates.
          </p>
        </div>
        <div className="card">
          <h3 className="card-title">3. Transparent Staff Controls</h3>
          <p className="muted small mt-1">
            Authorised staff call the next token and record completions, continuously refining wait-time predictions.
          </p>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Active Service Departments Today</h2>
          <span className="small muted">{departments.length} available</span>
        </div>

        {loading ? (
          <p className="muted">Loading departments...</p>
        ) : departments.length === 0 ? (
          <p className="muted">No active departments found yet. An administrator can create departments or run the seed script.</p>
        ) : (
          <div className="grid-3">
            {departments.map((dept) => (
              <div key={dept._id} className="stat-card">
                <div className="btn-row" style={{ justifyContent: 'space-between' }}>
                  <strong>{dept.name}</strong>
                  <span className="token-pill">{dept.code}</span>
                </div>
                <p className="small muted mt-1">{dept.description || 'Public service counter'}</p>
                <div className="small mt-2">
                  <div>
                    Waiting: <strong>{dept.queueSummary?.waitingCount ?? 0}</strong> | Now Serving:{' '}
                    <strong>{dept.queueSummary?.currentServingToken || '—'}</strong>
                  </div>
                  <div className="muted">
                    Est. service time: ~{dept.queueSummary?.averageServiceMinutes ?? dept.defaultServiceMinutes} min/token
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="small muted mt-3">
        Note: QueueLess is a queue-management prototype and does not perform medical triage or clinical prioritization.
      </p>
    </div>
  );
}
