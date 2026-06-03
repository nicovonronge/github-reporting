import { useMemo, useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from '@tanstack/react-table';
import { ChevronUp, ChevronDown, ChevronsUpDown, ExternalLink } from 'lucide-react';
import type { DependabotAlert, Severity } from '../types/security';
import { daysOpen } from '../utils/securityParser';

const helper = createColumnHelper<DependabotAlert>();

function SevBadge({ sev }: { sev: Severity }) {
  return <span className={`sev-badge sev-badge--${sev}`}>{sev}</span>;
}

function ScopeTag({ scope }: { scope: string | null }) {
  if (!scope) return <span className="scope-badge">unknown</span>;
  return <span className={`scope-badge scope-badge--${scope === 'runtime' ? 'runtime' : 'dev'}`}>{scope}</span>;
}

function SortIcon({ isSorted }: { isSorted: false | 'asc' | 'desc' }) {
  if (isSorted === 'asc')  return <ChevronUp size={13} />;
  if (isSorted === 'desc') return <ChevronDown size={13} />;
  return <ChevronsUpDown size={13} className="sort-icon--inactive" />;
}

interface Props {
  alerts: DependabotAlert[];
}

const ALL = 'all';

export default function DependabotAlertsTable({ alerts }: Props) {
  const [sorting, setSorting] = useState<SortingState>([{ id: 'severity', desc: false }]);
  const [filter, setFilter] = useState('');
  const [sevFilter, setSevFilter] = useState<string>(ALL);
  const [scopeFilter, setScopeFilter] = useState<string>(ALL);

  const filtered = useMemo(() => {
    const q = filter.toLowerCase();
    return alerts.filter((a) => {
      if (sevFilter !== ALL && a.security_vulnerability.severity !== sevFilter) return false;
      if (scopeFilter !== ALL && (a.dependency.scope ?? 'unknown') !== scopeFilter) return false;
      if (q && !a.dependency.package.name.toLowerCase().includes(q) &&
               !a.security_advisory.summary.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [alerts, filter, sevFilter, scopeFilter]);

  const SEVERITY_ORDER: Severity[] = ['critical', 'high', 'medium', 'low'];

  const columns = useMemo(
    () => [
      helper.accessor((r) => r.dependency.package.name, {
        id: 'package',
        header: 'Package',
        cell: (i) => (
          <a href={i.row.original.html_url} target="_blank" rel="noreferrer" className="sec-link">
            {i.getValue()} <ExternalLink size={11} style={{ opacity: 0.5 }} />
          </a>
        ),
      }),
      helper.accessor((r) => r.dependency.package.ecosystem, {
        id: 'ecosystem',
        header: 'Ecosystem',
        cell: (i) => <span className="version-badge">{i.getValue()}</span>,
      }),
      helper.accessor((r) => SEVERITY_ORDER.indexOf(r.security_vulnerability.severity), {
        id: 'severity',
        header: 'Severity',
        cell: (i) => <SevBadge sev={i.row.original.security_vulnerability.severity} />,
      }),
      helper.accessor((r) => r.dependency.scope ?? 'unknown', {
        id: 'scope',
        header: 'Scope',
        cell: (i) => <ScopeTag scope={i.row.original.dependency.scope} />,
      }),
      helper.accessor((r) => r.security_advisory.cvss?.score ?? -1, {
        id: 'cvss',
        header: 'CVSS',
        cell: (i) => {
          const score = i.getValue();
          if (score < 0) return <span style={{ color: 'var(--text-muted)' }}>—</span>;
          const color = score >= 9 ? '#ff6e6e' : score >= 7 ? '#ffa657' : score >= 4 ? '#d2a8ff' : '#8b949e';
          return <span style={{ color, fontWeight: 600 }}>{score.toFixed(1)}</span>;
        },
      }),
      helper.accessor((r) => daysOpen(r.created_at), {
        id: 'age',
        header: 'Days Open',
        cell: (i) => {
          const d = i.getValue();
          const color = d > 365 ? '#ff6e6e' : d > 90 ? '#ffa657' : 'var(--text-muted)';
          return <span style={{ color }}>{d.toLocaleString()}</span>;
        },
      }),
      helper.accessor((r) => r.security_vulnerability.first_patched_version?.identifier ?? null, {
        id: 'fix',
        header: 'Fix',
        cell: (i) => {
          const v = i.getValue();
          return v
            ? <span className="fix-tag fix-tag--available">→ {v}</span>
            : <span className="fix-tag fix-tag--none">—</span>;
        },
      }),
      helper.accessor((r) => r.security_advisory.summary, {
        id: 'summary',
        header: 'Advisory',
        cell: (i) => <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{i.getValue()}</span>,
      }),
    ],
    [],
  );

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className="chart-card">
      <div className="table-header">
        <span className="chart-title" style={{ marginBottom: 0 }}>
          Dependabot Alerts ({filtered.length}{filtered.length !== alerts.length ? ` of ${alerts.length}` : ''})
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          <select className="table-filter" style={{ width: 120 }} value={sevFilter} onChange={(e) => setSevFilter(e.target.value)}>
            <option value={ALL}>All severity</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select className="table-filter" style={{ width: 120 }} value={scopeFilter} onChange={(e) => setScopeFilter(e.target.value)}>
            <option value={ALL}>All scope</option>
            <option value="runtime">Runtime</option>
            <option value="development">Dev</option>
          </select>
          <input
            className="table-filter"
            placeholder="Filter package / advisory…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
      </div>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => (
                  <th key={h.id} onClick={h.column.getToggleSortingHandler()} style={{ cursor: 'pointer' }}>
                    <div className="th-inner">
                      {flexRender(h.column.columnDef.header, h.getContext())}
                      <SortIcon isSorted={h.column.getIsSorted()} />
                    </div>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                ))}
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={columns.length} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 24 }}>No alerts match the current filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
