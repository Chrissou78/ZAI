import { describe, expect, it } from 'vitest';
import { articleText } from '../../apps/frontend/src/components/Pages/storyText.ts';

describe('the text of a story in the club', () => {
  it('is the article text, one paragraph per item', () => {
    expect(articleText({ description: 'Short.', body: ['One.', 'Two.'] })).toEqual(['One.', 'Two.']);
  });

  it('is the summary when no article text was written, as for older stories', () => {
    expect(articleText({ description: 'One.\n\nTwo.\nStill two.', body: [] })).toEqual(['One.', 'Two.\nStill two.']);
    expect(articleText({ description: 'Only this.' })).toEqual(['Only this.']);
    expect(articleText({ description: 'Only this.', body: null })).toEqual(['Only this.']);
    expect(articleText({})).toEqual([]);
  });
});
