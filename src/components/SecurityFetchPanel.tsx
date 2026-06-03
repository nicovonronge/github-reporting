import { useState, useCallback, useMemo, useRef } from 'react';
import { Shield, Loader2, CheckCircle2, XCircle, MinusCircle, Square } from 'lucide-react';
import type {
  SecurityRepoConfig,
  SecurityReportData,
  DependabotAlert,
  CodeScanningAlert,
  SecretScanningAlert,
} from '../types/security';

interface Props {
  onLoad: (data: SecurityReportData) => void;
}

type EndpointStatus = 'idle' | 'fetching' | 'done' | 'error' | 'n/a';

interface EndpointState {
  status: EndpointStatus;
  message: string;
}

const IDLE: EndpointState = { status: 'idle', message: '' };

function parseEnvRepos(): SecurityRepoConfig[] {
  const raw = (import.meta.env.VITE_SECURITY_REPOS ?? '').trim();
  if (!raw) return [];
  try {
    return JSON.parse(raw) as SecurityRepoConfig[];
  } catch {
    return [];
  }
}

const CUSTOM = '__custom__';

function StatusRow({ label, state }: { label: string; state: EndpointState }) {
  const cls = `endpoint-status endpoint-status--${state.status === 'n/a' ? 'n-a' : state.status}`;
  const icon =
    state.status === 'fetching' ? <Loader2 size={14} className="spin" /> :
    state.status === 'done'     ? <CheckCircle2 size={14} style={{ color: 'var(--green)' }} /> :
    state.status === 'error'    ? <XCircle size={14} style={{ color: 'var(--red)' }} /> :
    state.status === 'n/a'      ? <MinusCircle size={14} style={{ color: 'var(--text-muted)' }} /> :
                                  <div style={{ width: 14 }} />;
  return (
    <div className={cls}>
      {icon}
      <span className="endpoint-status__label">{label}</span>
      {state.message && <span className="endpoint-status__msg">{state.message}</span>}
    </div>
  );
}

export default function SecurityFetchPanel({ onLoad }: Props) {
  const envRepos = useMemo(parseEnvRepos, []);
  const defaultKey = envRepos[0] ? `${envRepos[0].owner}/${envRepos[0].repo}` : CUSTOM;

  const [selectedKey, setSelectedKey] = useState(defaultKey);
  const [customOwner, setCustomOwner] = useState('');
  const [customRepo, setCustomRepo]   = useState('');
  const [token, setToken] = useState(import.meta.env.VITE_SECURITY_TOKEN ?? '');
  const [running, setRunning] = useState(false);
  const [dependabotState, setDependabotState]     = useState<EndpointState>(IDLE);
  const [codeScanState, setCodeScanState]         = useState<EndpointState>(IDLE);
  const [secretScanState, setSecretScanState]     = useState<EndpointState>(IDLE);
  const [globalError, setGlobalError] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const isCustom = selectedKey === CUSTOM;
  const selectedConfig = envRepos.find((r) => `${r.owner}/${r.repo}` === selectedKey);
  const owner    = isCustom ? customOwner.trim() : selectedConfig?.owner ?? '';
  const repoName = isCustom ? customRepo.trim()  : selectedConfig?.repo ?? '';
  const repoLabel = isCustom ? `${owner}/${repoName}` : (selectedConfig?.label ?? `${owner}/${repoName}`);

  const stop = useCallback(() => { abortRef.current?.abort(); }, []);

  const run = useCallback(async () => {
    if (!owner || !repoName) { setGlobalError('Owner and repository name are required.'); return; }
    if (!token.trim())       { setGlobalError('A GitHub token is required.'); return; }

    setGlobalError('');
    setRunning(true);
    setDependabotState(IDLE);
    setCodeScanState(IDLE);
    setSecretScanState(IDLE);

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const { signal } = ctrl;

    const headers = {
      Authorization: `Bearer ${token.trim()}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    };

    async function fetchAll<T>(path: string): Promise<{ data: T[]; enabled: boolean }> {
      const all: T[] = [];
      const sep = path.includes('?') ? '&' : '?';
      // Start with the first page — no page param (Dependabot uses cursor pagination via Link header)
      let nextUrl: string | null = `/gh-api${path}${sep}per_page=100`;

      while (nextUrl) {
        const resp = await fetch(nextUrl, { headers, signal });
        // 404 = not found / feature not enabled
        // 403 = feature not enabled (e.g. "Code Security must be enabled")
        // 451 = unavailable for legal reasons
        if (resp.status === 404 || resp.status === 403 || resp.status === 451) return { data: [], enabled: false };
        if (!resp.ok) {
          const body = await resp.text().catch(() => '');
          throw new Error(`HTTP ${resp.status}${body ? ': ' + body.slice(0, 120) : ''}`);
        }
        const batch = (await resp.json()) as T[];
        all.push(...batch);

        // Follow Link: <url>; rel="next" header (cursor-based pagination)
        const link = resp.headers.get('Link') ?? '';
        const match = link.match(/<([^>]+)>;\s*rel="next"/);
        if (match) {
          // Rewrite absolute GitHub API URL back through the Vite proxy
          const parsed = new URL(match[1]);
          nextUrl = `/gh-api${parsed.pathname}${parsed.search}`;
        } else {
          nextUrl = null;
        }
      }
      return { data: all, enabled: true };
    }

    let dependabotAlerts: DependabotAlert[] = [];
    let codeScanningAlerts: CodeScanningAlert[] = [];
    let secretScanningAlerts: SecretScanningAlert[] = [];
    let dependabotEnabled = false;
    let codeScanningEnabled = false;
    let secretScanningEnabled = false;

    try {
      // 1. Dependabot
      setDependabotState({ status: 'fetching', message: 'Fetching…' });
      const dep = await fetchAll<DependabotAlert>(`/repos/${owner}/${repoName}/dependabot/alerts?state=open`);
      dependabotAlerts = dep.data;
      dependabotEnabled = dep.enabled;
      setDependabotState({
        status: dep.enabled ? 'done' : 'n/a',
        message: dep.enabled
          ? `${dep.data.length} open alert${dep.data.length !== 1 ? 's' : ''}`
          : 'Not enabled on this repo',
      });
    } catch (err) {
      if (signal.aborted) { setRunning(false); return; }
      const msg = err instanceof Error ? err.message : String(err);
      setDependabotState({ status: 'error', message: msg });
      setRunning(false);
      return;
    }

    try {
      // 2. Code scanning
      setCodeScanState({ status: 'fetching', message: 'Fetching…' });
      const cs = await fetchAll<CodeScanningAlert>(`/repos/${owner}/${repoName}/code-scanning/alerts?state=open`);
      codeScanningAlerts = cs.data;
      codeScanningEnabled = cs.enabled;
      setCodeScanState({
        status: cs.enabled ? 'done' : 'n/a',
        message: cs.enabled
          ? `${cs.data.length} open finding${cs.data.length !== 1 ? 's' : ''}`
          : 'Code scanning not enabled (no pipeline configured)',
      });
    } catch (err) {
      if (signal.aborted) { setRunning(false); return; }
      const msg = err instanceof Error ? err.message : String(err);
      setCodeScanState({ status: 'error', message: msg });
      // Non-fatal — continue
    }

    try {
      // 3. Secret scanning
      setSecretScanState({ status: 'fetching', message: 'Fetching…' });
      const ss = await fetchAll<SecretScanningAlert>(`/repos/${owner}/${repoName}/secret-scanning/alerts`);
      secretScanningAlerts = ss.data;
      secretScanningEnabled = ss.enabled;
      const open = ss.data.filter((a) => a.state === 'open').length;
      setSecretScanState({
        status: ss.enabled ? 'done' : 'n/a',
        message: ss.enabled
          ? `${open} open alert${open !== 1 ? 's' : ''}`
          : 'Not enabled on this repo',
      });
    } catch (err) {
      if (signal.aborted) { setRunning(false); return; }
      const msg = err instanceof Error ? err.message : String(err);
      setSecretScanState({ status: 'error', message: msg });
      // Non-fatal — continue
    }

    setRunning(false);

    onLoad({
      repo: { owner, repo: repoName, label: repoLabel },
      dependabotAlerts,
      codeScanningAlerts,
      secretScanningAlerts,
      dependabotEnabled,
      codeScanningEnabled,
      secretScanningEnabled,
      fetchedAt: new Date().toISOString(),
    });
  }, [owner, repoName, token, repoLabel, onLoad]);

  const showProgress = running ||
    dependabotState.status !== 'idle' ||
    codeScanState.status !== 'idle' ||
    secretScanState.status !== 'idle';

  return (
    <div className="sec-fetch-page">
      <div className="sec-fetch-card">
        <div className="sec-fetch-title">
          <Shield size={20} style={{ color: 'var(--accent)' }} />
          Security Assessment
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
          Fetch Dependabot, code scanning, and secret scanning data from GitHub for a repository.
        </p>

        {/* Repo selector */}
        <div className="fetch-row">
          <label className="fetch-label">Repository</label>
          {envRepos.length > 0 && (
            <select
              className="fetch-input"
              value={selectedKey}
              onChange={(e) => setSelectedKey(e.target.value)}
              disabled={running}
            >
              {envRepos.map((r) => (
                <option key={`${r.owner}/${r.repo}`} value={`${r.owner}/${r.repo}`}>{r.label}</option>
              ))}
              <option value={CUSTOM}>Custom…</option>
            </select>
          )}
          {(envRepos.length === 0 || isCustom) && (
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="fetch-input"
                placeholder="owner"
                value={customOwner}
                onChange={(e) => setCustomOwner(e.target.value)}
                disabled={running}
                style={{ flex: 1 }}
              />
              <span style={{ alignSelf: 'center', color: 'var(--text-muted)' }}>/</span>
              <input
                className="fetch-input"
                placeholder="repository"
                value={customRepo}
                onChange={(e) => setCustomRepo(e.target.value)}
                disabled={running}
                style={{ flex: 2 }}
              />
            </div>
          )}
        </div>

        {/* Token */}
        <div className="fetch-row">
          <label className="fetch-label">
            GitHub Token
            {token && import.meta.env.VITE_SECURITY_TOKEN && (
              <span className="fetch-env-badge">from .env</span>
            )}
            <span className="fetch-hint">Needs: security_events + repo scopes</span>
          </label>
          <input
            type="password"
            className="fetch-input fetch-input--token"
            placeholder="ghp_…"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            disabled={running}
          />
        </div>

        {/* Buttons */}
        <div className="fetch-btn-row">
          <button className="fetch-btn" onClick={run} disabled={running || !owner || !repoName || !token.trim()}>
            {running ? <Loader2 size={16} className="spin" /> : <Shield size={16} />}
            {running ? 'Fetching…' : 'Fetch Security Data'}
          </button>
          {running && (
            <button className="fetch-btn fetch-btn--stop" onClick={stop} title="Stop">
              <Square size={14} /> Stop
            </button>
          )}
        </div>

        {/* Progress rows */}
        {showProgress && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <StatusRow label="Dependabot Alerts"  state={dependabotState} />
            <StatusRow label="Code Scanning"      state={codeScanState} />
            <StatusRow label="Secret Scanning"    state={secretScanState} />
          </div>
        )}

        {globalError && (
          <div className="fetch-status fetch-status--error">{globalError}</div>
        )}

        <div className="fetch-security-note">
          Token requires <code>security_events</code> scope (and <code>repo</code> for private repositories).
          Create a fine-grained PAT at <strong>Settings → Developer settings → Personal access tokens</strong>.
          Never commit your token — add it to <code>.env</code> as <code>VITE_SECURITY_TOKEN</code>.
        </div>
      </div>
    </div>
  );
}
