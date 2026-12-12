import { useState } from 'react';
import { rotations as rotationsApi, getErrorMessage } from '../../api';
import { useToast } from '../../hooks/useToast';
import { toDatetimeLocalValue } from '../../utils/format';
import Alert from '../Alert';

export default function RotationSetup({ initialRotation, members }) {
  const showToast = useToast();
  const namesById = Object.fromEntries(members.map((member) => [member._id, member.name]));
  const [rotationId, setRotationId] = useState(initialRotation?._id || null);
  const [type, setType] = useState(initialRotation?.type || 'weekly');
  const [startAt, setStartAt] = useState(() =>
    toDatetimeLocalValue(initialRotation ? new Date(initialRotation.startAt) : new Date())
  );
  // Members removed from the team can linger in a saved order; the server rejects them.
  const [memberOrder, setMemberOrder] = useState(() =>
    (initialRotation?.memberOrder || []).filter((id) => namesById[id])
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const availableMembers = members.filter((member) => !memberOrder.includes(member._id));

  function move(index, offset) {
    setMemberOrder((current) => {
      const next = [...current];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (!startAt) {
      setError('Start time is required');
      return;
    }
    if (memberOrder.length === 0) {
      setError('Add at least one member to the rotation');
      return;
    }
    setSaving(true);
    const body = { type, startAt: new Date(startAt).toISOString(), memberOrder };
    try {
      const saved = rotationId
        ? await rotationsApi.update(rotationId, body)
        : await rotationsApi.create(body);
      showToast(rotationId ? 'Rotation updated' : 'Rotation created');
      setRotationId(saved._id);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="setup-section" aria-labelledby="setup-rotation">
      <h2 id="setup-rotation">Rotation</h2>
      <form className="card login-form setup-form" onSubmit={handleSubmit} noValidate>
        <label>
          Type
          <select value={type} onChange={(event) => setType(event.target.value)}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
        </label>
        <label>
          Starts at (your local time)
          <input type="datetime-local" value={startAt} onChange={(event) => setStartAt(event.target.value)} />
        </label>
        <div className="setup-order">
          <span>Member order</span>
          {memberOrder.length === 0 && <span>No members added yet.</span>}
          <ol>
            {memberOrder.map((id, index) => (
              <li key={id}>
                <span>{index + 1}. {namesById[id]}</span>
                <div className="setup-actions">
                  <button
                    type="button"
                    className="setup-button"
                    aria-label={`Move ${namesById[id]} up`}
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="setup-button"
                    aria-label={`Move ${namesById[id]} down`}
                    onClick={() => move(index, 1)}
                    disabled={index === memberOrder.length - 1}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="button-danger"
                    aria-label={`Remove ${namesById[id]} from rotation`}
                    onClick={() => setMemberOrder((current) => current.filter((item) => item !== id))}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </div>
        {availableMembers.length > 0 && (
          <label>
            Add to rotation
            <select value="" onChange={(event) => setMemberOrder((current) => [...current, event.target.value])}>
              <option value="" disabled>Choose a member…</option>
              {availableMembers.map((member) => (
                <option key={member._id} value={member._id}>{member.name}</option>
              ))}
            </select>
          </label>
        )}
        <Alert message={error} />
        <button type="submit" className="button" disabled={saving}>
          {saving ? 'Saving…' : rotationId ? 'Save rotation' : 'Create rotation'}
        </button>
      </form>
    </section>
  );
}
