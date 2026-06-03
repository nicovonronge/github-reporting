import { Users, MessageSquare, Code2, TrendingUp, Calendar, CheckSquare } from 'lucide-react';
import type { OverviewStats } from '../utils/parser';

interface Props {
  stats: OverviewStats;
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

export default function OverviewCards({ stats }: Props) {
  const acceptStr = `${stats.avgAcceptanceRate.toFixed(1)}%`;

  return (
    <div className="cards-grid">
      <Card
        title="Total Interactions"
        value={stats.totalInteractions.toLocaleString()}
        sub="User-initiated chat/agent turns"
        icon={<MessageSquare size={24} />}
        accent="#58a6ff"
      />
      <Card
        title="LOC Added (AI-assisted)"
        value={stats.totalLocAdded.toLocaleString()}
        sub={`${stats.totalLocSuggested.toLocaleString()} suggested`}
        icon={<Code2 size={24} />}
        accent="#3fb950"
      />
      <Card
        title="Avg Acceptance Rate"
        value={acceptStr}
        sub="Accepted / generated code events"
        icon={<CheckSquare size={24} />}
        accent="#f78166"
      />
      <Card
        title="Active Users"
        value={stats.activeUsers}
        sub="Unique users in report"
        icon={<Users size={24} />}
        accent="#d2a8ff"
      />
      <Card
        title="Active Days"
        value={stats.activeDays}
        sub={`${stats.reportStart} → ${stats.reportEnd}`}
        icon={<Calendar size={24} />}
        accent="#ffa657"
      />
      <Card
        title="Avg Interactions / Day"
        value={stats.activeDays > 0 ? (stats.totalInteractions / stats.activeDays).toFixed(1) : '—'}
        sub="Across all users"
        icon={<TrendingUp size={24} />}
        accent="#79c0ff"
      />
    </div>
  );
}
