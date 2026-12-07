import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { parse } from 'yaml';
import { findPrivacyLeaks, findSlop, visibleWords, WORD_BUDGET } from '../src/check.mjs';
import { heroSvg } from '../src/hero.mjs';
import { renderReadme, voteUrl } from '../src/render.mjs';
import { tally } from '../src/tally.mjs';

const load = async (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const rounds = parse(await load('content/rounds.yml'));
const round = rounds.rounds[0];
const template = await load('templates/readme.md');
const profiles = await Promise.all(['en', 'pt-BR'].map(async (l) => parse(await load(`content/profile.${l}.yml`))));
const hero = { light: 'l.svg', dark: 'd.svg' };
const open = new Date('2026-12-10T12:00:00Z');
const closed = new Date('2027-01-02T00:00:00Z');

const readme = (profile, votes = [], now = open) =>
  renderReadme({ template, profile, round, result: tally(votes, round.items), repo: rounds.repo, now, hero });

test('rendering twice gives byte-identical output', () => {
  for (const p of profiles) assert.equal(readme(p), readme(p));
});

test('vote links pre-fill the title in the right language', () => {
  const url = new URL(voteUrl('oisergiofelix/oisergiofelix', 'pt-BR', 'fuzoo-copy', 'x'));
  assert.equal(url.searchParams.get('title'), 'voto: fuzoo-copy');
  assert.equal(url.pathname, '/oisergiofelix/oisergiofelix/issues/new');
});

test('empty, open and closed boards', () => {
  const en = profiles[0];
  assert.match(readme(en), /No votes yet\. The first one decides alone\./);
  const votes = [{ login: 'mona', itemId: 'fuzoo-future', at: '2026-12-07T07:03:00Z' }];
  assert.match(readme(en, votes), /1\. \[\*\*Check a future time\*\*\]\(https:\/\/github\.com\/oisergiofelix\/oisergiofelix\/issues\/new\?title=vote%3A\+fuzoo-future&[^)]*\) · 1 vote/);
  assert.match(readme(en, votes), /Last vote: @mona, Dec 7\./);
  const done = readme(en, votes, closed);
  assert.match(done, /\*\*Check a future time\*\* won with 1 vote/);
  assert.doesNotMatch(done, /issues\/new/);
  assert.match(readme(en, [], closed), /closed without votes/);
});

test('published text stays within budget, without slop or personal data', () => {
  const votes = [{ login: 'mona', itemId: 'fuzoo-copy', at: '2026-12-07T07:03:00Z' }];
  for (const p of profiles) {
    for (const text of [readme(p), readme(p, votes)]) {
      assert.deepEqual(findSlop(text), [], p.lang);
      assert.deepEqual(findPrivacyLeaks(text), [], p.lang);
      assert.ok(visibleWords(text) <= WORD_BUDGET[p.lang], `${p.lang}: ${visibleWords(text)} words`);
    }
    for (const theme of /** @type {const} */ (['light', 'dark'])) assert.deepEqual(findPrivacyLeaks(heroSvg({ theme, hero: p.hero })), []);
  }
});

test('checks catch what they should', () => {
  assert.deepEqual(findSlop('A seamless journey 🚀'), ['journey', 'seamless', '🚀']);
  assert.deepEqual(findSlop('jornadas e elevador'), []);
  assert.deepEqual(findPrivacyLeaks('call +55 11 91234-5678'), ['phone']);
  assert.deepEqual(findPrivacyLeaks('me@example.com'), ['e-mail']);
  assert.deepEqual(findPrivacyLeaks('1+oisergiofelix@users.noreply.github.com'), []);
  assert.deepEqual(findPrivacyLeaks('<svg><metadata/></svg> /Users/x'), ['local path', 'editor metadata']);
});

test('hero escapes content and plays once', () => {
  const svg = heroSvg({ theme: 'dark', hero: { ...profiles[0].hero, name: '<script>x</script>' } });
  assert.doesNotMatch(svg, /<script>/);
  assert.doesNotMatch(svg, /infinite/);
  assert.match(svg, /prefers-reduced-motion/);
  assert.ok(svg.length < 30_000);
});
