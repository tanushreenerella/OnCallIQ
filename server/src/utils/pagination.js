const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 50;

function positiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function pagination(query) {
  const page = positiveInteger(query.page, 1);
  const limit = Math.min(positiveInteger(query.limit, DEFAULT_LIMIT), MAX_LIMIT);
  return { skip: (page - 1) * limit, limit };
}

module.exports = pagination;
