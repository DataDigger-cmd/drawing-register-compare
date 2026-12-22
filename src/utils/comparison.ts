import type { DrawingRow, ComparisonRow, ComparisonResult, ComparisonStatus, DuplicateInfo } from '../types';
import { normalizeDrawingNumber, findDuplicates, findBlankDrawingNumbers } from './csvParser';

export function compareRegisters(
  oldRows: DrawingRow[],
  newRows: DrawingRow[]
): ComparisonResult {
  const duplicates: DuplicateInfo[] = [
    ...findDuplicates(oldRows, 'old'),
    ...findDuplicates(newRows, 'new'),
  ];

  const blankDrawingNumbers = [
    ...findBlankDrawingNumbers(oldRows, 'old').map(rowNumber => ({ file: 'old' as const, rowNumbers: [rowNumber] })),
    ...findBlankDrawingNumbers(newRows, 'new').map(rowNumber => ({ file: 'new' as const, rowNumbers: [rowNumber] })),
  ];

  // If there are duplicates, return early with empty comparisons
  if (duplicates.length > 0) {
    return {
      comparisons: [],
      duplicates,
      blankDrawingNumbers,
      summary: {
        added: 0,
        removed: 0,
        changed: 0,
        unchanged: 0,
        totalOld: oldRows.length,
        totalNew: newRows.length,
      },
    };
  }

  // Build maps for comparison
  const oldMap = new Map<string, DrawingRow>();
  const newMap = new Map<string, DrawingRow>();

  for (const row of oldRows) {
    const normalized = normalizeDrawingNumber(row.drawing_number);
    if (normalized) {
      oldMap.set(normalized, row);
    }
  }

  for (const row of newRows) {
    const normalized = normalizeDrawingNumber(row.drawing_number);
    if (normalized) {
      newMap.set(normalized, row);
    }
  }

  const allDrawingNumbers = new Set([...oldMap.keys(), ...newMap.keys()]);
  const comparisons: ComparisonRow[] = [];

  for (const drawingNumber of allDrawingNumbers) {
    const oldRow = oldMap.get(drawingNumber) ?? null;
    const newRow = newMap.get(drawingNumber) ?? null;

    let status: ComparisonStatus;
    let changedFields: (keyof DrawingRow)[] = [];

    if (!oldRow && newRow) {
      status = 'added';
    } else if (oldRow && !newRow) {
      status = 'removed';
    } else if (oldRow && newRow) {
      // Compare fields (excluding originalRow and drawing_number since we match on normalized)
      const fieldsToCompare: (keyof DrawingRow)[] = ['title', 'revision', 'status'];
      changedFields = fieldsToCompare.filter(field => oldRow[field] !== newRow[field]);
      status = changedFields.length > 0 ? 'changed' : 'unchanged';
    } else {
      continue; // Should not happen
    }

    // For display, use the original drawing number from whichever row exists
    const displayDrawingNumber = oldRow?.drawing_number ?? newRow?.drawing_number ?? drawingNumber;

    comparisons.push({
      drawingNumber: displayDrawingNumber,
      status,
      oldValues: oldRow,
      newValues: newRow,
      changedFields,
    });
  }

  // Sort: changed first, then added, removed, unchanged; then by drawing number
  comparisons.sort((a, b) => {
    const statusOrder: Record<ComparisonStatus, number> = { changed: 0, added: 1, removed: 2, unchanged: 3 };
    const statusDiff = statusOrder[a.status] - statusOrder[b.status];
    if (statusDiff !== 0) return statusDiff;
    return a.drawingNumber.localeCompare(b.drawingNumber);
  });

  const summary = {
    added: comparisons.filter(c => c.status === 'added').length,
    removed: comparisons.filter(c => c.status === 'removed').length,
    changed: comparisons.filter(c => c.status === 'changed').length,
    unchanged: comparisons.filter(c => c.status === 'unchanged').length,
    totalOld: oldRows.length,
    totalNew: newRows.length,
  };

  return { comparisons, duplicates, blankDrawingNumbers, summary };
}