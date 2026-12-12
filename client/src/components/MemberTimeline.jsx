import './Timeline.css';
import { formatDateTime } from '../utils/format';

export default function MemberTimeline({ name, days }) {
  return (
    <div className="timeline-row">
      <div className="timeline-row-label">{name}</div>
      <div className="timeline-row-cells">
        {days.map((day) => {
          const className = [
            'timeline-cell',
            day.isOnCall && 'timeline-cell-oncall',
            day.isOnLeave && 'timeline-cell-leave',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <div key={day.date.toISOString()} className={className} title={formatDateTime(day.date)} />
          );
        })}
      </div>
    </div>
  );
}
