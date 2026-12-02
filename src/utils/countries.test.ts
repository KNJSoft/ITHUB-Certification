import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COUNTRIES,
  findCountryByNameOrCode,
  formatCountryDisplay,
  getCountryFlag,
} from './countries.ts';

test('COUNTRIES contains unique codes and includes Togo, Bénin, France', () => {
  assert.ok(COUNTRIES.length >= 180);
  const codes = new Set(COUNTRIES.map((c) => c.code));
  assert.equal(codes.size, COUNTRIES.length);
  assert.ok(codes.has('TG'));
  assert.ok(codes.has('BJ'));
  assert.ok(codes.has('FR'));
});

test('getCountryFlag builds regional indicator emoji from ISO alpha-2 codes', () => {
  assert.equal(getCountryFlag('TG'), '🇹🇬');
  assert.equal(getCountryFlag('bj'), '🇧🇯');
  assert.equal(getCountryFlag('FR'), '🇫🇷');
  assert.equal(getCountryFlag(''), '');
  assert.equal(getCountryFlag('INVALID'), '');
});

test('findCountryByNameOrCode resolves ISO codes, accented French names, and English GeoIP aliases', () => {
  assert.deepEqual(findCountryByNameOrCode(null, 'TG'), { code: 'TG', name: 'Togo' });
  assert.deepEqual(findCountryByNameOrCode('Benin', null), { code: 'BJ', name: 'Bénin' });
  assert.deepEqual(findCountryByNameOrCode('Ivory Coast', null), { code: 'CI', name: "Côte d'Ivoire" });
  assert.deepEqual(findCountryByNameOrCode('United States', null), { code: 'US', name: 'États-Unis' });
  assert.deepEqual(findCountryByNameOrCode('République démocratique du Congo', null), {
    code: 'CD',
    name: 'Congo (RDC)',
  });
  assert.equal(findCountryByNameOrCode('UnknownLand', null), null);
});

test('formatCountryDisplay formats flag + canonical French name or fallback', () => {
  assert.equal(formatCountryDisplay('Togo', 'TG'), '🇹🇬 Togo');
  assert.equal(formatCountryDisplay('Benin', null), '🇧🇯 Bénin');
  assert.equal(formatCountryDisplay(null, null), 'Non renseigné');
});
