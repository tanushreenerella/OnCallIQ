import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { teams, getErrorMessage } from '../api';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import Loading from '../components/Loading';
import PagesPerMemberChart from '../components/PagesPerMemberChart';
import StatCard from '../components/StatCard';
import { formatDateTime } from '../utils/format';
import './Analytics.css';

const formatNumber = (value) => value.toLocaleString('en-GB', { maximumFractionDigits: 2 });

const formatMtta = (minutes) =>
  minutes == null ? '—' : `${minutes.toLocaleString('en-GB', { maximumFractionDigits: 1 })} min`;

function SwapCard({ swap, fairness }) {
  if (!swap) {
    return (
      <div className="card analytics-swap">
        No swap to suggest. Load is even, or nobody less loaded is free for the next shift.
      </div>
    );
  }
  const from = fairness.find((row) => row.memberId === swap.fromMemberId);
  const to = fairness.find((row) => row.memberId === swap.toMemberId);
  return (
    <div className="card analytics-swap">
      <p className="analytics-swap-title">
        Give {from.name}’s next shift to {to.name}
      </p>
      <p>{formatDateTime(swap.from)} to {formatDateTime(swap.to)}</p>
      <p className="analytics-hint">
        {from.name} has the highest load in the rotation ({formatNumber(from.score)}). {to.name} has the
        lowest of those free for this shift ({formatNumber(to.score)}).
      </p>
    </div>
  );
}

const WEIGHT_HINT =
  'Each page counts 1, multiplied by 2 at night (22:00–06:00 UTC), 1.5 at the weekend (UTC), 2 if critical and 1.5 if escalated to the member.';

function MyAnalytics({ team }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    teams.getMyAnalytics(team._id)
      .then(setData)
      .catch((err) => setError(getErrorMessage(err)));
  }, [team._id]);

  if (error) return <Alert message={error} />;
  if (!data) return <Loading label="Loading your workload…" />;

  const { workload } = data;
  return (
    <div className="analytics">
      <h1>My workload</h1>
      {workload.pages === 0 ? (
        <EmptyState message="You haven’t been paged yet. Your workload appears after your first page." />
      ) : (
        <>
          <div className="analytics-stats">
            <StatCard label="Pages, all time" value={workload.pages} />
            <StatCard label="Weighted load" value={formatNumber(workload.score)} />
            <StatCard label="Your mean time to acknowledge" value={formatMtta(data.mttaMin)} />
          </div>
          <h2 className="section-title">Pages that count extra</h2>
          <div className="analytics-stats">
            <StatCard label="Night" value={workload.night} />
            <StatCard label="Weekend" value={workload.weekend} />
            <StatCard label="Critical" value={workload.critical} />
            <StatCard label="Escalated to you" value={workload.escalated} />
          </div>
          <p className="analytics-hint">{WEIGHT_HINT}</p>
        </>
      )}
    </div>
  );
}

export default function Analytics() {
  const { team, user } = useOutletContext();
  return user.role === 'admin' ? <TeamAnalytics team={team} /> : <MyAnalytics team={team} />;
}

function TeamAnalytics({ team }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    teams.getAnalytics(team._id)
      .then(setData)
      .catch((err) => setError(getErrorMessage(err)));
  }, [team._id]);

  if (error) return <Alert message={error} />;
  if (!data) return <Loading label="Loading analytics…" />;

  const { fairness, pagesPerMember } = data;
  const membersById = Object.fromEntries(fairness.map((row) => [row.memberId, row.name]));
  const scoresById = Object.fromEntries(fairness.map((row) => [row.memberId, row.score]));
  const hasPages = fairness.some((row) => row.pages > 0);

  return (
    <div className="analytics">
      <h1>Analytics</h1>

      <div className="analytics-stats">
        <StatCard label="Incidents, all time" value={data.totalIncidents} />
        <StatCard label="Mean time to acknowledge" value={formatMtta(data.mttaMin)} />
        <StatCard label="SLA breaches" value={data.slaBreaches} />
      </div>

      {!hasPages && <EmptyState message="No current member has been paged yet. Charts appear after the first page." />}
      {hasPages && (
        <>
          <h2 className="section-title">Suggested swap</h2>
          <SwapCard swap={data.suggestedSwap} fairness={fairness} />

          <div className="analytics-charts">
            <section className="card">
              <h2>Pages per member</h2>
              <PagesPerMemberChart pagesPerMember={pagesPerMember} membersById={membersById} />
            </section>
            <section className="card">
              <h2>Weighted load per member</h2>
              <PagesPerMemberChart pagesPerMember={scoresById} membersById={membersById} valueLabel="load" />
            </section>
          </div>

          <h2 className="section-title">Fairness</h2>
          <p className="analytics-hint">{WEIGHT_HINT}</p>
          <div className="card analytics-table-wrap">
            <table className="analytics-table">
              <thead>
                <tr>
                  <th scope="col">Member</th>
                  <th scope="col">Pages</th>
                  <th scope="col">Night</th>
                  <th scope="col">Weekend</th>
                  <th scope="col">Critical</th>
                  <th scope="col">Escalated</th>
                  <th scope="col">Load</th>
                </tr>
              </thead>
              <tbody>
                {fairness.map((row) => (
                  <tr key={row.memberId}>
                    <th scope="row">{row.name}</th>
                    <td>{row.pages}</td>
                    <td>{row.night}</td>
                    <td>{row.weekend}</td>
                    <td>{row.critical}</td>
                    <td>{row.escalated}</td>
                    <td><strong>{formatNumber(row.score)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
