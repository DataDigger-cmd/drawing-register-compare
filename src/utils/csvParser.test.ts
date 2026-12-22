import { describe, it, expect } from 'vitest';
import { parseCSV, normalizeDrawingNumber, findDuplicates, findBlankDrawingNumbers } from './csvParser';
import type { DrawingRow } from '../types';

describe('parseCSV', () => {
  it('parses a simple CSV with required columns', () => {
    const csv = `drawing_number,title,revision,status
DRG-001,Foundation Plan,01,Approved
DRG-002,Ground Floor Plan,02,Approved`;

    const result = parseCSV(csv);

    expect(result.errors).toHaveLength(0);
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]).toEqual({
      drawing_number: 'DRG-001',
      title: 'Foundation Plan',
      revision: '01',
      status: 'Approved',
      originalRow: 2,
    });
    expect(result.rows[1]).toEqual({
      drawing_number: 'DRG-002',
      title: 'Ground Floor Plan',
      revision: '02',
      status: 'Approved',
      originalRow: 3,
    });
  });

  it('handles quoted fields with commas', () => {
    const csv = `drawing_number,title,revision,status
DRG-001,"Foundation, Plan",01,Approved`;

    const result = parseCSV(csv);

    expect(result.errors).toHaveLength(0);
    expect(result.rows.length).toBeGreaterThan(0);
    expect(result.rows[0]?.title).toBe('Foundation, Plan');
  });

  it('handles escaped quotes', () => {
    const csv = `drawing_number,title,revision,status
DRG-001,"Plan ""A""",01,Approved`;

    const result = parseCSV(csv);

    expect(result.errors).toHaveLength(0);
    expect(result.rows.length).toBeGreaterThan(0);
    expect(result.rows[0]?.title).toBe('Plan "A"');
  });

  it('handles CRLF line endings', () => {
    const csv = `drawing_number,title,revision,status\r
DRG-001,Foundation Plan,01,Approved\r
DRG-002,Ground Floor Plan,02,Approved`;

    const result = parseCSV(csv);

    expect(result.errors).toHaveLength(0);
    expect(result.rows).toHaveLength(2);
  });

  it('handles blank lines', () => {
    const csv = `drawing_number,title,revision,status
DRG-001,Foundation Plan,01,Approved

DRG-002,Ground Floor Plan,02,Approved`;

    const result = parseCSV(csv);

    expect(result.errors).toHaveLength(0);
    expect(result.rows).toHaveLength(2);
  });

  it('reports error for missing columns', () => {
    const csv = `drawing_number,title,revision
DRG-001,Foundation Plan,01`;

    const result = parseCSV(csv);

    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]).toContain('Missing required columns');
  });

  it('reports error for empty CSV', () => {
    const result = parseCSV('');

    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]).toContain('empty');
  });

  it('trims whitespace from fields', () => {
    const csv = `drawing_number,title,revision,status
 DRG-001 , Foundation Plan , 01 , Approved `;

    const result = parseCSV(csv);

    expect(result.errors).toHaveLength(0);
    expect(result.rows.length).toBeGreaterThan(0);
    expect(result.rows[0]?.drawing_number).toBe('DRG-001');
    expect(result.rows[0]?.title).toBe('Foundation Plan');
  });
});

describe('normalizeDrawingNumber', () => {
  it('trims whitespace and lowercases', () => {
    expect(normalizeDrawingNumber(' DRG-001 ')).toBe('drg-001');
    expect(normalizeDrawingNumber('DrG-001')).toBe('drg-001');
    expect(normalizeDrawingNumber('drg-001')).toBe('drg-001');
  });

  it('handles empty string', () => {
    expect(normalizeDrawingNumber('')).toBe('');
    expect(normalizeDrawingNumber('   ')).toBe('');
  });
});

describe('findDuplicates', () => {
  const createRow = (drawingNumber: string, row: number): DrawingRow => ({
    drawing_number: drawingNumber,
    title: 'Test',
    revision: '01',
    status: 'Approved',
    originalRow: row,
  });

  it('finds duplicate drawing numbers', () => {
    const rows = [
      createRow('DRG-001', 2),
      createRow('DRG-002', 3),
      createRow('DRG-001', 4),
    ];

    const duplicates = findDuplicates(rows, 'old');

    expect(duplicates).toHaveLength(1);
    expect(duplicates[0]?.drawingNumber).toBe('drg-001');
    expect(duplicates[0]?.rowNumbers).toEqual([2, 4]);
    expect(duplicates[0]?.file).toBe('old');
  });

  it('ignores case when finding duplicates', () => {
    const rows = [
      createRow('DRG-001', 2),
      createRow('drg-001', 3),
    ];

    const duplicates = findDuplicates(rows, 'new');

    expect(duplicates).toHaveLength(1);
    expect(duplicates[0]?.rowNumbers).toEqual([2, 3]);
  });

  it('ignores blank drawing numbers', () => {
    const rows = [
      createRow('', 2),
      createRow('', 3),
      createRow('DRG-001', 4),
    ];

    const duplicates = findDuplicates(rows, 'old');

    expect(duplicates).toHaveLength(0);
  });

  it('returns empty array when no duplicates', () => {
    const rows = [
      createRow('DRG-001', 2),
      createRow('DRG-002', 3),
    ];

    const duplicates = findDuplicates(rows, 'old');

    expect(duplicates).toHaveLength(0);
  });
});

describe('findBlankDrawingNumbers', () => {
  const createRow = (drawingNumber: string, row: number): DrawingRow => ({
    drawing_number: drawingNumber,
    title: 'Test',
    revision: '01',
    status: 'Approved',
    originalRow: row,
  });

  it('finds rows with blank drawing numbers', () => {
    const rows = [
      createRow('DRG-001', 2),
      createRow('', 3),
      createRow('   ', 4),
      createRow('DRG-002', 5),
    ];

    const blanks = findBlankDrawingNumbers(rows, 'old');

    expect(blanks).toEqual([3, 4]);
  });

  it('returns empty array when no blanks', () => {
    const rows = [
      createRow('DRG-001', 2),
      createRow('DRG-002', 3),
    ];

    const blanks = findBlankDrawingNumbers(rows, 'new');

    expect(blanks).toEqual([]);
  });
});