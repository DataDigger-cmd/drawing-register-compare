import { useState, useCallback } from 'react';
import type { ParsedCSV, ComparisonResult, ComparisonRow, DuplicateInfo, DrawingRow } from './types';
import { parseCSV } from './utils/csvParser';
import { compareRegisters } from './utils/comparison';
import { exportComparisonToCSV, downloadCSV } from './utils/csvExport';
import './App.css';

function App() {
  const [oldFile, setOldFile] = useState<File | null>(null);
  const [newFile, setNewFile] = useState<File | null>(null);
  const [oldParsed, setOldParsed] = useState<ParsedCSV | null>(null);
  const [newParsed, setNewParsed] = useState<ParsedCSV | null>(null);
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = useCallback(
    (file: File | null, setter: (parsed: ParsedCSV | null) => void, fileSetter: (file: File | null) => void) => {
      fileSetter(file);
      if (!file) {
        setter(null);
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        const parsed = parseCSV(text);
        setter(parsed);
        if (parsed.errors.length > 0) {
          setError(parsed.errors.join('; '));
        } else {
          setError(null);
        }
      };
      reader.onerror = () => {
        setError('Failed to read file');
        setter(null);
      };
      reader.readAsText(file);
    },
    []
  );

  const handleCompare = useCallback(() => {
    if (!oldParsed || !newParsed) return;
    if (oldParsed.errors.length > 0 || newParsed.errors.length > 0) return;

    setIsProcessing(true);
    // Use setTimeout to allow UI to update
    setTimeout(() => {
      const comparisonResult = compareRegisters(oldParsed.rows, newParsed.rows);
      setResult(comparisonResult);
      setIsProcessing(false);
    }, 0);
  }, [oldParsed, newParsed]);

  const handleExport = useCallback(() => {
    if (!result) return;
    const csv = exportComparisonToCSV(result.comparisons);
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    downloadCSV(csv, `drawing-register-comparison-${timestamp}.csv`);
  }, [result]);

  const loadSample = useCallback(async (which: 'old' | 'new') => {
    try {
      const response = await fetch(`/samples/${which}_register.csv`);
      const text = await response.text();
      const parsed = parseCSV(text);
      if (which === 'old') {
        setOldParsed(parsed);
        setOldFile(null);
      } else {
        setNewParsed(parsed);
        setNewFile(null);
      }
      if (parsed.errors.length > 0) {
        setError(parsed.errors.join('; '));
      } else {
        setError(null);
      }
    } catch {
      setError(`Failed to load ${which} sample`);
    }
  }, []);

  const clearAll = useCallback(() => {
    setOldFile(null);
    setNewFile(null);
    setOldParsed(null);
    setNewParsed(null);
    setResult(null);
    setError(null);
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Drawing Register Compare</h1>
        <p className="subtitle">Compare old and new drawing registers (CSV)</p>
      </header>

      <main className="app-main">
        <section className="upload-section">
          <div className="file-upload">
            <label htmlFor="old-file" className="file-label">
              <span className="file-label-text">Old Register</span>
              <input
                id="old-file"
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null, setOldParsed, setOldFile)}
                disabled={isProcessing}
              />
              {oldFile && <span className="file-name">{oldFile.name}</span>}
              {oldParsed && !oldFile && <span className="file-name sample-badge">Sample loaded</span>}
            </label>

            <label htmlFor="new-file" className="file-label">
              <span className="file-label-text">New Register</span>
              <input
                id="new-file"
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null, setNewParsed, setNewFile)}
                disabled={isProcessing}
              />
              {newFile && <span className="file-name">{newFile.name}</span>}
              {newParsed && !newFile && <span className="file-name sample-badge">Sample loaded</span>}
            </label>
          </div>

          <div className="actions">
            <button
              className="btn btn-primary"
              onClick={handleCompare}
              disabled={!oldParsed || !newParsed || oldParsed.errors.length > 0 || newParsed.errors.length > 0 || isProcessing}
            >
              {isProcessing ? 'Comparing...' : 'Compare Registers'}
            </button>
            <button
              className="btn btn-secondary"
              onClick={loadSample.bind(null, 'old')}
              disabled={isProcessing}
            >
              Load Old Sample
            </button>
            <button
              className="btn btn-secondary"
              onClick={loadSample.bind(null, 'new')}
              disabled={isProcessing}
            >
              Load New Sample
            </button>
            <button
              className="btn btn-secondary"
              onClick={clearAll}
              disabled={isProcessing}
            >
              Clear All
            </button>
          </div>

          {error && <div className="error-banner">{error}</div>}
        </section>

        {result && (
          <section className="results-section">
            {result.duplicates.length > 0 && (
              <div className="duplicates-warning">
                <h3>⚠ Duplicate Drawing Numbers Found</h3>
                <p>Fix the duplicates below before comparing:</p>
                <ul>
                  {result.duplicates.map((dup: DuplicateInfo, idx: number) => (
                    <li key={idx}>
                      <strong>{dup.drawingNumber}</strong> appears {dup.rowNumbers.length} times in{' '}
                      {dup.file === 'old' ? 'old' : 'new'} register at row(s):{' '}
                      {dup.rowNumbers.join(', ')}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.blankDrawingNumbers.length > 0 && (
              <div className="blank-warning">
                <h3>⚠ Blank Drawing Numbers</h3>
                <p>The following rows have empty drawing numbers and will be ignored:</p>
                <ul>
                  {result.blankDrawingNumbers.map((item, idx) => (
                    <li key={idx}>
                      {item.file === 'old' ? 'Old' : 'New'} register: row(s) {item.rowNumbers.join(', ')}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.duplicates.length === 0 && (
              <>
                <div className="summary">
                  <div className="summary-item added">
                    <span className="summary-count">{result.summary.added}</span>
                    <span className="summary-label">Added</span>
                  </div>
                  <div className="summary-item removed">
                    <span className="summary-count">{result.summary.removed}</span>
                    <span className="summary-label">Removed</span>
                  </div>
                  <div className="summary-item changed">
                    <span className="summary-count">{result.summary.changed}</span>
                    <span className="summary-label">Changed</span>
                  </div>
                  <div className="summary-item unchanged">
                    <span className="summary-count">{result.summary.unchanged}</span>
                    <span className="summary-label">Unchanged</span>
                  </div>
                </div>

                <div className="export-action">
                  <button className="btn btn-export" onClick={handleExport}>
                    Export to CSV
                  </button>
                </div>

                <div className="table-container">
                  <table className="comparison-table">
                    <thead>
                      <tr>
                        <th>Drawing Number</th>
                        <th>Status</th>
                        <th>Title</th>
                        <th>Revision</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.comparisons.map((comp: ComparisonRow, idx: number) => (
                        <ComparisonRowComponent key={idx} comparison={comp} />
                      ))}
                    </tbody>
                  </table>
                </div>

                {result.comparisons.length === 0 && (
                  <p className="no-results">No drawings to compare.</p>
                )}
              </>
            )}
          </section>
        )}
      </main>

      <footer className="app-footer">
        <p>All processing happens locally in your browser. No data is sent to any server.</p>
      </footer>
    </div>
  );
}

interface ComparisonRowComponentProps {
  comparison: ComparisonRow;
}

function ComparisonRowComponent({ comparison }: ComparisonRowComponentProps) {
  const { drawingNumber, status, oldValues, newValues, changedFields } = comparison;

  const isFieldChanged = (field: keyof DrawingRow) => changedFields.includes(field);

  return (
    <tr className={`comparison-row status-${status}`}>
      <td className="drawing-number">{drawingNumber}</td>
      <td className="status-cell">
        <span className={`status-badge status-${status}`}>
          {status.charAt(0).toUpperCase() + status.slice(1)}
        </span>
      </td>
      <td className={`field-cell ${isFieldChanged('title') ? 'changed' : ''}`}>
        <div className="field-pair">
          <span className="old-value" title={oldValues?.title ?? '(not in old)'}>
            {oldValues?.title ?? '—'}
          </span>
          {isFieldChanged('title') && <span className="change-arrow" aria-hidden="true">→</span>}
          <span className="new-value" title={newValues?.title ?? '(not in new)'}>
            {newValues?.title ?? '—'}
          </span>
        </div>
      </td>
      <td className={`field-cell ${isFieldChanged('revision') ? 'changed' : ''}`}>
        <div className="field-pair">
          <span className="old-value" title={oldValues?.revision ?? '(not in old)'}>
            {oldValues?.revision ?? '—'}
          </span>
          {isFieldChanged('revision') && <span className="change-arrow" aria-hidden="true">→</span>}
          <span className="new-value" title={newValues?.revision ?? '(not in new)'}>
            {newValues?.revision ?? '—'}
          </span>
        </div>
      </td>
      <td className={`field-cell ${isFieldChanged('status') ? 'changed' : ''}`}>
        <div className="field-pair">
          <span className="old-value" title={oldValues?.status ?? '(not in old)'}>
            {oldValues?.status ?? '—'}
          </span>
          {isFieldChanged('status') && <span className="change-arrow" aria-hidden="true">→</span>}
          <span className="new-value" title={newValues?.status ?? '(not in new)'}>
            {newValues?.status ?? '—'}
          </span>
        </div>
      </td>
    </tr>
  );
}

export default App;