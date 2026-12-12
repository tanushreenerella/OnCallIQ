# Inbound alert integrations

OnCallIQ accepts alert events from monitoring systems at `POST /api/integrations/v1/alerts`.
The request is authenticated with an API key in the `X-API-Key` header. The team is
resolved from that key; callers cannot select or override the team in the request body.

## Create and manage keys

Sign in as a team admin and open **Integrations**, or use the authenticated endpoints:

- `POST /api/integrations/keys` with `{ "name": "Production alerts", "environment": "production" }`
- `GET /api/integrations/keys` to list key metadata
- `DELETE /api/integrations/keys/:id` to revoke a key

The create response includes the raw key once. Copy it to a secrets manager when it is
created. OnCallIQ stores only its SHA-256 hash; the raw key cannot be recovered later.
Never commit API keys to source control or expose them in client-side code.

Production keys can be created for any team. Sandbox keys are restricted to the seeded
OnCallIQ demo team and create incidents with `source: "sandbox"`; they cannot be used to
page another team's members.

## Send an alert

The JSON body accepts a service name or service id belonging to the API key's team,
severity (`low`, `medium`, `high`, or `critical`), a title, optional JSON metadata, and
an idempotency key. Reusing an idempotency key for the same team returns the original
incident instead of creating another one. The endpoint shares the normal alert intake,
assignment, escalation, and notification flow.

```sh
curl --request POST http://localhost:5000/api/integrations/v1/alerts \
  --header 'Content-Type: application/json' \
  --header 'X-API-Key: YOUR_API_KEY' \
  --data '{
    "service": "Payments API",
    "severity": "critical",
    "title": "Elevated payment failures",
    "metadata": { "region": "us-east-1", "failureRate": 0.18 },
    "idempotencyKey": "payments-us-east-1-2026-12-13T14:30Z"
  }'
```

Successful responses have this shape:

```json
{
  "incidentId": "...",
  "status": "triggered",
  "assignedTo": "...",
  "duplicate": false
}
```

The endpoint returns `401` for a missing or invalid key, `400` for an invalid body,
`404` when the service is not part of the key's team, and `429` when the incident
write rate limit is reached. Use a stable idempotency key for retries.

## Node.js example

This example uses the built-in `fetch` API (Node.js 18+). Keep the key in an environment
variable such as `ONCALLIQ_API_KEY`.

```js
const response = await fetch('http://localhost:5000/api/integrations/v1/alerts', {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    'x-api-key': process.env.ONCALLIQ_API_KEY,
  },
  body: JSON.stringify({
    service: 'Payments API',
    severity: 'high',
    title: 'Payment latency is elevated',
    metadata: { region: 'us-east-1', latencyMs: 1800 },
    idempotencyKey: 'payments-latency-us-east-1-2026-12-13T14:30Z',
  }),
});

if (!response.ok) {
  throw new Error(`OnCallIQ returned ${response.status}: ${await response.text()}`);
}

const incident = await response.json();
console.log(incident);
```
