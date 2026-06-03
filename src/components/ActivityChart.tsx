import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { format, parseISO } from 'date-fns';
import type { DailyActivity } from '../utils/parser';

interface Props {
  data: DailyActivity[];
}

export default function ActivityChart({ data }: Props) {
  const formatted = data.map((d) => ({
    ...d,
    label: format(parseISO(d.day), 'MMM d'),
  }));

  return (
    <div className="chart-card">
      <h2 className="chart-title">Activity Over Time</h2>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={formatted} margin={{ top: 8, right: 24, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#30363d" />
          <XAxis dataKey="label" tick={{ fill: '#8b949e', fontSize: 12 }} />
          <YAxis tick={{ fill: '#8b949e', fontSize: 12 }} />
          <Tooltip
            contentStyle={{ background: '#161b22', border: '1px solid #30363d', borderRadius: 8 }}
            labelStyle={{ color: '#e6edf3' }}
            itemStyle={{ color: '#8b949e' }}
          />
          <Legend wrapperStyle={{ color: '#8b949e', fontSize: 13 }} />
          <Line
            type="monotone"
            dataKey="interactions"
            name="Interactions"
            stroke="#58a6ff"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 5 }}
          />
          <Line
            type="monotone"
            dataKey="codeGenerations"
            name="Code Generations"
            stroke="#3fb950"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 5 }}
          />
          <Line
            type="monotone"
            dataKey="locAdded"
            name="LOC Added"
            stroke="#ffa657"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
