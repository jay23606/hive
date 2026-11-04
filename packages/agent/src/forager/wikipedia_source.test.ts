import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WikipediaSource } from './wikipedia_source.js';

// Regression: a hatnote and the [edit] link inside an H3 leaked into the
// chunk id (e.g. `wiki_..._early_years_edit_main_article_...`).
test('wikipedia chunk ids do not carry edit links or hatnote labels', async () => {
  const html = [
    '<p>' + 'Lead sentence about the subject. '.repeat(10) + '</p>',
    '<h2><span class="mw-headline">History</span></h2>',
    '<p>' + 'History overview paragraph. '.repeat(10) + '</p>',
    '<h3><span class="mw-headline">Early years</span>',
    '<span class="mw-editsection">[<a>edit</a>]</span></h3>',
    '<div class="hatnote">Main article: <a href="/wiki/Early_history">Early history</a></div>',
    '<p>' + 'Early years body text describing events. '.repeat(10) + '</p>',
    '<h3><span class="mw-headline">Edit wars</span></h3>',
    '<p>' + 'Edit wars body text describing disputes. '.repeat(10) + '</p>',
    '<h3><span class="mw-headline">The long-running debate over the very long heading text</span></h3>',
    '<p>' + 'Long heading body text describing the debate. '.repeat(10) + '</p>',
  ].join('');

  const payload = {
    parse: {
      title: 'Test article',
      text: html,
      sections: [{ line: 'History', toclevel: 1 }],
    },
  };
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify(payload), { status: 200 })) as typeof fetch;
  try {
    const result = await new WikipediaSource().fetch('https://en.wikipedia.org/wiki/Test_article');
    const ids = result.fragments.map((f) => f.id);
    assert.ok(ids.some((id) => id.includes('early_years')), `expected an early_years fragment, got ${ids.join(', ')}`);
    for (const id of ids) {
      assert.doesNotMatch(id, /_edit(_c\d+)?$|_edit_main|main_article/, `chunk id leaks wiki markup: ${id}`);
    }
    // A heading that merely contains the word "edit" keeps it.
    assert.ok(ids.some((id) => id.startsWith('wiki_test_article_history_edit_wars')), `expected edit_wars id, got ${ids.join(', ')}`);
    // The heading part of the id is capped at 40 characters.
    const longId = ids.find((id) => id.includes('_history_the_long_running'));
    assert.ok(longId, `expected a long-heading fragment, got ${ids.join(', ')}`);
    const longSlug = longId.split('_history_')[1]!.replace(/_c\d+$/, '');
    assert.ok(longSlug.length <= 40, `heading slug longer than 40: ${longSlug}`);
  } finally {
    globalThis.fetch = realFetch;
  }
});
