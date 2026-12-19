import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf8');

test('Firestore rules include global default-deny catch-all', () => {
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
});

test('Firestore rules enforce strict ID regex and length bounds', () => {
  assert.match(rules, /function isValidId\(id\)/);
  assert.match(rules, /id\.size\(\) <= 128/);
  assert.match(rules, /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
});

test('Firestore rules enforce email_verified and prevent self-assigned admin roles', () => {
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /incoming\(\)\.role == 'member' \|\| isAdmin\(\)/);
});

test('Firestore rules block client-forged timestamps and shadow fields via hasOnly', () => {
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rules, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
});

test('Firestore rules enforce query-side resource.data restrictions on list operations', () => {
  assert.match(rules, /allow list: if isVerified\(\) && \(resource\.data\.ownerId == request\.auth\.uid \|\| isAdmin\(\)\);/);
  assert.match(rules, /allow list: if isSignedIn\(\) && \(resource\.data\.verified == true \|\| resource\.data\.reportedByUid == request\.auth\.uid \|\| isAdmin\(\)\);/);
});

test('Firestore rules allow verified account owners to delete their own profile and scans', () => {
  assert.match(rules, /allow delete: if isValidId\(userId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\);/);
  assert.match(rules, /allow delete: if isValidId\(scanId\) && \(isAdmin\(\) \|\| \(isVerified\(\) && existing\(\)\.ownerId == request\.auth\.uid\)\);/);
});

test('Firestore rules lock down verdict_cache against enumeration while allowing SHA-256 point lookups', () => {
  assert.match(rules, /match \/verdict_cache\/\{sha256\}/);
  assert.match(rules, /allow get: if isValidSha256\(sha256\);/);
  assert.match(rules, /allow list: if false;/);
  assert.match(rules, /isValidVerdictCache\(incoming\(\), sha256\)/);
});

test('Firestore rules validate every reasons item in scan and verdict cache records', () => {
  const helper = rules.match(/function isValidReasons\(reasons\) \{[\s\S]*?\n    \}/)?.[0] ?? '';
  assert.match(helper, /reasons is list/);
  assert.match(helper, /reasons\.size\(\) <= 12/);
  for (let index = 0; index < 12; index += 1) {
    assert.ok(
      helper.includes(`(reasons.size() < ${index + 1} || (reasons[${index}] is string && reasons[${index}].size() <= 200))`),
      `isValidReasons must guard and check reasons[${index}]`
    );
  }

  const scanValidator = rules.match(/function isValidScanRecord\(data, scanId\) \{[\s\S]*?\n    \}/)?.[0] ?? '';
  assert.match(scanValidator, /isValidReasons\(data\.reasons\)/);
  assert.doesNotMatch(scanValidator, /data\.reasons\[0\]/);

  const cacheValidator = rules.match(/function isValidVerdictCache\(data, sha256\) \{[\s\S]*?\n    \}/)?.[0] ?? '';
  assert.match(cacheValidator, /isValidReasons\(data\.reasons\)/);
  assert.doesNotMatch(cacheValidator, /data\.reasons\[0\]/);
});


