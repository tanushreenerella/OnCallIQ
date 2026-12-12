import { useState } from 'react';

export function useAlertForm() {
  const [alerts, setAlerts] = useState([]);
  const [responseDelays, setResponseDelays] = useState({});

  function buildAlertsPayload() {
    return alerts.map((alert) => ({
      id: alert.id,
      serviceId: alert.serviceId,
      firedAt: new Date(alert.firedAt).toISOString(),
    }));
  }

  function buildResponseDelaysPayload() {
    const payload = {};
    Object.entries(responseDelays).forEach(([memberId, delay]) => {
      if (!delay.noResponse && delay.minutes !== '' && delay.minutes != null) {
        payload[memberId] = Number(delay.minutes);
      }
    });
    return payload;
  }

  return {
    alerts,
    setAlerts,
    responseDelays,
    setResponseDelays,
    buildAlertsPayload,
    buildResponseDelaysPayload,
  };
}
