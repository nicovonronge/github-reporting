import { useMemo, useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from '@tanstack/react-table';
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';
import type { UserStat } from '../utils/parser';

const helper = createColumnHelper<UserStat>();

const TOOLTIPS: Record<string, string> = {
  Interactions:  'Total number of times the user interacted with Copilot — including chat messages sent and inline suggestions accepted.',
  'Code Gen':    'Number of accepted Copilot suggestions (completions or inline edits). Each acceptance = 1 code generation, regardless of size.',
  'Accept %':    'Percentage of shown Copilot suggestions that the user accepted. Higher = more trust in Copilot output.',
  'LOC Added':   'Lines of code contained in accepted suggestions. Measures the volume of code Copilot actually wrote for this user.',
  'Days Active': 'Number of distinct calendar days on which the user had at least one Copilot interaction.',
  Chat:          'Copilot Chat — conversational Q&A panel inside the IDE. Ask questions, explain code, or get help without leaving the editor.',
  Agent:         'Copilot Agent / Agent Edit mode — Copilot autonomously edits multiple files to fulfil a natural-language task.',
  Review:        'Copilot Code Review — automated pull-request review that flags bugs, style issues, and potential improvements.',
  CLI:           'Copilot in the CLI — suggests shell commands and explains terminal output directly in the terminal.',
};

const Tip = ({ text, children }: { text: string; children: React.ReactNode }) => (
  <span className="col-tip" title={text}>{children}</span>
);

const Flag = ({ on, label }: { on: boolean; label: string }) => (
  <span className={`flag ${on ? 'flag--on' : 'flag--off'}`} title={TOOLTIPS[label]}>{label}</span>
);

interface Props {
  data: UserStat[];
}

export default function UserLeaderboard({ data }: Props) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [filter, setFilter] = useState('');

  const filtered = useMemo(
    () => data.filter((u) => u.user_login.toLowerCase().includes(filter.toLowerCase())),
    [data, filter],
  );

  const columns = useMemo(
    () => [
      helper.accessor('user_login', {
        header: 'User',
        cell: (i) => <span className="user-login">@{i.getValue()}</span>,
      }),
      helper.accessor('interactions', {
        header: () => <Tip text={TOOLTIPS['Interactions']}>Interactions</Tip>,
        id: 'interactions',
        cell: (i) => i.getValue().toLocaleString(),
      }),
      helper.accessor('codeGenerations', {
        header: () => <Tip text={TOOLTIPS['Code Gen']}>Code Gen</Tip>,
        id: 'codeGenerations',
        cell: (i) => i.getValue().toLocaleString(),
      }),
      helper.accessor('acceptanceRate', {
        header: () => <Tip text={TOOLTIPS['Accept %']}>Accept %</Tip>,
        id: 'acceptanceRate',
        cell: (i) => (
          <span className={`accept-rate ${i.getValue() > 50 ? 'accept-rate--high' : ''}`}>
            {i.getValue().toFixed(1)}%
          </span>
        ),
      }),
      helper.accessor('locAdded', {
        header: () => <Tip text={TOOLTIPS['LOC Added']}>LOC Added</Tip>,
        id: 'locAdded',
        cell: (i) => i.getValue().toLocaleString(),
      }),
      helper.accessor('daysActive', {
        header: () => <Tip text={TOOLTIPS['Days Active']}>Days Active</Tip>,
        id: 'daysActive',
        cell: (i) => i.getValue(),
      }),
      helper.accessor('ides', {
        header: 'IDE',
        enableSorting: false,
        cell: (i) => i.getValue().join(', '),
      }),
      helper.display({
        id: 'features',
        header: 'Features',
        cell: ({ row }) => (
          <div className="flags">
            <Flag on={row.original.usedChat} label="Chat" />
            <Flag on={row.original.usedAgent} label="Agent" />
            <Flag on={row.original.usedCodeReview} label="Review" />
            <Flag on={row.original.usedCli} label="CLI" />
          </div>
        ),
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
        <h2 className="chart-title" style={{ margin: 0 }}>User Leaderboard</h2>
        <input
          className="table-filter"
          placeholder="Filter by user..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => (
                  <th
                    key={h.id}
                    onClick={h.column.getToggleSortingHandler()}
                    style={{ cursor: h.column.getCanSort() ? 'pointer' : 'default' }}
                  >
                    <span className="th-inner">
                      {flexRender(h.column.columnDef.header, h.getContext())}
                      {h.column.getCanSort() && (
                        h.column.getIsSorted() === 'asc' ? <ChevronUp size={14} /> :
                        h.column.getIsSorted() === 'desc' ? <ChevronDown size={14} /> :
                        <ChevronsUpDown size={14} className="sort-icon--inactive" />
                      )}
                    </span>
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
          </tbody>
        </table>
      </div>
    </div>
  );
}
