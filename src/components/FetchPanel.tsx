import { useState, useCallback, useRef } from 'react';
import { Download, AlertCircle, CheckCircle2, Loader2, Square, FileDown } from 'lucide-react';
import { parseRecords } from '../utils/parser';
import type { CopilotRecord } from '../types/copilot';

interface Props {
  onLoad: (text: string, name: string) => void;
}

interface FetchState {
  status: 'idle' | 'running' | 'done' | 'error';
  message: string;
  progress: number;
  total: number;
}

function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return Math.round(
    (new Date(to).getTime() - new Date(from).getTime()) / 86_400_000,
  ) + 1;
}

function defaultDateFrom(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 89);
  return d.toISOString().slice(0, 10);
}

function defaultDateTo(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1); // yesterday (API only has data up to yesterday)
  return d.toISOString().slice(0, 10);
}

export default function FetchPanel({ onLoad }: Props) {
  const [org, setOrg] = useState(import.meta.env.VITE_GITHUB_ORG ?? '');
  const [token, setToken] = useState(import.meta.env.VITE_GITHUB_TOKEN ?? '');
  const [dateFrom, setDateFrom] = useState(defaultDateFrom);
  const [dateTo, setDateTo] = useState(defaultDateTo);
  const [state, setState] = useState<FetchState>({
    status: 'idle', message: '', progress: 0, total: 0,
  });
  const abortRef = useRef<AbortController | null>(null);
  const lastJsonRef = useRef<string | null>(null);
  const [hasDownload, setHasDownload] = useState(false);

  const downloadJson = useCallback(() => {
    if (!lastJsonRef.current) return;
    const blob = new Blob([lastJsonRef.current], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `copilot-metrics-${org.trim() || 'export'}-${dateFrom}-to-${dateTo}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [org, dateFrom, dateTo]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const run = useCallback(async () => {
    if (!org.trim()) { setState({ status: 'error', message: 'Organisation name is required.', progress: 0, total: 0 }); return; }
    if (!token.trim()) { setState({ status: 'error', message: 'GitHub token is required.', progress: 0, total: 0 }); return; }

    const days = daysBetween(dateFrom, dateTo);
    if (days < 1 || days > 365) {
      setState({ status: 'error', message: 'Date range must be between 1 and 365 days.', progress: 0, total: 0 });
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;

    setState({ status: 'running', message: `Fetching ${days} days of data...`, progress: 0, total: days });

    const allRecords: CopilotRecord[] = [];
    let skipped = 0;

    for (let i = 0; i < days; i++) {
      if (signal.aborted) {
        const summary = `Stopped after ${i} of ${days} days. ${allRecords.length.toLocaleString()} records collected so far.`;
        setState({ status: 'error', message: summary, progress: i, total: days });
        if (allRecords.length > 0) onLoad(JSON.stringify(allRecords));
        return;
      }

      const day = addDays(dateFrom, i);
      setState((s) => ({ ...s, message: `Fetching day ${i + 1} of ${days}: ${day}`, progress: i }));

      try {
        // Step 1: get download links from GitHub API (via Vite proxy)
        const apiResp = await fetch(
          `/gh-api/orgs/${encodeURIComponent(org.trim())}/copilot/metrics/reports/users-1-day?day=${day}`,
          {
            signal,
            headers: {
              Authorization: `Bearer ${token.trim()}`,
              Accept: 'application/vnd.github+json',
              'X-GitHub-Api-Version': '2022-11-28',
            },
          },
        );

        if (apiResp.status === 204 || apiResp.status === 404) {
          skipped++;
          continue; // no data for this day
        }

        if (!apiResp.ok) {
          const body = await apiResp.text().catch(() => '');
          throw new Error(`GitHub API returned ${apiResp.status}${body ? ': ' + body : ''}`);
        }

        const { download_links } = (await apiResp.json()) as { download_links: string[] };

        // Step 2: download each signed file via local proxy (avoids CORS)
        for (const url of download_links ?? []) {
          const fileResp = await fetch(`/gh-download?url=${encodeURIComponent(url)}`, { signal });
          if (!fileResp.ok) throw new Error(`Download failed (${fileResp.status}) for signed URL`);
          const text = await fileResp.text();
          allRecords.push(...parseRecords(text));
        }
      } catch (err) {
        if (signal.aborted) {
          const summary = `Stopped after ${i} of ${days} days. ${allRecords.length.toLocaleString()} records collected so far.`;
          setState({ status: 'error', message: summary, progress: i, total: days });
          if (allRecords.length > 0) {
            const json = JSON.stringify(allRecords);
            lastJsonRef.current = json;
            setHasDownload(true);
            onLoad(json, `GitHub API (${org.trim()}) ${dateFrom}→${dateTo}`);
          }
          return;
        }
        const msg = err instanceof Error ? err.message : String(err);
        setState({ status: 'error', message: `Failed on ${day}: ${msg}`, progress: i, total: days });
        return;
      }
    }

    if (allRecords.length === 0) {
      setState({
        status: 'error',
        message: `No data returned. ${skipped} days had no records. Check that your token has "read:org" or "Organization Copilot metrics" permission and that the org name is correct.`,
        progress: days,
        total: days,
      });
      return;
    }

    const summary = `Loaded ${allRecords.length.toLocaleString()} records across ${days - skipped} days${skipped ? ` (${skipped} days had no data)` : ''}.`;
    setState({ status: 'done', message: summary, progress: days, total: days });

    // Store for download and pass to dashboard
    const json = JSON.stringify(allRecords);
    lastJsonRef.current = json;
    setHasDownload(true);
    onLoad(json, `GitHub API (${org.trim()}) ${dateFrom}→${dateTo}`);
  }, [org, token, dateFrom, dateTo, onLoad]);

  const isRunning = state.status === 'running';
  const pct = state.total > 0 ? Math.round((state.progress / state.total) * 100) : 0;

  return (
    <div className="fetch-panel">
      <div className="fetch-form">
        <div className="fetch-row">
          <label className="fetch-label">Organisation</label>
          <input
            className="fetch-input"
            placeholder="cqscloud"
            value={org}
            onChange={(e) => setOrg(e.target.value)}
            disabled={isRunning}
          />
        </div>

        <div className="fetch-row">
          <label className="fetch-label">
            GitHub Token
            <span className="fetch-hint">read:org scope required</span>
          </label>
          <input
            className="fetch-input fetch-input--token"
            type="password"
            placeholder="ghp_••••••••••••••••••••••••••••••••••••••"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            disabled={isRunning}
            autoComplete="off"
          />
          {import.meta.env.VITE_GITHUB_TOKEN && (
            <span className="fetch-env-badge">Pre-filled from .env</span>
          )}
        </div>

        <div className="fetch-row fetch-row--dates">
          <div>
            <label className="fetch-label">From</label>
            <input
              type="date"
              className="filter-date"
              value={dateFrom}
              max={dateTo}
              onChange={(e) => setDateFrom(e.target.value)}
              disabled={isRunning}
            />
          </div>
          <span className="filter-bar__sep" style={{ marginTop: 28 }}>→</span>
          <div>
            <label className="fetch-label">To</label>
            <input
              type="date"
              className="filter-date"
              value={dateTo}
              min={dateFrom}
              max={defaultDateTo()}
              onChange={(e) => setDateTo(e.target.value)}
              disabled={isRunning}
            />
          </div>
          <span className="fetch-day-count" style={{ marginTop: 28 }}>
            {daysBetween(dateFrom, dateTo)} days · {daysBetween(dateFrom, dateTo)} API calls
          </span>
        </div>

        <div className="fetch-btn-row">
          <button className="fetch-btn" onClick={run} disabled={isRunning}>
            {isRunning
              ? <><Loader2 size={15} className="spin" /> Fetching…</>
              : <><Download size={15} /> Fetch Data</>}
          </button>
          {isRunning && (
            <button className="fetch-btn fetch-btn--stop" onClick={stop}>
              <Square size={13} fill="currentColor" /> Stop
            </button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      {isRunning && (
        <div className="fetch-progress">
          <div className="fetch-progress__bar" style={{ width: `${pct}%` }} />
        </div>
      )}

      {/* Status message */}
      {state.status !== 'idle' && (
        <div className={`fetch-status fetch-status--${state.status}`}>
          {state.status === 'error' && <AlertCircle size={15} />}
          {state.status === 'done' && <CheckCircle2 size={15} />}
          {state.status === 'running' && <Loader2 size={15} className="spin" />}
          <span style={{ flex: 1 }}>{state.message}</span>
          {hasDownload && !isRunning && (
            <button className="fetch-dl-btn" onClick={downloadJson} title="Download fetched data as JSON">
              <FileDown size={14} /> Save JSON
            </button>
          )}
        </div>
      )}

      <div className="fetch-security-note">
        Your token is sent directly to <code>api.github.com</code> via a local Vite proxy — it never leaves your machine. Store it in <code>.env</code> (already git-ignored) to avoid re-typing.
      </div>
    </div>
  );
}
