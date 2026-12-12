import './Timeline.css';
import { formatDateTime } from '../utils/format';

export default function CoverageBand({ days }) {
  return (
    <div className="timeline-row">
      <div className="timeline-row-label">Coverage</div>
      <div className="timeline-row-cells">
        {days.map((day) => (
          <div
            key={day.date.toISOString()}
            className={`timeline-cell${day.isGap ? ' timeline-cell-gap' : ' timeline-cell-covered'}`}
            title={`${formatDateTime(day.date)} · ${day.isGap ? 'Gap' : 'Covered'}`}
          />
        ))}
      </div>
    </div>
  );
}
