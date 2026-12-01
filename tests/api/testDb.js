/**
 * The database tests delete rows, so they must never run against a real
 * database. Returns TEST_DATABASE_URL only when it is clearly disposable:
 * a local host AND a database name ending in `_test`.
 */
export function testDatabaseUrl() {
  const raw = process.env.TEST_DATABASE_URL;
  if (!raw) return undefined;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('TEST_DATABASE_URL is not a valid URL.');
  }
  const host = parsed.hostname;
  const dbName = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  const localHost = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(host);
  if (!localHost || !dbName.endsWith('_test')) {
    throw new Error(
      `Refusing to run the database tests against "${host}/${dbName}". ` +
      'TEST_DATABASE_URL must point at a local host (localhost, 127.0.0.1 or [::1]) ' +
      'AND a database whose name ends in "_test", because the tests delete rows.'
    );
  }
  return raw;
}
