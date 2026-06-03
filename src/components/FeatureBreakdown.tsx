import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import type { FeatureStat } from '../utils/parser';

const FEATURE_LABELS: Record<string, string> = {
  chat_panel_agent_mode: 'Agent Chat',
  agent_edit: 'Agent Edit',
  code_completion: 'Code Completion',
  inline_chat: 'Inline Chat',
};

const COLORS = ['#58a6ff', '#3fb950', '#ffa657', '#d2a8ff', '#f78166'];

interface Props {
  data: FeatureStat[];
}

export default function FeatureBreakdown({ data }: Props) {
  const labelled = data.map((d) => ({
    ...d,
    name: FEATURE_LABELS[d.feature] ?? d.feature,
  }));

  return (
    <div className="chart-card">
      <h2 className="chart-title">Feature Usage</h2>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={labelled} margin={{ top: 8, right: 24, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#30363d" />
          <XAxis dataKey="name" tick={{ fill: '#8b949e', fontSize: 12 }} />
          <YAxis tick={{ fill: '#8b949e', fontSize: 12 }} />
          <Tooltip
            contentStyle={{ background: '#161b22', border: '1px solid #30363d', borderRadius: 8 }}
            labelStyle={{ color: '#e6edf3' }}
            itemStyle={{ color: '#8b949e' }}
          />
          <Legend wrapperStyle={{ color: '#8b949e', fontSize: 13 }} />
          <Bar dataKey="interactions" name="Interactions" radius={[4, 4, 0, 0]}>
            {labelled.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Bar>
          <Bar dataKey="codeGenerations" name="Code Generations" fill="#3fb950" radius={[4, 4, 0, 0]} />
          <Bar dataKey="locAdded" name="LOC Added" fill="#ffa657" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
