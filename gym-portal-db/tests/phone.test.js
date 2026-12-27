import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMobileNumber, parseAndNormalizeMobile } from '../src/phone.js';

test('normalizeMobileNumber normalizes country code and strips formatting', () => {
  assert.equal(normalizeMobileNumber('+91', '098765-43210'), '+919876543210');
  assert.equal(normalizeMobileNumber('91', '98765 43210'), '+919876543210');
  assert.equal(normalizeMobileNumber('+1', '(415) 555-0199'), '+14155550199');
});

test('normalizeMobileNumber rejects invalid Indian or malformed numbers', () => {
  assert.throws(() => normalizeMobileNumber('+91', '12345'), /10 digits/);
  assert.throws(() => normalizeMobileNumber('+0', '123456789'), /country calling code/);
});

test('parseAndNormalizeMobile supports full international and local inputs', () => {
  assert.equal(parseAndNormalizeMobile('+44 7700 900077'), '+447700900077');
  assert.equal(parseAndNormalizeMobile('9876543210', '+91'), '+919876543210');
});
