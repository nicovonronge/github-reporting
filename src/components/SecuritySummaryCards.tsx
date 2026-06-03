import { AlertTriangle, AlertCircle, Info, ShieldAlert, Clock, Wrench, Key } from 'lucide-react';
import type { SecurityReportData } from '../types/security';
import {
  computeDependabotSeverity,
  computeFixAvailability,
  daysOpen,
} from '../utils/securityParser';

interface Props {
  data: SecurityReportData;
}

interface CardProps {
  title: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  accent: string;
}

function Card({ title, value, sub, icon, accent }: CardProps) {
  return (
    <div className="stat-card" style={{ borderTopColor: accent }}>
      <div className="stat-card__icon" style={{ color: accent }}>{icon}</div>
      <div className="stat-card__body">
        <div className="stat-card__value">{value}</div>
        <div className="stat-card__title">{title}</div>
        {sub && <div className="stat-card__sub">{sub}</div>}
      </div>
    </div>
  );
}

export default function SecuritySummaryCards({ data }: Props) {
  const { dependabotAlerts, codeScanningAlerts, secretScanningAlerts, secretScanningEnabled } = data;
  const sev = computeDependabotSeverity(dependabotAlerts);
  const fix = computeFixAvailability(dependabotAlerts);
  const oldest = dependabotAlerts.length > 0
    ? Math.max(...dependabotAlerts.map((a) => daysOpen(a.created_at)))
    : 0;
  const openSecrets = secretScanningAlerts.filter((a) => a.state === 'open').length;

  return (
    <div className="cards-grid">
      <Card
        title="Critical Vulnerabilities"
        value={sev.critical}
        sub="Dependabot — open"
        icon={<ShieldAlert size={24} />}
        accent="#ff6e6e"
      />
      <Card
        title="High Vulnerabilities"
        value={sev.high}
        sub="Dependabot — open"
        icon={<AlertTriangle size={24} />}
        accent="#ffa657"
      />
      <Card
        title="Medium / Low"
        value={`${sev.medium} / ${sev.low}`}
        sub="Dependabot — open"
        icon={<AlertCircle size={24} />}
        accent="#d2a8ff"
      />
      <Card
        title="Code Scanning Findings"
        value={codeScanningAlerts.length}
        sub={data.codeScanningEnabled ? 'open alerts' : 'scanning not enabled ⚠'}
        icon={<Info size={24} />}
        accent={data.codeScanningEnabled ? '#58a6ff' : '#f78166'}
      />
      <Card
        title="Oldest Alert"
        value={`${oldest}d`}
        sub={oldest > 365 ? 'open >1 year ⚠' : oldest > 180 ? 'open >6 months' : 'days since created'}
        icon={<Clock size={24} />}
        accent={oldest > 365 ? '#ff6e6e' : oldest > 90 ? '#ffa657' : '#58a6ff'}
      />
      <Card
        title="Fix Available"
        value={dependabotAlerts.length > 0 ? `${Math.round((fix.fixable / dependabotAlerts.length) * 100)}%` : '—'}
        sub={`${fix.fixable} patchable · ${fix.noFix} no fix yet`}
        icon={<Wrench size={24} />}
        accent="#3fb950"
      />
      <Card
        title="Secret Scanning"
        value={secretScanningEnabled ? openSecrets : 'N/A'}
        sub={secretScanningEnabled ? (openSecrets > 0 ? 'open secrets ⚠' : 'enabled — clean') : 'not enabled ⚠'}
        icon={<Key size={24} />}
        accent={!secretScanningEnabled ? '#f78166' : openSecrets > 0 ? '#ff6e6e' : '#3fb950'}
      />
    </div>
  );
}
