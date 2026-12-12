import EmptyState from './EmptyState';
import { formatDateTime } from '../utils/format';

export default function OverridesTable({ overrides, membersById, onDelete, deletingId, canEdit = true }) {
  if (overrides.length === 0) {
    return <EmptyState message="No overrides yet." />;
  }

  return (
    <table className="overrides-table">
      <thead>
        <tr>
          <th>Member</th>
          <th>Kind</th>
          <th>From</th>
          <th>To</th>
          {canEdit && <th></th>}
        </tr>
      </thead>
      <tbody>
        {overrides.map((o) => (
          <tr key={o._id}>
            <td>{membersById[o.memberId] || o.memberId}</td>
            <td>{o.kind}</td>
            <td>{formatDateTime(o.from)}</td>
            <td>{formatDateTime(o.to)}</td>
            {canEdit && (
              <td>
                <button
                  type="button"
                  className="button-danger"
                  onClick={() => onDelete(o._id)}
                  disabled={deletingId === o._id}
                >
                  {deletingId === o._id ? 'Deleting…' : 'Delete'}
                </button>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
