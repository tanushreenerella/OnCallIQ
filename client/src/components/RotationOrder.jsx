import EmptyState from './EmptyState';

export default function RotationOrder({ rotation, membersById }) {
  if (!rotation) {
    return <EmptyState message="No rotation configured for this team." />;
  }

  return (
    <div className="card">
      <h2>Rotation</h2>
      <p className="rotation-meta">
        {rotation.type} · starts {new Date(rotation.startAt).toLocaleString()}
      </p>
      <ol className="rotation-order">
        {rotation.memberOrder.map((id) => (
          <li key={id}>{membersById[id] || id}</li>
        ))}
      </ol>
    </div>
  );
}
