import { CheckCircle2, XCircle, AlertCircle, MinusCircle } from 'lucide-react';
import type { SecurityReportData } from '../types/security';
import { computeToolCoverage, type ToolStatus } from '../utils/securityParser';

interface Props {
  data: SecurityReportData;
}

const STATUS_CONFIG: Record<ToolStatus, { icon: React.ReactNode; label: string; cls: string }> = {
  active:  { icon: <CheckCircle2 size={15} />, label: 'Active',         cls: 'pipeline-status--active' },
  passive: { icon: <AlertCircle  size={15} />, label: 'Passive / Alerts', cls: 'pipeline-status--passive' },
  none:    { icon: <XCircle      size={15} />, label: 'Not configured',  cls: 'pipeline-status--none' },
  unknown: { icon: <MinusCircle  size={15} />, label: 'Unknown',         cls: 'pipeline-status--unknown' },
};

export default function PipelineStatusGrid({ data }: Props) {
  const tools = computeToolCoverage(data);

  return (
    <div className="chart-card">
      <div className="chart-title">Security Pipeline Coverage</div>
      <div className="table-scroll">
        <table className="pipeline-table">
          <thead>
            <tr>
              <th>Tool</th>
              <th>Status</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {tools.map((t) => {
              const cfg = STATUS_CONFIG[t.status];
              return (
                <tr key={t.tool}>
                  <td style={{ fontWeight: 600 }}>{t.tool}</td>
                  <td>
                    <span className={`pipeline-status ${cfg.cls}`}>
                      {cfg.icon}
                      {cfg.label}
                    </span>
                  </td>
                  <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{t.note ?? '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
