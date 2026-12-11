import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getHomePathForRole } from '../components/ProtectedRoute';
import AlertBanner from '../components/AlertBanner';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fillDemoAccount = (demoEmail) => {
    setEmail(demoEmail);
    setPassword(demoEmail.startsWith('admin@') ? 'Admin@123' : 'Demo@123');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(getHomePathForRole(user.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card auth-card">
      <h1 className="page-title">Sign In to QueueLess</h1>
      <p className="page-subtitle mb-3">Access your Visitor, Staff, or Administrator portal.</p>

      <div className="demo-login card mb-3">
        <strong>Classroom demo accounts</strong>
        <p className="small muted mt-1">Click a role to fill its seeded login. Password: <code>Demo@123</code> (admin: <code>Admin@123</code>).</p>
        <div className="btn-row mt-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => fillDemoAccount('visitor@queueless.local')}>Visitor</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => fillDemoAccount('staff.gen@queueless.local')}>Staff</button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => fillDemoAccount('admin@queueless.local')}>Admin</button>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <form className="form-stack" onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label" htmlFor="login-email">Email Address</label>
          <input
            id="login-email"
            type="email"
            className="form-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            className="form-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            required
          />
        </div>

        <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
          {submitting ? 'Signing in...' : 'Sign In'}
        </button>
      </form>

      <p className="small muted mt-3" style={{ textAlign: 'center' }}>
        New visitor? <Link to="/register">Create a visitor account</Link>
      </p>
    </div>
  );
}
