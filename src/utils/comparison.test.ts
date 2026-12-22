import { describe, it, expect } from 'vitest';
import { compareRegisters } from './comparison';
import type { DrawingRow } from '../types';

const createRow = (drawingNumber: string, title: string, revision: string, status: string, row: number): DrawingRow => ({
  drawing_number: drawingNumber,
  title,
  revision,
  status,
  originalRow: row,
});

describe('compareRegisters', () => {
  it('detects added drawings', () => {
    const oldRows = [createRow('DRG-001', 'Foundation Plan', '01', 'Approved', 2)];
    const newRows = [
      createRow('DRG-001', 'Foundation Plan', '01', 'Approved', 2),
      createRow('DRG-002', 'Ground Floor Plan', '01', 'Approved', 3),
    ];

    const result = compareRegisters(oldRows, newRows);

    expect(result.summary.added).toBe(1);
    expect(result.summary.unchanged).toBe(1);
    expect(result.comparisons.find(c => c.status === 'added')?.drawingNumber).toBe('DRG-002');
  });

  it('detects removed drawings', () => {
    const oldRows = [
      createRow('DRG-001', 'Foundation Plan', '01', 'Approved', 2),
      createRow('DRG-002', 'Ground Floor Plan', '01', 'Approved', 3),
    ];
    const newRows = [createRow('DRG-001', 'Foundation Plan', '01', 'Approved', 2)];

    const result = compareRegisters(oldRows, newRows);

    expect(result.summary.removed).toBe(1);
    expect(result.summary.unchanged).toBe(1);
    expect(result.comparisons.find(c => c.status === 'removed')?.drawingNumber).toBe('DRG-002');
  });

  it('detects changed drawings', () => {
    const oldRows = [createRow('DRG-001', 'Foundation Plan', '01', 'Approved', 2)];
    const newRows = [createRow('DRG-001', 'Foundation Plan', '02', 'Approved', 2)];

    const result = compareRegisters(oldRows, newRows);

    expect(result.summary.changed).toBe(1);
    const changed = result.comparisons.find(c => c.status === 'changed');
    expect(changed).toBeDefined();
    expect(changed?.changedFields).toContain('revision');
  });

  it('detects unchanged drawings', () => {
    const oldRows = [createRow('DRG-001', 'Foundation Plan', '01', 'Approved', 2)];
    const newRows = [createRow('DRG-001', 'Foundation Plan', '01', 'Approved', 2)];

    const result = compareRegisters(oldRows, newRows);

    expect(result.summary.unchanged).toBe(1);
    expect(result.summary.changed).toBe(0);
  });

  it('treats revisions as text (01 vs 1 are different)', () => {
    const oldRows = [createRow('DRG-001', 'Plan', '01', 'Approved', 2)];
    const newRows = [createRow('DRG-001', 'Plan', '1', 'Approved', 2)];

    const result = compareRegisters(oldRows, newRows);

    expect(result.summary.changed).toBe(1);
    const changed = result.comparisons.find(c => c.status === 'changed');
    expect(changed?.changedFields).toContain('revision');
  });

  it('matches drawing numbers case-insensitively', () => {
    const oldRows = [createRow('DRG-001', 'Plan', '01', 'Approved', 2)];
    const newRows = [createRow('drg-001', 'Plan', '01', 'Approved', 2)];

    const result = compareRegisters(oldRows, newRows);

    expect(result.summary.unchanged).toBe(1);
    expect(result.summary.changed).toBe(0);
  });

  it('matches drawing numbers with whitespace trimmed', () => {
    const oldRows = [createRow(' DRG-001 ', 'Plan', '01', 'Approved', 2)];
    const newRows = [createRow('DRG-001', 'Plan', '01', 'Approved', 2)];

    const result = compareRegisters(oldRows, newRows);

    expect(result.summary.unchanged).toBe(1);
  });

  it('blocks comparison when duplicates exist in old register', () => {
    const oldRows = [
      createRow('DRG-001', 'Plan A', '01', 'Approved', 2),
      createRow('DRG-001', 'Plan B', '01', 'Approved', 3),
    ];
    const newRows = [createRow('DRG-001', 'Plan A', '01', 'Approved', 2)];

    const result = compareRegisters(oldRows, newRows);

    expect(result.duplicates).toHaveLength(1);
    expect(result.duplicates[0]?.drawingNumber).toBe('drg-001');
    expect(result.duplicates[0]?.rowNumbers).toEqual([2, 3]);
    expect(result.duplicates[0]?.file).toBe('old');
    expect(result.comparisons).toHaveLength(0);
  });

  it('blocks comparison when duplicates exist in new register', () => {
    const oldRows = [createRow('DRG-001', 'Plan', '01', 'Approved', 2)];
    const newRows = [
      createRow('DRG-001', 'Plan A', '01', 'Approved', 2),
      createRow('DRG-001', 'Plan B', '01', 'Approved', 3),
    ];

    const result = compareRegisters(oldRows, newRows);

    expect(result.duplicates).toHaveLength(1);
    expect(result.duplicates[0]?.file).toBe('new');
    expect(result.comparisons).toHaveLength(0);
  });

  it('reports blank drawing numbers', () => {
    const oldRows = [
      createRow('DRG-001', 'Plan', '01', 'Approved', 2),
      createRow('', 'Blank Plan', '01', 'Approved', 3),
    ];
    const newRows = [createRow('DRG-001', 'Plan', '01', 'Approved', 2)];

    const result = compareRegisters(oldRows, newRows);

    expect(result.blankDrawingNumbers).toHaveLength(1);
    expect(result.blankDrawingNumbers[0]?.file).toBe('old');
    expect(result.blankDrawingNumbers[0]?.rowNumbers).toEqual([3]);
  });

  it('sorts results: changed, added, removed, unchanged', () => {
    const oldRows = [
      createRow('DRG-001', 'Plan', '01', 'Approved', 2), // unchanged
      createRow('DRG-002', 'Plan', '01', 'Approved', 3), // removed
      createRow('DRG-003', 'Plan', '01', 'Approved', 4), // changed
    ];
    const newRows = [
      createRow('DRG-001', 'Plan', '01', 'Approved', 2), // unchanged
      createRow('DRG-003', 'Plan', '02', 'Approved', 3), // changed
      createRow('DRG-004', 'Plan', '01', 'Approved', 4), // added
    ];

    const result = compareRegisters(oldRows, newRows);

    const statuses = result.comparisons.map(c => c.status);
    expect(statuses).toEqual(['changed', 'added', 'removed', 'unchanged']);
  });

  it('compares multiple fields correctly', () => {
    const oldRows = [createRow('DRG-001', 'Old Title', '01', 'Approved', 2)];
    const newRows = [createRow('DRG-001', 'New Title', '02', 'For Review', 2)];

    const result = compareRegisters(oldRows, newRows);

    expect(result.summary.changed).toBe(1);
    const changed = result.comparisons.find(c => c.status === 'changed');
    expect(changed?.changedFields).toEqual(
      expect.arrayContaining(['title', 'revision', 'status'])
    );
  });
});