/**
 * PointCalc 2.0 — scoring engine unit tests
 * Run: node --test tests/
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const scoring = require(path.join(here, '..', 'assets', 'js', 'core', 'scoring.js'));

function team(id, name, extra = {}) {
  return { id, name, logo: '', aliases: [], group: '', ...extra };
}
function project(overrides = {}) {
  return {
    id: 'p1',
    name: 'Test Cup',
    teams: [team('t1', 'ALPHA'), team('t2', 'BRAVO'), team('t3', 'CHARLIE'), team('t4', 'DELTA')],
    matches: [],
    scoring: scoring.defaultConfig(),
    ...overrides
  };
}
function match(id, results, status = 'completed', name) {
  return { id, name: name || id, status, results };
}

test('default preset matches the documented example table', () => {
  const cfg = scoring.defaultConfig();
  assert.equal(scoring.placementPoints(cfg, 1), 12);
  assert.equal(scoring.placementPoints(cfg, 2), 9);
  assert.equal(scoring.placementPoints(cfg, 3), 8);
  assert.equal(scoring.placementPoints(cfg, 10), 1);
  assert.equal(scoring.placementPoints(cfg, 11), 0);
  assert.equal(scoring.placementPoints(cfg, 12), 0);
  assert.equal(scoring.placementPoints(cfg, 0), 0);
  assert.equal(scoring.placementPoints(cfg, 99), 0);
  assert.equal(cfg.killPoints, 1);
});

test('single match points = placement + kills + bonus - penalty', () => {
  const cfg = scoring.defaultConfig();
  const pts = scoring.entryPoints(cfg, { position: 1, kills: 14, bonus: 2, penalty: 1 });
  assert.equal(pts.placement, 12);
  assert.equal(pts.killPoints, 14);
  assert.equal(pts.total, 12 + 14 + 2 - 1);
});

test('kill value is configurable', () => {
  const cfg = scoring.normalizeConfig({ killPoints: 2.5, placement: [10, 5] });
  assert.equal(scoring.entryPoints(cfg, { position: 1, kills: 4 }).killPoints, 10);
});

test('bonus and penalty can be disabled by configuration', () => {
  const cfg = scoring.normalizeConfig({ bonusEnabled: false, penaltyEnabled: false });
  const pts = scoring.entryPoints(cfg, { position: 1, kills: 0, bonus: 9, penalty: 5 });
  assert.equal(pts.bonus, 0);
  assert.equal(pts.penalty, 0);
  assert.equal(pts.total, 12);
});

test('overall aggregation sums every match for a team', () => {
  const p = project({
    matches: [
      match('m1', [
        { teamId: 't1', position: 1, kills: 10 },
        { teamId: 't2', position: 2, kills: 8 }
      ]),
      match('m2', [
        { teamId: 't1', position: 3, kills: 4 },
        { teamId: 't2', position: 1, kills: 12 }
      ])
    ]
  });
  const result = scoring.computeProject(p);
  const alpha = result.rows.find((r) => r.teamId === 't1');
  assert.equal(alpha.played, 2);
  assert.equal(alpha.kills, 14);
  assert.equal(alpha.placement, 12 + 8);
  assert.equal(alpha.total, 12 + 10 + 8 + 4);
  assert.equal(alpha.firsts, 1);
});

test('missing results count as zero without breaking the ranking', () => {
  const p = project({
    matches: [match('m1', [{ teamId: 't1', position: 1, kills: 3 }])]
  });
  const result = scoring.computeProject(p);
  const charlie = result.rows.find((r) => r.teamId === 't3');
  assert.equal(charlie.played, 0);
  assert.equal(charlie.total, 0);
  assert.equal(result.rows[0].teamId, 't1');
});

test('tie on points is broken by total kills', () => {
  const p = project({
    matches: [
      match('m1', [
        { teamId: 't1', position: 1, kills: 0 }, // 12 pts
        { teamId: 't2', position: 2, kills: 3 }  // 9 + 3 = 12 pts
      ])
    ]
  });
  const result = scoring.computeProject(p);
  assert.equal(result.rows[0].teamId, 't2');
  assert.equal(result.rows[0].total, 12);
  assert.equal(result.rows[1].total, 12);
  assert.equal(result.rows[0].rank, 1);
  assert.equal(result.rows[1].rank, 2);
});

test('tie-breaker order is configurable', () => {
  const base = {
    matches: [
      match('m1', [
        { teamId: 't1', position: 1, kills: 0 },
        { teamId: 't2', position: 2, kills: 3 }
      ])
    ]
  };
  const killsFirst = scoring.computeProject(project({
    ...base,
    scoring: scoring.normalizeConfig({ tieBreakers: ['points', 'kills'] })
  }));
  const placementFirst = scoring.computeProject(project({
    ...base,
    scoring: scoring.normalizeConfig({ tieBreakers: ['points', 'placement'] })
  }));
  assert.equal(killsFirst.rows[0].teamId, 't2');
  assert.equal(placementFirst.rows[0].teamId, 't1');
});

test('teams level on every criterion share a rank', () => {
  const p = project({
    teams: [team('t1', 'ALPHA'), team('t2', 'BRAVO')],
    matches: [match('m1', [
      { teamId: 't1', position: 1, kills: 0 },
      { teamId: 't2', position: 1, kills: 0 }
    ])]
  });
  const result = scoring.computeProject(p);
  assert.equal(result.rows[0].rank, 1);
  assert.equal(result.rows[1].rank, 1);
  assert.equal(result.rows[0].tied, true);
  assert.equal(result.rows[1].tied, true);
});

test('competition ranking skips numbers after a shared rank', () => {
  const p = project({
    teams: [team('t1', 'A'), team('t2', 'B'), team('t3', 'C')],
    matches: [match('m1', [
      { teamId: 't1', position: 1, kills: 0 },
      { teamId: 't2', position: 1, kills: 0 },
      { teamId: 't3', position: 3, kills: 0 }
    ])]
  });
  const result = scoring.computeProject(p);
  const ranks = result.rows.map((r) => r.rank);
  assert.deepEqual(ranks, [1, 1, 3]);
});

test('previous rank is measured before the latest completed match', () => {
  const p = project({
    matches: [
      match('m1', [
        { teamId: 't1', position: 1, kills: 0 },
        { teamId: 't2', position: 2, kills: 0 }
      ]),
      match('m2', [
        { teamId: 't1', position: 4, kills: 0 },
        { teamId: 't2', position: 1, kills: 0 }
      ])
    ]
  });
  const result = scoring.computeProject(p);
  const bravo = result.rows.find((r) => r.teamId === 't2');
  const alpha = result.rows.find((r) => r.teamId === 't1');
  assert.equal(bravo.rank, 1);
  assert.equal(bravo.previousRank, 2);
  assert.equal(bravo.change, 1);
  assert.equal(alpha.change, -1);
});

test('a pending match still counts but is not used as the movement baseline', () => {
  const p = project({
    matches: [
      match('m1', [{ teamId: 't1', position: 1, kills: 0 }], 'completed'),
      match('m2', [{ teamId: 't2', position: 1, kills: 0 }], 'pending')
    ]
  });
  const result = scoring.computeProject(p);
  const bravo = result.rows.find((r) => r.teamId === 't2');
  assert.equal(bravo.total, 12);
  assert.equal(bravo.previousRank, bravo.rank);
});

test('deleted teams leave no phantom rows', () => {
  const p = project({
    matches: [match('m1', [
      { teamId: 't1', position: 1, kills: 5 },
      { teamId: 'ghost', position: 2, kills: 5 }
    ])]
  });
  const result = scoring.computeProject(p);
  assert.equal(result.rows.length, 4);
  assert.equal(result.rows.some((r) => r.teamId === 'ghost'), false);
});

test('duplicate result rows for one team are ignored after the first', () => {
  const p = project({
    matches: [match('m1', [
      { teamId: 't1', position: 1, kills: 10 },
      { teamId: 't1', position: 2, kills: 20 }
    ])]
  });
  const result = scoring.computeProject(p);
  const alpha = result.rows.find((r) => r.teamId === 't1');
  assert.equal(alpha.total, 22);
  assert.equal(alpha.played, 1);
});

test('editing a result updates every aggregate', () => {
  const p = project({
    matches: [match('m1', [{ teamId: 't1', position: 2, kills: 4 }])]
  });
  const before = scoring.computeProject(p).rows.find((r) => r.teamId === 't1');
  assert.equal(before.total, 13);
  p.matches[0].results[0].kills = 9;
  const after = scoring.computeProject(p).rows.find((r) => r.teamId === 't1');
  assert.equal(after.total, 18);
});

test('negative input is clamped, not allowed to corrupt totals', () => {
  const cfg = scoring.defaultConfig();
  const pts = scoring.entryPoints(cfg, { position: -3, kills: -5, bonus: -1, penalty: -2 });
  assert.equal(pts.position, 0);
  assert.equal(pts.kills, 0);
  assert.equal(pts.total, 0);
});

test('statistics pick the right leaders', () => {
  const p = project({
    matches: [
      match('m1', [
        { teamId: 't1', position: 1, kills: 2 },
        { teamId: 't2', position: 2, kills: 9 },
        { teamId: 't3', position: 3, kills: 1 }
      ]),
      match('m2', [
        { teamId: 't1', position: 1, kills: 3 },
        { teamId: 't2', position: 3, kills: 1 },
        { teamId: 't3', position: 2, kills: 2 }
      ])
    ]
  });
  const result = scoring.computeProject(p);
  assert.equal(result.stats.bestTeam.teamId, 't1');
  assert.equal(result.stats.topKills.teamId, 't2');
  assert.equal(result.stats.completedMatches, 2);
  assert.equal(result.stats.totalKills, 18);
});

test('match table ranks by finishing position', () => {
  const p = project({
    matches: [match('m1', [
      { teamId: 't3', position: 2, kills: 5 },
      { teamId: 't1', position: 1, kills: 1 }
    ])]
  });
  const single = scoring.computeMatch(p, 'm1');
  assert.equal(single.rows[0].teamId, 't1');
  assert.equal(single.rows[0].total, 13);
  assert.equal(single.rows[1].rank, 2);
});

test('MVP candidates respect mode and scope', () => {
  const p = project({
    matches: [
      match('m1', [
        { teamId: 't1', position: 1, kills: 4 },
        { teamId: 't2', position: 2, kills: 12 }
      ]),
      match('m2', [
        { teamId: 't1', position: 1, kills: 9 },
        { teamId: 't2', position: 3, kills: 2 }
      ])
    ]
  });
  const overallKills = scoring.candidates(p, { mode: 'kills', scope: 'overall' });
  assert.equal(overallKills.list[0].teamId, 't2'); // 14 kills
  const overallPoints = scoring.candidates(p, { mode: 'points', scope: 'overall' });
  assert.equal(overallPoints.list[0].teamId, 't1');
  const matchScope = scoring.candidates(p, { mode: 'kills', scope: 'm1' });
  assert.equal(matchScope.list[0].teamId, 't2');
  assert.equal(matchScope.list.length, 2);
});

test('tied candidates are reported so the organizer can override', () => {
  const p = project({
    matches: [match('m1', [
      { teamId: 't1', position: 1, kills: 7 },
      { teamId: 't2', position: 2, kills: 7 }
    ])]
  });
  const c = scoring.candidates(p, { mode: 'kills', scope: 'overall' });
  assert.equal(c.ties.length, 2);
});

test('rank explanation names the criterion that decided it', () => {
  const p = project({
    matches: [match('m1', [
      { teamId: 't1', position: 1, kills: 0 },
      { teamId: 't2', position: 2, kills: 3 }
    ])]
  });
  const result = scoring.computeProject(p);
  const why = scoring.explainRank(result, 't1');
  assert.equal(why.row.teamId, 't1');
  assert.ok(why.reasons.some((r) => /total kills/.test(r.text)));
});

test('validation flags duplicate positions and duplicate teams', () => {
  const p = project({
    matches: [match('m1', [
      { teamId: 't1', position: 1, kills: 1 },
      { teamId: 't2', position: 1, kills: 1 },
      { teamId: 't2', position: 2, kills: 1 }
    ])]
  });
  const issues = scoring.validateProject(p);
  assert.ok(issues.some((i) => i.type === 'position'));
  assert.ok(issues.some((i) => i.type === 'duplicate'));
});

test('a 12-team, 4-match tournament totals consistently', () => {
  const teams = Array.from({ length: 12 }, (_, i) => team('t' + (i + 1), 'TEAM ' + (i + 1)));
  const matches = Array.from({ length: 4 }, (_, m) => match('m' + (m + 1), teams.map((t, i) => ({
    teamId: t.id,
    position: i + 1,
    kills: 10 - i
  }))));
  const p = project({ teams, matches });
  const result = scoring.computeProject(p);
  // TEAM 1 always finishes 1st with 10 kills => 4 * (12 + 10) = 88
  assert.equal(result.rows[0].total, 88);
  assert.equal(result.rows[0].kills, 40);
  assert.equal(result.rows.length, 12);
  assert.equal(result.stats.totalPoints, result.rows.reduce((s, r) => s + r.total, 0));
});

test('normalizeConfig repairs hostile or partial input', () => {
  const cfg = scoring.normalizeConfig({
    killPoints: 'abc',
    placement: [-5, '7', null],
    maxTeams: 99,
    tieBreakers: ['kills', 'points', 'bogus', 'kills']
  });
  assert.equal(cfg.killPoints, 1);
  assert.equal(cfg.placement.length, 64);
  assert.equal(cfg.placement[0], 0);
  assert.equal(cfg.placement[1], 7);
  assert.equal(cfg.tieBreakers[0], 'points');
  assert.equal(cfg.tieBreakers.filter((k) => k === 'kills').length, 1);
  assert.equal(cfg.tieBreakers.includes('bogus'), false);
});

test('max teams limits how many positions score', () => {
  const cfg = scoring.normalizeConfig({ maxTeams: 3, placement: [10, 6, 4, 2, 1] });
  assert.equal(cfg.placement.length, 3);
  assert.equal(scoring.placementPoints(cfg, 4), 0);
});
