export default function Loading({ label = 'Loading' }) {
  return <div className="loading" role="status" aria-label={label}><span className="skeleton-line skeleton-line-wide" /><span className="skeleton-line" /><span className="skeleton-line skeleton-line-short" /></div>;
}
