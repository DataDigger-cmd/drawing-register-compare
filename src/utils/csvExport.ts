import type { ComparisonRow } from '../types';

const FORMULA_PREFIXES = ['=', '+', '-', '@'] as const;

export function exportComparisonToCSV(comparisons: ComparisonRow[]): string {
  const headers = [
    'Drawing Number',
    'Status',
    'Old Title',
    'New Title',
    'Old Revision',
    'New Revision',
    'Old Status',
    'New Status',
    'Changed Fields',
  ];

  const rows = comparisons.map(comp => {
    const oldVals = comp.oldValues;
    const newVals = comp.newValues;

    return [
      escapeCSV(comp.drawingNumber),
      escapeCSV(comp.status),
      escapeCSV(oldVals?.title ?? ''),
      escapeCSV(newVals?.title ?? ''),
      escapeCSV(oldVals?.revision ?? ''),
      escapeCSV(newVals?.revision ?? ''),
      escapeCSV(oldVals?.status ?? ''),
      escapeCSV(newVals?.status ?? ''),
      escapeCSV(comp.changedFields.join(', ')),
    ];
  });

  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
}

function protectAgainstFormulaInjection(value: string): string {
  // Prefix with single quote if value starts with formula trigger characters
  // This forces spreadsheet applications to treat the cell as text
  const trimmed = value.trimStart();
  if (FORMULA_PREFIXES.some(prefix => trimmed.startsWith(prefix))) {
    return `'` + value;
  }
  return value;
}

function escapeCSV(value: string): string {
  // First, protect against formula injection
  const protectedValue = protectAgainstFormulaInjection(value);

  // Spreadsheet-safe: escape double quotes by doubling them, wrap in quotes if contains comma, quote, or newline
  const needsQuotes = /[",\n\r]/.test(protectedValue);
  const escaped = protectedValue.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

export function downloadCSV(content: string, filename: string): void {
  // Add BOM for Excel compatibility with UTF-8
  const bom = '\uFEFF';
  const blob = new Blob([bom + content], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}