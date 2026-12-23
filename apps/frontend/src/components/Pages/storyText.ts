/**
 * What a story shows when it is opened: its article text, the same as on the main site.
 * Older stories were written with everything in the summary; they show that instead.
 */
export function articleText(story: { description?: string | null; body?: string[] | null }): string[] {
  if (Array.isArray(story.body) && story.body.length) return story.body;
  return (story.description || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}
