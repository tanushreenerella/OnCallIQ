import { useState } from 'react';
import { services as servicesApi, getErrorMessage } from '../../api';
import { useToast } from '../../hooks/useToast';
import Alert from '../Alert';
import EmptyState from '../EmptyState';

const EMPTY_FORM = { name: '', requiredSkill: '', dependsOn: [], runbook: '' };

export default function ServicesSetup({ initialServices }) {
  const showToast = useToast();
  const [services, setServices] = useState(initialServices);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [expandedRunbooks, setExpandedRunbooks] = useState({});

  const namesById = Object.fromEntries(services.map((service) => [service._id, service.name]));
  const dependencyOptions = services.filter((service) => service._id !== editingId);

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
  }

  function startEdit({ _id, name, requiredSkill, dependsOn, runbook }) {
    setEditingId(_id);
    setForm({ name, requiredSkill, dependsOn, runbook });
    setError('');
  }

  function toggleDependency(id) {
    setForm((current) => ({
      ...current,
      dependsOn: current.dependsOn.includes(id)
        ? current.dependsOn.filter((item) => item !== id)
        : [...current.dependsOn, id],
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    const body = {
      name: form.name.trim(),
      requiredSkill: form.requiredSkill.trim(),
      runbook: form.runbook.trim(),
      // The server rejects ids of services that have since been deleted.
      dependsOn: form.dependsOn.filter((id) => namesById[id]),
    };
    try {
      if (editingId) {
        const updated = await servicesApi.update(editingId, body);
        setServices((current) => current.map((item) => (item._id === updated._id ? updated : item)));
      } else {
        const created = await servicesApi.create(body);
        setServices((current) => [...current, created]);
      }
      showToast(editingId ? 'Service updated' : 'Service created');
      resetForm();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(service) {
    if (!window.confirm(`Delete ${service.name}?`)) return;
    setError('');
    setDeletingId(service._id);
    try {
      await servicesApi.remove(service._id);
      setServices((current) => current.filter((item) => item._id !== service._id));
      if (editingId === service._id) resetForm();
      showToast('Service deleted');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  }

  const field = (name) => ({
    value: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
  });

  return (
    <section className="setup-section" aria-labelledby="setup-services">
      <h2 id="setup-services">Services</h2>
      {services.length === 0 ? (
        <EmptyState message="No services yet." />
      ) : (
        <ul className="card setup-list">
          {services.map((service) => {
            const dependencies = service.dependsOn.map((id) => namesById[id]).filter(Boolean);
            return (
              <li key={service._id}>
                <div className="setup-item">
                  <strong>{service.name}</strong>
                  <span>
                    Skill: {service.requiredSkill}
                    {dependencies.length > 0 && ` · Depends on: ${dependencies.join(', ')}`}
                  </span>
                  {service.runbook && (
                    <>
                      <span className={`setup-runbook${expandedRunbooks[service._id] ? ' is-expanded' : ''}`}>
                        {service.runbook}
                      </span>
                      {service.runbook.length > 100 && (
                        <button
                          type="button"
                          className="setup-runbook-toggle"
                          aria-expanded={Boolean(expandedRunbooks[service._id])}
                          onClick={() => setExpandedRunbooks((current) => ({ ...current, [service._id]: !current[service._id] }))}
                        >
                          {expandedRunbooks[service._id] ? 'Show less' : 'Show more'}
                        </button>
                      )}
                    </>
                  )}
                </div>
                <div className="setup-actions">
                  <button type="button" className="setup-button" onClick={() => startEdit(service)} disabled={saving}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="button-danger"
                    onClick={() => handleDelete(service)}
                    disabled={saving || deletingId === service._id}
                  >
                    {deletingId === service._id ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* noValidate: the server validates, and its errors go to the Alert box. */}
      <form className="card login-form setup-form" onSubmit={handleSubmit} noValidate>
        <h3>{editingId ? `Edit ${namesById[editingId]}` : 'Add service'}</h3>
        <label>Name<input type="text" {...field('name')} /></label>
        <label>Required skill<input type="text" placeholder="db" {...field('requiredSkill')} /></label>
        <fieldset className="setup-options">
          <legend>Depends on</legend>
          {dependencyOptions.length === 0 && <span>No other services yet.</span>}
          {dependencyOptions.map((service) => (
            <label key={service._id}>
              <input
                type="checkbox"
                checked={form.dependsOn.includes(service._id)}
                onChange={() => toggleDependency(service._id)}
              />
              {service.name}
            </label>
          ))}
        </fieldset>
        <label>Runbook<textarea rows={3} {...field('runbook')} /></label>
        <Alert message={error} />
        <div className="setup-actions">
          <button type="submit" className="button" disabled={saving}>
            {saving ? 'Saving…' : editingId ? 'Save service' : 'Add service'}
          </button>
          {editingId && (
            <button type="button" className="setup-button" onClick={resetForm} disabled={saving}>Cancel</button>
          )}
        </div>
      </form>
    </section>
  );
}
