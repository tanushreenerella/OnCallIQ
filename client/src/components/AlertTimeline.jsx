import StatusBadge from './StatusBadge';
import './AlertTimeline.css';

export default function AlertTimeline({ results, alertsById, servicesById, membersById }) {
  return (
    <div className="alert-timeline">
      {results.map((result) => {
        const alert = alertsById[result.alertId];
        const serviceName = alert ? servicesById[alert.serviceId] || alert.serviceId : '—';
        const firedAt = alert ? new Date(alert.firedAt).toLocaleString() : '—';

        return (
          <div className="card alert-timeline-item" key={result.alertId}>
            <div className="alert-timeline-header">
              <div>
                <span className="alert-timeline-service">{serviceName}</span>
                <span className="alert-timeline-fired-at"> · fired {firedAt}</span>
              </div>
              <StatusBadge status={result.escalation.status} />
            </div>

            {result.escalation.pages.length === 0 ? (
              <p className="alert-timeline-empty">No one was paged.</p>
            ) : (
              <ul className="alert-timeline-pages">
                {result.escalation.pages.map((page, i) => (
                  <li key={i}>
                    <span className="alert-timeline-role">{page.role}</span>
                    <span>{membersById[page.memberId] || page.memberId}</span>
                    <span className="alert-timeline-time">
                      {new Date(page.pagedAt).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {result.escalation.status === 'acknowledged' && (
              <p className="alert-timeline-acked">
                Acked by {membersById[result.escalation.ackedBy] || result.escalation.ackedBy} after{' '}
                {result.escalation.timeToAckMin} min
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
