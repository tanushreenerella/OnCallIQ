import { useEffect, useState } from 'react';
import { Copy, KeyRound, Plus, Trash2 } from 'lucide-react';
import { integrations as integrationsApi, getErrorMessage } from '../api';
import Alert from '../components/Alert';
import Loading from '../components/Loading';
import EmptyState from '../components/EmptyState';
import { formatDateTime } from '../utils/format';
import './Integrations.css';

export default function Integrations() {
  const [keys, setKeys] = useState(null);
  const [name, setName] = useState('');
  const [environment, setEnvironment] = useState('production');
  const [newKey, setNewKey] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [revoking, setRevoking] = useState(null);
  const [copied, setCopied] = useState(false);

  async function loadKeys() {
    setKeys(await integrationsApi.listKeys());
  }

  useEffect(() => {
    loadKeys().catch((err) => setError(getErrorMessage(err)));
  }, []);

  async function handleCreate(event) {
    event.preventDefault();
    setError('');
    setCopied(false);
    setSaving(true);
    try {
      const created = await integrationsApi.createKey({ name, environment });
      setKeys((current) => [created, ...(current || [])]);
      setNewKey(created);
      setName('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleRevoke(id) {
    setError('');
    setRevoking(id);
    try {
      await integrationsApi.revokeKey(id);
      setKeys((current) => current.filter((key) => key._id !== id));
      if (newKey?._id === id) setNewKey(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setRevoking(null);
    }
  }

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(newKey.key);
      setCopied(true);
    } catch {
      setError('Clipboard access failed. Select and copy the key manually.');
    }
  }

  if (!keys) return <Loading label="Loading integration keys" />;

  return (
    <div className="integrations-page">
      <h1>Integrations</h1>
      <p className="integrations-intro">Create API keys for monitoring tools that send alerts to your team.</p>
      <Alert message={error} />

      {newKey && (
        <section className="card integration-created" aria-label="New API key">
          <div className="integration-created-heading">
            <KeyRound size={18} aria-hidden="true" />
            <strong>Copy this key now</strong>
          </div>
          <p>This key is shown once. It will not be available again after you leave this page.</p>
          <code className="integration-key-value">{newKey.key}</code>
          <button type="button" className="button button-secondary" onClick={copyKey}>
            <Copy size={15} /> {copied ? 'Copied' : 'Copy key'}
          </button>
        </section>
      )}

      <section className="card integration-create-card">
        <h2><Plus size={18} /> Create API key</h2>
        <form className="integration-create-form" onSubmit={handleCreate}>
          <label>
            Key name
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} placeholder="Production alerts" required />
          </label>
          <label>
            Environment
            <select value={environment} onChange={(event) => setEnvironment(event.target.value)}>
              <option value="production">Production</option>
              <option value="sandbox">Sandbox (demo team only)</option>
            </select>
          </label>
          <button type="submit" className="button" disabled={saving}>
            {saving ? 'Creating…' : 'Create key'}
          </button>
        </form>
      </section>

      <section className="integration-keys-section">
        <h2>Team API keys</h2>
        {keys.length === 0 ? (
          <EmptyState message="No integration keys yet. Create one to start sending alerts." />
        ) : (
          <div className="integration-key-list">
            {keys.map((key) => (
              <article className="card integration-key-card" key={key._id}>
                <div className="integration-key-details">
                  <strong>{key.name}</strong>
                  <span className={`integration-environment integration-environment-${key.environment}`}>{key.environment}</span>
                  <span>Created {formatDateTime(key.createdAt)}</span>
                  <span>{key.lastUsedAt ? `Last used ${formatDateTime(key.lastUsedAt)}` : 'Never used'}</span>
                </div>
                <button type="button" className="button-danger" onClick={() => handleRevoke(key._id)} disabled={revoking === key._id}>
                  <Trash2 size={15} /> {revoking === key._id ? 'Revoking…' : 'Revoke'}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
