import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/environment.ts';

export interface PdfSignatureResult {
  valid: boolean;
  error?: string;
  detectedType?: string;
  sha256?: string;
}

export function ensureUploadDirectory(dir = env.UPLOAD_DIRECTORY): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function validatePdfUpload(
  buffer: Buffer,
  originalName: string,
  mimeType: string,
  maxBytes = env.MAX_FILE_SIZE
): PdfSignatureResult {
  if (!buffer || buffer.length === 0) {
    return { valid: false, error: 'Uploaded file is empty.' };
  }

  if (buffer.length > maxBytes) {
    return {
      valid: false,
      error: `File exceeds the maximum allowed size (${Math.round(maxBytes / (1024 * 1024))} MB).`,
    };
  }

  const ext = path.extname(originalName || '').toLowerCase();
  if (ext !== '.pdf') {
    return { valid: false, error: 'Invalid file extension. Only .pdf documents are allowed.' };
  }

  const normalizedMime = (mimeType || '').split(';')[0].trim().toLowerCase();
  const allowedMimes = new Set([
    '',
    'application/pdf',
    'application/x-pdf',
    'application/acrobat',
    'applications/vnd.pdf',
    'text/pdf',
    'application/octet-stream',
  ]);
  if (!allowedMimes.has(normalizedMime)) {
    return {
      valid: false,
      error: `Invalid MIME type "${mimeType}". Expected application/pdf.`,
    };
  }

  // Reject Windows PE/MZ executables (.exe, .dll, .scr)
  if (buffer.length >= 2 && buffer[0] === 0x4d && buffer[1] === 0x5a) {
    return {
      valid: false,
      detectedType: 'Windows Executable (PE/MZ)',
      error: 'Security rejection: File signature matches a Windows executable (MZ) renamed as .pdf.',
    };
  }

  // Reject Linux ELF binaries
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
      error: 'Security rejection: ELF binary executable disguised as a PDF is not permitted.',
    };
  }

  // Reject Mach-O / Java class binaries
  if (
    buffer.length >= 4 &&
    ((buffer[0] === 0xfe && buffer[1] === 0xed && buffer[2] === 0xfa && (buffer[3] === 0xce || buffer[3] === 0xcf)) ||
      (buffer[0] === 0xcf && buffer[1] === 0xfa && buffer[2] === 0xed && buffer[3] === 0xfe) ||
      (buffer[0] === 0xca && buffer[1] === 0xfe && buffer[2] === 0xba && buffer[3] === 0xbe))
  ) {
    return {
      valid: false,
      detectedType: 'Mach-O / Java Binary',
      error: 'Security rejection: Executable binary signature detected.',
    };
  }

  // Reject ZIP / Office / JAR / APK archives
  if (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  ) {
    return {
      valid: false,
      detectedType: 'ZIP / Archive',
      error: 'Security rejection: Archive signature (PK) detected instead of a valid PDF.',
    };
  }

  const headAscii = buffer.subarray(0, Math.min(buffer.length, 1024)).toString('latin1');
  const trimmedHead = headAscii.replace(/^\xef\xbb\xbf/, '').trimStart();
  if (
    trimmedHead.startsWith('#!') ||
    trimmedHead.toLowerCase().startsWith('<!doctype') ||
    trimmedHead.toLowerCase().startsWith('<html') ||
    trimmedHead.toLowerCase().startsWith('<script')
  ) {
    return {
      valid: false,
      detectedType: 'Script / HTML',
      error: 'Security rejection: Script or HTML content disguised as a PDF is rejected.',
    };
  }

  // ISO 32000 permits %PDF- within the first 1024 bytes (after optional BOM/whitespace)
  if (!trimmedHead.includes('%PDF-')) {
    return {
      valid: false,
      detectedType: 'Invalid Binary',
      error: 'Invalid PDF file signature. Missing genuine %PDF- header.',
    };
  }

  const tail = buffer.subarray(Math.max(0, buffer.length - 32768)).toString('latin1');
  const headSample = buffer.subarray(0, Math.min(buffer.length, 262144)).toString('latin1');
  if (
    !tail.includes('%%EOF') &&
    !headSample.includes('obj') &&
    !headSample.includes('xref') &&
    !headSample.includes('/Catalog')
  ) {
    return {
      valid: false,
      error: 'Malformed PDF structure: missing PDF object or EOF markers.',
    };
  }

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  return { valid: true, detectedType: 'application/pdf', sha256 };
}

export function resolveSafeUploadPath(storageKey: string, baseDir = env.UPLOAD_DIRECTORY): string | null {
  if (!storageKey || !/^[a-zA-Z0-9_.\-]+$/.test(storageKey) || !storageKey.endsWith('.pdf')) {
    return null;
  }
  const normalizedBase = path.resolve(baseDir);
  const resolved = path.resolve(normalizedBase, storageKey);
  if (!resolved.startsWith(normalizedBase + path.sep)) {
    return null;
  }
  return resolved;
}

export function buildValidAcademicPdf(title: string, subtitle: string, lines: string[]): Buffer {
  const esc = (s: string) =>
    s
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      .replace(/[^\x20-\x7E]/g, ' ');

  const ops: string[] = [
    'BT',
    '/F1 16 Tf',
    '54 748 Td',
    `(${esc(title)}) Tj`,
    '0 -22 Td',
    '/F1 11 Tf',
    `(${esc(subtitle)}) Tj`,
    '0 -24 Td',
    '/F1 10 Tf',
  ];

  for (const line of lines) {
    ops.push(`(${esc(line)}) Tj`);
    ops.push('0 -16 Td');
  }
  ops.push('ET');

  const streamContent = ops.join('\n');
  const objects = [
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
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, 'latin1');
}
