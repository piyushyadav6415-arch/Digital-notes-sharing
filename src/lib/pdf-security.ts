import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const PDF_STORAGE_DIR = path.resolve(process.cwd(), 'storage', 'pdfs');
export const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB

export function ensurePdfStorageDir(): void {
  if (!fs.existsSync(PDF_STORAGE_DIR)) {
    fs.mkdirSync(PDF_STORAGE_DIR, { recursive: true });
  }
}

export interface PdfValidationResult {
  valid: boolean;
  error?: string;
  sha256?: string;
  detectedType?: string;
}

/**
 * Validates that an uploaded file is a genuine PDF document by checking:
 * 1. Extension (.pdf)
 * 2. MIME type (application/pdf)
 * 3. Actual file magic bytes (%PDF-) and rejection of executable/script signatures (MZ, ELF, Mach-O, PKZIP, scripts)
 * 4. PDF structural EOF/catalog markers
 */
export function validatePdfBuffer(
  buffer: Buffer,
  originalName: string,
  mimeType: string
): PdfValidationResult {
  if (!buffer || buffer.length === 0) {
    return { valid: false, error: 'Uploaded file is empty.' };
  }

  if (buffer.length > MAX_PDF_BYTES) {
    return { valid: false, error: 'File exceeds the 15 MB maximum upload limit.' };
  }

  const ext = path.extname(originalName || '').toLowerCase();
  if (ext !== '.pdf') {
    return { valid: false, error: 'Invalid file extension. Only .pdf files are accepted.' };
  }

  if (mimeType !== 'application/pdf') {
    return { valid: false, error: `Invalid MIME type (${mimeType}). Expected application/pdf.` };
  }

  // Check dangerous executable and archive magic bytes first
  if (buffer.length >= 2 && buffer[0] === 0x4d && buffer[1] === 0x5a) {
    return {
      valid: false,
      detectedType: 'Windows Executable (PE/MZ)',
      error: 'Security rejection: File signature matches a Windows executable (MZ) disguised with a .pdf extension.',
    };
  }

  if (
    buffer.length >= 4 &&
    buffer[0] === 0x7f &&
    buffer[1] === 0x45 &&
    buffer[2] === 0x4c &&
    buffer[3] === 0x46
  ) {
    return {
      valid: false,
      detectedType: 'Linux Executable (ELF)',
      error: 'Security rejection: File signature matches an ELF executable disguised as a PDF.',
    };
  }

  if (
    buffer.length >= 4 &&
    ((buffer[0] === 0xfe && buffer[1] === 0xed && buffer[2] === 0xfa && (buffer[3] === 0xce || buffer[3] === 0xcf)) ||
      (buffer[0] === 0xcf && buffer[1] === 0xfa && buffer[2] === 0xed && buffer[3] === 0xfe) ||
      (buffer[0] === 0xca && buffer[1] === 0xfe && buffer[2] === 0xba && buffer[3] === 0xbe))
  ) {
    return {
      valid: false,
      detectedType: 'Mach-O / Java Binary',
      error: 'Security rejection: Binary executable signature detected.',
    };
  }

  if (buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
    return {
      valid: false,
      detectedType: 'ZIP/JAR/APK Archive',
      error: 'Security rejection: Archive signature (PK) detected instead of a genuine PDF.',
    };
  }

  const headAscii = buffer.subarray(0, Math.min(buffer.length, 64)).toString('latin1');
  if (
    headAscii.startsWith('#!') ||
    headAscii.trimStart().toLowerCase().startsWith('<!doctype') ||
    headAscii.trimStart().toLowerCase().startsWith('<html') ||
    headAscii.trimStart().toLowerCase().startsWith('<script')
  ) {
    return {
      valid: false,
      detectedType: 'Script / HTML',
      error: 'Security rejection: Script or HTML content disguised as a PDF is not permitted.',
    };
  }

  // Must start with %PDF- magic signature (0x25 0x50 0x44 0x46 0x2D)
  if (!headAscii.startsWith('%PDF-')) {
    return {
      valid: false,
      detectedType: 'Unknown / Non-PDF Binary',
      error: 'Invalid PDF file signature. Genuine PDF header (%PDF-) was not found.',
    };
  }

  // Check PDF structural markers (object/catalog/trailer)
  const sampleTail = buffer.subarray(Math.max(0, buffer.length - 4096)).toString('latin1');
  const fullSample = buffer.subarray(0, Math.min(buffer.length, 65536)).toString('latin1');
  if (!sampleTail.includes('%%EOF') && !fullSample.includes('obj')) {
    return {
      valid: false,
      error: 'Malformed PDF structure: missing PDF object or EOF markers.',
    };
  }

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  return { valid: true, sha256, detectedType: 'application/pdf' };
}

/**
 * Resolves a fileKey safely inside PDF_STORAGE_DIR using path confinement.
 */
export function resolveSafePdfPath(fileKey: string): string | null {
  if (!fileKey || !/^[a-zA-Z0-9_.\-]+$/.test(fileKey)) {
    return null;
  }
  if (!fileKey.endsWith('.pdf')) {
    return null;
  }
  const resolved = path.resolve(PDF_STORAGE_DIR, fileKey);
  if (!resolved.startsWith(PDF_STORAGE_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

/**
 * Generates a clean, valid PDF buffer from structured academic text for seeded campus notes.
 */
export function buildValidPdfBuffer(title: string, subtitle: string, lines: string[]): Buffer {
  const escapePdfText = (input: string) =>
    input
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      .replace(/[^\x20-\x7E]/g, ' ');

  const textOps: string[] = [
    'BT',
    '/F1 16 Tf',
    '54 748 Td',
    `(${escapePdfText(title)}) Tj`,
    '0 -22 Td',
    '/F1 11 Tf',
    `(${escapePdfText(subtitle)}) Tj`,
    '0 -24 Td',
    '/F1 10 Tf',
  ];

  for (const line of lines) {
    textOps.push(`(${escapePdfText(line)}) Tj`);
    textOps.push('0 -16 Td');
  }
  textOps.push('ET');

  const streamContent = textOps.join('\n');
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'latin1')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, 'latin1');
}

/**
 * Lightweight plain-text extractor for uncompressed/simple PDFs (used in Demo Mode fallback).
 */
export function extractTextHintFromPdf(buffer: Buffer): string {
  const raw = buffer.toString('latin1');
  const matches = raw.match(/\(([^()]{3,160})\)\s*Tj/g) || [];
  const extracted = matches
    .map((m) => m.replace(/^\(/, '').replace(/\)\s*Tj$/, '').replace(/\\([()\\])/g, '$1'))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  return extracted.slice(0, 3000);
}
