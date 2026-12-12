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

export default function Incidents() {
  const { team, user } = useOutletContext();
  const isAdmin = user.role === 'admin';
  const showToast = useToast();
  const [incidentsList, setIncidentsList] = useState(null);
  const [members, setMembers] = useState(null);
  const [services, setServices] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [firing, setFiring] = useState(false);
  const [actingOn, setActingOn] = useState(null);
  const [clock, setClock] = useState(() => new Date());

  async function loadAll() {
    const [incidentsData, membersData, servicesData] = await Promise.all([
      isAdmin ? incidentsApi.list() : incidentsApi.mine(),
      membersApi.list(),
      servicesApi.list(),
    ]);
    setIncidentsList(incidentsData.filter((i) => i.teamId === team._id));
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

  if (loading) return <Loading label="Loading incidents…" />;

  const membersById = Object.fromEntries((members || []).map((m) => [m._id, m.name]));
  const servicesById = Object.fromEntries((services || []).map((s) => [s._id, s.name]));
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
        <EmptyState message="No incidents yet." />
      ) : (
        <div className="incidents-list">
          {(incidentsList || []).map((incident) => (
            <div
              className={`card incidents-item status-row-${incident.status}`}
              key={incident._id}
            >
              <div className="incidents-item-header">
                <div>
                  <span className="incidents-item-service">
                    {servicesById[incident.serviceId] || incident.serviceId}
                  </span>
                  <span className={`badge badge-severity-${incident.severity}`}>
                    {incident.severity}
                  </span>
                  <span className="incidents-level">Level {(incident.level || 0) + 1}</span>
                </div>
                <StatusBadge status={incident.status} />
              </div>

              <div className="incident-details">
                <div><span>Current owner</span><strong>{membersById[incident.assignedTo] || 'Unassigned'}</strong></div>
                <div>
                  <span>Escalation</span>
                  <strong title={incident.escalateAt ? formatDateTime(incident.escalateAt) : undefined}>
                    {formatCountdown(incident.escalateAt, clock)}
                  </strong>
                </div>
              </div>

              <Stepper
                steps={incident.events.map((event) => ({
                  label: `${event.type}${event.note ? ` · ${membersById[event.note] || event.note}` : ''}${
                    event.actor ? ' · by operator' : ''
                  }`,
                  time: formatDateTime(event.at),
                  color: EVENT_COLORS[event.type] || 'var(--text-muted)',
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
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
