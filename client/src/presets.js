import { toDatetimeLocalValue } from './utils/format.js';

function findServiceId(services, name) {
  return services.find((s) => s.name === name)?._id || null;
}

function findMemberId(members, name) {
  return members.find((m) => m.name === name)?._id || null;
}

function findPolicyId(policies, version) {
  return policies.find((p) => p.version === version)?._id || null;
}

function alertAt(services, serviceName, date) {
  return {
    id: crypto.randomUUID(),
    serviceId: findServiceId(services, serviceName),
    firedAt: toDatetimeLocalValue(date),
  };
}

function delaysFor(members, byName) {
  const delays = {};
  Object.entries(byName).forEach(([name, minutes]) => {
    const memberId = findMemberId(members, name);
    if (!memberId) return;
    delays[memberId] =
      minutes == null ? { noResponse: true, minutes: '' } : { noResponse: false, minutes };
  });
  return delays;
}

export const presets = [
  {
    label: 'DB down at 2 AM',
    description: 'Test a database outage during the overnight shift.',
    build({ services, members, policies }) {
      const at2am = new Date();
      at2am.setHours(2, 0, 0, 0);
      return {
        alerts: [alertAt(services, 'Database', at2am)],
        responseDelays: delaysFor(members, { Alice: 8, Bob: 8, Carol: 8, Dave: 8 }),
        policyId: findPolicyId(policies, 1),
      };
    },
  },
  {
    label: "Primary doesn't respond",
    description: 'See how escalation behaves when the first responder is unavailable.',
    build({ services, members, policies }) {
      return {
        alerts: [alertAt(services, 'Database', new Date())],
        responseDelays: delaysFor(members, { Alice: null, Bob: null, Carol: 5, Dave: 5 }),
        policyId: findPolicyId(policies, 1),
      };
    },
  },
  {
    label: 'Nobody responds',
    description: 'Follow an alert through every escalation level.',
    build({ services, members, policies }) {
      return {
        alerts: [alertAt(services, 'Database', new Date())],
        responseDelays: delaysFor(members, { Alice: null, Bob: null, Carol: null, Dave: null }),
        policyId: findPolicyId(policies, 1),
      };
    },
  },
  {
    label: 'Alert storm: 5 alerts in 10 min',
    description: 'Measure team load during a burst of service alerts.',
    build({ services, members, policies }) {
      const now = new Date();
      const serviceNames = ['Database', 'Payments', 'Auth', 'Database', 'Payments'];
      const alerts = serviceNames.map((name, i) =>
        alertAt(services, name, new Date(now.getTime() + i * 2 * 60 * 1000))
      );
      return {
        alerts,
        responseDelays: delaysFor(members, { Alice: 5, Bob: 5, Carol: 5, Dave: 5 }),
        policyId: findPolicyId(policies, 2),
      };
    },
  },
];
