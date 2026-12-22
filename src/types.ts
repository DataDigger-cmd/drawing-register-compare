export interface DrawingRow {
  drawing_number: string;
  title: string;
  revision: string;
  status: string;
  originalRow: number;
}

export interface ParsedCSV {
  rows: DrawingRow[];
  errors: string[];
}

export type ComparisonStatus = 'added' | 'removed' | 'changed' | 'unchanged';

export interface ComparisonRow {
  drawingNumber: string;
  status: ComparisonStatus;
  oldValues: DrawingRow | null;
  newValues: DrawingRow | null;
  changedFields: (keyof DrawingRow)[];
}

export interface DuplicateInfo {
  drawingNumber: string;
  rowNumbers: number[];
  file: 'old' | 'new';
}

export interface ComparisonResult {
  comparisons: ComparisonRow[];
  duplicates: DuplicateInfo[];
  blankDrawingNumbers: { file: 'old' | 'new'; rowNumbers: number[] }[];
  summary: {
    added: number;
    removed: number;
    changed: number;
    unchanged: number;
    totalOld: number;
    totalNew: number;
  };
}