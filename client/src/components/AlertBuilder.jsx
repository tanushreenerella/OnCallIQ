import { toDatetimeLocalValue } from '../utils/format';
import './AlertBuilder.css';

export default function AlertBuilder({ services, alerts, onChange }) {
  function addAlert() {
    onChange([
      ...alerts,
      {
        id: crypto.randomUUID(),
        serviceId: services[0]?._id || '',
        firedAt: toDatetimeLocalValue(new Date()),
      },
    ]);
  }

  function updateAlert(id, field, value) {
    onChange(alerts.map((a) => (a.id === id ? { ...a, [field]: value } : a)));
  }

  function removeAlert(id) {
    onChange(alerts.filter((a) => a.id !== id));
  }

  return (
    <div className="alert-builder">
      {alerts.map((alert) => (
        <div className="alert-builder-row" key={alert.id}>
          <select
            value={alert.serviceId}
            onChange={(e) => updateAlert(alert.id, 'serviceId', e.target.value)}
          >
            {services.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            type="datetime-local"
            value={alert.firedAt}
            onChange={(e) => updateAlert(alert.id, 'firedAt', e.target.value)}
          />
          <button type="button" className="button-danger" onClick={() => removeAlert(alert.id)}>
            Remove
          </button>
        </div>
      ))}
      <button type="button" className="button button-secondary button-small" onClick={addAlert} disabled={services.length === 0}>
        Add alert
      </button>
    </div>
  );
}
