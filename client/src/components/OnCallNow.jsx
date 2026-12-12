import { useEffect, useState } from 'react';
import { teams, getErrorMessage } from '../api';
import SourceBadge from './SourceBadge';
import Avatar from './Avatar';
import Loading from './Loading';
import Alert from './Alert';
import EmptyState from './EmptyState';
import { formatDateTime } from '../utils/format';

function ownerAt(time, rotation, overrides) {
  const active = overrides.filter((item) => new Date(item.from).getTime() <= time && time < new Date(item.to).getTime());
  const swaps = active.filter((item) => item.kind === 'swap').sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  if (swaps[0]) return String(swaps[0].memberId);
  if (!rotation?.memberOrder?.length) return null;

  const start = new Date(rotation.startAt).getTime();
  if (time < start) return null;
  const period = rotation.type === 'weekly' ? 7 * 86400000 : 86400000;
  const index = Math.floor((time - start) / period) % rotation.memberOrder.length;
  for (let offset = 0; offset < rotation.memberOrder.length; offset += 1) {
    const memberId = String(rotation.memberOrder[(index + offset) % rotation.memberOrder.length]);
    const onLeave = active.some((item) => item.kind === 'leave' && String(item.memberId) === memberId);
    if (!onLeave) return memberId;
  }
  return null;
}

function nextOwnerChange(now, currentId, rotation, overrides) {
  const candidates = overrides.flatMap((item) => [item.from, item.to])
    .map((value) => new Date(value).getTime()).filter((value) => value > now);
  if (rotation?.startAt && rotation?.type && rotation.memberOrder?.length) {
    const period = rotation.type === 'weekly' ? 7 * 86400000 : 86400000;
    const start = new Date(rotation.startAt).getTime();
    const index = Math.max(0, Math.floor((now - start) / period));
    const horizon = rotation.type === 'weekly' ? 60 : 370;
    for (let offset = 1; offset <= horizon; offset += 1) candidates.push(start + (index + offset) * period);
  }
  for (const time of [...new Set(candidates)].sort((a, b) => a - b)) {
    const memberId = ownerAt(time, rotation, overrides);
    if (memberId !== currentId) return memberId ? { memberId, at: new Date(time) } : { memberId: null, at: new Date(time) };
  }
  return null;
}

export default function OnCallNow({ teamId, membersById, rotation, overrides = [] }) {
  const [oncall, setOncall] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    teams
      .getOncall(teamId, new Date().toISOString())
      .then(setOncall)
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [teamId]);

  if (loading) return <Loading label="Loading on-call…" />;
  if (error) return <Alert message={error} />;
  if (!oncall || !oncall.memberId) {
    return <EmptyState message="No one is on call right now." />;
  }

  const name = membersById[oncall.memberId] || oncall.memberId;
  const coveringFor = oncall.coveredFor ? membersById[oncall.coveredFor] || oncall.coveredFor : null;
  const next = nextOwnerChange(Date.now(), String(oncall.memberId), rotation, overrides);

  return (
    <div className="card oncall-now">
      <Avatar name={name} size={64} />
      <div className="oncall-now-body">
        <div className="oncall-now-label">On call now</div>
        <div className="oncall-now-row">
          <span className="oncall-now-name">{name}</span>
          <SourceBadge source={oncall.source} />
        </div>
        {coveringFor && <p className="oncall-covering">Covering for {coveringFor}</p>}
        {next?.at && <p className="oncall-until">Until {formatDateTime(next.at)}</p>}
      </div>
      {next && (
        <div className="oncall-next">
          <span>Next</span>
          <strong>{next.memberId ? membersById[next.memberId] || next.memberId : 'No coverage'}</strong>
          <span>from {formatDateTime(next.at)}</span>
        </div>
      )}
    </div>
  );
}
