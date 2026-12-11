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
        <p className="hero-eyebrow">QUEUELESS · DIGITAL SERVICE QUEUES</p>
        <h1>Your place in line, without standing in it.</h1>
        <p>
          Choose a service, take a digital token, and follow the queue from your phone.
          Staff can call the next visitor and keep the line moving.
        </p>
        <div className="btn-row">
          {isAuthenticated ? (
            <Link to={getHomePathForRole(user.role)} className="btn btn-lg hero-primary-action">
              Open my dashboard
            </Link>
          ) : (
            <>
              <Link to="/register" className="btn btn-lg hero-primary-action">Get a queue token</Link>
              <Link to="/login" className="btn btn-lg btn-outline hero-secondary-action">Staff sign in</Link>
            </>
          )}
        </div>
      </section>

      <section className="department-section">
        <div className="section-heading">
          <div>
            <p className="section-eyebrow">SERVICES</p>
            <h2>Choose where you need help</h2>
          </div>
          <span className="small muted">{departments.length} services available</span>
        </div>

        {loading ? (
          <div className="card"><p className="muted">Loading available services…</p></div>
        ) : departments.length === 0 ? (
          <div className="card"><p className="muted">No services are available right now. Please check back later.</p></div>
        ) : (
          <div className="grid-3">
            {departments.map((dept) => (
              <article key={dept._id} className="department-card">
                <div className="department-card-top">
                  <span className="department-icon" aria-hidden="true">{dept.code.slice(0, 1)}</span>
                  <span className="token-pill">{dept.code}</span>
                </div>
                <h3>{dept.name}</h3>
                <p className="small muted department-description">
                  {dept.description || 'Visit this service counter to get assistance.'}
                </p>
                <div className="department-availability">
                  <span><strong>{dept.queueSummary?.waitingCount ?? 0}</strong> waiting</span>
                  <span>Now serving <strong>{dept.queueSummary?.currentServingToken || '—'}</strong></span>
                </div>
                <p className="department-estimate">
                  About {dept.queueSummary?.averageServiceMinutes ?? dept.defaultServiceMinutes} min per visitor
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <p className="home-note">Wait times are estimates. QueueLess is a service queue prototype and does not handle emergency triage.</p>
    </div>
  );
}
