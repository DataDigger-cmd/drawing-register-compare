import { describe, it, expect } from 'vitest';
import { exportComparisonToCSV } from './csvExport';
import type { ComparisonRow, DrawingRow } from '../types';

const createDrawingRow = (overrides: Partial<DrawingRow> = {}): DrawingRow => ({
  drawing_number: 'DRG-001',
  title: 'Foundation Plan',
  revision: '01',
  status: 'Approved',
  originalRow: 2,
  ...overrides,
});

const createComparisonRow = (overrides: Partial<ComparisonRow> = {}): ComparisonRow => ({
  drawingNumber: 'DRG-001',
  status: 'unchanged',
  oldValues: createDrawingRow(),
  newValues: createDrawingRow(),
  changedFields: [],
  ...overrides,
});

describe('exportComparisonToCSV', () => {
  it('exports basic comparison with headers', () => {
    const comparisons = [
      createComparisonRow({ drawingNumber: 'DRG-001', status: 'unchanged' }),
    ];

    const csv = exportComparisonToCSV(comparisons);

    expect(csv).toContain('Drawing Number,Status,Old Title,New Title,Old Revision,New Revision,Old Status,New Status,Changed Fields');
    expect(csv).toContain('DRG-001,unchanged,Foundation Plan,Foundation Plan,01,01,Approved,Approved,');
  });

  it('exports added rows with empty old values', () => {
    const comparisons = [
      createComparisonRow({
        drawingNumber: 'DRG-002',
        status: 'added',
        oldValues: null,
        newValues: createDrawingRow({ drawing_number: 'DRG-002', title: 'New Plan' }),
      }),
    ];

    const csv = exportComparisonToCSV(comparisons);

    expect(csv).toContain('DRG-002,added,,New Plan,,01,,Approved,');
  });

  it('exports removed rows with empty new values', () => {
    const comparisons = [
      createComparisonRow({
        drawingNumber: 'DRG-003',
        status: 'removed',
        oldValues: createDrawingRow({ drawing_number: 'DRG-003', title: 'Old Plan' }),
        newValues: null,
      }),
    ];

    const csv = exportComparisonToCSV(comparisons);

    expect(csv).toContain('DRG-003,removed,Old Plan,,01,,Approved,,');
  });

  it('exports changed rows with changed fields', () => {
    const comparisons = [
      createComparisonRow({
        drawingNumber: 'DRG-001',
        status: 'changed',
        oldValues: createDrawingRow({ title: 'Old Title', revision: '01', status: 'Approved' }),
        newValues: createDrawingRow({ title: 'New Title', revision: '02', status: 'For Review' }),
        changedFields: ['title', 'revision', 'status'],
      }),
    ];

    const csv = exportComparisonToCSV(comparisons);

    expect(csv).toContain('DRG-001,changed,Old Title,New Title,01,02,Approved,For Review,"title, revision, status"');
  });

  it('escapes fields containing commas', () => {
    const comparisons = [
      createComparisonRow({
        oldValues: createDrawingRow({ title: 'Plan, with comma' }),
        newValues: createDrawingRow({ title: 'Plan, with comma' }),
      }),
    ];

    const csv = exportComparisonToCSV(comparisons);

    expect(csv).toContain('"Plan, with comma"');
  });

  it('escapes fields containing double quotes', () => {
    const comparisons = [
      createComparisonRow({
        oldValues: createDrawingRow({ title: 'Plan "A"' }),
        newValues: createDrawingRow({ title: 'Plan "A"' }),
      }),
    ];

    const csv = exportComparisonToCSV(comparisons);

    expect(csv).toContain('"Plan ""A"""');
  });

  it('escapes fields containing newlines', () => {
    const comparisons = [
      createComparisonRow({
        oldValues: createDrawingRow({ title: 'Line 1\nLine 2' }),
        newValues: createDrawingRow({ title: 'Line 1\nLine 2' }),
      }),
    ];

    const csv = exportComparisonToCSV(comparisons);

    expect(csv).toContain('"Line 1\nLine 2"');
  });

  it('does not quote simple fields', () => {
    const comparisons = [
      createComparisonRow({
        oldValues: createDrawingRow({ title: 'Simple Title' }),
        newValues: createDrawingRow({ title: 'Simple Title' }),
      }),
    ];

    const csv = exportComparisonToCSV(comparisons);

    // Should not have extra quotes around simple fields
    expect(csv).toContain('Simple Title');
    // But should not be double-quoted
    const lines = csv.split('\n');
    const dataLine = lines[1];
    expect(dataLine).not.toContain('"Simple Title"');
  });

  it('handles empty comparisons array', () => {
    const csv = exportComparisonToCSV([]);

    expect(csv).toBe('Drawing Number,Status,Old Title,New Title,Old Revision,New Revision,Old Status,New Status,Changed Fields');
  });

  it('includes BOM-ready output (UTF-8)', () => {
    const comparisons = [
      createComparisonRow({
        oldValues: createDrawingRow({ title: 'Plan with émojis 🎯' }),
        newValues: createDrawingRow({ title: 'Plan with émojis 🎯' }),
      }),
    ];

    const csv = exportComparisonToCSV(comparisons);

    expect(csv).toContain('émojis 🎯');
  });

  describe('formula injection protection', () => {
    it('prefixes values starting with = with single quote', () => {
      const comparisons = [
        createComparisonRow({
          oldValues: createDrawingRow({ title: '=SUM(A1:A10)' }),
          newValues: createDrawingRow({ title: '=SUM(A1:A10)' }),
        }),
      ];

      const csv = exportComparisonToCSV(comparisons);

      // Should be prefixed with single quote (not quoted since no special chars)
      expect(csv).toContain("'=SUM(A1:A10)");
    });

    it('prefixes values starting with + with single quote', () => {
      const comparisons = [
        createComparisonRow({
          oldValues: createDrawingRow({ title: '+1-2' }),
          newValues: createDrawingRow({ title: '+1-2' }),
        }),
      ];

      const csv = exportComparisonToCSV(comparisons);

      expect(csv).toContain("'+1-2");
    });

    it('prefixes values starting with - with single quote', () => {
      const comparisons = [
        createComparisonRow({
          oldValues: createDrawingRow({ title: "-cmd|' /C calc'!A0" }),
          newValues: createDrawingRow({ title: "-cmd|' /C calc'!A0" }),
        }),
      ];

      const csv = exportComparisonToCSV(comparisons);

      expect(csv).toContain("'-cmd|' /C calc'!A0");
    });

    it('prefixes values starting with @ with single quote', () => {
      const comparisons = [
        createComparisonRow({
          oldValues: createDrawingRow({ title: '@SUM(1,2)' }),
          newValues: createDrawingRow({ title: '@SUM(1,2)' }),
        }),
      ];

      const csv = exportComparisonToCSV(comparisons);

      expect(csv).toContain("'@SUM(1,2)");
    });

    it('does not prefix normal values', () => {
      const comparisons = [
        createComparisonRow({
          oldValues: createDrawingRow({ title: 'Normal text' }),
          newValues: createDrawingRow({ title: 'Normal text' }),
        }),
      ];

      const csv = exportComparisonToCSV(comparisons);

      expect(csv).toContain('Normal text');
      expect(csv).not.toContain("'Normal");
    });

    it('protects values with leading whitespace before formula char', () => {
      // trimStart removes leading whitespace, so formula char at start after trim
      const comparisons = [
        createComparisonRow({
          oldValues: createDrawingRow({ title: '  =SUM(A1)' }),
          newValues: createDrawingRow({ title: '  =SUM(A1)' }),
        }),
      ];

      const csv = exportComparisonToCSV(comparisons);

      // Should still be protected since trimStart removes leading whitespace
      expect(csv).toContain("'  =SUM(A1)");
    });

    it('protects drawing numbers that look like formulas', () => {
      const comparisons = [
        createComparisonRow({
          drawingNumber: '=1+1',
          oldValues: createDrawingRow({ drawing_number: '=1+1' }),
          newValues: createDrawingRow({ drawing_number: '=1+1' }),
        }),
      ];

      const csv = exportComparisonToCSV(comparisons);

      expect(csv).toContain("'=1+1");
    });

    it('protects changedFields that look like formulas', () => {
      const comparisons = [
        createComparisonRow({
          oldValues: createDrawingRow({ title: 'Old' }),
          newValues: createDrawingRow({ title: 'New' }),
          changedFields: ['=HYPERLINK("http://evil.com")' as keyof DrawingRow],
        }),
      ];

      const csv = exportComparisonToCSV(comparisons);

      // Contains quotes so will be CSV-quoted, and formula-protected
      expect(csv).toContain('\'=HYPERLINK(""http://evil.com"")');
    });
  });
});