function sumPages(summary) {
  return Object.values(summary.pagesPerMember || {}).reduce((sum, n) => sum + n, 0);
}

export function buildVerdict(a, b, labelA, labelB) {
  const clauses = [];

  const ackedDelta = b.acked - a.acked;
  if (ackedDelta !== 0) {
    clauses.push(`${Math.abs(ackedDelta)} ${ackedDelta > 0 ? 'more' : 'fewer'} acknowledged`);
  }

  if (a.mttaMin != null && b.mttaMin != null) {
    const mttaDelta = Math.round(b.mttaMin - a.mttaMin);
    if (mttaDelta !== 0) {
      clauses.push(`MTTA ${Math.abs(mttaDelta)} min ${mttaDelta > 0 ? 'slower' : 'faster'}`);
    }
  }

  const pagesDelta = sumPages(b) - sumPages(a);
  if (pagesDelta !== 0) {
    const noun = Math.abs(pagesDelta) === 1 ? 'page' : 'pages';
    clauses.push(`${Math.abs(pagesDelta)} ${pagesDelta > 0 ? 'more' : 'fewer'} total ${noun}`);
  }

  if (clauses.length === 0) {
    return `${labelB} performs the same as ${labelA}.`;
  }

  return `${labelB}: ${clauses.join(', ')}.`;
}
