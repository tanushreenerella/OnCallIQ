const { pickResponder } = require('./routing');
const { simulateEscalation } = require('./escalation');

function findService(services, serviceId) {
  return (services || []).find((s) => s.id === serviceId) || null;
}

function simulateAlerts({ alerts, services, members, team, rotation, overrides, policy, responseDelaysMin }) {
  const results = (alerts || []).map((alert) => {
    const service = findService(services, alert.serviceId);
    const responder = service
      ? pickResponder({ service, members, rotation, overrides }, alert.firedAt)
      : null;

    const escalation = simulateEscalation({
      policy,
      rotation,
      overrides,
      team,
      firedAt: alert.firedAt,
      responseDelaysMin,
      primaryMemberId: responder ? responder.memberId : null,
    });

    return { alertId: alert.id, responder, escalation };
  });

  return { results, summary: summarize(results) };
}

function summarize(results) {
  let acked = 0;
  let unacked = 0;
  let noCoverage = 0;
  let ackedTimeSum = 0;
  const pagesPerMember = {};

  results.forEach(({ escalation }) => {
    if (escalation.status === 'acknowledged') {
      acked += 1;
      ackedTimeSum += escalation.timeToAckMin;
    } else if (escalation.status === 'unacknowledged') {
      unacked += 1;
    } else {
      noCoverage += 1;
    }

    escalation.pages.forEach(({ memberId }) => {
      pagesPerMember[memberId] = (pagesPerMember[memberId] || 0) + 1;
    });
  });

  return {
    total: results.length,
    acked,
    unacked,
    noCoverage,
    mttaMin: acked === 0 ? null : ackedTimeSum / acked,
    pagesPerMember,
  };
}

function comparePolicies(input, policyA, policyB) {
  return {
    a: simulateAlerts({ ...input, policy: policyA }).summary,
    b: simulateAlerts({ ...input, policy: policyB }).summary,
  };
}

module.exports = { simulateAlerts, comparePolicies };
