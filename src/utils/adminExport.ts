import type { AdminQuizAttemptItem, UserListItem } from '../api/types';

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = String(value);

  // Guard against spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }

  if (/[;"\n\r,]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildCsvContent(
  headers: string[],
  rows: unknown[][],
  delimiter: string = ';'
): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(delimiter);
  const dataLines = rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(delimiter));
  return '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
}

export function sanitizeCsvFilename(rawName: string): string {
  const withoutExt = rawName.trim().replace(/\.csv$/i, '');
  const cleaned = withoutExt
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const base = cleaned || 'export-ithub';
  return `${base}.csv`;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: unknown[][],
  delimiter: string = ';'
): void {
  const csv = buildCsvContent(headers, rows, delimiter);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', sanitizeCsvFilename(filename));
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function filterUsersList(
  users: UserListItem[],
  options: { search?: string; role?: string; certified?: string }
): UserListItem[] {
  const search = (options.search || '').trim().toLowerCase();
  const role = options.role || 'all';
  const certified = options.certified || 'all';

  return users.filter((u) => {
    const fullName = `${u.first_name || ''} ${u.last_name || ''}`.toLowerCase();
    const matchesSearch =
      !search ||
      fullName.includes(search) ||
      (u.email || '').toLowerCase().includes(search);

    const matchesRole = role === 'all' || u.role === role;

    const certCount = Number(u.certifications_count || 0);
    const matchesCertified =
      certified === 'all' ||
      (certified === 'yes' && certCount > 0) ||
      (certified === 'no' && certCount === 0);

    return matchesSearch && matchesRole && matchesCertified;
  });
}

export function filterQuizAttempts(
  attempts: AdminQuizAttemptItem[],
  options: { search?: string; status?: 'all' | 'passed' | 'failed' }
): AdminQuizAttemptItem[] {
  const search = (options.search || '').trim().toLowerCase();
  const status = options.status || 'all';

  return attempts.filter((a) => {
    const matchesSearch =
      !search ||
      a.student_name.toLowerCase().includes(search) ||
      a.student_email.toLowerCase().includes(search);
    const matchesStatus =
      status === 'all' ||
      (status === 'passed' && a.passed) ||
      (status === 'failed' && !a.passed);
    return matchesSearch && matchesStatus;
  });
}
