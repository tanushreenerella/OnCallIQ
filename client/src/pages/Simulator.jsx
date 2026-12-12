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
import AlertTimeline from '../components/AlertTimeline';
import { useAlertForm, toAlertsPayload, toResponseDelaysPayload } from '../hooks/useAlertForm';
import { presets } from '../presets';
import PagesPerMemberChart from '../components/PagesPerMemberChart';
import './Simulator.css';

export default function Simulator() {
  const { team } = useOutletContext();
  const [services, setServices] = useState(null);
  const [members, setMembers] = useState(null);
  const [policies, setPolicies] = useState(null);
  const [policyId, setPolicyId] = useState('');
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
        setResponseDelays(
          Object.fromEntries(teamMembers.map((member) => [member._id, { noResponse: false, minutes: '3' }]))
        );
        setPolicies(teamPolicies);
        setPolicyId(teamPolicies[0]?._id || '');
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [team._id]);

  async function runSimulation({ alertsPayload, delaysPayload, policyIdValue }) {
    setError('');
    setRunning(true);
    try {
      const response = await teams.simulate(team._id, {
        alerts: alertsPayload,
        policyId: policyIdValue,
        responseDelaysMin: delaysPayload,
      });
      setResult(response);
    } catch (err) {
      setError(getErrorMessage(err));
      setResult(null);
    } finally {
      setRunning(false);
    }
  }

  function handleRun() {
    runSimulation({
      alertsPayload: buildAlertsPayload(),
      delaysPayload: buildResponseDelaysPayload(),
      policyIdValue: policyId,
    });
  }

  function handlePreset(preset) {
    const built = preset.build({ services, members, policies });
    setAlerts(built.alerts);
    setResponseDelays(built.responseDelays);
    setPolicyId(built.policyId);

    // Run from the preset's own freshly-built data, not the state just set
    // above — React hasn't re-rendered yet, so reading alerts/responseDelays
    // here would still see the previous values.
    runSimulation({
      alertsPayload: toAlertsPayload(built.alerts),
      delaysPayload: toResponseDelaysPayload(built.responseDelays),
      policyIdValue: built.policyId,
    });
  }

  if (loading) return <Loading label="Loading simulator…" />;
  if (error && !services) return <Alert message={error} />;

  if (services.length === 0) {
    return <EmptyState message="Simulating alerts needs at least one service." needs="services" />;
  }

  const servicesById = Object.fromEntries(services.map((s) => [s._id, s.name]));
  const membersById = Object.fromEntries(members.map((m) => [m._id, m.name]));
  const alertsById = Object.fromEntries(alerts.map((a) => [a.id, a]));
  const canRun = alerts.length > 0 && policyId && !running;

  return (
    <div className="simulator">
      <h1>Simulator</h1>
      <Alert message={error} />

      <h2 className="section-title">Game-day presets</h2>
      <div className="simulator-presets">
        {presets.map((preset) => (
          <button
            type="button"
            className="button"
            key={preset.label}
            onClick={() => handlePreset(preset)}
            disabled={running || policies.length === 0}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <h2 className="section-title">Alerts</h2>
      <AlertBuilder services={services} alerts={alerts} onChange={setAlerts} />

      <h2 className="section-title">Response delays</h2>
      {members.length > 0 ? (
        <ResponseDelays members={members} delays={responseDelays} onChange={setResponseDelays} />
      ) : (
        <EmptyState message="This team has no members yet." needs="members" />
      )}

      <h2 className="section-title">Policy</h2>
      {policies.length > 0 ? (
        <div className="compare-policy-selects simulator-policy-select">
          <label>
            Policy
            <select value={policyId} onChange={(e) => setPolicyId(e.target.value)}>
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

      <div className="simulator-run">
        <button type="button" className="button" onClick={handleRun} disabled={!canRun}>
          {running ? 'Running…' : 'Run simulation'}
        </button>
      </div>

      {result && (
        <div className="simulator-result">
          <h2 className="section-title">Summary</h2>
          <SummaryCards summary={result.summary} />
          <h2 className="section-title">Pages per member</h2>
          <PagesPerMemberChart pagesPerMember={result.summary.pagesPerMember} membersById={membersById} />
          <h2 className="section-title">Timeline</h2>
          <AlertTimeline
            results={result.results}
            alertsById={alertsById}
            servicesById={servicesById}
            membersById={membersById}
          />
        </div>
      )}
    </div>
  );
}
