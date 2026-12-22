import type { DrawingRow, ParsedCSV } from '../types';

const REQUIRED_COLUMNS = ['drawing_number', 'title', 'revision', 'status'];

export function parseCSV(csvText: string): ParsedCSV {
  const errors: string[] = [];
  const rows: DrawingRow[] = [];

  if (!csvText.trim()) {
    errors.push('CSV file is empty');
    return { rows, errors };
  }

  const lines = splitCSVLines(csvText);
  if (lines.length === 0) {
    errors.push('CSV file has no content');
    return { rows, errors };
  }

  // Parse header (lines[0] exists because we checked length above)
  const header = parseCSVLine(lines[0]!);
  const headerLower = header.map(h => h.trim().toLowerCase());

  // Validate required columns
  const missingColumns = REQUIRED_COLUMNS.filter(
    col => !headerLower.includes(col.toLowerCase())
  );
  if (missingColumns.length > 0) {
    errors.push(`Missing required columns: ${missingColumns.join(', ')}`);
    return { rows, errors };
  }

  // Get column indices (validated above, so all should be >= 0)
  const colIndices = REQUIRED_COLUMNS.map(col =>
    headerLower.findIndex(h => h === col.toLowerCase())
  ) as [number, number, number, number];

  // Parse data rows
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]!.trim();
    if (!line) continue; // Skip empty lines

    const fields = parseCSVLine(line);
    if (fields.length < header.length) {
      // Pad with empty strings if fewer fields than header
      while (fields.length < header.length) fields.push('');
    }

    const drawingNumber = (fields[colIndices[0]] ?? '').trim();
    const title = (fields[colIndices[1]] ?? '').trim();
    const revision = (fields[colIndices[2]] ?? '').trim();
    const status = (fields[colIndices[3]] ?? '').trim();

    rows.push({
      drawing_number: drawingNumber,
      title,
      revision,
      status,
      originalRow: i + 1, // 1-indexed row number (header is row 1)
    });
  }

  return { rows, errors };
}

function splitCSVLines(text: string): string[] {
  const lines: string[] = [];
  let currentLine = '';
  let inQuotes = false;
  let i = 0;

  while (i < text.length) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        // Escaped quote - add both quotes
        currentLine += '""';
        i += 2;
        continue;
      }
      inQuotes = !inQuotes;
      currentLine += char; // Keep the quote character
    } else if (char === '\n' && !inQuotes) {
      lines.push(currentLine);
      currentLine = '';
    } else if (char === '\r' && !inQuotes) {
      // Handle \r\n or \r
      if (nextChar === '\n') {
        i++; // Skip the \n
      }
      lines.push(currentLine);
      currentLine = '';
    } else {
      currentLine += char;
    }
    i++;
  }

  // Add the last line if there's content
  if (currentLine || text.endsWith('\n') || text.endsWith('\r')) {
    lines.push(currentLine);
  }

  return lines;
}

function parseCSVLine(line: string): string[] {
  const fields: string[] = [];
  let currentField = '';
  let inQuotes = false;
  let i = 0;

  while (i < line.length) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        // Escaped quote ("")
        currentField += '"';
        i += 2;
        continue;
      }
      inQuotes = !inQuotes;
      // Don't add the quote character to the field
    } else if (char === ',' && !inQuotes) {
      fields.push(currentField);
      currentField = '';
    } else {
      currentField += char;
    }
    i++;
  }

  fields.push(currentField);
  return fields;
}

export function normalizeDrawingNumber(drawingNumber: string): string {
  return drawingNumber.trim().toLowerCase();
}

export function findDuplicates(rows: DrawingRow[], fileLabel: 'old' | 'new'): { drawingNumber: string; rowNumbers: number[]; file: 'old' | 'new' }[] {
  const seen = new Map<string, number[]>();

  for (const row of rows) {
    const normalized = normalizeDrawingNumber(row.drawing_number);
    if (!normalized) continue; // Skip blank drawing numbers for duplicate check
    if (!seen.has(normalized)) {
      seen.set(normalized, []);
    }
    seen.get(normalized)!.push(row.originalRow);
  }

  const duplicates: { drawingNumber: string; rowNumbers: number[]; file: 'old' | 'new' }[] = [];
  for (const [drawingNumber, rowNumbers] of seen.entries()) {
    if (rowNumbers.length > 1) {
      duplicates.push({ drawingNumber, rowNumbers, file: fileLabel });
    }
  }

  return duplicates;
}

export function findBlankDrawingNumbers(rows: DrawingRow[], _fileLabel: 'old' | 'new'): number[] {
  return rows
    .filter(row => !row.drawing_number.trim())
    .map(row => row.originalRow);
}