/**
 * The club's public address, for links in mails: PUBLIC_APP_URL, else VITE_APP_URL, else
 * experience.zai.ch. Trailing slashes stripped so links never get a double slash.
 */
export function clubUrl() {
  return (process.env.PUBLIC_APP_URL || process.env.VITE_APP_URL || 'https://experience.zai.ch').replace(/\/+$/, '');
}
