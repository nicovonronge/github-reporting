import { useState, useCallback } from 'react';
import { Shield, RefreshCw, Printer, Copy, Check, ExternalLink } from 'lucide-react';
import type { SecurityReportData } from '../types/security';
import SecuritySummaryCards from './SecuritySummaryCards';
import AlertAgingChart from './AlertAgingChart';
import PipelineStatusGrid from './PipelineStatusGrid';
import DependabotAlertsTable from './DependabotAlertsTable';
import CodeScanningAlertsTable from './CodeScanningAlertsTable';
import { computeRuntimeVsDev, generateFormOutput, daysOpen } from '../utils/securityParser';

interface Props {
  data: SecurityReportData;
  onReset: () => void;
}

type SecTab = 'summary' | 'dependabot' | 'codeScanning' | 'secrets' | 'pipeline' | 'formOutput';

const TABS: { id: SecTab; label: string }[] = [
  { id: 'summary',     label: 'Summary' },
  { id: 'dependabot',  label: 'Dependabot' },
  { id: 'codeScanning',label: 'Code Scanning' },
  { id: 'secrets',     label: 'Secrets' },
  { id: 'pipeline',    label: 'Pipeline' },
  { id: 'formOutput',  label: 'Form Output' },
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('en-ZA', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function SecurityReport({ data, onReset }: Props) {
  const [activeTab, setActiveTab] = useState<SecTab>('summary');
  const [copied, setCopied] = useState(false);

  const formText = generateFormOutput(data);

  const copyFormOutput = useCallback(() => {
    navigator.clipboard.writeText(formText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [formText]);

  const scope = computeRuntimeVsDev(data.dependabotAlerts);
  const oldest = data.dependabotAlerts.length > 0
    ? Math.max(...data.dependabotAlerts.map((a) => daysOpen(a.created_at)))
    : 0;

  const ghRepoUrl = `https://github.com/${data.repo.owner}/${data.repo.repo}`;

  return (
    <div className="sec-report">
      {/* Header */}
      <div className="sec-report__header">
        <Shield size={20} style={{ color: 'var(--accent)', flexShrink: 0 }} />
        <div>
          <div className="sec-report__repo">
            <a href={ghRepoUrl} target="_blank" rel="noreferrer" className="sec-link">
              {data.repo.label} <ExternalLink size={12} style={{ opacity: 0.6 }} />
            </a>
          </div>
          <div className="sec-report__meta">
            {data.repo.owner}/{data.repo.repo} · Fetched {formatDate(data.fetchedAt)}
          </div>
        </div>
        <div className="sec-report__stats">
          <span className="sec-stat-pill sec-stat-pill--runtime">{scope.runtime} runtime</span>
          <span className="sec-stat-pill sec-stat-pill--dev">{scope.development} dev</span>
          {oldest > 0 && <span className="sec-stat-pill sec-stat-pill--age">oldest: {oldest}d</span>}
        </div>
        <div className="sec-report__actions">
          <button className="topbar__reset" onClick={() => window.print()}>
            <Printer size={14} /> Export PDF
          </button>
          <button className="topbar__reset" onClick={onReset}>
            <RefreshCw size={14} /> Change repo
          </button>
        </div>
      </div>

      {/* Tabs */}
      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`tab ${activeTab === t.id ? 'tab--active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
            {t.id === 'dependabot'   && data.dependabotAlerts.length   > 0 && <span className="tab-count">{data.dependabotAlerts.length}</span>}
            {t.id === 'codeScanning' && data.codeScanningAlerts.length > 0 && <span className="tab-count">{data.codeScanningAlerts.length}</span>}
            {t.id === 'secrets'      && data.secretScanningAlerts.filter((a) => a.state === 'open').length > 0 && (
              <span className="tab-count tab-count--warn">{data.secretScanningAlerts.filter((a) => a.state === 'open').length}</span>
            )}
          </button>
        ))}
      </nav>

      {/* Tab panels */}
      <main className="content">

        {/* ── Summary ── */}
        <div className={`tab-panel ${activeTab === 'summary' ? 'tab-panel--active' : ''}`} data-label="Security Summary">
          <SecuritySummaryCards data={data} />
          <div className="two-col">
            <AlertAgingChart alerts={data.dependabotAlerts} />
            <PipelineStatusGrid data={data} />
          </div>
        </div>

        {/* ── Dependabot ── */}
        <div className={`tab-panel ${activeTab === 'dependabot' ? 'tab-panel--active' : ''}`} data-label="Dependabot Alerts">
          {data.dependabotEnabled ? (
            <DependabotAlertsTable alerts={data.dependabotAlerts} />
          ) : (
            <div className="chart-card">
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                Dependabot is not enabled for this repository, or the token lacks access.
              </p>
            </div>
          )}
        </div>

        {/* ── Code Scanning ── */}
        <div className={`tab-panel ${activeTab === 'codeScanning' ? 'tab-panel--active' : ''}`} data-label="Code Scanning">
          <CodeScanningAlertsTable
            alerts={data.codeScanningAlerts}
            codeScanningEnabled={data.codeScanningEnabled}
          />
        </div>

        {/* ── Secrets ── */}
        <div className={`tab-panel ${activeTab === 'secrets' ? 'tab-panel--active' : ''}`} data-label="Secret Scanning">
          <div className="chart-card">
            <div className="chart-title">Secret Scanning</div>
            {!data.secretScanningEnabled ? (
              <div className="sec-gap-banner">
                Secret scanning is not enabled on this repository.
                Enable it under <strong>Settings → Security → Secret scanning</strong>.
              </div>
            ) : data.secretScanningAlerts.length === 0 ? (
              <p style={{ color: 'var(--green)', fontSize: 13 }}>✓ Secret scanning is enabled — no alerts.</p>
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Secret Type</th>
                      <th>State</th>
                      <th>Detected</th>
                      <th>Days Open</th>
                      <th>Link</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.secretScanningAlerts.map((a) => (
                      <tr key={a.number}>
                        <td style={{ color: 'var(--text-muted)' }}>{a.number}</td>
                        <td>{a.secret_type_display_name || a.secret_type}</td>
                        <td>
                          <span className={`sev-badge ${a.state === 'open' ? 'sev-badge--high' : 'sev-badge--low'}`}>
                            {a.state}
                          </span>
                        </td>
                        <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                          {new Date(a.created_at).toLocaleDateString('en-ZA')}
                        </td>
                        <td style={{ color: a.state === 'open' ? '#ff6e6e' : 'var(--text-muted)' }}>
                          {a.state === 'open' ? daysOpen(a.created_at) : '—'}
                        </td>
                        <td>
                          <a href={a.html_url} target="_blank" rel="noreferrer" className="sec-link">
                            View <ExternalLink size={11} style={{ opacity: 0.5 }} />
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* ── Pipeline ── */}
        <div className={`tab-panel ${activeTab === 'pipeline' ? 'tab-panel--active' : ''}`} data-label="Pipeline Coverage">
          <PipelineStatusGrid data={data} />
        </div>

        {/* ── Form Output ── */}
        <div className={`tab-panel ${activeTab === 'formOutput' ? 'tab-panel--active' : ''}`} data-label="Form Output">
          <div className="chart-card">
            <div className="table-header">
              <span className="chart-title" style={{ marginBottom: 0 }}>
                Assessment Form Output — Sections 2–5
              </span>
              <button className="topbar__reset" onClick={copyFormOutput}>
                {copied ? <Check size={14} style={{ color: 'var(--green)' }} /> : <Copy size={14} />}
                {copied ? 'Copied!' : 'Copy all'}
              </button>
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12, lineHeight: 1.6 }}>
              Pre-filled answers for the Adapt IT VBU Vulnerability Risk Assessment Form.
              Items marked <strong>⚠ USER TO CONFIRM</strong> require manual input before submission.
            </p>
            <textarea
              className="form-output"
              readOnly
              value={formText}
              onClick={(e) => (e.target as HTMLTextAreaElement).select()}
            />
          </div>
        </div>

      </main>
    </div>
  );
}
