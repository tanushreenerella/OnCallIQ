import { NavLink, Outlet } from 'react-router-dom';
import './Layout.css';

export default function Layout({ team }) {
  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-team">{team.name}</div>
        <nav>
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : '')}>
            Overview
          </NavLink>
          <NavLink to="/schedule" className={({ isActive }) => (isActive ? 'active' : '')}>
            Schedule
          </NavLink>
        </nav>
      </aside>
      <main className="content">
        <Outlet context={{ team }} />
      </main>
    </div>
  );
}
