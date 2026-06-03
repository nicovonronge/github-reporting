import { useCallback, useState } from 'react';
import { Upload, FileJson, Globe, X } from 'lucide-react';
import FetchPanel from './FetchPanel';

interface Props {
  onLoad: (text: string, name: string) => void;
  compact?: boolean;
  onCancel?: () => void;
}

type Mode = 'upload' | 'fetch';

export default function UploadPage({ onLoad, compact = false, onCancel }: Props) {
  const [mode, setMode] = useState<Mode>('fetch');
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  const processFile = useCallback(
    (file: File) => {
      if (!file.name.endsWith('.json') && file.type !== 'application/json') {
        setError('Please upload a .json file.');
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => onLoad(e.target?.result as string, file.name);
      reader.readAsText(file);
    },
    [onLoad],
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      setError('');
      const files = Array.from(e.dataTransfer.files);
      files.forEach((file) => processFile(file));
    },
    [processFile],
  );

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const files = Array.from(e.target.files ?? []);
    files.forEach((file) => processFile(file));
  };

  const tabs = (
    <div className="source-tabs">
      <button
        className={`source-tab ${mode === 'fetch' ? 'source-tab--active' : ''}`}
        onClick={() => setMode('fetch')}
      >
        <Globe size={15} /> Fetch from GitHub
      </button>
      <button
        className={`source-tab ${mode === 'upload' ? 'source-tab--active' : ''}`}
        onClick={() => setMode('upload')}
      >
        <Upload size={15} /> Upload JSON file
      </button>
    </div>
  );

  const uploadPanel = (
    <>
      <label
        className={`drop-zone ${dragging ? 'drop-zone--active' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <Upload size={32} />
        <span className="drop-zone__primary">Drag &amp; drop your JSON files here</span>
        <span className="drop-zone__secondary">or click to browse — multiple files supported</span>
        <input type="file" accept=".json,application/json" onChange={onChange} multiple hidden />
      </label>
      {error && <p className="upload-error">{error}</p>}
      <div className="upload-hint">
        <strong>Supported format:</strong> GitHub Copilot Usage Metrics export — single JSON array or concatenated JSON objects.
      </div>
    </>
  );

  if (compact) {
    return (
      <div className="upload-compact">
        <div className="upload-compact__header">
          <h3>Add data source</h3>
          {onCancel && (
            <button className="modal-close" onClick={onCancel}>
              <X size={16} />
            </button>
          )}
        </div>
        {tabs}
        {mode === 'fetch' ? <FetchPanel onLoad={onLoad} /> : uploadPanel}
      </div>
    );
  }

  return (
    <div className="upload-page">
      <div className="upload-hero">
        <div className="upload-logo">
          <FileJson size={48} />
        </div>
        <h1>GitHub Copilot Analytics</h1>
        <p>Visualise adoption and impact across your organisation.</p>
        {tabs}
        {mode === 'fetch' ? <FetchPanel onLoad={onLoad} /> : uploadPanel}
      </div>
    </div>
  );
}
