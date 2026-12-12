import { useState } from 'react';
import { overrides as overridesApi, getErrorMessage } from '../api';

export default function OverrideForm({ teamId, members, onCreated, onError }) {
  const [memberId, setMemberId] = useState(members[0]?._id || '');
  const [kind, setKind] = useState('leave');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!memberId || !from || !to) return;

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
    } catch (err) {
      onError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="override-form" onSubmit={handleSubmit}>
      <select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
        {members.map((m) => (
          <option key={m._id} value={m._id}>
            {m.name}
          </option>
        ))}
      </select>
      <select value={kind} onChange={(e) => setKind(e.target.value)}>
        <option value="leave">Leave</option>
        <option value="swap">Swap</option>
      </select>
      <input
        type="datetime-local"
        value={from}
        onChange={(e) => setFrom(e.target.value)}
        required
      />
      <input type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} required />
      <button type="submit" className="button" disabled={submitting}>
        {submitting ? 'Adding…' : 'Add override'}
      </button>
    </form>
  );
}
