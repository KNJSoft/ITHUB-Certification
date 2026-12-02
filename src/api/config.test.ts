import test from 'node:test';
import assert from 'node:assert/strict';
import { getRefreshTokenUrl, resolveApiBaseUrl } from './config.ts';

test('resolveApiBaseUrl falls back to production API URL when unset', () => {
  assert.equal(resolveApiBaseUrl(undefined), 'https://hubit.pythonanywhere.com/api/');
  assert.equal(resolveApiBaseUrl('   '), 'https://hubit.pythonanywhere.com/api/');
});

test('resolveApiBaseUrl normalizes bare hostnames, origins, and trailing slashes', () => {
  assert.equal(
    resolveApiBaseUrl('hubit.pythonanywhere.com'),
    'https://hubit.pythonanywhere.com/api/',
  );
  assert.equal(
    resolveApiBaseUrl('https://hubit.pythonanywhere.com'),
    'https://hubit.pythonanywhere.com/api/',
  );
  assert.equal(
    resolveApiBaseUrl('https://hubit.pythonanywhere.com/api'),
    'https://hubit.pythonanywhere.com/api/',
  );
  assert.equal(
    resolveApiBaseUrl('http://127.0.0.1:8000/api/'),
    'http://127.0.0.1:8000/api/',
  );
  assert.equal(resolveApiBaseUrl('/api'), '/api/');
});

test('getRefreshTokenUrl builds refresh endpoint from configured base URL', () => {
  assert.equal(
    getRefreshTokenUrl('https://hubit.pythonanywhere.com/api'),
    'https://hubit.pythonanywhere.com/api/auth/token/refresh/',
  );
  assert.equal(
    getRefreshTokenUrl('hubit.pythonanywhere.com'),
    'https://hubit.pythonanywhere.com/api/auth/token/refresh/',
  );
});
