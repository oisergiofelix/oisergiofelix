import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rankOf, tally, votesFromIssues } from '../src/tally.mjs';

const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
const round = { id: 1, items };

test('one vote per person, the latest counts, case-insensitive login', () => {
  const result = tally(
    [
      { login: 'mona', itemId: 'a', at: '2026-12-01T00:00:00Z' },
      { login: 'Mona', itemId: 'b', at: '2026-12-02T00:00:00Z' },
      { login: 'hubot', itemId: 'b', at: '2026-12-01T10:00:00Z' },
    ],
    items,
  );
  assert.equal(result.total, 2);
  assert.deepEqual(result.rows.map((r) => [r.item.id, r.count]), [['b', 2], ['a', 0], ['c', 0]]);
  assert.equal(result.last?.login, 'Mona');
  assert.equal(rankOf(result, 'b'), 1);
});

test('ties keep the content order, and the empty state has no last vote', () => {
  const empty = tally([], items);
  assert.deepEqual(empty.rows.map((r) => r.item.id), ['a', 'b', 'c']);
  assert.equal(empty.last, null);
});

test('the same vote seen twice (search result + current issue) counts once', () => {
  const vote = { login: 'mona', itemId: 'a', at: '2026-12-01T00:00:00Z' };
  assert.equal(tally([vote, { ...vote }], items).rows[0].count, 1);
});

test('two votes in the same second are both counted', () => {
  const at = '2026-12-01T00:00:00Z';
  const result = tally([{ login: 'x', itemId: 'a', at }, { login: 'y', itemId: 'a', at }], items);
  assert.equal(result.rows[0].count, 2);
});

test('votes come from bot labels, never from titles', () => {
  const issue = (over) => ({
    title: 'vote: c',
    user: { login: 'mona', type: 'User' },
    created_at: '2026-12-01T00:00:00Z',
    labels: [{ name: 'vote' }, { name: 'round-1' }, { name: 'item-a' }],
    ...over,
  });
  const votes = votesFromIssues(
    [
      issue({}),
      issue({ labels: [{ name: 'round-1' }, { name: 'item-a' }, { name: 'invalid' }] }),
      issue({ labels: [{ name: 'round-2' }, { name: 'item-a' }] }),
      issue({ labels: [{ name: 'round-1' }, { name: 'item-zzz' }] }),
      issue({ user: { login: 'github-actions[bot]', type: 'Bot' } }),
      issue({ user: { login: '<img src=x>', type: 'User' } }),
    ],
    round,
  );
  assert.deepEqual(votes, [{ login: 'mona', itemId: 'a', at: '2026-12-01T00:00:00Z' }]);
});
