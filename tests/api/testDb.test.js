import { afterEach, describe, expect, it } from 'vitest';
import { testDatabaseUrl } from './testDb.js';

const original = process.env.TEST_DATABASE_URL;
afterEach(() => {
  if (original === undefined) delete process.env.TEST_DATABASE_URL;
  else process.env.TEST_DATABASE_URL = original;
});

describe('testDatabaseUrl', () => {
  it('returns undefined when unset', () => {
    delete process.env.TEST_DATABASE_URL;
    expect(testDatabaseUrl()).toBeUndefined();
  });
  it('accepts a local _test database', () => {
    process.env.TEST_DATABASE_URL = 'postgres://zai:zai@127.0.0.1:55440/zai_test';
    expect(testDatabaseUrl()).toBe('postgres://zai:zai@127.0.0.1:55440/zai_test');
  });
  it('rejects a remote host', () => {
    process.env.TEST_DATABASE_URL = 'postgres://zai:zai@db.example.com:5432/zai_test';
    expect(() => testDatabaseUrl()).toThrow(/local host/);
  });
  it('rejects a local database not ending in _test', () => {
    process.env.TEST_DATABASE_URL = 'postgres://zai:zai@localhost:5432/zai';
    expect(() => testDatabaseUrl()).toThrow(/_test/);
  });
});
