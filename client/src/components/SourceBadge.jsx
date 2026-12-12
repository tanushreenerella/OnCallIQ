export default function SourceBadge({ source }) {
  return <span className={`badge badge-${source}`}>{source}</span>;
}
