// Ids of every service that directly or transitively depends on serviceId,
// nearest first. Never includes serviceId itself, even inside a cycle.
function affectedServices(serviceId, services) {
  const seen = new Set([serviceId]);
  const queue = [serviceId];

  // `queue` grows while it is being iterated; `seen` stops cycles.
  for (const current of queue) {
    for (const service of services || []) {
      if (seen.has(service.id) || !(service.dependsOn || []).includes(current)) continue;
      seen.add(service.id);
      queue.push(service.id);
    }
  }

  return queue.slice(1);
}

module.exports = { affectedServices };
