import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  incidents as incidentsApi,
  members as membersApi,
  overrides as overridesApi,
  rotations as rotationsApi,
  teams,
  getErrorMessage,
} from '../api';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import MyShifts from '../components/MyShifts';
import OnCallNow from '../components/OnCallNow';
import WeekStrip from '../components/WeekStrip';
import StatCard from '../components/StatCard';
import { Users, CircleAlert, Repeat2, ShieldAlert, Siren } from 'lucide-react';
import './Overview.css';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export default function Overview() {
  const { team, user } = useOutletContext();
  const [members, setMembers] = useState(null);
  const [gapsCount, setGapsCount] = useState(null);
  const [overridesCount, setOverridesCount] = useState(null);
  const [hasSchedule, setHasSchedule] = useState(false);
  const [activeIncidents, setActiveIncidents] = useState([]);
  const [rotation, setRotation] = useState(null);
  const [teamOverrides, setTeamOverrides] = useState([]);
  const [slaBreachCount, setSlaBreachCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const now = new Date();
    const weekFromNow = new Date(now.getTime() + WEEK_MS);

    Promise.all([
      membersApi.list(),
      overridesApi.list(),
      teams.getGaps(team._id, now.toISOString(), weekFromNow.toISOString()),
      user.role === 'admin' ? incidentsApi.list() : incidentsApi.mine(),
      rotationsApi.list(),
    ])
      .then(([memberList, overrideList, gapsResponse, incidentList, rotationList]) => {
        setMembers(memberList.filter((m) => m.teamId === team._id));

        const teamOverrides = overrideList.filter((o) => o.teamId === team._id);
        setTeamOverrides(teamOverrides);
        const windowStart = now.getTime();
        const windowEnd = weekFromNow.getTime();
        const overridesThisWeek = teamOverrides.filter((o) => {
          const from = new Date(o.from).getTime();
          const to = new Date(o.to).getTime();
          return from < windowEnd && to > windowStart;
        });

        // Overrides alone can also put someone on call.
        setHasSchedule(rotationList.length > 0 || teamOverrides.length > 0);
        setRotation(rotationList[0] || null);
        setOverridesCount(overridesThisWeek.length);
        setGapsCount(gapsResponse.gaps.length);
        setActiveIncidents(
          incidentList.filter((incident) => incident.teamId === team._id && incident.status !== 'resolved')
        );
        setSlaBreachCount(
          incidentList.filter((incident) => incident.teamId === team._id && incident.sla?.breached).length
        );
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [team._id, user.role]);

  if (loading) return <Loading label="Loading team data…" />;
  if (error) return <Alert message={error} />;

  if (members.length === 0) {
    return <EmptyState message="This team has no members yet." needs="members" />;
  }

  const membersById = Object.fromEntries(members.map((m) => [m._id, m.name]));
  const currentOwners = [
    ...new Set(activeIncidents.map((incident) => membersById[incident.assignedTo] || 'Unassigned')),
  ].join(', ') || 'None';

  return (
    <div className="overview">
      {hasSchedule && <OnCallNow teamId={team._id} membersById={membersById} rotation={rotation} overrides={teamOverrides} />}

      <div className="overview-stats">
        <StatCard icon={Users} label="Members" value={members.length} />
        <StatCard icon={CircleAlert} tone="warning" label="Open gaps, next 7 days" value={gapsCount} />
        <StatCard icon={Repeat2} label="Overrides this week" value={overridesCount} />
        <StatCard icon={ShieldAlert} tone="critical" label="SLA breaches" value={slaBreachCount} />
        {user.role === 'admin' && (
          <StatCard
            icon={Siren} label="Active incidents"
            value={activeIncidents.length}
            detail={`Current owner${activeIncidents.length === 1 ? '' : 's'}: ${currentOwners}`}
          />
        )}
      </div>

      {hasSchedule ? (
        <>
          <h2 className="section-title">Next 7 days</h2>
          <WeekStrip teamId={team._id} membersById={membersById} />
          {user.role === 'engineer' && <MyShifts teamId={team._id} />}
        </>
      ) : (
        <EmptyState message="Nobody is on call yet." needs="a rotation" />
      )}
    </div>
  );
}
