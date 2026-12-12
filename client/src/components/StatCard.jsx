import './StatCard.css';

export default function StatCard({ label, value }) {
  return (
    <div className="card stat-card">
      <div className="stat-card-value">{value}</div>
      <div className="stat-card-label">{label}</div>
    </div>
  );
}
