const LABELS = {
  acknowledged: 'acked',
  unacknowledged: 'unacked',
  no_coverage: 'no coverage',
};

export default function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{LABELS[status] || status}</span>;
}
