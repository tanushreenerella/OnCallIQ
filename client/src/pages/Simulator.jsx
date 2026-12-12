import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  services as servicesApi, members as membersApi, policies as policiesApi, teams, getErrorMessage,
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
  const { alerts, setAlerts, responseDelays, setResponseDelays, buildAlertsPayload, buildResponseDelaysPayload } = useAlertForm();

  useEffect(() => {
    Promise.all([servicesApi.list(), membersApi.list(), policiesApi.list()])
      .then(([serviceList, memberList, policyList]) => {
        const teamServices = serviceList.filter((service) => service.ownerTeamId === team._id);
        const teamMembers = memberList.filter((member) => member.teamId === team._id);
        const teamPolicies = policyList.filter((policy) => policy.teamId === team._id);
        setServices(teamServices);
        setMembers(teamMembers);
        setResponseDelays(Object.fromEntries(teamMembers.map((member) => [member._id, { noResponse: false, minutes: '3' }])));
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
      const response = await teams.simulate(team._id, { alerts: alertsPayload, policyId: policyIdValue, responseDelaysMin: delaysPayload });
      setResult(response);
    } catch (err) {
      setError(getErrorMessage(err));
      setResult(null);
    } finally {
      setRunning(false);
    }
  }

  function handleRun() {
    runSimulation({ alertsPayload: buildAlertsPayload(), delaysPayload: buildResponseDelaysPayload(), policyIdValue: policyId });
  }

  function handlePreset(preset) {
    const built = preset.build({ services, members, policies });
    setAlerts(built.alerts);
    setResponseDelays(built.responseDelays);
    setPolicyId(built.policyId);
    runSimulation({ alertsPayload: toAlertsPayload(built.alerts), delaysPayload: toResponseDelaysPayload(built.responseDelays), policyIdValue: built.policyId });
  }

  if (loading) return <Loading label="Loading simulator" />;
  if (error && !services) return <Alert message={error} />;
  if (services.length === 0) return <EmptyState message="Simulating alerts needs at least one service." needs="services" />;

  const servicesById = Object.fromEntries(services.map((service) => [service._id, service.name]));
  const membersById = Object.fromEntries(members.map((member) => [member._id, member.name]));
  const alertsById = Object.fromEntries(alerts.map((alert) => [alert.id, alert]));
  const canRun = alerts.length > 0 && policyId && !running;

  return (
    <div className="simulator">
      <h1>Simulator</h1>
      <Alert message={error} />
      <div className="simulator-layout">
        <section className="simulator-config">
          <h2 className="section-title">Game-day presets</h2>
          <div className="simulator-presets">
            {presets.map((preset) => (
              <button type="button" className="simulator-preset" key={preset.label} onClick={() => handlePreset(preset)} disabled={running || policies.length === 0}>
                <strong>{preset.label}</strong><span>{preset.description}</span>
              </button>
            ))}
          </div>
          <h2 className="section-title">Alerts</h2>
          <AlertBuilder services={services} alerts={alerts} onChange={setAlerts} />
          <h2 className="section-title">Response delays</h2>
          {members.length > 0 ? <ResponseDelays members={members} delays={responseDelays} onChange={setResponseDelays} /> : <EmptyState message="This team has no members yet." needs="members" />}
          <h2 className="section-title">Policy</h2>
          {policies.length > 0 ? (
            <div className="compare-policy-selects simulator-policy-select">
              <label>Policy<select value={policyId} onChange={(event) => setPolicyId(event.target.value)}>{policies.map((policy) => <option key={policy._id} value={policy._id}>v{policy.version}</option>)}</select></label>
            </div>
          ) : <EmptyState message="This team has no escalation policies yet." needs="escalation policies" />}
          <div className="simulator-run"><button type="button" className="button" onClick={handleRun} disabled={!canRun}>{running ? 'Running…' : 'Run simulation'}</button></div>
        </section>

        <section className="simulator-result-panel card" aria-live="polite">
          <h2>Simulation results</h2>
          {result ? (
            <div className="simulator-result">
              <h3 className="section-title">Summary</h3><SummaryCards summary={result.summary} />
              <h3 className="section-title">Pages per member</h3><PagesPerMemberChart pagesPerMember={result.summary.pagesPerMember} membersById={membersById} />
              <h3 className="section-title">Timeline</h3><AlertTimeline results={result.results} alertsById={alertsById} servicesById={servicesById} membersById={membersById} />
            </div>
          ) : <EmptyState message="Choose a preset or configure an alert to see simulation results." />}
        </section>
      </div>
    </div>
  );
}
