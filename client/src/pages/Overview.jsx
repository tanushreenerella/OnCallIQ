import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { members as membersApi, getErrorMessage } from '../api';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import OnCallNow from '../components/OnCallNow';
import WeekStrip from '../components/WeekStrip';
import './Overview.css';

export default function Overview() {
  const { team } = useOutletContext();
  const [members, setMembers] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    membersApi
      .list()
      .then((list) => setMembers(list.filter((m) => m.teamId === team._id)))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [team._id]);

  if (loading) return <Loading label="Loading team data…" />;
  if (error) return <Alert message={error} />;

  if (members.length === 0) {
    return <EmptyState message="This team has no members yet." />;
  }

  const membersById = Object.fromEntries(members.map((m) => [m._id, m.name]));

  return (
    <div className="overview">
      <h1>Overview</h1>
      <OnCallNow teamId={team._id} membersById={membersById} />
      <h2 className="section-title">Next 7 days</h2>
      <WeekStrip teamId={team._id} membersById={membersById} />
    </div>
  );
}
