import EmptyState from './EmptyState';
import { formatDateTime } from '../utils/format';

export default function RotationOrder({ rotation, membersById }) {
  if (!rotation) {
    return <EmptyState message="No rotation configured for this team." needs="a rotation" />;
  }

  return (
    <div className="card">
      <h2>Rotation</h2>
      <p className="rotation-meta">
        {rotation.type} · starts {formatDateTime(rotation.startAt)}
      </p>
      <ol className="rotation-order">
        {rotation.memberOrder.map((id) => (
          <li key={id}>{membersById[id] || id}</li>
        ))}
      </ol>
    </div>
  );
}
