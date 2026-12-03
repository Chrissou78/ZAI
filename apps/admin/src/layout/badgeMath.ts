/**
 * The club's pending-orders count also includes main-site shop orders to ship,
 * which have their own count. What is left is the club's own orders. Never negative.
 */
export function clubOrdersToShip(pendingCount: number, mainToShip: number): number {
  return Math.max(0, pendingCount - Math.max(0, mainToShip))
}
/**
 * The club's own orders to ship, from the two fetchers. Only "the shop is not set up"
 * counts as zero main-site orders; any other failure rejects so the caller shows an error.
 */
export async function loadClubOrdersCount(
  fetchPending: () => Promise<number>,
  fetchMain: () => Promise<number>,
  isShopUnavailable: (err: unknown) => boolean,
): Promise<number> {
  const [pending, main] = await Promise.all([
    fetchPending(),
    fetchMain().catch((err) => {
      if (isShopUnavailable(err)) return 0
      throw err
    }),
  ])
  return clubOrdersToShip(pending, main)
}