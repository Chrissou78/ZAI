import { afterEach, describe, expect, it } from 'vitest';
import { adminReviewUrl } from '../../api/_lib/adminUrl.js';

afterEach(() => { delete process.env.ADMIN_URL; delete process.env.PUBLIC_APP_URL; });

describe('adminReviewUrl', () => {
  it('points at the admin app when ADMIN_URL is set', () => {
    process.env.ADMIN_URL = 'https://zai-admin.qwilon.com/';
    expect(adminReviewUrl('https://club.example')).toBe('https://zai-admin.qwilon.com/club/claims');
  });
  it('falls back to the club admin', () => {
    expect(adminReviewUrl('https://club.example')).toBe('https://club.example/admin');
  });
});