import { useState, useCallback, useMemo } from 'react';
import { FileJson, CalendarRange, Printer, PlusCircle, Database, FileDown, Shield } from 'lucide-react';
import UploadPage from './components/UploadPage';
import SecurityFetchPanel from './components/SecurityFetchPanel';
import SecurityReport from './components/SecurityReport';
import type { SecurityReportData } from './types/security';
import OverviewCards from './components/OverviewCards';
import ActivityChart from './components/ActivityChart';
import FeatureBreakdown from './components/FeatureBreakdown';
import LanguageBreakdown from './components/LanguageBreakdown';
import ModelUsage from './components/ModelUsage';
import UserLeaderboard from './components/UserLeaderboard';
import UserModelMatrix from './components/UserModelMatrix';
import IdeVersionsTable from './components/IdeVersionsTable';
import TokenUsageTab from './components/TokenUsageTab';
import {
  parseRecords,
  computeOverview,
  computeDailyActivity,
  computeFeatureStats,
  computeLanguageStats,
  computeModelStats,
  computeUserStats,
  computeIdeVersions,
  computeUserModelStats,
  computeTokenStats,
} from './utils/parser';
import type { CopilotRecord } from './types/copilot';

interface DataSource {
  id: string;
  name: string;
  records: CopilotRecord[];
}

type Tab = 'overview' | 'activity' | 'features' | 'users' | 'versions' | 'tokens';
type AppMode = 'copilot' | 'security';

function App() {
  const [mode, setMode] = useState<AppMode>('copilot');
  const [securityData, setSecurityData] = useState<SecurityReportData | null>(null);
  const [sources, setSources] = useState<DataSource[]>([]);
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [printMode, setPrintMode] = useState(false);

  const handlePrint = useCallback(() => {
    setPrintMode(true);
    requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
      setTimeout(() => {
        window.print();
        setPrintMode(false);
      }, 600);
    });
  }, []);

  const onLoad = useCallback((text: string, name: string) => {
    try {
      const records = parseRecords(text);
      if (records.length === 0) { setError('No records found in this source.'); return; }
      const days = records.map((r) => r.day).sort();
      setSources((prev) => {
        const existingIdx = prev.findIndex((s) => s.name === name);
        const newSource: DataSource = { id: crypto.randomUUID(), name, records };
        return existingIdx >= 0
          ? prev.map((s, i) => i === existingIdx ? newSource : s)
          : [...prev, newSource];
      });
      // Expand the selected date range to include new data
      setDateFrom((prev) => !prev || days[0] < prev ? days[0] : prev);
      setDateTo((prev) => !prev || days[days.length - 1] > prev ? days[days.length - 1] : prev);
      setError('');
      setShowAddPanel(false);
    } catch {
      setError('Failed to parse. Ensure it is a valid Copilot metrics JSON export.');
    }
  }, []);

  const downloadSource = useCallback((id: string) => {
    const source = sources.find((s) => s.id === id);
    if (!source) return;
    const blob = new Blob([JSON.stringify(source.records)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${source.name.replace(/[^a-z0-9()→. -]/gi, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [sources]);

  const removeSource = useCallback((id: string) => {
    setSources((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (next.length === 0) {
        setDateFrom('');
        setDateTo('');
      } else {
        const days = next.flatMap((s) => s.records.map((r) => r.day)).sort();
        setDateFrom(days[0]);
        setDateTo(days[days.length - 1]);
      }
      return next;
    });
  }, []);

  // Deduplicate records across all sources by day + user_id
  const { allRecords, minDay, maxDay } = useMemo(() => {
    const seen = new Set<string>();
    let min = '', max = '';
    const records = sources.flatMap((s) => s.records).filter((r) => {
      const key = `${r.day}|${r.user_id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      if (!min || r.day < min) min = r.day;
      if (!max || r.day > max) max = r.day;
      return true;
    });
    return { allRecords: records, minDay: min, maxDay: max };
  }, [sources]);

  const filtered = useMemo(
    () => allRecords.filter((r) => r.day >= dateFrom && r.day <= dateTo),
    [allRecords, dateFrom, dateTo],
  );

  const stats = useMemo(() => {
    if (!filtered.length) return null;
    return {
      overview: computeOverview(filtered),
      daily: computeDailyActivity(filtered),
      features: computeFeatureStats(filtered),
      languages: computeLanguageStats(filtered),
      models: computeModelStats(filtered),
      users: computeUserStats(filtered),
      ideVersions: computeIdeVersions(filtered),
      userModels: computeUserModelStats(filtered),
      tokens: computeTokenStats(filtered),
    };
  }, [filtered]);

  if (mode === 'security') {
    return (
      <div className="app">
        <header className="topbar">
          <div className="topbar__brand"><FileJson size={22} /><span>Copilot Analytics</span></div>
          <div className="mode-toggle">
            <button className="mode-btn" onClick={() => setMode('copilot')}>
              <FileJson size={14} /> Copilot
            </button>
            <button className="mode-btn mode-btn--active">
              <Shield size={14} /> Security
            </button>
          </div>
        </header>
        {securityData
          ? <SecurityReport data={securityData} onReset={() => setSecurityData(null)} />
          : <SecurityFetchPanel onLoad={(d) => setSecurityData(d)} />}
      </div>
    );
  }

  if (sources.length === 0) {
    return (
      <div className="app">
        <header className="topbar">
          <div className="topbar__brand"><FileJson size={22} /><span>Copilot Analytics</span></div>
          <div className="mode-toggle">
            <button className="mode-btn mode-btn--active"><FileJson size={14} /> Copilot</button>
            <button className="mode-btn" onClick={() => setMode('security')}><Shield size={14} /> Security</button>
          </div>
        </header>
        <UploadPage onLoad={onLoad} />
      </div>
    );
  }

  const TABS: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'activity', label: 'Activity' },
    { id: 'features', label: 'Features & Languages' },
    { id: 'users', label: 'Users' },
    { id: 'versions', label: 'IDE Versions' },
    { id: 'tokens', label: 'Token Usage' },
  ];

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__brand">
          <FileJson size={22} />
          <span>Copilot Analytics</span>
        </div>
        <div className="mode-toggle">
          <button className="mode-btn mode-btn--active"><FileJson size={14} /> Copilot</button>
          <button className="mode-btn" onClick={() => setMode('security')}><Shield size={14} /> Security</button>
        </div>
        <div className="topbar__meta">
          <Database size={13} />
          {sources.length} source{sources.length !== 1 ? 's' : ''}
          &nbsp;·&nbsp;
          {allRecords.length.toLocaleString()} records
        </div>
        <button className="topbar__reset" onClick={() => setShowAddPanel(true)}>
          <PlusCircle size={14} /> Add data
        </button>
        <button
          className="topbar__reset"
          title="Opens print dialog — choose 'Save as PDF'"
          onClick={handlePrint}
        >
          <Printer size={14} /> Export PDF
        </button>
      </header>

      {/* Date range filter bar */}
      <div className="filter-bar">
        <CalendarRange size={15} style={{ color: 'var(--text-muted)' }} />
        <span className="filter-bar__label">Date range:</span>
        <input
          type="date"
          className="filter-date"
          value={dateFrom}
          min={minDay}
          max={dateTo}
          onChange={(e) => setDateFrom(e.target.value)}
        />
        <span className="filter-bar__sep">→</span>
        <input
          type="date"
          className="filter-date"
          value={dateTo}
          min={dateFrom}
          max={maxDay}
          onChange={(e) => setDateTo(e.target.value)}
        />
        <button
          className="filter-reset"
          onClick={() => { setDateFrom(minDay); setDateTo(maxDay); }}
        >
          Reset
        </button>
        <span className="filter-bar__count">{filtered.length.toLocaleString()} records in range</span>
      </div>

      {/* Sources strip */}
      <div className="sources-strip">
        {sources.map((s) => (
          <span key={s.id} className="source-badge">
            <span className="source-badge__name" title={s.name}>{s.name}</span>
            <span className="source-badge__count">{s.records.length.toLocaleString()}</span>
            <button
              className="source-badge__action"
              title="Download this source as JSON"
              onClick={() => downloadSource(s.id)}
            ><FileDown size={12} /></button>
            <button
              className="source-badge__remove"
              title="Remove this source"
              onClick={() => removeSource(s.id)}
            >×</button>
          </span>
        ))}
      </div>

      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`tab ${activeTab === t.id ? 'tab--active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {error && <div className="error-banner">{error}</div>}

      {!stats ? (
        <p style={{ padding: 24, color: 'var(--text-muted)' }}>No records match the selected date range.</p>
      ) : (
        <main className="content">
          <div className={`tab-panel ${activeTab === 'overview' || printMode ? 'tab-panel--active' : ''}`} data-label="Overview">
            <OverviewCards stats={stats.overview} />
            <ActivityChart data={stats.daily} />
          </div>

          <div className={`tab-panel ${activeTab === 'activity' || printMode ? 'tab-panel--active' : ''}`} data-label="Activity">
            <ActivityChart data={stats.daily} />
          </div>

          <div className={`tab-panel ${activeTab === 'features' || printMode ? 'tab-panel--active' : ''}`} data-label="Features & Languages">
            <div className="two-col">
              <FeatureBreakdown data={stats.features} />
              <LanguageBreakdown data={stats.languages} />
              {stats.models.length > 0 && <ModelUsage data={stats.models} />}
            </div>
          </div>

          <div className={`tab-panel ${activeTab === 'users' || printMode ? 'tab-panel--active' : ''}`} data-label="Users">
            <UserLeaderboard data={stats.users} />
            {stats.userModels.rows.length > 0 && (
              <UserModelMatrix
                rows={stats.userModels.rows}
                allModels={stats.userModels.allModels}
              />
            )}
          </div>

          <div className={`tab-panel ${activeTab === 'versions' || printMode ? 'tab-panel--active' : ''}`} data-label="IDE Versions">
            <IdeVersionsTable data={stats.ideVersions} />
          </div>

          <div className={`tab-panel ${activeTab === 'tokens' || printMode ? 'tab-panel--active' : ''}`} data-label="Token Usage">
            <TokenUsageTab data={stats.tokens} />
          </div>
        </main>
      )}

      {/* Add data modal */}
      {showAddPanel && (
        <div className="modal-overlay" onClick={() => setShowAddPanel(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <UploadPage onLoad={onLoad} compact onCancel={() => setShowAddPanel(false)} />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
