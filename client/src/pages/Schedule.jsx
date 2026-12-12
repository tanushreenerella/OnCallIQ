import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  members as membersApi,
  rotations as rotationsApi,
  overrides as overridesApi,
  getErrorMessage,
} from '../api';
import Loading from '../components/Loading';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import RotationOrder from '../components/RotationOrder';
import OverridesTable from '../components/OverridesTable';
import OverrideForm from '../components/OverrideForm';
import './Schedule.css';

export default function Schedule() {
  const { team } = useOutletContext();
  const [members, setMembers] = useState(null);
  const [rotation, setRotation] = useState(null);
  const [overrides, setOverrides] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    const [membersList, rotationsList, overridesList] = await Promise.all([
      membersApi.list(),
      rotationsApi.list(),
      overridesApi.list(),
    ]);
    setMembers(membersList.filter((m) => m.teamId === team._id));
    setRotation(rotationsList.find((r) => r.teamId === team._id) || null);
    setOverrides(overridesList.filter((o) => o.teamId === team._id));
  }, [team._id]);

  useEffect(() => {
    setLoading(true);
    loadAll()
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [loadAll]);

  async function handleDelete(id) {
    setError('');
    try {
      await overridesApi.remove(id);
      setOverrides((prev) => prev.filter((o) => o._id !== id));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  function handleCreated(created) {
    setOverrides((prev) => [...prev, created]);
  }

  if (loading) return <Loading label="Loading schedule…" />;

  const membersById = Object.fromEntries((members || []).map((m) => [m._id, m.name]));

  return (
    <div className="schedule">
      <h1>Schedule</h1>
      <Alert message={error} />

      <RotationOrder rotation={rotation} membersById={membersById} />

      <h2 className="section-title">Overrides</h2>
      <OverridesTable overrides={overrides || []} membersById={membersById} onDelete={handleDelete} />

      <h2 className="section-title">Add override</h2>
      {members && members.length > 0 ? (
        <OverrideForm teamId={team._id} members={members} onCreated={handleCreated} onError={setError} />
      ) : (
        <EmptyState message="Add members to this team before creating overrides." />
      )}
    </div>
  );
}
