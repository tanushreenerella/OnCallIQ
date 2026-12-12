import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { members as membersApi, overrides as overridesApi, teams, getErrorMessage } from '../api';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import OnCallNow from '../components/OnCallNow';
import WeekStrip from '../components/WeekStrip';
import StatCard from '../components/StatCard';
import './Overview.css';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export default function Overview() {
  const { team } = useOutletContext();
  const [members, setMembers] = useState(null);
  const [gapsCount, setGapsCount] = useState(null);
  const [overridesCount, setOverridesCount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const now = new Date();
    const weekFromNow = new Date(now.getTime() + WEEK_MS);

    Promise.all([
      membersApi.list(),
      overridesApi.list(),
      teams.getGaps(team._id, now.toISOString(), weekFromNow.toISOString()),
    ])
      .then(([memberList, overrideList, gapsResponse]) => {
        setMembers(memberList.filter((m) => m.teamId === team._id));

        const teamOverrides = overrideList.filter((o) => o.teamId === team._id);
        const windowStart = now.getTime();
        const windowEnd = weekFromNow.getTime();
        const overridesThisWeek = teamOverrides.filter((o) => {
          const from = new Date(o.from).getTime();
          const to = new Date(o.to).getTime();
          return from < windowEnd && to > windowStart;
        });

        setOverridesCount(overridesThisWeek.length);
        setGapsCount(gapsResponse.gaps.length);
      })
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

      <div className="overview-stats">
        <StatCard label="Members" value={members.length} />
        <StatCard label="Open gaps, next 7 days" value={gapsCount} />
        <StatCard label="Overrides this week" value={overridesCount} />
      </div>

      <OnCallNow teamId={team._id} membersById={membersById} />
      <h2 className="section-title">Next 7 days</h2>
      <WeekStrip teamId={team._id} membersById={membersById} />
    </div>
  );
}
