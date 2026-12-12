import { useState } from 'react';
import { policies as policiesApi, getErrorMessage } from '../../api';
import { useToast } from '../../hooks/useToast';
import Alert from '../Alert';
import EmptyState from '../EmptyState';

const ROLES = ['primary', 'secondary', 'manager'];

// Form levels carry a local id so React can track rows as they are removed.
const toFormLevel = ({ role, timeoutMin }) => ({ id: crypto.randomUUID(), role, timeoutMin: String(timeoutMin) });
const defaultLevels = () => [toFormLevel({ role: 'primary', timeoutMin: 15 })];
const latestVersion = (policies) => Math.max(0, ...policies.map((policy) => policy.version));

export default function PoliciesSetup({ initialPolicies }) {
  const showToast = useToast();
  const [policies, setPolicies] = useState(initialPolicies);
  const [levels, setLevels] = useState(defaultLevels);
  const [basedOn, setBasedOn] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const latest = latestVersion(policies);
  const sorted = [...policies].sort((a, b) => b.version - a.version);

  function resetForm() {
    setBasedOn(null);
    setLevels(defaultLevels());
    setError('');
  }

  function startEdit(policy) {
    setBasedOn(policy.version);
    setLevels(policy.levels.map(toFormLevel));
    setError('');
  }

  function updateLevel(id, change) {
    setLevels((current) => current.map((level) => (level.id === id ? { ...level, ...change } : level)));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      // Always create, never update: past incidents keep pointing at the version
      // they used. Re-read first in case another admin has added a version.
      const current = await policiesApi.list();
      const created = await policiesApi.create({
        version: latestVersion(current) + 1,
        levels: levels.map(({ role, timeoutMin }) => ({ role, timeoutMin: Number(timeoutMin) })),
      });
      setPolicies([...current, created]);
      showToast(`Policy v${created.version} saved`);
      resetForm();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="setup-section" aria-labelledby="setup-policies">
      <h2 id="setup-policies">Escalation policies</h2>
      <p className="setup-hint">New alerts use the latest version.</p>
      {sorted.length === 0 ? (
        <EmptyState message="No escalation policies yet." />
      ) : (
        <ul className="card setup-list">
          {sorted.map((policy) => (
            <li key={policy._id}>
              <div className="setup-item">
                <strong>v{policy.version}{policy.version === latest && ' (latest)'}</strong>
                <span>{policy.levels.map((level) => `${level.role} ${level.timeoutMin} min`).join(' → ')}</span>
              </div>
              <button type="button" className="setup-button" onClick={() => startEdit(policy)} disabled={saving}>
                Edit
              </button>
            </li>
          ))}
        </ul>
      )}

      <form className="card login-form setup-form" onSubmit={handleSubmit} noValidate>
        <h3>{basedOn ? `Edit v${basedOn} (saves as a new version)` : 'New policy'}</h3>
        {levels.map((level, index) => (
          <div className="setup-level" key={level.id}>
            <label>
              Level {index + 1} role
              <select value={level.role} onChange={(event) => updateLevel(level.id, { role: event.target.value })}>
                {ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
              </select>
            </label>
            <label>
              Timeout (min)
              <input
                type="number"
                min="1"
                value={level.timeoutMin}
                onChange={(event) => updateLevel(level.id, { timeoutMin: event.target.value })}
              />
            </label>
            <button
              type="button"
              className="button-danger"
              aria-label={`Remove level ${index + 1}`}
              onClick={() => setLevels((current) => current.filter((item) => item.id !== level.id))}
              disabled={levels.length === 1}
            >
              Remove
            </button>
          </div>
        ))}
        <button
          type="button"
          className="setup-button"
          onClick={() => setLevels((current) => [...current, toFormLevel({ role: 'secondary', timeoutMin: 15 })])}
        >
          Add level
        </button>
        <Alert message={error} />
        <div className="setup-actions">
          <button type="submit" className="button" disabled={saving}>
            {saving ? 'Saving…' : `Save as v${latest + 1}`}
          </button>
          {basedOn && (
            <button type="button" className="setup-button" onClick={resetForm} disabled={saving}>Cancel</button>
          )}
        </div>
      </form>
    </section>
  );
}
