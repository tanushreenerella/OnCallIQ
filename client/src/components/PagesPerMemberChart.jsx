import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import './PagesPerMemberChart.css';

export default function PagesPerMemberChart({ pagesPerMember, membersById, valueLabel = 'pages' }) {
  const data = Object.entries(pagesPerMember || {}).map(([memberId, value]) => ({
    name: membersById[memberId] || memberId,
    value,
  }));

  if (data.length === 0) {
    return <p className="pages-per-member-empty">No one was paged.</p>;
  }

  return (
    <div className="pages-per-member-chart">
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={{ stroke: 'var(--border)' }} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: 'var(--accent-bg)' }}
            contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 13 }}
          />
          <Bar dataKey="value" name={valueLabel} fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={24} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
