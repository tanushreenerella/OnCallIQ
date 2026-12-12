import { useState } from 'react';
import { overrides as overridesApi, teams, getErrorMessage } from '../api';
import GapWarning from './GapWarning';

export default function OverrideForm({ teamId, members, onCreated, onError }) {
  const [memberId, setMemberId] = useState(members[0]?._id || '');
  const [kind, setKind] = useState('leave');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [pendingGaps, setPendingGaps] = useState(null);

  function clearPendingGaps() {
    if (pendingGaps) setPendingGaps(null);
  }

  async function createOverride() {
    setSubmitting(true);
    onError('');
    try {
      const created = await overridesApi.create({
        teamId,
        memberId,
        kind,
        from: new Date(from).toISOString(),
        to: new Date(to).toISOString(),
      });
      onCreated(created);
      setFrom('');
      setTo('');
      setPendingGaps(null);
    } catch (err) {
      onError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!memberId || !from || !to) return;

    if (kind === 'leave' && !pendingGaps) {
      setChecking(true);
      onError('');
      try {
        const response = await teams.getGaps(
          teamId,
          new Date(from).toISOString(),
          new Date(to).toISOString()
        );
        if (response.gaps.length > 0) {
          setPendingGaps(response.gaps);
          setChecking(false);
          return;
        }
      } catch (err) {
        onError(getErrorMessage(err));
        setChecking(false);
        return;
      }
      setChecking(false);
    }

    await createOverride();
  }

  return (
    <div>
      <form className="override-form" onSubmit={handleSubmit}>
        <select
          value={memberId}
          onChange={(e) => {
            setMemberId(e.target.value);
            clearPendingGaps();
          }}
        >
          {members.map((m) => (
            <option key={m._id} value={m._id}>
              {m.name}
            </option>
          ))}
        </select>
        <select
          value={kind}
          onChange={(e) => {
            setKind(e.target.value);
            clearPendingGaps();
          }}
        >
          <option value="leave">Leave</option>
          <option value="swap">Swap</option>
        </select>
        <input
          type="datetime-local"
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
            clearPendingGaps();
          }}
          required
        />
        <input
          type="datetime-local"
          value={to}
          onChange={(e) => {
            setTo(e.target.value);
            clearPendingGaps();
          }}
          required
        />
        <button type="submit" className="button" disabled={submitting || checking}>
          {checking ? 'Checking…' : submitting ? 'Adding…' : 'Add override'}
        </button>
      </form>

      {pendingGaps && (
        <GapWarning gaps={pendingGaps} onConfirm={createOverride} confirming={submitting} />
      )}
    </div>
  );
}
