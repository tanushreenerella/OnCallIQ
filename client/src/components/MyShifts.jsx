import { useEffect, useState } from 'react';
import { teams, getErrorMessage } from '../api';
import { formatDateTime, formatDuration } from '../utils/format';
import Alert from './Alert';
import Loading from './Loading';
import './MyShifts.css';

function relativeTime(value) {
  const days = Math.max(0, Math.ceil((new Date(value).getTime() - Date.now()) / 86400000));
  if (days >= 21) return `in ${Math.round(days / 7)} weeks`;
  if (days >= 7) return `in ${Math.round(days / 7)} week${Math.round(days / 7) === 1 ? '' : 's'}`;
  if (days > 1) return `in ${days} days`;
  if (days === 1) return 'tomorrow';
  return 'soon';
}

export default function MyShifts({ teamId }) {
  const [shifts, setShifts] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    teams.getMyShifts(teamId)
      .then((response) => setShifts(response.shifts))
      .catch((err) => setError(getErrorMessage(err)));
  }, [teamId]);

  return (
    <section className="card my-shifts">
      <h2>My next shifts</h2>
      <Alert message={error} />
      {!shifts && !error && <Loading label="Loading your shifts…" />}
      {shifts?.length === 0 && <p>You have no upcoming shifts.</p>}
      {shifts?.length > 0 && (
        <ul>
          {shifts.map((shift) => (
            <li key={shift.from}>
              <div className="shift-copy">{shift.inProgress ? <strong>On call now</strong> : <><strong>{relativeTime(shift.from)}</strong><span>{formatDateTime(shift.from)}</span></>}</div>
              <span className="duration-chip">{formatDuration(new Date(shift.to) - new Date(shift.from))}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
