import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import type { ModelStat } from '../utils/parser';

const COLORS = ['#58a6ff', '#3fb950', '#ffa657', '#d2a8ff', '#f78166', '#79c0ff'];

interface Props {
  data: ModelStat[];
}

export default function ModelUsage({ data }: Props) {
  return (
    <div className="chart-card">
      <h2 className="chart-title">AI Model Usage</h2>
      <ResponsiveContainer width="100%" height={280}>
        <PieChart>
          <Pie
            data={data}
            dataKey="codeGenerations"
            nameKey="model"
            cx="50%"
            cy="50%"
            outerRadius={100}
            label={({ name, percent }) =>
              `${name} (${(percent * 100).toFixed(0)}%)`
            }
            labelLine={{ stroke: '#8b949e' }}
          >
            {data.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{ background: '#161b22', border: '1px solid #30363d', borderRadius: 8 }}
            itemStyle={{ color: '#8b949e' }}
            formatter={(v: number) => [v.toLocaleString(), 'Code Generations']}
          />
          <Legend
            wrapperStyle={{ color: '#8b949e', fontSize: 13 }}
            formatter={(value) => value}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
