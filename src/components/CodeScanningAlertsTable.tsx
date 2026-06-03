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
import type { CodeScanningAlert } from '../types/security';
import { daysOpen } from '../utils/securityParser';

const helper = createColumnHelper<CodeScanningAlert>();

function CsSevBadge({ sev }: { sev: string }) {
  const s = sev.toLowerCase();
  const cls = s === 'error' ? 'sev-badge--high' : s === 'warning' ? 'sev-badge--medium' : 'sev-badge--low';
  const label = s === 'error' ? 'error' : s === 'warning' ? 'warning' : 'note';
  return <span className={`sev-badge ${cls}`}>{label}</span>;
}

function SortIcon({ isSorted }: { isSorted: false | 'asc' | 'desc' }) {
  if (isSorted === 'asc')  return <ChevronUp size={13} />;
  if (isSorted === 'desc') return <ChevronDown size={13} />;
  return <ChevronsUpDown size={13} className="sort-icon--inactive" />;
}

interface Props {
  alerts: CodeScanningAlert[];
  codeScanningEnabled: boolean;
}

const ALL = 'all';

export default function CodeScanningAlertsTable({ alerts, codeScanningEnabled }: Props) {
  const [sorting, setSorting] = useState<SortingState>([{ id: 'severity', desc: false }]);
  const [filter, setFilter] = useState('');
  const [toolFilter, setToolFilter] = useState<string>(ALL);
  const [sevFilter, setSevFilter] = useState<string>(ALL);

  const tools = useMemo(() => [...new Set(alerts.map((a) => a.tool.name))].sort(), [alerts]);

  const filtered = useMemo(() => {
    const q = filter.toLowerCase();
    return alerts.filter((a) => {
      if (toolFilter !== ALL && a.tool.name !== toolFilter) return false;
      if (sevFilter !== ALL && a.rule.severity.toLowerCase() !== sevFilter) return false;
      if (q &&
        !a.rule.name.toLowerCase().includes(q) &&
        !(a.most_recent_instance?.location.path ?? '').toLowerCase().includes(q) &&
        !a.rule.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [alerts, filter, toolFilter, sevFilter]);

  const SEV_ORDER = ['error', 'warning', 'note', 'none'];

  const columns = useMemo(
    () => [
      helper.accessor((r) => r.rule.name || r.rule.id, {
        id: 'rule',
        header: 'Rule',
        cell: (i) => (
          <a href={i.row.original.html_url} target="_blank" rel="noreferrer" className="sec-link">
            {i.getValue()} <ExternalLink size={11} style={{ opacity: 0.5 }} />
          </a>
        ),
      }),
      helper.accessor((r) => r.tool.name, {
        id: 'tool',
        header: 'Tool',
        cell: (i) => <span className="version-badge">{i.getValue()}</span>,
      }),
      helper.accessor((r) => SEV_ORDER.indexOf(r.rule.severity.toLowerCase()), {
        id: 'severity',
        header: 'Severity',
        cell: (i) => <CsSevBadge sev={i.row.original.rule.severity} />,
      }),
      helper.accessor((r) => r.most_recent_instance?.location.path ?? '—', {
        id: 'path',
        header: 'File',
        cell: (i) => (
          <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11, color: 'var(--text-muted)' }}>
            {i.getValue()}
          </span>
        ),
      }),
      helper.accessor((r) => r.most_recent_instance?.location.start_line ?? 0, {
        id: 'line',
        header: 'Line',
        cell: (i) => i.getValue() > 0 ? <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>{i.getValue()}</span> : '—',
      }),
      helper.accessor((r) => daysOpen(r.created_at), {
        id: 'age',
        header: 'Days Open',
        cell: (i) => {
          const d = i.getValue();
          const color = d > 180 ? '#ffa657' : 'var(--text-muted)';
          return <span style={{ color }}>{d}</span>;
        },
      }),
      helper.accessor((r) => r.most_recent_instance?.message.text ?? '—', {
        id: 'message',
        header: 'Message',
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
          Code Scanning Findings ({filtered.length}{filtered.length !== alerts.length ? ` of ${alerts.length}` : ''})
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          {tools.length > 1 && (
            <select className="table-filter" style={{ width: 130 }} value={toolFilter} onChange={(e) => setToolFilter(e.target.value)}>
              <option value={ALL}>All tools</option>
              {tools.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          )}
          <select className="table-filter" style={{ width: 120 }} value={sevFilter} onChange={(e) => setSevFilter(e.target.value)}>
            <option value={ALL}>All severity</option>
            <option value="error">Error</option>
            <option value="warning">Warning</option>
            <option value="note">Note</option>
          </select>
          <input
            className="table-filter"
            placeholder="Filter rule / file…"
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
              <tr>
                <td colSpan={columns.length} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 24 }}>
                  {alerts.length === 0
                    ? !codeScanningEnabled
                      ? 'Code scanning is not enabled on this repository.'
                      : 'No open code scanning findings.'
                    : 'No findings match the current filters.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

