import { useState } from 'react';

export function toAlertsPayload(alerts) {
  return alerts.map((alert) => ({
    id: alert.id,
    serviceId: alert.serviceId,
    firedAt: new Date(alert.firedAt).toISOString(),
  }));
}

export function toResponseDelaysPayload(responseDelays) {
  const payload = {};
  Object.entries(responseDelays).forEach(([memberId, delay]) => {
    if (!delay.noResponse && delay.minutes !== '' && delay.minutes != null) {
      payload[memberId] = Number(delay.minutes);
    }
  });
  return payload;
}

export function useAlertForm() {
  const [alerts, setAlerts] = useState([]);
  const [responseDelays, setResponseDelays] = useState({});

  return {
    alerts,
    setAlerts,
    responseDelays,
    setResponseDelays,
    buildAlertsPayload: () => toAlertsPayload(alerts),
    buildResponseDelaysPayload: () => toResponseDelaysPayload(responseDelays),
  };
}
