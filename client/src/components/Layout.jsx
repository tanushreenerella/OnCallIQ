import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';
import './Layout.css';

export default function Layout({ team, user }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user.role === 'admin';
  const navItems = isAdmin
    ? [
        { to: '/', label: 'Overview', end: true },
        { to: '/schedule', label: 'Schedule' },
        { to: '/members', label: 'Members' },
        { to: '/setup', label: 'Setup' },
        { to: '/gaps', label: 'Gaps' },
        { to: '/simulator', label: 'Simulator' },
        { to: '/compare', label: 'Compare' },
        { to: '/incidents', label: 'Incidents' },
        { to: '/analytics', label: 'Analytics' },
      ]
    : [
        { to: '/incidents', label: 'My Incidents' },
        { to: '/simulator', label: 'Simulator' },
        { to: '/compare', label: 'Compare' },
        { to: '/schedule', label: 'Schedule' },
        { to: '/overview', label: 'Overview' },
        { to: '/analytics', label: 'Analytics' },
      ];

  async function handleLogout() {
    try {
      await logout();
    } finally {
      navigate('/login', { replace: true });
    }
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-team">{team.name}</div>
        <nav>
          {navItems.map(({ to, label, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-account">
          <div className="sidebar-user-name">{user.name}</div>
          <span className={`role-badge role-badge-${user.role}`}>{user.role}</span>
          <button type="button" className="sidebar-logout" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </aside>
      <main className="content">
        <div className="content-toolbar">
          <NotificationBell user={user} />
        </div>
        <Outlet context={{ team, user }} />
      </main>
    </div>
  );
}
