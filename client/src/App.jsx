import { useEffect, useState } from 'react';
import { Navigate, Outlet, Route, Routes, useOutletContext } from 'react-router-dom';
import { teams, getErrorMessage } from './api';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Alert from './components/Alert';
import Loading from './components/Loading';
import EmptyState from './components/EmptyState';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Members from './pages/Members';
import Setup from './pages/Setup';
import Analytics from './pages/Analytics';
import Overview from './pages/Overview';
import Schedule from './pages/Schedule';
import Simulator from './pages/Simulator';
import Compare from './pages/Compare';
import Gaps from './pages/Gaps';
import Incidents from './pages/Incidents';
import Integrations from './pages/Integrations';

// Sends engineers to Overview. The API enforces roles as well; this only keeps
// them off pages they can't use.
function AdminOnly() {
  const context = useOutletContext();
  return context.user.role === 'admin' ? <Outlet context={context} /> : <Navigate to="/" replace />;
}

function AuthenticatedApp({ user }) {
  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    teams.list()
      .then((list) => setTeam(list.find((item) => item._id === user.teamId) || list[0] || null))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [user.teamId]);

  if (loading) return <div className="app-boot"><Loading label="Loading team…" /></div>;
  if (error) return <div className="app-boot"><Alert message={error} /></div>;
  if (!team) return <div className="app-boot"><EmptyState message="No teams found for this account." /></div>;

  return (
    <Routes>
      <Route path="/" element={<Layout team={team} user={user} />}>
        <Route index element={<Overview />} />
        <Route path="incidents" element={<Incidents />} />
        <Route path="schedule" element={<Schedule />} />
        <Route path="analytics" element={<Analytics />} />
        <Route element={<AdminOnly />}>
          <Route path="gaps" element={<Gaps />} />
          <Route path="simulator" element={<Simulator />} />
          <Route path="compare" element={<Compare />} />
          <Route path="setup" element={<Setup />} />
          <Route path="members" element={<Members />} />
          <Route path="integrations" element={<Integrations />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) return <div className="app-boot"><Loading label="Checking your session…" /></div>;
  if (!user) {
    return (
      <Routes>
        <Route path="/signup" element={<Signup />} />
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }

  return <AuthenticatedApp user={user} />;
}
