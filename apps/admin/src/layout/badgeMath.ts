/**
 * The club's pending-orders count also includes main-site shop orders to ship,
 * which have their own count. What is left is the club's own orders. Never negative.
 */
export function clubOrdersToShip(pendingCount: number, mainToShip: number): number {
  return Math.max(0, pendingCount - Math.max(0, mainToShip))
}