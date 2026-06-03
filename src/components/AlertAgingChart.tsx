import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import type { DependabotAlert } from '../types/security';
import { computeAlertAging } from '../utils/securityParser';

interface Props {
  alerts: DependabotAlert[];
}

export default function AlertAgingChart({ alerts }: Props) {
  const data = computeAlertAging(alerts);
  const hasData = data.some((d) => d.critical + d.high + d.medium + d.low > 0);

  if (!hasData) {
    return (
      <div className="chart-card">
        <div className="chart-title">Alert Age Distribution</div>
        <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No open Dependabot alerts.</p>
      </div>
    );
  }

  return (
    <div className="chart-card">
      <div className="chart-title">Alert Age Distribution (Dependabot)</div>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 4, right: 16, left: -16, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis dataKey="bucket" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} />
          <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 12 }} allowDecimals={false} />
          <Tooltip
            contentStyle={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8 }}
            labelStyle={{ color: 'var(--text)' }}
            itemStyle={{ color: 'var(--text-muted)' }}
          />
          <Legend wrapperStyle={{ fontSize: 12, color: 'var(--text-muted)' }} />
          <Bar dataKey="critical" name="Critical" stackId="a" fill="#ff6e6e" radius={[0,0,0,0]} />
          <Bar dataKey="high"     name="High"     stackId="a" fill="#ffa657" />
          <Bar dataKey="medium"   name="Medium"   stackId="a" fill="#d2a8ff" />
          <Bar dataKey="low"      name="Low"      stackId="a" fill="#8b949e" radius={[4,4,0,0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
