import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { formatDateTime } from '../utils/format';
import { teams, getErrorMessage } from '../api';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import { toDatetimeLocalValue, formatDuration } from '../utils/format';
import './Gaps.css';

function defaultRange() {
  const from = new Date();
  const to = new Date(from.getTime() + 7 * 24 * 60 * 60 * 1000);
  return { from: toDatetimeLocalValue(from), to: toDatetimeLocalValue(to) };
}

export default function Gaps() {
  const { team } = useOutletContext();
  const [range, setRange] = useState(defaultRange);
  const [gaps, setGaps] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function findGaps() {
    setError('');
    setLoading(true);
    try {
      const response = await teams.getGaps(
        team._id,
        new Date(range.from).toISOString(),
        new Date(range.to).toISOString()
      );
      setGaps(response.gaps);
    } catch (err) {
      setError(getErrorMessage(err));
      setGaps(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    findGaps();
  }, [team._id]);

  return (
    <div className="gaps">
      <h1>Gaps</h1>
      <Alert message={error} />

      <div className="gaps-range">
        <label>
          From
          <input
            type="datetime-local"
            value={range.from}
            onChange={(e) => setRange({ ...range, from: e.target.value })}
          />
        </label>
        <label>
          To
          <input
            type="datetime-local"
            value={range.to}
            onChange={(e) => setRange({ ...range, to: e.target.value })}
          />
        </label>
        <button type="button" className="button" onClick={findGaps} disabled={loading}>
          {loading ? 'Finding…' : 'Find gaps'}
        </button>
      </div>

      {loading ? (
        <Loading label="Finding gaps…" />
      ) : gaps && gaps.length === 0 ? (
        <EmptyState message="Fully covered." />
      ) : gaps ? (
        <div className="gaps-list">
          {gaps.map((gap, i) => (
            <div className="card gaps-item" key={i}>
              <div className="gaps-item-range">
                {formatDateTime(gap.from)} – {formatDateTime(gap.to)}
              </div>
              <div className="gaps-item-duration">
                {formatDuration(new Date(gap.to).getTime() - new Date(gap.from).getTime())}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
