import { useEffect, useState } from 'react';
import { teams, getErrorMessage } from '../api';
import { formatDateTime } from '../utils/format';
import Alert from './Alert';
import Loading from './Loading';
import './MyShifts.css';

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
              {shift.inProgress
                ? <strong>On call now, until {formatDateTime(shift.to)}</strong>
                : `${formatDateTime(shift.from)} to ${formatDateTime(shift.to)}`}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
