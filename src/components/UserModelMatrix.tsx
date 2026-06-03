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
import type { UserModelStat } from '../utils/parser';

const MODEL_COLORS: Record<string, string> = {
  'claude-4.6-sonnet': '#d2a8ff',
  'claude-3.5-sonnet': '#a371f7',
  'gpt-4o': '#58a6ff',
  'gpt-4': '#3fb950',
  'o1': '#ffa657',
  'o3-mini': '#f78166',
};

const FALLBACK_COLORS = ['#58a6ff', '#3fb950', '#ffa657', '#d2a8ff', '#f78166', '#79c0ff', '#56d364'];

function colorFor(model: string, idx: number) {
  return MODEL_COLORS[model] ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
}

interface Props {
  rows: UserModelStat[];
  allModels: string[];
}

export default function UserModelMatrix({ rows, allModels }: Props) {
  // Build flat data for stacked bar chart: one entry per user
  const chartData = rows.map((r) => {
    const entry: Record<string, string | number> = { user: r.user_login };
    for (const m of allModels) {
      entry[m] = r.models[m]?.codeGenerations ?? 0;
    }
    return entry;
  });

  return (
    <div className="chart-card">
      <h2 className="chart-title">User → AI Model Usage (Code Generations)</h2>

      {/* Stacked bar chart */}
      <ResponsiveContainer width="100%" height={Math.max(250, rows.length * 36 + 60)}>
        <BarChart
          layout="vertical"
          data={chartData}
          margin={{ top: 8, right: 24, left: 10, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#30363d" horizontal={false} />
          <XAxis type="number" tick={{ fill: '#8b949e', fontSize: 12 }} />
          <YAxis dataKey="user" type="category" tick={{ fill: '#8b949e', fontSize: 12 }} width={100} />
          <Tooltip
            contentStyle={{ background: '#161b22', border: '1px solid #30363d', borderRadius: 8 }}
            labelStyle={{ color: '#e6edf3' }}
            itemStyle={{ color: '#8b949e' }}
            formatter={(v: number, name: string) => [v.toLocaleString(), name]}
          />
          <Legend wrapperStyle={{ color: '#8b949e', fontSize: 12 }} />
          {allModels.map((m, i) => (
            <Bar key={m} dataKey={m} stackId="a" fill={colorFor(m, i)} radius={i === allModels.length - 1 ? [0, 4, 4, 0] : undefined} />
          ))}
        </BarChart>
      </ResponsiveContainer>

      {/* Detail table */}
      <div className="table-scroll" style={{ marginTop: 24 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>User</th>
              {allModels.map((m) => (
                <th key={m} style={{ whiteSpace: 'nowrap' }}>{m}</th>
              ))}
              <th>Total Gen</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.user_login}>
                <td><span className="user-login">@{r.user_login}</span></td>
                {allModels.map((m) => {
                  const v = r.models[m];
                  return (
                    <td key={m}>
                      {v ? (
                        <span style={{ color: colorFor(m, allModels.indexOf(m)) }}>
                          {v.codeGenerations.toLocaleString()}
                        </span>
                      ) : (
                        <span style={{ color: '#30363d' }}>—</span>
                      )}
                    </td>
                  );
                })}
                <td style={{ fontWeight: 600 }}>{r.total.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
