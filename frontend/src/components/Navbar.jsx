import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="brand">
          <span className="brand-mark">Q</span>
          <span>QueueLess</span>
        </NavLink>

        <nav className="nav-links" aria-label="Main navigation">
          {!isAuthenticated && (
            <>
              <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Home
              </NavLink>
              <NavLink to="/login" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Login
              </NavLink>
              <NavLink to="/register" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Register
              </NavLink>
            </>
          )}

          {isAuthenticated && user.role === 'VISITOR' && (
            <>
              <NavLink to="/visitor" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Departments
              </NavLink>
              <NavLink to="/visitor/tokens" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                My Tokens
              </NavLink>
            </>
          )}

          {isAuthenticated && user.role === 'STAFF' && (
            <NavLink to="/staff" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Staff Queue Console
            </NavLink>
          )}

          {isAuthenticated && user.role === 'ADMIN' && (
            <>
              <NavLink to="/admin" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Overview
              </NavLink>
              <NavLink to="/admin/departments" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Departments
              </NavLink>
              <NavLink to="/admin/staff" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Staff
              </NavLink>
              <NavLink to="/admin/tokens" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                Token Records
              </NavLink>
            </>
          )}
        </nav>

        {isAuthenticated && (
          <div className="nav-user">
            <span className="small muted">{user.name}</span>
            <span className="role-chip">{user.role}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
