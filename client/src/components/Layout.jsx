import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Activity, BarChart3, CalendarDays, ChartNoAxesCombined, CircleAlert, ClipboardList, Gauge, LayoutDashboard, LogOut, Settings2, Users, Siren, ChevronDown, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { auth as authApi, getErrorMessage, members as membersApi, teams } from '../api';
import NotificationBell from './NotificationBell';
import Avatar from './Avatar';
import './Layout.css';

const navIcons = { Overview: LayoutDashboard, Incidents: Siren, 'My Incidents': Siren, Schedule: CalendarDays, Gaps: CircleAlert, Simulator: Gauge, Compare: ChartNoAxesCombined, Analytics: BarChart3, Setup: Settings2, Members: Users, Integrations: KeyRound };
const pageInfo = {
  '/': ['Overview', 'Your team’s coverage and response health at a glance.'],
  '/incidents': ['Incidents', 'Track active alerts, ownership, and response progress.'],
  '/schedule': ['Schedule', 'See upcoming coverage and manage handoffs.'],
  '/gaps': ['Gaps', 'Find uncovered time in the on-call schedule.'],
  '/simulator': ['Simulator', 'Explore how alert volume and policy affect coverage.'],
  '/compare': ['Compare', 'Compare team load across different scenarios.'],
  '/analytics': ['Analytics', 'Review workload and response patterns.'],
  '/setup': ['Setup', 'Configure services, rotations, and escalation policies.'],
  '/members': ['Members', 'Manage the people on your team.'],
  '/integrations': ['Integrations', 'Send alerts into OnCallIQ from your monitoring tools.'],
};

export default function Layout({ team, user }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [passwordFormOpen, setPasswordFormOpen] = useState(false);
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [passwordMessage, setPasswordMessage] = useState({ type: '', text: '' });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [onCall, setOnCall] = useState({ name: 'Checking', active: false });
  const isAdmin = user.role === 'admin';
  const navItems = isAdmin
    ? [['/', 'Overview', true], ['/incidents', 'Incidents'], ['/schedule', 'Schedule'], ['/gaps', 'Gaps'], ['/simulator', 'Simulator'], ['/compare', 'Compare'], ['/analytics', 'Analytics'], ['/setup', 'Setup'], ['/members', 'Members'], ['/integrations', 'Integrations']]
    : [['/', 'Overview', true], ['/incidents', 'My Incidents'], ['/schedule', 'Schedule'], ['/analytics', 'Analytics']];
  const [routeTitle, description] = pageInfo[location.pathname] || pageInfo['/'];
  const title = location.pathname === '/incidents' && !isAdmin ? 'My Incidents' : routeTitle;

  useEffect(() => {
    let active = true;
    Promise.all([teams.getOncall(team._id, new Date().toISOString()), membersApi.list()])
      .then(([oncall, list]) => {
        if (active) setOnCall({ name: oncall?.memberId ? list.find((member) => member._id === oncall.memberId)?.name || 'Unassigned' : 'No coverage', active: Boolean(oncall?.memberId) });
      })
      .catch(() => { if (active) setOnCall({ name: 'Unavailable', active: false }); });
    return () => { active = false; };
  }, [team._id]);

  async function handleLogout() {
    try { await logout(); } finally { navigate('/login', { replace: true }); }
  }

  async function handlePasswordChange(event) {
    event.preventDefault();
    setPasswordMessage({ type: '', text: '' });
    setPasswordSaving(true);
    try {
      await authApi.changePassword(passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      setPasswordMessage({ type: 'success', text: 'Password changed successfully.' });
    } catch (error) {
      setPasswordMessage({ type: 'error', text: getErrorMessage(error) });
    } finally {
      setPasswordSaving(false);
    }
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark"><Activity size={19} /></span><span>OnCallIQ</span></div>
        <div className="sidebar-team">{team.name}</div>
        <nav aria-label="Main navigation">
          {navItems.map(([to, label, end]) => {
            const Icon = navIcons[label] || ClipboardList;
            return <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}><Icon size={18} strokeWidth={1.8} /><span>{label}</span></NavLink>;
          })}
        </nav>
        <div className="sidebar-account">
          <Avatar name={user.name} size={34} />
          <div className="sidebar-account-info"><div className="sidebar-user-name">{user.name}</div><span className={`role-badge role-badge-${user.role}`}>{user.role}</span></div>
          <button type="button" className="sidebar-logout" onClick={handleLogout} aria-label="Log out"><LogOut size={16} /></button>
        </div>
      </aside>
      <main className="content">
        <header className="content-toolbar">
          <div className="page-heading"><h1>{title}</h1><p>{description}</p></div>
          <div className="toolbar-actions">
            <div className="oncall-pill"><span className={`oncall-dot${onCall.active ? ' is-active' : ''}`} />On call: <strong>{onCall.name}</strong></div>
            <NotificationBell user={user} />
            <div className="user-menu-wrap">
              <button className="user-menu-trigger" type="button" aria-label="User menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}><Avatar name={user.name} size={34} /><ChevronDown size={15} /></button>
              {menuOpen && <div className="user-menu"><strong>{user.name}</strong><span>{user.email}</span><span className={`role-badge role-badge-${user.role}`}>{user.role}</span>
                <button type="button" onClick={() => { setPasswordFormOpen((open) => !open); setPasswordMessage({ type: '', text: '' }); }}><KeyRound size={15} /> Change password</button>
                {passwordFormOpen && <form className="password-change-form" onSubmit={handlePasswordChange}>
                  <label>Current password<input type="password" autoComplete="current-password" minLength={8} required value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })} /></label>
                  <label>New password<input type="password" autoComplete="new-password" minLength={8} required value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })} /></label>
                  <button type="submit" disabled={passwordSaving}>{passwordSaving ? 'Saving…' : 'Update password'}</button>
                  {passwordMessage.text && <p className={`password-message ${passwordMessage.type}`} role={passwordMessage.type === 'error' ? 'alert' : 'status'}>{passwordMessage.text}</p>}
                </form>}
                <button type="button" onClick={handleLogout}><LogOut size={15} /> Log out</button></div>}
            </div>
          </div>
        </header>
        <div className="page-content"><Outlet context={{ team, user }} /></div>
      </main>
    </div>
  );
}
