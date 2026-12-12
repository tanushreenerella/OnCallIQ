import { useEffect, useState } from 'react';
import { teams, getErrorMessage } from '../api';
import Loading from './Loading';
import Alert from './Alert';
import EmptyState from './EmptyState';
import { sampleLocalDays, formatDayLabel } from '../utils/scheduleDates';

export default function WeekStrip({ teamId, membersById }) {
  const [days, setDays] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const dates = sampleLocalDays(7);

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
      {days.map(({ date, result }, index) => (
        <div className={`card week-day${index === 0 ? ' is-today' : ''}`} key={date.toISOString()}>
          <div className="week-day-date">{formatDayLabel(date, index === 0)}</div>
          {result && result.memberId ? (
            <>
              <div className="week-day-name">{membersById[result.memberId] || result.memberId}</div>
              {(result.source === 'override' || result.coveredFor) && (
                <span className={`badge ${result.source === 'override' ? 'badge-override' : 'badge-rotation'}`}>
                  {result.source === 'override' ? 'Override' : 'Covering'}
                </span>
              )}
            </>
          ) : (
            <div className="week-day-name week-day-empty">No coverage</div>
          )}
        </div>
      ))}
    </div>
  );
}
