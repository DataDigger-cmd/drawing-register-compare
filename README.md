# Drawing Register Compare

Compare two drawing register CSV files (old vs new) and see what changed — all locally in your browser. No data leaves your machine.

[![License: GPL-3.0-or-later](https://img.shields.io/badge/License-GPL--3.0--or--later-blue.svg)](https://spdx.org/licenses/GPL-3.0-or-later.html)

Copyright (C) 2026 Abid Shaikh

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.

## Features

- **Local-only processing** — CSV files never leave your browser
- **Smart matching** — Drawing numbers matched case-insensitively with whitespace trimming
- **Revision fidelity** — Revisions treated as text (`01` ≠ `1`)
- **Four-way diff** — Added, Removed, Changed, Unchanged with side-by-side values
- **Duplicate detection** — Blocks comparison until duplicate drawing numbers are fixed (shows row numbers)
- **Blank detection** — Reports rows with empty drawing numbers
- **Safe CSV export** — Formula-injection protected, UTF-8 BOM for Excel compatibility
- **Sample data included** — Two fictional registers to try immediately

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

Open http://localhost:5173 in your browser.

## CSV Format

Your CSV files must have these four columns (case-insensitive, order doesn't matter):

| Column | Description | Example |
|--------|-------------|---------|
| `drawing_number` | Unique identifier for the drawing | `DRG-001`, `A-101` |
| `title` | Drawing title/description | `Foundation Plan` |
| `revision` | Revision code (treated as text) | `01`, `A`, `Rev 2` |
| `status` | Current status | `Approved`, `For Review`, `Issued` |

**Example:**
```csv
drawing_number,title,revision,status
DRG-001,Foundation Plan,01,Approved
DRG-002,Ground Floor Plan,02,For Review
DRG-003,"Section A-A, Detail",01,Approved
```

### Format Rules

- **Quoted fields** — Use double quotes for values containing commas or quotes
- **Escaped quotes** — Double up quotes inside quoted fields: `""Plan ""A""""`
- **Line endings** — CRLF (`\r\n`) and LF (`\n`) both supported
- **Whitespace** — Leading/trailing spaces trimmed from all fields
- **Blank lines** — Ignored between data rows

## Walkthrough with Sample Data

The project includes two fictional registers in `public/samples/`:

### 1. Load the Samples

Click **"Load Old Sample"** and **"Load New Sample"** buttons, or drag the files from `public/samples/` onto the upload areas.

- **Old Register** (`old_register.csv`) — 10 drawings, revisions 01–02
- **New Register** (`new_register.csv`) — 12 drawings, some revisions bumped, 2 new drawings added

### 2. Compare

Click **"Compare Registers"**. You'll see:

| Status | Count | What Happened |
|--------|-------|---------------|
| 🟢 **Added** | 2 | `DRG-011` (Stair Connection), `DRG-012` (Window Head) — new in new register |
| 🔴 **Removed** | 0 | None removed in this example |
| 🟡 **Changed** | 3 | `DRG-002` (rev 02→03), `DRG-003` (status For Review→Approved), `DRG-005` (rev 01→02) |
| 🔵 **Unchanged** | 7 | Drawings with identical data in both registers |

### 3. Inspect Changes

The table shows old vs new values side by side. Changed fields are highlighted:
- **Old value** — strikethrough, red
- **New value** — bold, green
- **Arrow** (→) indicates the change direction

### 4. Export Results

Click **"Export to CSV"** to download a spreadsheet-safe comparison report:

```csv
Drawing Number,Status,Old Title,New Title,Old Revision,New Revision,Old Status,New Status,Changed Fields
DRG-001,Unchanged,Foundation Plan,Foundation Plan,01,01,Approved,Approved,
DRG-002,Changed,Ground Floor Plan,Ground Floor Plan,02,03,Approved,Approved,revision
DRG-011,Added,,Detail - Stair Connection,,01,,For Review,
```

The export includes:
- Formula-injection protection (prefixes `=`, `+`, `-`, `@` with `'`)
- UTF-8 BOM for correct Excel encoding
- Proper CSV escaping (quotes doubled, fields with commas quoted)

## Duplicate Handling

If either CSV contains the same drawing number twice (case-insensitive), comparison is **blocked** and you'll see:

```
⚠ Duplicate Drawing Numbers Found
Fix the duplicates below before comparing:

• DRG-001 appears 2 times in old register at row(s): 2, 5
```

Fix your CSV (remove or merge duplicates) and reload.

## Blank Drawing Numbers

Rows with empty `drawing_number` are reported but excluded from comparison:

```
⚠ Blank Drawing Numbers
The following rows have empty drawing numbers and will be ignored:

• Old register: row(s) 3, 7
```

## Security: Formula Injection Protection

Exported CSVs are protected against [CSV injection](https://owasp.org/www-community/attacks/CSV_Injection) (formula injection). Any cell starting with `=`, `+`, `-`, or `@` is prefixed with a single quote (`'`), forcing spreadsheet apps to treat it as text.

| Input Value | Exported Value |
|-------------|----------------|
| `=SUM(A1:A10)` | `'=SUM(A1:A10)` |
| `+1-2` | `'+1-2` |
| `-cmd|' /C calc'!A0` | `'-cmd|' /C calc'!A0` |
| `@SUM(1,2)` | `'@SUM(1,2)` |
| `Normal text` | `Normal text` (unchanged) |

## Development

```bash
# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Lint
npm run lint

# Auto-fix lint issues
npm run lint:fix

# Production build
npm run build

# Preview production build
npm run preview
```

## Project Structure

```
src/
├── App.tsx                 # Main UI component
├── types.ts                # TypeScript interfaces
├── utils/
│   ├── csvParser.ts        # CSV parsing with quoted field support
│   ├── comparison.ts       # Register comparison logic
│   ├── csvExport.ts        # Safe CSV export with formula protection
│   └── *.test.ts           # Unit tests (38 tests)
├── test/setup.ts           # Vitest setup
└── index.css / App.css     # Styles
public/
├── samples/
│   ├── old_register.csv    # 10-drawing fictional register
│   └── new_register.csv    # 12-drawing updated register
```

## License

GPL-3.0-or-later — see [LICENSE](LICENSE) for details.

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.

## Privacy

**No data leaves your browser.** All parsing, comparison, and export happen locally via the FileReader API and Blob downloads. No network requests are made except to fetch the local sample files.