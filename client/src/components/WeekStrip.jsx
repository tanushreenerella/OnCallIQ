import { useEffect, useState } from 'react';
import { teams, getErrorMessage } from '../api';
import SourceBadge from './SourceBadge';
import Loading from './Loading';
import Alert from './Alert';
import EmptyState from './EmptyState';
import { formatDateTime } from '../utils/format';

function noonUtc(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12));
}

export default function WeekStrip({ teamId, membersById }) {
  const [days, setDays] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const today = new Date();
    const dates = Array.from({ length: 7 }, (_, i) => {
      if (i === 0) return today;
      const d = new Date(today);
      d.setUTCDate(d.getUTCDate() + i);
      return noonUtc(d);
    });

    Promise.all(
      dates.map((date) =>
        teams.getOncall(teamId, date.toISOString()).then((result) => ({ date, result }))
      )
    )
      .then(setDays)
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [teamId]);

  if (loading) return <Loading label="Loading next 7 days…" />;
  if (error) return <Alert message={error} />;
  if (!days || days.length === 0) return <EmptyState message="No upcoming on-call data." />;

  return (
    <div className="week-strip">
      {days.map(({ date, result }) => (
        <div className="card week-day" key={date.toISOString()}>
          <div className="week-day-date">
            {formatDateTime(date)}
          </div>
          {result && result.memberId ? (
            <>
              <div className="week-day-name">{membersById[result.memberId] || result.memberId}</div>
              <SourceBadge source={result.source} />
            </>
          ) : (
            <div className="week-day-name week-day-empty">No coverage</div>
          )}
        </div>
      ))}
    </div>
  );
}
