import StatusBadge from './StatusBadge';
import Stepper from './Stepper';
import './AlertTimeline.css';
import { formatDateTime } from '../utils/format';

const PAGED_COLOR = '#2a78d6';

function outcomeStep(escalation, membersById) {
  if (escalation.status === 'acknowledged') {
    const name = membersById[escalation.ackedBy] || escalation.ackedBy;
    return {
      label: `Acknowledged by ${name}`,
      time: `${escalation.timeToAckMin} min`,
      color: 'var(--status-good)',
    };
  }
  return {
    label: escalation.status === 'no_coverage' ? 'No coverage' : 'Unacknowledged',
    time: null,
    color: 'var(--text-muted)',
  };
}

export default function AlertTimeline({ results, alertsById, servicesById, membersById }) {
  return (
    <div className="alert-timeline">
      {results.map((result) => {
        const alert = alertsById[result.alertId];
        const serviceName = alert ? servicesById[alert.serviceId] || alert.serviceId : '—';
        const firedAt = alert ? formatDateTime(alert.firedAt) : '—';

        const steps = [
          ...result.escalation.pages.map((page) => ({
            label: `${page.role} · ${membersById[page.memberId] || page.memberId}`,
            time: formatDateTime(page.pagedAt),
            color: PAGED_COLOR,
          })),
          outcomeStep(result.escalation, membersById),
        ];

        return (
          <div className="card alert-timeline-item" key={result.alertId}>
            <div className="alert-timeline-header">
              <div>
                <span className="alert-timeline-service">{serviceName}</span>
                <span className="alert-timeline-fired-at"> · fired {firedAt}</span>
              </div>
              <StatusBadge status={result.escalation.status} />
            </div>
            <Stepper steps={steps} />
          </div>
        );
      })}
    </div>
  );
}
