import type { IdeVersionEntry } from '../utils/parser';
import { format, parseISO } from 'date-fns';

interface Props {
  data: IdeVersionEntry[];
}

export default function IdeVersionsTable({ data }: Props) {
  return (
    <div className="chart-card">
      <h2 className="chart-title">IDE &amp; Plugin Versions</h2>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>User</th>
              <th>IDE</th>
              <th>Plugin</th>
              <th>Plugin Version</th>
              <th>IDE Version</th>
              <th>Sampled At</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr key={i}>
                <td><span className="user-login">@{row.user_login}</span></td>
                <td>{row.ide}</td>
                <td>{row.plugin}</td>
                <td><code className="version-badge">{row.pluginVersion}</code></td>
                <td><code className="version-badge">{row.ideVersion}</code></td>
                <td>{row.sampledAt ? format(parseISO(row.sampledAt), 'MMM d, yyyy HH:mm') : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
