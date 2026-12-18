import { getPool, initDB } from '../db.js';
import { applyCors, applyRateLimit, authenticate } from '../middleware.js';
import { companyMembers } from '../_lib/companyMembers.js';

// Who may use the admin. Rights live in user_roles; this is the only place
// that changes them, so nobody has to edit the database by hand.
//
//   GET    /api/admins                   admins and owner: the list
//   GET    /api/admins/candidates        admins and owner: members who could be made admin
//   POST   /api/admins  { userId }       admins and owner: make a WalletTwo member an admin
//   DELETE /api/admins/:userId           owner: take the admin role away
//   DELETE /api/admins/pending/:email    owner: drop an e-mail waiting on the allowlist
//
// The path is /admins, not /admin/…: the admin app signs a user out on a 403
// from an /admin/ address, and "only the owner may do this" must not do that.

const fail = (res, status, error) => res.status(status).json({ success: false, error });

/** E-mails named in ZAI_ADMIN_EMAILS. They get admin at every sign-in, so they cannot be removed here. */
function settingsEmails() {
  return (process.env.ZAI_ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
}

async function roleOf(decoded) {
  const res = await getPool().query(
    'SELECT role FROM user_roles WHERE user_id = $1 OR LOWER(wallet) = LOWER($2)',
    [decoded.userId || '', decoded.wallet || '']
  );
  return res.rows[0]?.role || 'member';
}

/** The members list, or null when WalletTwo cannot be read (the admin list still loads without it). */
async function membersOrNull() {
  try {
    return await companyMembers();
  } catch (err) {
    console.error('[ADMINS] WalletTwo members unavailable:', err.message);
    return null;
  }
}

function describe(row, member, fixedEmails, callerId) {
  const email = String(row.email || member?.email || '').trim().toLowerCase();
  const fullName = [row.given_name, row.family_name].filter(Boolean).join(' ').trim();
  const memberName = member?.name && member.name.toLowerCase() !== member.email ? member.name : '';
  return {
    userId: row.user_id,
    role: row.role,
    name: fullName || String(row.name || '').trim() || memberName || email || row.user_id,
    email,
    since: row.updated_at,
    you: row.user_id === callerId,
    fixed: row.role === 'admin' && Boolean(email) && fixedEmails.includes(email),
  };
}

async function adminRows(userId) {
  const res = await getPool().query(
    `SELECT r.user_id, r.role, r.updated_at, p.name, p.given_name, p.family_name, p.email
       FROM user_roles r
       LEFT JOIN user_profiles p ON p.user_id = r.user_id
      WHERE r.role IN ('owner', 'admin') ${userId ? 'AND r.user_id = $1' : ''}
      ORDER BY (r.role = 'owner') DESC, r.updated_at ASC, r.user_id ASC`,
    userId ? [userId] : []
  );
  return res.rows;
}

async function listAdmins(callerId) {
  const members = await membersOrNull();
  const byId = new Map((members || []).map((m) => [m.userId, m]));
  const fixedEmails = settingsEmails();
  const admins = (await adminRows()).map((row) => describe(row, byId.get(row.user_id), fixedEmails, callerId));

  // E-mails on the allowlist whose owner has not signed in yet: they become admin at first sign-in.
  const taken = new Set(admins.map((a) => a.email).filter(Boolean));
  const waiting = new Map();
  for (const email of fixedEmails) {
    if (!taken.has(email)) waiting.set(email, { email, since: null, fixed: true });
  }
  const listed = await getPool().query('SELECT email, created_at FROM admin_emails');
  for (const row of listed.rows) {
    const email = String(row.email || '').trim().toLowerCase();
    if (email && !taken.has(email) && !waiting.has(email)) waiting.set(email, { email, since: row.created_at, fixed: false });
  }
  const pending = [...waiting.values()].sort((a, b) => a.email.localeCompare(b.email));
  return { admins, pending };
}

export default async function handler(req, res) {
  // Answers preflights and echoes an allowlisted origin. Must run before
  // any auth check, since a preflight carries no Authorization header.
  if (applyCors(req, res)) return;

  let segments;
  try {
    segments = req.url.split('?')[0].replace(/^\/api\/admins\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return fail(res, 400, 'invalid_path');
  }
  const method = req.method;

  const decoded = authenticate(req);
  if (!decoded?.userId) return fail(res, 401, 'unauthorized');

  try {
    await initDB();
    const role = await roleOf(decoded);
    if (role !== 'owner' && role !== 'admin') return fail(res, 403, 'forbidden');
    const isOwner = role === 'owner';

    // GET /api/admins
    if (method === 'GET' && segments.length === 0) {
      const { admins, pending } = await listAdmins(decoded.userId);
      return res.json({ success: true, data: { canRemove: isOwner, admins, pending } });
    }

    const known =
      (method === 'GET' && segments.length === 1 && segments[0] === 'candidates') ||
      (method === 'POST' && segments.length === 0) ||
      (method === 'DELETE' && segments.length === 1) ||
      (method === 'DELETE' && segments.length === 2 && segments[0] === 'pending');
    if (!known) return fail(res, 404, 'not_found');
    if (method === 'DELETE' && !isOwner) return fail(res, 403, 'owner_only');

    // GET /api/admins/candidates
    if (method === 'GET') {
      const members = await membersOrNull();
      if (!members) return fail(res, 502, 'members_unavailable');
      const already = new Set((await adminRows()).map((r) => r.user_id));
      const profiles = await getPool().query(
        'SELECT user_id, name, given_name, family_name, email FROM user_profiles WHERE user_id = ANY($1)',
        [members.map((m) => m.userId)]
      );
      const profileOf = new Map(profiles.rows.map((p) => [p.user_id, p]));
      const data = members
        .filter((m) => !already.has(m.userId))
        .map((m) => {
          const d = describe({ user_id: m.userId, role: 'member', ...(profileOf.get(m.userId) || {}) }, m, [], '');
          return { userId: d.userId, name: d.name, email: d.email };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
      return res.json({ success: true, data });
    }

    if (applyRateLimit(req, res, 'admins:write', 30, 60_000)) return;

    // POST /api/admins { userId }
    if (method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const userId = typeof body.userId === 'string' ? body.userId.trim() : '';
      if (!userId) return fail(res, 400, 'invalid_user');
      const members = await membersOrNull();
      if (!members) return fail(res, 502, 'members_unavailable');
      const member = members.find((m) => m.userId === userId);
      if (!member) return fail(res, 404, 'not_member');

      const before = (await adminRows(userId))[0];
      if (!before) {
        await getPool().query(
          `INSERT INTO user_roles (user_id, role) VALUES ($1, 'admin')
           ON CONFLICT (user_id) DO UPDATE SET role = 'admin', updated_at = NOW()
           WHERE user_roles.role <> 'owner'`,
          [userId]
        );
        console.log(`[ADMINS] ${decoded.userId} made ${userId} an admin`);
      }
      const row = (await adminRows(userId))[0];
      return res.status(before ? 200 : 201).json({ success: true, data: describe(row, member, settingsEmails(), decoded.userId) });
    }

    // DELETE /api/admins/pending/:email
    if (segments[0] === 'pending' && segments.length === 2) {
      const email = segments[1].trim().toLowerCase();
      if (settingsEmails().includes(email)) return fail(res, 409, 'fixed_in_settings');
      const gone = await getPool().query('DELETE FROM admin_emails WHERE LOWER(email) = $1', [email]);
      if (gone.rowCount === 0) return fail(res, 404, 'not_found');
      console.log(`[ADMINS] ${decoded.userId} removed a waiting e-mail from the allowlist`);
      return res.json({ success: true });
    }

    // DELETE /api/admins/:userId
    const userId = segments[0];
    const row = (await adminRows(userId))[0];
    if (!row) return fail(res, 404, 'not_found');
    if (row.role === 'owner') return fail(res, 409, 'cannot_remove_owner');
    const member = ((await membersOrNull()) || []).find((m) => m.userId === userId);
    const emails = [...new Set([row.email, member?.email].map((e) => String(e || '').trim().toLowerCase()).filter(Boolean))];
    const fixedEmails = settingsEmails();
    if (emails.some((e) => fixedEmails.includes(e))) return fail(res, 409, 'fixed_in_settings');

    // The allowlist entry goes too, or the next sign-in would hand the role straight back.
    const client = await getPool().connect();
    try {
      await client.query('BEGIN');
      if (emails.length) await client.query('DELETE FROM admin_emails WHERE LOWER(email) = ANY($1)', [emails]);
      await client.query(`DELETE FROM user_roles WHERE user_id = $1 AND role = 'admin'`, [userId]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
    console.log(`[ADMINS] ${decoded.userId} removed the admin role from ${userId}`);
    return res.json({ success: true });
  } catch (err) {
    console.error('[ADMINS] error:', err);
    return fail(res, 500, 'internal_error');
  }
}
