import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import type { LanguageStat } from '../utils/parser';

const COLORS = [
  '#58a6ff', '#3fb950', '#ffa657', '#d2a8ff', '#f78166',
  '#79c0ff', '#56d364', '#ffb86c', '#bd93f9', '#ff5555',
];

interface Props {
  data: LanguageStat[];
}

export default function LanguageBreakdown({ data }: Props) {
  return (
    <div className="chart-card">
      <h2 className="chart-title">Top Languages (LOC Added)</h2>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart
          layout="vertical"
          data={data}
          margin={{ top: 8, right: 24, left: 40, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#30363d" horizontal={false} />
          <XAxis type="number" tick={{ fill: '#8b949e', fontSize: 12 }} />
          <YAxis dataKey="language" type="category" tick={{ fill: '#8b949e', fontSize: 12 }} width={80} />
          <Tooltip
            contentStyle={{ background: '#161b22', border: '1px solid #30363d', borderRadius: 8 }}
            labelStyle={{ color: '#e6edf3' }}
            itemStyle={{ color: '#8b949e' }}
          />
          <Bar dataKey="locAdded" name="LOC Added" radius={[0, 4, 4, 0]}>
            {data.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
