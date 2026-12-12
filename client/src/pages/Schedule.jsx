import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  members as membersApi,
  rotations as rotationsApi,
  overrides as overridesApi,
  teams,
  getErrorMessage,
} from '../api';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import RotationOrder from '../components/RotationOrder';
import OverridesTable from '../components/OverridesTable';
import OverrideForm from '../components/OverrideForm';
import CoverageBand from '../components/CoverageBand';
import MemberTimeline from '../components/MemberTimeline';
import { formatDayLabel, sampleLocalDays } from '../utils/scheduleDates';
import { useToast } from '../hooks/useToast';
import './Schedule.css';

const TIMELINE_DAYS = 14;

export default function Schedule() {
  const { team, user } = useOutletContext();
  const showToast = useToast();
  const [members, setMembers] = useState(null);
  const [rotation, setRotation] = useState(null);
  const [overrides, setOverrides] = useState(null);
  const [timelineDays, setTimelineDays] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const loadAll = useCallback(async () => {
    const [membersList, rotationsList, overridesList] = await Promise.all([
      membersApi.list(),
      rotationsApi.list(),
      overridesApi.list(),
    ]);
    setMembers(membersList.filter((m) => m.teamId === team._id));
    setRotation(rotationsList.find((r) => r.teamId === team._id) || null);
    setOverrides(overridesList.filter((o) => o.teamId === team._id));

    const dates = sampleLocalDays(TIMELINE_DAYS);
    const oncallResults = await Promise.all(
      dates.map((date) => teams.getOncall(team._id, date.toISOString()))
    );
    setTimelineDays(
      dates.map((date, i) => ({
        date,
        memberId: oncallResults[i] ? oncallResults[i].memberId : null,
      }))
    );
  }, [team._id]);

  useEffect(() => {
    setLoading(true);
    loadAll()
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [loadAll]);

  async function handleDelete(id) {
    setError('');
    setDeletingId(id);
    try {
      await overridesApi.remove(id);
      setOverrides((prev) => prev.filter((o) => o._id !== id));
      showToast('Override deleted');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  }

  function handleCreated(created) {
    setOverrides((prev) => [...prev, created]);
    showToast('Override added');
  }

  if (loading) return <Loading label="Loading schedule…" />;

  const membersById = Object.fromEntries((members || []).map((m) => [m._id, m.name]));

  // Engineers manage their own overrides; admins manage everyone's.
  const canManage = (memberId) => user.role === 'admin' || memberId === user.memberId;
  const manageableMembers = (members || []).filter((m) => canManage(m._id));

  const coverageDays = (timelineDays || []).map((day) => ({
    date: day.date,
    isGap: !day.memberId,
  }));

  return (
    <div className="schedule">
      <h1>Schedule</h1>
      <Alert message={error} />

      <RotationOrder rotation={rotation} membersById={membersById} />

      <h2 className="section-title">Next 14 days</h2>
      <div className="card timeline">
        <div className="timeline-date-row">
          <div className="timeline-row-label">Team</div>
          <div className="timeline-row-cells">
            {(timelineDays || []).map((day, index) => (
              <div key={day.date.toISOString()} className={`timeline-date${index === 0 ? ' is-today' : ''}`}>
                {formatDayLabel(day.date, index === 0)}
              </div>
            ))}
          </div>
        </div>
        <CoverageBand days={coverageDays} />
        {(members || []).map((member) => (
          <MemberTimeline
            key={member._id}
            name={member.name}
            fullName={member.name}
            days={(timelineDays || []).map((day) => ({
              date: day.date,
              isOnCall: day.memberId === member._id,
              isOnLeave: (overrides || []).some(
                (o) =>
                  o.kind === 'leave' &&
                  o.memberId === member._id &&
                  new Date(o.from).getTime() <= day.date.getTime() &&
                  day.date.getTime() < new Date(o.to).getTime()
              ),
            }))}
          />
        ))}
        <div className="timeline-legend" aria-label="Timeline legend">
          <span><i className="legend-oncall" />On call</span>
          <span><i className="legend-leave" />Leave</span>
          <span><i className="legend-gap" />Gap</span>
        </div>
      </div>

      <h2 className="section-title">Overrides</h2>
      <OverridesTable
        overrides={overrides || []}
        membersById={membersById}
        onDelete={handleDelete}
        deletingId={deletingId}
        canDelete={(o) => canManage(o.memberId)}
      />

      <h2 className="section-title">Add override</h2>
      {manageableMembers.length > 0 ? (
        <OverrideForm teamId={team._id} members={manageableMembers} onCreated={handleCreated} onError={setError} />
      ) : (
        <EmptyState message="Overrides need at least one team member." needs="members" />
      )}
    </div>
  );
}
