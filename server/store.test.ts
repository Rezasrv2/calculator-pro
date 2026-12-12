import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AppStore, isSafeHttpUrl, resolveConfinedPath, validateZipMagic } from './store';
import { buildProjectSourceZip } from './zipBuilder';

function withTempStore(fn: (store: AppStore, rootDir: string) => void) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'calc-store-test-'));
  try {
    const store = new AppStore(tmpDir);
    fn(store, tmpDir);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('owner first-run setup, Reza login, rate limiting, and session revocation', () => {
  withTempStore((store) => {
    const prevEnv = process.env.OWNER_PASSWORD;
    delete process.env.OWNER_PASSWORD;
    try {
      assert.equal(store.getAuthStatus().needsSetup, true);
      const setupOk = store.setupInitialPassword('StrongPass123!', '127.0.0.1');
      assert.equal(setupOk.ok, true);
      assert.equal(store.getAuthStatus().needsSetup, false);

      // Re-running setup must be rejected
      const secondSetup = store.setupInitialPassword('AnotherPass123!', '127.0.0.1');
      assert.equal(secondSetup.ok, false);

      // Wrong username rejected
      const wrongUser = store.loginOwner('Admin', 'StrongPass123!', '10.0.0.5', 'ua');
      assert.equal(wrongUser.ok, false);
      assert.equal(wrongUser.status, 401);

      // Successful login
      const okLogin = store.loginOwner('Reza', 'StrongPass123!', '10.0.0.9', 'ua');
      assert.equal(okLogin.ok, true);
      assert.ok(okLogin.token);
      assert.equal(store.verifySession(`Bearer ${okLogin.token}`), true);

      // Revoke all sessions
      const revoked = store.logoutAllSessions('10.0.0.9');
      assert.equal(revoked, 1);
      assert.equal(store.verifySession(`Bearer ${okLogin.token}`), false);

      // 5 failed logins trigger HTTP 429 lockout
      for (let i = 0; i < 4; i++) {
        const fail = store.loginOwner('Reza', 'wrong-pass', '192.168.1.44', 'ua');
        assert.equal(fail.status, 401);
      }
      const fifth = store.loginOwner('Reza', 'wrong-pass', '192.168.1.44', 'ua');
      assert.equal(fifth.status, 429);
    } finally {
      if (prevEnv !== undefined) process.env.OWNER_PASSWORD = prevEnv;
    }
  });
});

test('path confinement and safe URL checks prevent traversal and XSS links', () => {
  const baseDir = path.resolve('/tmp/test-releases');
  assert.equal(resolveConfinedPath(baseDir, '../secret.txt'), path.resolve(baseDir, 'secret.txt'));
  assert.equal(resolveConfinedPath(baseDir, '..'), null);
  assert.equal(resolveConfinedPath(baseDir, ''), null);

  assert.equal(isSafeHttpUrl('https://example.com/update'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,hi'), false);
});

test('real telemetry analytics, remote display config versioning, and rollback', () => {
  withTempStore((store) => {
    store.recordTelemetry({
      clientId: 'dev-1',
      eventType: 'first_launch',
      language: 'fa',
      version: '2.1.0',
      notificationPermission: 'granted',
    });
    store.recordTelemetry({
      clientId: 'dev-1',
      eventType: 'calc_use',
      language: 'fa',
      version: '2.1.0',
    });

    const summary = store.getAnalyticsSummary();
    assert.equal(summary.totals.totalClients, 1);
    assert.equal(summary.totals.totalInstalls, 1);
    assert.equal(summary.totals.totalSessions, 1);
    assert.equal(summary.totals.totalCalculations, 1);
    assert.equal(summary.totals.optedInNotifications, 1);
    assert.equal(summary.languageBreakdown.fa, 1);

    const cfgUpdate = store.updateRemoteConfig(
      {
        bannerMessage: 'Happy Computing!',
        displayBackground: {
          imageUrl: '/api/backgrounds/sample.png',
          bgColor: '#0A1628',
          opacity: 0.75,
          fit: 'cover',
          position: 'center',
        },
      },
      '127.0.0.1'
    );
    assert.equal(cfgUpdate.ok, true);
    assert.equal(cfgUpdate.config?.configVersion, 2);
    assert.equal(cfgUpdate.config?.bannerMessage, 'Happy Computing!');

    const rolled = store.rollbackRemoteConfig('127.0.0.1');
    assert.equal(rolled.ok, true);
    assert.equal(rolled.config?.configVersion, 3);
    assert.equal(rolled.config?.bannerMessage, '');
  });
});

test('source ZIP builder excludes secrets, protects downloads, and tracks notification opens', () => {
  withTempStore((store, rootDir) => {
    fs.writeFileSync(path.join(rootDir, '.env'), 'OWNER_PASSWORD=supersecret', 'utf8');
    fs.writeFileSync(path.join(rootDir, 'package.json'), '{"name":"calc-pro"}', 'utf8');
    fs.mkdirSync(path.join(rootDir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(rootDir, 'src', 'App.tsx'), 'export default function App(){return null;}', 'utf8');

    const outZip = path.join(rootDir, 'server_storage', 'releases', 'test-source.zip');
    const built = buildProjectSourceZip(outZip, rootDir);
    assert.equal(built.includedPaths.includes('package.json'), true);
    assert.equal(built.includedPaths.includes('src/App.tsx'), true);
    assert.equal(built.includedPaths.includes('.env'), false);
    assert.equal(built.includedPaths.some((p) => p.startsWith('server_data') || p.startsWith('server_storage')), false);

    const zipBytes = fs.readFileSync(outZip);
    assert.equal(validateZipMagic(zipBytes), true);

    const rel = store.ensureInitialProjectZip(rootDir);
    assert.ok(rel);
    assert.equal(rel.kind, 'source');
    assert.equal(rel.active, false);

    // Public download route must refuse source ZIP
    assert.equal(store.recordReleaseDownload(rel.id, false), null);
    // Authenticated owner download succeeds and checks SHA-256
    const ownerDl = store.recordReleaseDownload(rel.id, true);
    assert.ok(ownerDl);
    assert.equal(ownerDl.integrityOk, true);

    // Source ZIP cannot be activated as public client release
    const activateAttempt = store.updateReleaseStatus(rel.id, { active: true }, '127.0.0.1');
    assert.equal(activateAttempt.ok, false);

    // Notification delivery + open tracking
    const created = store.createAnnouncement(
      { title: 'Update', message: 'Check release notes', targetAudience: 'all' },
      '127.0.0.1'
    );
    assert.equal(created.ok, true);
    store.pollNotificationsForClient('dev-99', 'fa', '2.1.0');
    store.recordNotificationOpened(created.announcement!.id, 'dev-99');
    const listed = store.listAnnouncements();
    assert.equal(listed[0].deliveredCount, 1);
    assert.equal(listed[0].openedCount, 1);

    const health = store.getHealthInfo();
    assert.ok(health.storageUsage.totalBytes > 0);
  });
});

