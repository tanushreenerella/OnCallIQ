import './StatCard.css';

export default function StatCard({ label, value, detail, icon: Icon, tone }) {
  const isBad = Number(value) > 0 && tone;
  return (
    <div className={`card stat-card${isBad ? ` stat-card-${tone}` : ''}`}>
      <div className="stat-card-top"><div className="stat-card-label">{label}</div>{Icon && <Icon size={17} strokeWidth={1.8} />}</div>
      <div className="stat-card-value">{value ?? '—'}</div>
      {detail && <div className="stat-card-detail">{detail}</div>}
    </div>
  );
}
