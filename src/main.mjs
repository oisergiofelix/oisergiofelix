#!/usr/bin/env node
// Entry point. Commands:
//   render [--fixture file]  regenerate READMEs and hero SVGs
//   handle-vote              validate the issue in GITHUB_EVENT_PATH, label, comment, close
//   check                    slop, word budget and privacy checks on published files

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { findPrivacyLeaks, findSlop, visibleWords, WORD_BUDGET } from './check.mjs';
import { githubClient } from './github.mjs';
import { heroSvg } from './hero.mjs';
import { renderReadme } from './render.mjs';
import { rankOf, tally, votesFromIssues } from './tally.mjs';
import { fill, isLogin, votes as votesText } from './text.mjs';
import { decideVote } from './vote.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const LANGS = ['en', 'pt-BR'];
const THEMES = /** @type {const} */ (['light', 'dark']);

/** @param {string} path */
const read = (path) => readFile(ROOT + path, 'utf8');

async function loadContent() {
  const rounds = parse(await read('content/rounds.yml'));
  const round = rounds.rounds.find((/** @type {any} */ r) => r.id === rounds.current);
  if (!round) throw new Error(`content/rounds.yml: no round with id ${rounds.current}`);
  const profiles = await Promise.all(LANGS.map(async (lang) => parse(await read(`content/profile.${lang}.yml`))));
  return { repo: rounds.repo, round, profiles };
}

function token() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN is not set');
  return token;
}

/** @param {string} repo @param {any} round @param {string | undefined} fixture */
async function loadVotes(repo, round, fixture) {
  if (fixture) return JSON.parse(await read(fixture));
  if (!process.env.GITHUB_TOKEN) {
    console.warn('No GITHUB_TOKEN and no --fixture: rendering with zero votes.');
    return [];
  }
  const issues = await githubClient(token(), repo).issuesWithLabel(`round-${round.id}`);
  return votesFromIssues(issues, round);
}

/** @param {string[]} args */
async function render(args) {
  const fixtureAt = args.indexOf('--fixture');
  const fixture = fixtureAt >= 0 ? args[fixtureAt + 1] : undefined;
  const { repo, round, profiles } = await loadContent();
  const template = await read('templates/readme.md');
  const result = tally(await loadVotes(repo, round, fixture), round.items);
  const now = new Date();

  for (const profile of profiles) {
    /** @type {Record<string, string>} */
    const hero = {};
    for (const theme of THEMES) {
      hero[theme] = `assets/hero-${profile.lang}-${theme}.svg`;
      await writeFile(ROOT + hero[theme], heroSvg({ theme, hero: profile.hero }));
    }
    const readme = renderReadme({
      template, profile, round, result, repo, now,
      hero: { light: hero.light, dark: hero.dark },
    });
    await writeFile(ROOT + profile.readme, readme);
    console.log(`${profile.readme}: ${result.total} vote(s), ${visibleWords(readme)} visible words`);
  }
}

async function handleVote() {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) throw new Error('GITHUB_EVENT_PATH is not set');
  const event = JSON.parse(await readFile(eventPath, 'utf8'));
  const issue = event.issue;
  const { repo, round, profiles } = await loadContent();

  const decision = decideVote(
    { title: String(issue.title ?? ''), isBot: issue.user?.type === 'Bot' },
    round,
    new Date(),
  );
  if (decision.action === 'ignore') return console.log('Not a vote. Leaving the issue alone.');

  const gh = githubClient(token(), repo);
  const profile = profiles.find((p) => p.lang === decision.lang) ?? profiles[0];
  const profileUrl = `https://github.com/${repo.split('/')[0]}`;

  if (decision.action === 'reject') {
    await gh.addLabels(issue.number, ['invalid']);
    await gh.comment(issue.number, fill(profile.bot[decision.reason], { profile: profileUrl }));
    await gh.close(issue.number, 'not_planned');
    return console.log(`Rejected (${decision.reason}).`);
  }

  await gh.addLabels(issue.number, ['vote', `round-${round.id}`, `item-${decision.itemId}`]);
  // The label search lags a few seconds behind the labels we just set, so the
  // vote being handled is added explicitly. tally() keeps one vote per login,
  // so it is never counted twice.
  const login = issue.user?.login;
  const votes = votesFromIssues(await gh.issuesWithLabel(`round-${round.id}`), round);
  if (isLogin(login)) votes.push({ login, itemId: decision.itemId, at: issue.created_at });
  const result = tally(votes, round.items);
  const row = result.rows.find((r) => r.item.id === decision.itemId);
  await gh.comment(issue.number, fill(profile.bot.accepted, {
    login: isLogin(login) ? login : 'there',
    item: row?.item[profile.lang] ?? decision.itemId,
    rank: rankOf(result, decision.itemId),
    votes: votesText(row?.count ?? 0, profile.game),
  }));
  await gh.close(issue.number, 'completed');
  console.log(`Counted a vote for ${decision.itemId}.`);
}

async function check() {
  const { profiles } = await loadContent();
  const problems = [];
  const published = [...profiles.map((p) => p.readme)];
  for (const lang of LANGS) for (const theme of THEMES) published.push(`assets/hero-${lang}-${theme}.svg`);

  for (const file of published) {
    const text = await read(file);
    for (const leak of findPrivacyLeaks(text)) problems.push(`${file}: possible ${leak}`);
    if (!file.endsWith('.md')) continue;
    for (const term of findSlop(text)) problems.push(`${file}: banned wording "${term}"`);
    const budget = WORD_BUDGET[file.includes('pt-BR') ? 'pt-BR' : 'en'];
    const words = visibleWords(text);
    if (words > budget) problems.push(`${file}: ${words} visible words (budget ${budget})`);
  }

  if (problems.length) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
  } else {
    console.log(`OK: ${published.length} files, no slop, no leaks, within budget.`);
  }
}

const [command, ...args] = process.argv.slice(2);
const commands = { render: () => render(args), 'handle-vote': handleVote, check };
const run = commands[/** @type {keyof typeof commands} */ (command)];
if (!run) {
  console.error(`Usage: node src/main.mjs <${Object.keys(commands).join('|')}>`);
  process.exit(2);
}
await run();
