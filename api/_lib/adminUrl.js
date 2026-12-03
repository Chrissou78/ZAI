/** Where the claim-review email sends admins: the admin app when ADMIN_URL is set, else the club's /admin. */
export function adminReviewUrl(frontendBase) {
  const admin = (process.env.ADMIN_URL || '').trim().replace(/\/+$/, '');
  return admin ? `${admin}/club/claims` : `${frontendBase}/admin`;
}
