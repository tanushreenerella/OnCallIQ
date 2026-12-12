import { formatDateTime } from '../utils/format';

export default function GapWarning({ gaps, onConfirm, confirming }) {
  return (
    <div className="warning">
      <p>Saving this leave would open a coverage gap:</p>
      <ul className="warning-gaps">
        {gaps.map((gap, i) => (
          <li key={i}>
            {formatDateTime(gap.from)} – {formatDateTime(gap.to)}
          </li>
        ))}
      </ul>
      <button type="button" className="button" onClick={onConfirm} disabled={confirming}>
        {confirming ? 'Saving…' : 'Save anyway'}
      </button>
    </div>
  );
}
