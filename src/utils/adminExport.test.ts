import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvContent,
  escapeCsvCell,
  filterQuizAttempts,
  filterUsersList,
  sanitizeCsvFilename,
} from './adminExport';
import type { AdminQuizAttemptItem, UserListItem } from '../api/types';

test('escapeCsvCell handles nulls, quotes, delimiters, and formula injection', () => {
  assert.equal(escapeCsvCell(null), '');
  assert.equal(escapeCsvCell(undefined), '');
  assert.equal(escapeCsvCell('Data;Science'), '"Data;Science"');
  assert.equal(escapeCsvCell('He said "OK"'), '"He said ""OK"""');
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+cmd'), "'+cmd");
});

test('buildCsvContent emits UTF-8 BOM and semicolon-separated rows', () => {
  const csv = buildCsvContent(
    ['Nom', 'Score'],
    [
      ['Éric Tchandao', 92],
      ['Amina Diallo', '85%'],
    ]
  );
  assert.ok(csv.startsWith('\uFEFF'));
  const lines = csv.slice(1).split('\r\n');
  assert.deepEqual(lines, ['Nom;Score', 'Éric Tchandao;92', 'Amina Diallo;85%']);
});

test('sanitizeCsvFilename normalizes accents and unsafe characters', () => {
  assert.equal(sanitizeCsvFilename('Résultats Quiz #1 (2026)'), 'resultats-quiz-1-2026.csv');
  assert.equal(sanitizeCsvFilename('export-utilisateurs.csv'), 'export-utilisateurs.csv');
  assert.equal(sanitizeCsvFilename('   '), 'export-ithub.csv');
});

test('filterUsersList filters by search, role, and certification status', () => {
  const sample: UserListItem[] = [
    {
      id: '1',
      email: 'alice@ithub.bj',
      first_name: 'Alice',
      last_name: 'Koffi',
      role: 'student',
      created_at: '2026-01-01',
      certifications_count: 2,
    },
    {
      id: '2',
      email: 'bob@ithub.bj',
      first_name: 'Bob',
      last_name: 'Mensah',
      role: 'student',
      created_at: '2026-01-02',
      certifications_count: 0,
    },
    {
      id: '3',
      email: 'admin@ithub.bj',
      first_name: 'Claire',
      last_name: 'Admin',
      role: 'admin',
      created_at: '2026-01-03',
      certifications_count: 0,
    },
  ];

  assert.equal(filterUsersList(sample, { role: 'student', certified: 'yes' }).length, 1);
  assert.equal(filterUsersList(sample, { role: 'student', certified: 'no' })[0].id, '2');
  assert.equal(filterUsersList(sample, { search: 'claire', role: 'admin' })[0].id, '3');
});

test('filterQuizAttempts filters by student search and passed/failed status', () => {
  const attempts: AdminQuizAttemptItem[] = [
    {
      id: 'a1',
      user_id: 'u1',
      student_name: 'Alice Koffi',
      student_email: 'alice@ithub.bj',
      score: 90,
      passed: true,
      attempt_date: '2026-05-01T10:00:00Z',
      certified: true,
    },
    {
      id: 'a2',
      user_id: 'u2',
      student_name: 'Bob Mensah',
      student_email: 'bob@ithub.bj',
      score: 45,
      passed: false,
      attempt_date: '2026-05-01T11:00:00Z',
      certified: false,
    },
  ];

  assert.equal(filterQuizAttempts(attempts, { status: 'passed' }).length, 1);
  assert.equal(filterQuizAttempts(attempts, { status: 'failed' })[0].id, 'a2');
  assert.equal(filterQuizAttempts(attempts, { search: 'alice', status: 'all' })[0].id, 'a1');
});
