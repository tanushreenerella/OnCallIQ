import './SummaryCards.css';

export default function SummaryCards({ summary }) {
  const items = [
    { label: 'Total', value: summary.total },
    { label: 'Acked', value: summary.acked },
    { label: 'Unacked', value: summary.unacked },
    { label: 'No coverage', value: summary.noCoverage },
    { label: 'MTTA (min)', value: summary.mttaMin == null ? '—' : Math.round(summary.mttaMin) },
  ];

  return (
    <div className="summary-cards">
      {items.map((item) => (
        <div className="card summary-card" key={item.label}>
          <div className="summary-card-value">{item.value}</div>
          <div className="summary-card-label">{item.label}</div>
        </div>
      ))}
    </div>
  );
}
