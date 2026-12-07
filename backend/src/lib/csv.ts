/**
 * Minimal CSV parse/serialize helpers for the alpha import/export slice.
 * Handles quoted fields, escaped quotes (""), commas and CRLF/LF inside
 * quoted values. No external dependencies (zero-cost guardrail).
 */

/** Parses CSV text into rows of string cells. Returns [] for empty input. */
export function parseCsv(text: string): string[][] {
	if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // strip BOM
	const rows: string[][] = [];
	let row: string[] = [];
	let field = "";
	let inQuotes = false;

	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (inQuotes) {
			if (ch === '"') {
				if (text[i + 1] === '"') {
					field += '"';
					i++;
				} else {
					inQuotes = false;
				}
			} else {
				field += ch;
			}
			continue;
		}
		if (ch === '"') {
			inQuotes = true;
		} else if (ch === ",") {
			row.push(field);
			field = "";
		} else if (ch === "\n") {
			row.push(field);
			rows.push(row);
			row = [];
			field = "";
		} else if (ch === "\r") {
			if (text[i + 1] === "\n") i++; // consume CRLF as one newline
			row.push(field);
			rows.push(row);
			row = [];
			field = "";
		} else {
			field += ch;
		}
	}
	if (field.length > 0 || row.length > 0) {
		row.push(field);
		rows.push(row);
	}
	// Drop fully empty rows (e.g. trailing newline).
	return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

function escapeCell(value: string | number | null | undefined): string {
	const s = value === null || value === undefined ? "" : String(value);
	return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Serializes rows to CSV text with a trailing newline. */
export function toCsv(
	rows: readonly (readonly (string | number | null | undefined)[])[],
): string {
	return rows.map((r) => r.map(escapeCell).join(",")).join("\n") + "\n";
}
