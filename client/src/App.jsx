import { useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { teams, getErrorMessage } from './api';
import Layout from './components/Layout';
import Alert from './components/Alert';
import Loading from './components/Loading';
import EmptyState from './components/EmptyState';
import Overview from './pages/Overview';
import Schedule from './pages/Schedule';
import Simulator from './pages/Simulator';
import Compare from './pages/Compare';
import Gaps from './pages/Gaps';
import Incidents from './pages/Incidents';

export default function App() {
  const [team, setTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    teams
      .list()
      .then((list) => setTeam(list[0] || null))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="app-boot"><Loading label="Loading team…" /></div>;
  if (error) return <div className="app-boot"><Alert message={error} /></div>;
  if (!team) return <div className="app-boot"><EmptyState message="No teams found. Create one via the API first." /></div>;

  return (
    <Routes>
      <Route path="/" element={<Layout team={team} />}>
        <Route index element={<Overview />} />
        <Route path="schedule" element={<Schedule />} />
        <Route path="simulator" element={<Simulator />} />
        <Route path="compare" element={<Compare />} />
        <Route path="gaps" element={<Gaps />} />
        <Route path="incidents" element={<Incidents />} />
      </Route>
    </Routes>
  );
}
