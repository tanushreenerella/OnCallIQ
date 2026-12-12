import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  services as servicesApi,
  members as membersApi,
  policies as policiesApi,
  teams,
  getErrorMessage,
} from '../api';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import AlertBuilder from '../components/AlertBuilder';
import ResponseDelays from '../components/ResponseDelays';
import SummaryCards from '../components/SummaryCards';
import PagesPerMemberChart from '../components/PagesPerMemberChart';
import { useAlertForm } from '../hooks/useAlertForm';
import { buildVerdict } from '../utils/verdict';
import './Compare.css';

export default function Compare() {
  const { team } = useOutletContext();
  const [services, setServices] = useState(null);
  const [members, setMembers] = useState(null);
  const [policies, setPolicies] = useState(null);
  const [policyAId, setPolicyAId] = useState('');
  const [policyBId, setPolicyBId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);

  const {
    alerts,
    setAlerts,
    responseDelays,
    setResponseDelays,
    buildAlertsPayload,
    buildResponseDelaysPayload,
  } = useAlertForm();

  useEffect(() => {
    Promise.all([servicesApi.list(), membersApi.list(), policiesApi.list()])
      .then(([serviceList, memberList, policyList]) => {
        const teamServices = serviceList.filter((s) => s.ownerTeamId === team._id);
        const teamMembers = memberList.filter((m) => m.teamId === team._id);
        const teamPolicies = policyList.filter((p) => p.teamId === team._id);
        setServices(teamServices);
        setMembers(teamMembers);
        setPolicies(teamPolicies);
        setPolicyAId(teamPolicies[0]?._id || '');
        setPolicyBId(teamPolicies[1]?._id || teamPolicies[0]?._id || '');
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [team._id]);

  async function handleCompare() {
    setError('');
    setRunning(true);
    try {
      const response = await teams.compare(team._id, {
        alerts: buildAlertsPayload(),
        policyAId,
        policyBId,
        responseDelaysMin: buildResponseDelaysPayload(),
      });
      setResult(response);
    } catch (err) {
      setError(getErrorMessage(err));
      setResult(null);
    } finally {
      setRunning(false);
    }
  }

  if (loading) return <Loading label="Loading comparison…" />;
  if (error && !services) return <Alert message={error} />;

  if (services.length === 0) {
    return <EmptyState message="Comparing policies needs at least one service." needs="services" />;
  }

  function policyVersion(id) {
    const policy = (policies || []).find((p) => p._id === id);
    return policy ? `v${policy.version}` : id;
  }

  const canCompare = alerts.length > 0 && policyAId && policyBId && !running;
  const membersById = Object.fromEntries((members || []).map((m) => [m._id, m.name]));

  return (
    <div className="compare">
      <h1>Compare</h1>
      <Alert message={error} />

      <h2 className="section-title">Alerts</h2>
      <AlertBuilder services={services} alerts={alerts} onChange={setAlerts} />

      <h2 className="section-title">Response delays</h2>
      {members.length > 0 ? (
        <ResponseDelays members={members} delays={responseDelays} onChange={setResponseDelays} />
      ) : (
        <EmptyState message="This team has no members yet." needs="members" />
      )}

      <h2 className="section-title">Policies</h2>
      {policies.length > 0 ? (
        <div className="compare-policy-selects">
          <label>
            Policy A
            <select value={policyAId} onChange={(e) => setPolicyAId(e.target.value)}>
              {policies.map((p) => (
                <option key={p._id} value={p._id}>
                  v{p.version}
                </option>
              ))}
            </select>
          </label>
          <label>
            Policy B
            <select value={policyBId} onChange={(e) => setPolicyBId(e.target.value)}>
              {policies.map((p) => (
                <option key={p._id} value={p._id}>
                  v{p.version}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <EmptyState message="This team has no escalation policies yet." needs="escalation policies" />
      )}

      <div className="compare-run">
        <button type="button" className="button" onClick={handleCompare} disabled={!canCompare}>
          {running ? 'Comparing…' : 'Compare'}
        </button>
      </div>

      {result && (
        <div className="compare-result">
          <h2 className="section-title">Results</h2>
          <p className="compare-verdict">
            {buildVerdict(result.a, result.b, policyVersion(policyAId), policyVersion(policyBId))}
          </p>
          <div className="compare-side-by-side">
            <div>
              <h3>{policyVersion(policyAId)}</h3>
              <SummaryCards summary={result.a} />
              <h3 className="compare-chart-title">Pages per member</h3>
              <PagesPerMemberChart pagesPerMember={result.a.pagesPerMember} membersById={membersById} />
            </div>
            <div>
              <h3>{policyVersion(policyBId)}</h3>
              <SummaryCards summary={result.b} />
              <h3 className="compare-chart-title">Pages per member</h3>
              <PagesPerMemberChart pagesPerMember={result.b.pagesPerMember} membersById={membersById} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
