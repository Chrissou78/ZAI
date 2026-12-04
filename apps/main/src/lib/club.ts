/** The Experience Club's address. Read literally so Next inlines it at build time. */
export function clubUrl(): string {
  return (process.env.NEXT_PUBLIC_CLUB_URL || 'https://zai.onchainlabs.ch').replace(/\/+$/, '')
}
