import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  approveMembershipSchema,
  memberPhotoPresignSchema,
  membershipPlanSchema,
  adminCreateMemberSchema,
  MAX_MEMBER_PHOTO_BYTES,
} from 'gym-portal-db/validation';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const portalRoot = path.resolve(__dirname, '..');
const workspaceRoot = path.resolve(portalRoot, '..');

function walkFiles(dir, result = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.next', 'generated'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, result);
    else result.push(full);
  }
  return result;
}

test('gym-portal contains zero TypeScript files and zero gym-database imports', () => {
  const files = walkFiles(workspaceRoot);
  const tsFiles = files.filter((f) => /\.(ts|tsx)$/i.test(f));
  assert.deepEqual(tsFiles, []);

  for (const file of files.filter((f) => /\.(js|jsx|mjs|json)$/i.test(f))) {
    if (file === __filename || path.basename(file) === 'package-lock.json') continue;
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      content.includes('gym-database'),
      false,
      `Found leftover gym-database reference in ${file}`
    );
  }
});

test('gym-portal-db schema keeps only the 4 portal tables and removes website/application columns', () => {
  const schema = fs.readFileSync(
    path.join(workspaceRoot, 'gym-portal-db', 'prisma', 'schema.prisma'),
    'utf8'
  );
  for (const table of ['trainers', 'facilities', 'newsletter_subscribers', 'website_settings']) {
    assert.equal(schema.includes(`@@map("${table}")`), false, `Unexpected table: ${table}`);
  }
  for (const col of [
    'application_status',
    'ApplicationStatus',
    'consent_at',
    'is_featured',
    'benefits',
    'display_order',
    'pending\n',
  ]) {
    assert.equal(schema.includes(col), false, `Unexpected leftover field/enum: ${col}`);
  }
  assert.equal(schema.includes('PaymentStatus'), true);
  assert.equal(schema.includes('payment_status'), true);
  assert.equal(schema.includes('inactive_since'), true);
});

test('portal removes website management and pending applications routes', () => {
  assert.equal(fs.existsSync(path.join(portalRoot, 'app', '(dashboard)', 'trainers')), false);
  assert.equal(fs.existsSync(path.join(portalRoot, 'app', '(dashboard)', 'facilities')), false);
  assert.equal(fs.existsSync(path.join(portalRoot, 'app', '(dashboard)', 'newsletter')), false);
  assert.equal(fs.existsSync(path.join(portalRoot, 'app', '(dashboard)', 'applications')), false);
  assert.equal(fs.existsSync(path.join(portalRoot, 'app', 'api', 'applications')), false);
});

test('validation schemas enforce payment confirmation, startDate format, and 500 KB photo limit', () => {
  const planId = '11111111-1111-4111-8111-111111111111';
  assert.equal(
    approveMembershipSchema.safeParse({
      planId,
      paymentMethod: 'cash',
      startDate: '2026-12-01',
      paymentConfirmed: true,
    }).success,
    true
  );
  assert.equal(
    approveMembershipSchema.safeParse({
      planId,
      paymentMethod: 'cash',
      startDate: '2026-02-30',
      paymentConfirmed: true,
    }).success,
    false
  );
  assert.equal(
    memberPhotoPresignSchema.safeParse({
      contentType: 'image/jpeg',
      fileSize: MAX_MEMBER_PHOTO_BYTES + 1,
    }).success,
    false
  );
  assert.equal(
    adminCreateMemberSchema.safeParse({
      fullName: 'Rohan Verma',
      email: 'rohan@example.com',
      countryCode: '+91',
      mobileNumber: '9876543210',
      profileImageKey: null,
      planId,
      paymentMethod: 'upi',
      startDate: '2026-11-26',
      paymentConfirmed: true,
    }).success,
    true
  );
  assert.equal(
    membershipPlanSchema.safeParse({
      name: 'Invalid',
      description: 'Short description ok',
      price: 0,
      durationValue: 1,
      durationUnit: 'months',
    }).success,
    false
  );
});
