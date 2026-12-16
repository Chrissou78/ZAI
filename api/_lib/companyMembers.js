// The company's members as WalletTwo knows them: everyone who has joined zai,
// whether or not they have ever signed in to this club. Used to pick a new
// admin and to name people who have no profile row here yet.

const WALLETTWO_API = 'https://api.wallettwo.com/auth/v1/api';
const PAGE_SIZE = 100;
const MAX_PAGES = 50;
const CACHE_MS = 60_000;

let cache = null; // { at, list }

/** Tests only: forget the cached list. */
export function resetCompanyMembersCacheForTests() {
  cache = null;
}

/**
 * All members, every page: [{ userId, name, email, wallet }]. E-mails are
 * lower-cased. Throws when WalletTwo cannot be read, so a caller never treats a
 * failed lookup as "nobody is a member".
 */
export async function companyMembers() {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.list;
  const list = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const response = await fetch(`${WALLETTWO_API}/members?limit=${PAGE_SIZE}&page=${page}`, {
      headers: { 'x-api-key': process.env.WALLETTWO_API_KEY },
    });
    if (!response.ok) throw new Error(`WalletTwo members answered ${response.status}`);
    const data = await response.json();
    const members = Array.isArray(data?.members) ? data.members : [];
    for (const m of members) {
      const user = m.user || {};
      const userId = String(m.userId || user.id || '');
      if (!userId) continue;
      list.push({
        userId,
        name: String(user.name || '').trim(),
        email: String(user.email || '').trim().toLowerCase(),
        wallet: String(user.wallet || ''),
      });
    }
    const totalPages = Number(data?.totalPages) || 0;
    if (members.length === 0 || (totalPages ? page >= totalPages : members.length < PAGE_SIZE)) break;
  }
  cache = { at: Date.now(), list };
  return list;
}
