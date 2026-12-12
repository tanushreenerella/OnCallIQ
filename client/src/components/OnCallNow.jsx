import { useEffect, useState } from 'react';
import { teams, getErrorMessage } from '../api';
import SourceBadge from './SourceBadge';
import Avatar from './Avatar';
import Loading from './Loading';
import Alert from './Alert';
import EmptyState from './EmptyState';
import { formatDateTime } from '../utils/format';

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
  const now = Date.now();
  const activeOverride = overrides.find((override) => override.kind === 'swap' && override.memberId === oncall.memberId && new Date(override.from).getTime() <= now && new Date(override.to).getTime() > now);
  let until = activeOverride?.to || null;
  if (!until && rotation?.startAt && rotation?.type) {
    const period = rotation.type === 'weekly' ? 7 * 86400000 : 86400000;
    const start = new Date(rotation.startAt).getTime();
    if (now >= start) until = new Date(start + (Math.floor((now - start) / period) + 1) * period).toISOString();
  }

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
        {until && <p className="oncall-until">Until {formatDateTime(until)}</p>}
      </div>
    </div>
  );
}
