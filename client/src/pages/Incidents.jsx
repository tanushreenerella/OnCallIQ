import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { formatDateTime } from '../utils/format';
import {
  incidents as incidentsApi,
  members as membersApi,
  services as servicesApi,
  teams,
  getErrorMessage,
} from '../api';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import StatusBadge from '../components/StatusBadge';
import Stepper from '../components/Stepper';
import { useToast } from '../hooks/useToast';
import './Incidents.css';

const EVENT_COLORS = {
  triggered: 'var(--status-critical)',
  assigned: 'var(--accent)',
  escalated: 'var(--status-warning)',
  acknowledged: 'var(--status-warning)',
  resolved: 'var(--status-good)',
};

function formatCountdown(target, now) {
  if (!target) return 'No pending escalation';
  const remaining = new Date(target).getTime() - now.getTime();
  if (remaining <= 0) return 'Due';
  const seconds = Math.floor(remaining / 1000);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const clock = [hours, minutes, secs].map((part) => String(part).padStart(2, '0')).join(':');
  return days ? `${days}d ${clock}` : clock;
}

function formatSlaRemaining(remainingMs) {
  const seconds = Math.max(0, Math.floor(remainingMs / 1000));
  const minutes = Math.floor(seconds / 60);
  const restSeconds = seconds % 60;
  return `${minutes}m ${String(restSeconds).padStart(2, '0')}s`;
}

function getSlaDisplay(incident, now) {
  if (!incident.sla?.ackDueAt) return { label: 'No SLA', detail: 'No SLA', breached: false };
  const awaitingAck = incident.status === 'triggered';
  const remainingMs = awaitingAck
    ? new Date(incident.sla.ackDueAt).getTime() - now.getTime()
    : incident.sla.remainingMs;
  const breached = incident.sla.breached || (awaitingAck && remainingMs < 0);
  if (breached) return { label: 'SLA breached', detail: 'Breached', breached: true };
  if (awaitingAck) {
    return {
      label: `SLA ${formatSlaRemaining(remainingMs)} left`,
      detail: `${formatSlaRemaining(remainingMs)} remaining`,
      breached: false,
    };
  }
  return { label: 'SLA met', detail: 'Met', breached: false };
}

export default function Incidents() {
  const { team, user } = useOutletContext();
  const isAdmin = user.role === 'admin';
  const showToast = useToast();
  const [incidentsList, setIncidentsList] = useState(null);
  const [members, setMembers] = useState(null);
  const [services, setServices] = useState(null);
  const [impactByService, setImpactByService] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [firing, setFiring] = useState(false);
  const [actingOn, setActingOn] = useState(null);
  const [noteDrafts, setNoteDrafts] = useState({});
  const [savingNote, setSavingNote] = useState(null);
  const [clock, setClock] = useState(() => new Date());

  async function loadAll() {
    const [incidentsData, membersData, servicesData] = await Promise.all([
      isAdmin ? incidentsApi.list() : incidentsApi.mine(),
      membersApi.list(),
      servicesApi.list(),
    ]);
    const teamIncidents = incidentsData.filter((i) => i.teamId === team._id);
    const serviceIds = [...new Set(teamIncidents.map((i) => i.serviceId))];
    // Impact is supplementary: a failed lookup must not block the incident list.
    const impacts = await Promise.all(
      serviceIds.map((id) => servicesApi.impact(id).catch(() => null))
    );
    setImpactByService(Object.fromEntries(serviceIds.map((id, i) => [id, impacts[i]])));
    setIncidentsList(teamIncidents);
    setMembers(membersData.filter((m) => m.teamId === team._id));
    setServices(servicesData.filter((s) => s.ownerTeamId === team._id));
  }

  useEffect(() => {
    setLoading(true);
    loadAll()
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [team._id, user.role]);

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function handleFireTestAlert() {
    setError('');
    setFiring(true);
    try {
      await teams.fireAlert(team._id, {
        serviceId: services[0]._id,
        idempotencyKey: `test-${crypto.randomUUID()}`,
        severity: 'high',
        firedAt: new Date().toISOString(),
      });
      await loadAll();
      showToast('Test alert fired');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setFiring(false);
    }
  }

  async function handleAck(incident) {
    setError('');
    setActingOn(incident._id);
    try {
      await incidentsApi.ack(incident._id);
      await loadAll();
      showToast('Incident acknowledged');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActingOn(null);
    }
  }

  async function handleResolve(incident) {
    setError('');
    setActingOn(incident._id);
    try {
      await incidentsApi.resolve(incident._id);
      await loadAll();
      showToast('Incident resolved');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActingOn(null);
    }
  }

  async function handleAddNote(incident) {
    const text = (noteDrafts[incident._id] || '').trim();
    if (!text) return;
    setError('');
    setSavingNote(incident._id);
    try {
      await incidentsApi.addNote(incident._id, text);
      setNoteDrafts((drafts) => ({ ...drafts, [incident._id]: '' }));
      await loadAll();
      showToast('Note added');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingNote(null);
    }
  }

  if (loading) return <Loading label="Loading incidents…" />;

  const membersById = Object.fromEntries((members || []).map((m) => [m._id, m.name]));
  const servicesById = Object.fromEntries((services || []).map((service) => [service._id, service]));
  const currentMemberWasPaged = (incident) =>
    user.memberId && (incident.pagedMemberIds || []).some((id) => id === user.memberId);

  return (
    <div className="incidents">
      <h1>{isAdmin ? 'Incidents' : 'My Incidents'}</h1>
      <Alert message={error} />

      {isAdmin && (
        <div className="incidents-actions">
          <button
            type="button"
            className="button"
            onClick={handleFireTestAlert}
            disabled={firing || !services || services.length === 0}
          >
            {firing ? 'Firing…' : 'Fire test alert'}
          </button>
        </div>
      )}

      {incidentsList && incidentsList.length === 0 ? (
        <EmptyState
          message={isAdmin ? 'No incidents yet.' : 'You haven’t been paged for any incidents.'}
          needs={services?.length === 0 ? 'services' : undefined}
        />
      ) : (
        <div className="incidents-list">
          {(incidentsList || []).map((incident) => {
            const sla = getSlaDisplay(incident, clock);
            const impact = impactByService[incident.serviceId];
            return (
            <div
              className={`card incidents-item status-row-${incident.status}`}
              key={incident._id}
            >
              <div className="incidents-item-header">
                <div>
                  <span className="incidents-item-service">
                    {servicesById[incident.serviceId]?.name || incident.serviceId}
                  </span>
                  <span className={`badge badge-severity-${incident.severity}`}>
                    {incident.severity}
                  </span>
                  <span className="incidents-level">Level {(incident.level || 0) + 1}</span>
                </div>
                <StatusBadge status={incident.status} />
              </div>

              <span className={`badge incident-sla-badge${sla.breached ? ' breached' : ''}`}>
                {sla.label}
              </span>

              {impact === null && <p className="incident-impact">Also affected: unavailable</p>}
              {impact?.length > 0 && (
                <p className="incident-impact">
                  Also affected: {impact.map((service) => service.name).join(', ')}
                </p>
              )}

              {servicesById[incident.serviceId]?.runbook && (
                <div className="incident-runbook">
                  <span>Runbook</span>
                  <p>{servicesById[incident.serviceId].runbook}</p>
                </div>
              )}

              <div className="incident-details">
                <div><span>Current owner</span><strong>{membersById[incident.assignedTo] || 'Unassigned'}</strong></div>
                <div>
                  <span>Escalation</span>
                  <strong title={incident.escalateAt ? formatDateTime(incident.escalateAt) : undefined}>
                    {formatCountdown(incident.escalateAt, clock)}
                  </strong>
                </div>
                <div>
                  <span>Acknowledgement SLA</span>
                  <strong>{sla.detail}</strong>
                </div>
              </div>

              <Stepper
                steps={incident.events.map((event) => ({
                  label: event.type === 'note'
                    ? `Note · ${event.note}`
                    : `${event.type}${event.note ? ` · ${membersById[event.note] || event.note}` : ''}${
                        event.actor ? ' · by operator' : ''
                      }`,
                  time: formatDateTime(event.at),
                  color: EVENT_COLORS[event.type] || (event.type === 'note' ? 'var(--accent)' : 'var(--text-muted)'),
                }))}
              />

              <div className="incidents-item-actions">
                {incident.status === 'triggered' && currentMemberWasPaged(incident) && (
                  <button
                    type="button"
                    className="button"
                    onClick={() => handleAck(incident)}
                    disabled={actingOn === incident._id}
                  >
                    Ack
                  </button>
                )}
                {(incident.status === 'triggered' || incident.status === 'acknowledged') &&
                  (isAdmin || currentMemberWasPaged(incident)) && (
                  <button
                    type="button"
                    className="button"
                    onClick={() => handleResolve(incident)}
                    disabled={actingOn === incident._id}
                  >
                    Resolve
                  </button>
                )}
                {!incident.assignedTo && incident.status !== 'resolved' && (
                  <span className="incidents-item-unassigned-note">No one assigned yet</span>
                )}
              </div>

              <form
                className="incident-note-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  handleAddNote(incident);
                }}
              >
                <label htmlFor={`incident-note-${incident._id}`}>Add note</label>
                <textarea
                  id={`incident-note-${incident._id}`}
                  maxLength={500}
                  rows={2}
                  value={noteDrafts[incident._id] || ''}
                  onChange={(event) => setNoteDrafts((drafts) => ({ ...drafts, [incident._id]: event.target.value }))}
                  placeholder="Add an update (500 characters max)"
                />
                <button
                  className="button"
                  type="submit"
                  disabled={savingNote === incident._id || !(noteDrafts[incident._id] || '').trim()}
                >
                  {savingNote === incident._id ? 'Adding…' : 'Add note'}
                </button>
              </form>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
