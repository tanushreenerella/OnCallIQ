import './ResponseDelays.css';

export default function ResponseDelays({ members, delays, onChange }) {
  function update(memberId, patch) {
    const current = delays[memberId] || { noResponse: false, minutes: '3' };
    onChange({ ...delays, [memberId]: { ...current, ...patch } });
  }

  return (
    <div className="response-delays">
      {members.map((m) => {
        const delay = delays[m._id] || { noResponse: false, minutes: '3' };
        return (
          <div className="response-delays-row" key={m._id}>
            <span className="response-delays-name">{m.name}</span>
            <label className="response-delays-no-response">
              <input
                type="checkbox"
                checked={delay.noResponse}
                onChange={(e) => update(m._id, { noResponse: e.target.checked })}
              />
              No response
            </label>
            <input
              type="number"
              min="0"
              placeholder="minutes"
              value={delay.minutes}
              disabled={delay.noResponse}
              onChange={(e) => update(m._id, { minutes: e.target.value })}
            />
          </div>
        );
      })}
    </div>
  );
}
