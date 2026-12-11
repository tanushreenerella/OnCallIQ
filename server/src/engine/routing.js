const { whoIsOnCall, isOnLeave } = require('./resolver');

function findMember(members, memberId) {
  return (members || []).find((m) => m.memberId === memberId) || null;
}

function hasSkill(member, skill) {
  return !!member && Array.isArray(member.skills) && member.skills.includes(skill);
}

// null = qualifies; otherwise the reason they don't.
function disqualify(memberId, members, overrides, atTime, requiredSkill) {
  if (isOnLeave(overrides, memberId, atTime)) return 'on_leave';
  if (!hasSkill(findMember(members, memberId), requiredSkill)) return 'no_skill';
  return null;
}

function pickResponder({ service, members, rotation, overrides }, atTime) {
  const oncall = whoIsOnCall({ rotation, overrides }, atTime);
  const oncallMemberId = oncall ? oncall.memberId : null;
  const t = new Date(atTime);

  const skipped = [];

  if (oncallMemberId != null) {
    const why = disqualify(oncallMemberId, members, overrides, t, service.requiredSkill);
    if (!why) {
      return { memberId: oncallMemberId, reason: 'oncall', skipped: [] };
    }
    skipped.push({ memberId: oncallMemberId, why });
  }

  const memberOrder = (rotation && rotation.memberOrder) || [];
  const n = memberOrder.length;
  if (n === 0) return null;

  const oncallIndex = oncallMemberId == null ? -1 : memberOrder.indexOf(oncallMemberId);
  const start = oncallIndex === -1 ? 0 : oncallIndex + 1;

  for (let offset = 0; offset < n; offset++) {
    const candidate = memberOrder[(start + offset) % n];
    if (candidate === oncallMemberId) continue;

    const why = disqualify(candidate, members, overrides, t, service.requiredSkill);
    if (!why) {
      return { memberId: candidate, reason: 'backup', skipped };
    }
    skipped.push({ memberId: candidate, why });
  }

  return null;
}

module.exports = { pickResponder };
