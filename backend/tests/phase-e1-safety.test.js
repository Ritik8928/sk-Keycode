#!/usr/bin/env node
/**
 * Phase E-1 automated safety regression tests:
 * 1. Ensures production mode never auto-seeds demo student accounts even when DB is empty.
 * 2. Preserves local development demo seeding when DB is empty and enabled.
 * 3. Verifies JSCPP C++ fallback execution for `cout` and diagnostics for `std::cout` & STL headers.
 */
const assert = require('assert');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '../..');
process.chdir(REPO_ROOT);

const db = require(path.join(REPO_ROOT, 'backend/shared/db'));
const userRepo = require(path.join(REPO_ROOT, 'backend/shared/repositories/userRepo'));
const helpers = require(path.join(REPO_ROOT, 'backend/shared/studentServiceHelpers'));

async function testDemoSeedingProtection() {
  const origEnv = process.env.NODE_ENV;
  const origDisable = process.env.DISABLE_DEMO_SEED;

  const origEnsureDefaultCourses = helpers.ensureDefaultCourses;
  const origEnsureCompanionDocs = helpers.ensureCompanionDocs;
  const origFindAdminAccount = userRepo.findAdminAccount;
  const origExistsEmail = userRepo.existsEmail;
  const origUpdateUserById = userRepo.updateUserById;
  const origCountStudents = userRepo.countStudents;
  const origCreateUser = userRepo.createUser;
  const origUserRepoEnsureCompanion = userRepo.ensureCompanionDocs;
  const origWithTransaction = db.withTransaction;

  const createdUsers = [];

  try {
    // Stub shared dependencies BEFORE requiring auth-service so destructured imports use stubs
    // and never mutate or connect to live MySQL during empty-DB simulation.
    helpers.ensureDefaultCourses = async () => {};
    helpers.ensureCompanionDocs = async () => {};
    userRepo.ensureCompanionDocs = async () => {};
    userRepo.findAdminAccount = async () => ({
      id: '6b313fb74e064a12de8d473a',
      studentId: 'AdminSK4679',
      adminUserId: 'AdminSK4679',
      email: 'skclassess1@gmail.com',
      role: 'ADMIN',
      passwordChangedAt: new Date('2026-12-16T16:32:13.998Z'),
    });
    userRepo.existsEmail = async () => false;
    userRepo.updateUserById = async () => {};
    userRepo.countStudents = async () => 0; // Simulate completely empty students table
    db.withTransaction = async (fn) => fn({});
    userRepo.createUser = async (fields) => {
      createdUsers.push(fields);
      return { id: `mock-${createdUsers.length}`, ...fields };
    };

    const {
      seedDefaultAccountsIfEmpty,
      shouldSeedDemoAccounts,
    } = require(path.join(REPO_ROOT, 'backend/auth-service/src/index'));

    // 1. Unit checks for shouldSeedDemoAccounts()
    process.env.NODE_ENV = 'production';
    delete process.env.DISABLE_DEMO_SEED;
    assert.strictEqual(shouldSeedDemoAccounts(), false);

    process.env.NODE_ENV = ' PRODUCTION ';
    assert.strictEqual(shouldSeedDemoAccounts(), false);

    process.env.NODE_ENV = 'development';
    process.env.DISABLE_DEMO_SEED = 'true';
    assert.strictEqual(shouldSeedDemoAccounts(), false);

    delete process.env.DISABLE_DEMO_SEED;
    assert.strictEqual(shouldSeedDemoAccounts(), true);

    const origWarn = console.warn;
    const warnMessages = [];
    console.warn = (...args) => warnMessages.push(args.join(' '));

    try {
      // 2. Production mode + EMPTY database (0 students) MUST NEVER create demo accounts
      process.env.NODE_ENV = 'production';
      delete process.env.DISABLE_DEMO_SEED;
      const prodRes = await seedDefaultAccountsIfEmpty();
      assert.strictEqual(prodRes.seededDemoAccounts, false);
      assert.strictEqual(prodRes.reason, 'production_mode');
      assert.strictEqual(createdUsers.length, 0, 'Production mode must create zero demo students');
      assert(warnMessages.some((m) => m.includes('production_mode')));

      // 3. Development mode + DISABLE_DEMO_SEED=true + EMPTY DB MUST skip demo accounts
      process.env.NODE_ENV = 'development';
      process.env.DISABLE_DEMO_SEED = 'true';
      const disabledRes = await seedDefaultAccountsIfEmpty();
      assert.strictEqual(disabledRes.seededDemoAccounts, false);
      assert.strictEqual(disabledRes.reason, 'disabled_by_env');
      assert.strictEqual(createdUsers.length, 0);

      // 4. Local development mode + EMPTY DB preserves demo seeding cleanly
      delete process.env.DISABLE_DEMO_SEED;
      const devRes = await seedDefaultAccountsIfEmpty();
      assert.strictEqual(devRes.seededDemoAccounts, true);
      assert.strictEqual(devRes.reason, 'development_empty_db');
      assert.deepStrictEqual(
        createdUsers.map((u) => u.email),
        ['aarav@skclasses.com', 'riya@skclasses.com']
      );
    } finally {
      console.warn = origWarn;
    }

    return {
      status: 'PASS',
      prodEmptyDbCreatedDemoAccounts: 0,
      devEmptyDbPreservedDemoAccounts: ['aarav@skclasses.com', 'riya@skclasses.com'],
    };
  } finally {
    helpers.ensureDefaultCourses = origEnsureDefaultCourses;
    helpers.ensureCompanionDocs = origEnsureCompanionDocs;
    userRepo.ensureCompanionDocs = origUserRepoEnsureCompanion;
    userRepo.findAdminAccount = origFindAdminAccount;
    userRepo.existsEmail = origExistsEmail;
    userRepo.updateUserById = origUpdateUserById;
    userRepo.countStudents = origCountStudents;
    userRepo.createUser = origCreateUser;
    db.withTransaction = origWithTransaction;

    if (origEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = origEnv;

    if (origDisable === undefined) delete process.env.DISABLE_DEMO_SEED;
    else process.env.DISABLE_DEMO_SEED = origDisable;
  }
}

function testCppFallbackDiagnostics() {
  const {
    executeCppOrCJSCPP,
    formatJscppDiagnostic,
  } = require(path.join(REPO_ROOT, 'backend/editor-service/src/index'));

  // 1. Supported C++ starter example (using namespace std; + cout)
  const supportedCode = `#include <iostream>
using namespace std;

int main() {
    cout << "Welcome to SK Classes C++!" << endl;
    int sum = 0;
    for (int i = 1; i <= 5; i++) sum += i;
    cout << "Sum 1..5 = " << sum << endl;
    return 0;
}`;
  const okRes = executeCppOrCJSCPP('cpp', supportedCode, '');
  assert.strictEqual(okRes.exitCode, 0);
  assert.strictEqual(okRes.stderr, '');
  assert(okRes.stdout.includes('Welcome to SK Classes C++!'));
  assert(okRes.stdout.includes('Sum 1..5 = 15'));
  assert(okRes.runtime.includes('JSCPP') && okRes.runtime.includes('Subset'));

  // 2. std::cout regression -> explicit limitation + hint + JSCPP parse detail
  const scopedCode = `#include <iostream>
int main() {
    std::cout << 42 << std::endl;
    return 0;
}`;
  const scopedRes = executeCppOrCJSCPP('cpp', scopedCode, '');
  assert.strictEqual(scopedRes.exitCode, 1);
  assert(scopedRes.stderr.includes('native g++ is unavailable'));
  assert(scopedRes.stderr.includes("does not support 'std::' namespace prefixes"));
  assert(scopedRes.stderr.includes('using namespace std;'));
  assert(scopedRes.stderr.includes('JSCPP detail:'));

  // 3. Unsupported STL container header regression
  const stlCode = `#include <iostream>
#include <vector>
using namespace std;
int main() { vector<int> v; return 0; }`;
  const stlRes = executeCppOrCJSCPP('cpp', stlCode, '');
  assert.strictEqual(stlRes.exitCode, 1);
  assert(stlRes.stderr.includes('STL container/algorithm headers'));
  assert(stlRes.stderr.includes('JSCPP detail:'));

  // Direct diagnostic formatter smoke test for C
  const cDiag = formatJscppDiagnostic('c', 'int main(){ broken(', new Error('Syntax error'));
  assert(cDiag.includes('native gcc is unavailable'));
  assert(cDiag.includes('JSCPP detail:'));

  return {
    status: 'PASS',
    supportedCoutExitCode: okRes.exitCode,
    stdCoutExitCode: scopedRes.exitCode,
    stdCoutHintPresent: true,
    stlHeaderHintPresent: true,
  };
}

(async () => {
  const demoSeeding = await testDemoSeedingProtection();
  const cppDiagnostics = testCppFallbackDiagnostics();
  console.log(JSON.stringify({ passed: true, demoSeeding, cppDiagnostics }, null, 2));
})().catch((err) => {
  console.error('[PhaseE1-SafetyTests] FAILED:', err);
  process.exit(1);
});
