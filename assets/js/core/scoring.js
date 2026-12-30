/* ==========================================================================
   PointCalc 2.0 — scoring engine (pure, framework-free, unit-tested)
   Total match points = placement + (kills × kill value) + bonus − penalty
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else {
    root.PC = root.PC || {};
    root.PC.scoring = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DEFAULT_PLACEMENT = [12, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0];
  var DEFAULT_TIEBREAKERS = ['points', 'kills', 'placement', 'firsts', 'seconds'];
  var TIEBREAKER_KEYS = ['points', 'kills', 'placement', 'firsts', 'seconds'];

  function num(v, fallback) {
    var n = Number(v);
    return isFinite(n) ? n : (fallback === undefined ? 0 : fallback);
  }

  function int(v, fallback) {
    var n = Math.trunc(num(v, fallback === undefined ? 0 : fallback));
    return isFinite(n) ? n : 0;
  }

  function clamp(n, min, max) {
    n = Number(n);
    if (!isFinite(n)) n = min;
    return Math.min(max, Math.max(min, n));
  }

  /** Normalise any (possibly partial / imported) scoring config. */
  function normalizeConfig(raw) {
    raw = raw || {};
    var maxTeams = clamp(int(raw.maxTeams, DEFAULT_PLACEMENT.length) || DEFAULT_PLACEMENT.length, 1, 64);
    var placement = Array.isArray(raw.placement) && raw.placement.length
      ? raw.placement.slice(0, maxTeams)
      : DEFAULT_PLACEMENT.slice(0, maxTeams);
    while (placement.length < maxTeams) placement.push(0);
    placement = placement.map(function (p) { return clamp(int(p, 0), 0, 999); });

    var tieBreakers = Array.isArray(raw.tieBreakers) ? raw.tieBreakers.filter(function (k) {
      return TIEBREAKER_KEYS.indexOf(k) >= 0;
    }) : [];
    // points always ranks first
    tieBreakers = tieBreakers.filter(function (k) { return k !== 'points'; });
    tieBreakers = ['points'].concat(tieBreakers.filter(function (k, i, arr) { return arr.indexOf(k) === i; }));
    DEFAULT_TIEBREAKERS.forEach(function (k) {
      if (tieBreakers.indexOf(k) < 0) tieBreakers.push(k);
    });

    return {
      killPoints: clamp(num(raw.killPoints, 1), 0, 100),
      placement: placement,
      maxTeams: maxTeams,
      bonusEnabled: raw.bonusEnabled !== false,
      penaltyEnabled: raw.penaltyEnabled !== false,
      tieBreakers: tieBreakers
    };
  }

  function defaultConfig() {
    return normalizeConfig({
      killPoints: 1,
      placement: DEFAULT_PLACEMENT.slice(),
      maxTeams: DEFAULT_PLACEMENT.length,
      bonusEnabled: true,
      penaltyEnabled: true,
      tieBreakers: DEFAULT_TIEBREAKERS.slice()
    });
  }

  /** Placement points for a 1-based finishing position. */
  function placementPoints(config, position) {
    var cfg = config && config.placement ? config : normalizeConfig(config);
    var pos = int(position, 0);
    if (pos < 1) return 0;
    if (pos > cfg.placement.length) return 0;
    return clamp(int(cfg.placement[pos - 1], 0), 0, 999);
  }

  /** Points for one team in one match. */
  function entryPoints(config, entry) {
    var cfg = config && config.placement ? config : normalizeConfig(config);
    entry = entry || {};
    var position = clamp(int(entry.position, 0), 0, 9999);
    var kills = clamp(int(entry.kills, 0), 0, 9999);
    var bonus = cfg.bonusEnabled ? clamp(int(entry.bonus, 0), 0, 9999) : 0;
    var penalty = cfg.penaltyEnabled ? clamp(int(entry.penalty, 0), 0, 9999) : 0;
    var placement = placementPoints(cfg, position);
    var killPoints = kills * cfg.killPoints;
    var total = placement + killPoints + bonus - penalty;
    return {
      position: position,
      kills: kills,
      bonus: bonus,
      penalty: penalty,
      placement: placement,
      killPoints: killPoints,
      total: total,
      hasResult: position > 0
    };
  }

  function teamMap(teams) {
    var map = {};
    (teams || []).forEach(function (team) {
      if (team && team.id) map[team.id] = team;
    });
    return map;
  }

  function emptyStats(team) {
    return {
      teamId: team.id,
      name: team.name,
      logo: team.logo || '',
      group: team.group || '',
      played: 0,
      kills: 0,
      killPoints: 0,
      placement: 0,
      bonus: 0,
      penalty: 0,
      total: 0,
      firsts: 0,
      seconds: 0,
      thirds: 0,
      positions: [],
      matchPoints: {},
      matchPositions: {},
      bestFinish: null,
      wins: 0
    };
  }

  /**
   * Aggregate one team list over a set of matches.
   * `matchFilter` may return false to skip a match.
   */
  function aggregate(teams, matches, config, matchFilter) {
    var cfg = config && config.placement ? config : normalizeConfig(config);
    var map = teamMap(teams);
    var stats = {};
    (teams || []).forEach(function (team) { if (team && team.id) stats[team.id] = emptyStats(team); });

    (matches || []).forEach(function (match) {
      if (!match) return;
      if (typeof matchFilter === 'function' && !matchFilter(match)) return;
      var seen = {};
      (match.results || []).forEach(function (entry) {
        if (!entry || !entry.teamId) return;
        var team = map[entry.teamId];
        if (!team) return; // result pointing at a deleted team is ignored
        if (seen[entry.teamId]) return; // duplicate entry guard: first wins
        seen[entry.teamId] = true;
        var pts = entryPoints(cfg, entry);
        var s = stats[entry.teamId];
        if (pts.hasResult) {
          s.played += 1;
          s.positions.push(pts.position);
          s.matchPositions[match.id] = pts.position;
          if (pts.position === 1) { s.firsts += 1; s.wins += 1; }
          if (pts.position === 2) s.seconds += 1;
          if (pts.position === 3) s.thirds += 1;
          if (s.bestFinish === null || pts.position < s.bestFinish) s.bestFinish = pts.position;
        }
        s.kills += pts.kills;
        s.killPoints += pts.killPoints;
        s.placement += pts.placement;
        s.bonus += pts.bonus;
        s.penalty += pts.penalty;
        s.total += pts.total;
        s.matchPoints[match.id] = pts.total;
      });
    });

    return stats;
  }

  function tieCompare(a, b, tieBreakers) {
    for (var i = 0; i < tieBreakers.length; i++) {
      var key = tieBreakers[i];
      var av = 0, bv = 0;
      if (key === 'points') { av = a.total; bv = b.total; }
      else if (key === 'kills') { av = a.kills; bv = b.kills; }
      else if (key === 'placement') { av = a.placement; bv = b.placement; }
      else if (key === 'firsts') { av = a.firsts; bv = b.firsts; }
      else if (key === 'seconds') { av = a.seconds; bv = b.seconds; }
      if (av !== bv) return bv - av; // higher wins
    }
    return 0;
  }

  /** Sort aggregated stats into ranked rows with competition ranking (1,1,3). */
  function rank(statsArray, config) {
    var cfg = config && config.placement ? config : normalizeConfig(config);
    var rows = statsArray.slice().sort(function (a, b) {
      var cmp = tieCompare(a, b, cfg.tieBreakers);
      if (cmp !== 0) return cmp;
      return String(a.name).localeCompare(String(b.name), undefined, { sensitivity: 'base' });
    });
    var rankValue = 0;
    rows.forEach(function (row, index) {
      if (index === 0) {
        rankValue = 1;
        row.tied = false;
      } else {
        var prev = rows[index - 1];
        var same = tieCompare(prev, row, cfg.tieBreakers) === 0;
        if (!same) rankValue = index + 1;
        row.tied = same;
        if (same) prev.tied = true;
      }
      row.rank = rankValue;
    });
    return rows;
  }

  function matchIsCompleted(match) {
    return !!match && match.status === 'completed';
  }

  /**
   * Full tournament computation.
   * previousRank comes from the standings *before the most recent completed
   * match*, which is a real, explainable baseline for movement arrows.
   */
  function computeProject(project) {
    var cfg = normalizeConfig(project && project.scoring);
    var teams = (project && project.teams) || [];
    var matches = ((project && project.matches) || []).slice();

    var stats = aggregate(teams, matches, cfg);
    var rows = rank(Object.keys(stats).map(function (id) { return stats[id]; }), cfg);

    // Baseline: exclude the latest completed match
    var lastCompletedIndex = -1;
    matches.forEach(function (m, i) { if (matchIsCompleted(m)) lastCompletedIndex = i; });
    var baselineRows = [];
    if (lastCompletedIndex >= 0) {
      var lastId = matches[lastCompletedIndex].id;
      var baseStats = aggregate(teams, matches, cfg, function (m) { return m.id !== lastId; });
      baselineRows = rank(Object.keys(baseStats).map(function (id) { return baseStats[id]; }), cfg);
    } else {
      baselineRows = rows;
    }
    var baseline = {};
    baselineRows.forEach(function (r) { baseline[r.teamId] = r.rank; });

    rows.forEach(function (row) {
      var prev = baseline[row.teamId];
      row.previousRank = prev === undefined ? row.rank : prev;
      row.change = row.previousRank - row.rank; // positive = moved up
    });

    var completedMatches = matches.filter(matchIsCompleted);
    var matchSummaries = matches.map(function (match, index) {
      var entries = (match.results || []).map(function (entry) {
        var team = null;
        for (var i = 0; i < teams.length; i++) { if (teams[i].id === entry.teamId) { team = teams[i]; break; } }
        var pts = entryPoints(cfg, entry);
        return {
          teamId: entry.teamId,
          teamName: team ? team.name : '—',
          logo: team ? (team.logo || '') : '',
          position: pts.position,
          kills: pts.kills,
          placement: pts.placement,
          killPoints: pts.killPoints,
          bonus: pts.bonus,
          penalty: pts.penalty,
          total: pts.total,
          hasResult: pts.hasResult
        };
      });
      entries.sort(function (a, b) {
        if (a.position && b.position) return a.position - b.position;
        if (a.position) return -1;
        if (b.position) return 1;
        return b.total - a.total;
      });
      return {
        id: match.id,
        name: match.name || ('Match ' + (index + 1)),
        index: index,
        status: match.status || 'pending',
        completed: matchIsCompleted(match),
        notes: match.notes || '',
        enteredCount: entries.filter(function (e) { return e.hasResult; }).length,
        entries: entries,
        topScore: entries.reduce(function (m, e) { return Math.max(m, e.total); }, 0)
      };
    });

    var withPlayed = rows.filter(function (r) { return r.played > 0; });
    var stats2 = {
      teamCount: teams.length,
      matchCount: matches.length,
      completedMatches: completedMatches.length,
      totalKills: rows.reduce(function (s, r) { return s + r.kills; }, 0),
      totalPoints: rows.reduce(function (s, r) { return s + r.total; }, 0),
      averagePoints: withPlayed.length ? rows.reduce(function (s, r) { return s + r.total; }, 0) / withPlayed.length : 0,
      highestMatchScore: matchSummaries.reduce(function (m, s) { return Math.max(m, s.topScore); }, 0),
      bestTeam: rows.length && rows[0].played > 0 ? rows[0] : null,
      topKills: rows.slice().sort(function (a, b) { return b.kills - a.kills || b.total - a.total; })[0] || null,
      mostConsistent: null,
      averageKills: withPlayed.length ? rows.reduce(function (s, r) { return s + r.kills; }, 0) / withPlayed.length : 0
    };

    // Most consistent: lowest standard deviation of finishing positions (min 2 matches)
    var consistentCandidates = rows.filter(function (r) { return r.played >= 2; });
    if (consistentCandidates.length) {
      var scored = consistentCandidates.map(function (r) {
        var mean = r.positions.reduce(function (s, p) { return s + p; }, 0) / r.positions.length;
        var variance = r.positions.reduce(function (s, p) { return s + Math.pow(p - mean, 2); }, 0) / r.positions.length;
        return { row: r, sd: Math.sqrt(variance), mean: mean };
      }).sort(function (a, b) {
        if (a.sd !== b.sd) return a.sd - b.sd;
        return b.row.total - a.row.total;
      });
      stats2.mostConsistent = scored[0].row;
      stats2.consistencySpread = scored[0].sd;
    }

    return {
      config: cfg,
      rows: rows,
      standings: rows,
      stats: stats2,
      matches: matchSummaries,
      baseline: baseline,
      generatedAt: new Date().toISOString()
    };
  }

  /** Single-match table (already ranked by finishing position). */
  function computeMatch(project, matchId) {
    var full = computeProject(project);
    var summary = null;
    for (var i = 0; i < full.matches.length; i++) {
      if (full.matches[i].id === matchId) { summary = full.matches[i]; break; }
    }
    if (!summary) return null;
    var entries = summary.entries.filter(function (e) { return e.hasResult; });
    var out = {
      match: summary,
      rows: entries.map(function (e) {
        return {
          teamId: e.teamId,
          name: e.teamName,
          logo: e.logo,
          rank: e.position,
          position: e.position,
          kills: e.kills,
          placement: e.placement,
          killPoints: e.killPoints,
          bonus: e.bonus,
          penalty: e.penalty,
          total: e.total,
          played: 1,
          tied: false
        };
      })
    };
    return out;
  }

  /** MVP / award candidates. */
  function candidates(project, options) {
    options = options || {};
    var full = computeProject(project);
    var mode = options.mode || 'kills';
    var scope = options.matchId || (options.scope && options.scope !== 'overall' ? options.scope : 'overall');
    var list = [];

    if (scope === 'overall') {
      full.rows.forEach(function (row) {
        list.push({
          teamId: row.teamId,
          teamName: row.name,
          logo: row.logo,
          kills: row.kills,
          points: row.total,
          matchPoints: row.total,
          played: row.played,
          rank: row.rank
        });
      });
    } else {
      var match = null;
      full.matches.forEach(function (m) { if (m.id === scope) match = m; });
      if (match) {
        match.entries.forEach(function (e) {
          if (!e.hasResult) return;
          list.push({
            teamId: e.teamId,
            teamName: e.teamName,
            logo: e.logo,
            kills: e.kills,
            points: e.total,
            matchPoints: e.total,
            position: e.position,
            played: 1
          });
        });
      }
    }

    var key = mode === 'points' || mode === 'overall' ? 'points' : 'kills';
    list.sort(function (a, b) {
      if (b[key] !== a[key]) return b[key] - a[key];
      return b.points - a.points;
    });

    var best = list.length ? list[0][key] : null;
    var ties = best === null ? [] : list.filter(function (item) { return item[key] === best; });
    return { list: list, best: best, ties: ties, mode: mode, scope: scope };
  }

  /** Human-readable explanation of a team's rank using the active tie-breakers. */
  function explainRank(result, teamId) {
    var rows = result.rows || [];
    var index = -1;
    for (var i = 0; i < rows.length; i++) { if (rows[i].teamId === teamId) { index = i; break; } }
    if (index < 0) return null;
    var row = rows[index];
    var above = index > 0 ? rows[index - 1] : null;
    var lines = [];
    var labels = {
      points: 'total points', kills: 'total kills', placement: 'placement points',
      firsts: 'first-place finishes', seconds: 'second-place finishes'
    };
    var reasons = [];
    if (above && row.rank === above.rank) {
      reasons.push({
        key: 'tie',
        text: 'Level with ' + above.name + ' on every tie-break criterion, so both share rank ' + row.rank + '.'
      });
    } else if (above) {
      for (var t = 0; t < result.config.tieBreakers.length; t++) {
        var k = result.config.tieBreakers[t];
        var av = k === 'points' ? above.total : k === 'kills' ? above.kills :
                 k === 'placement' ? above.placement : k === 'firsts' ? above.firsts : above.seconds;
        var bv = k === 'points' ? row.total : k === 'kills' ? row.kills :
                 k === 'placement' ? row.placement : k === 'firsts' ? row.firsts : row.seconds;
        if (av !== bv) {
          reasons.push({
            key: k,
            text: above.name + ' ranks above on ' + labels[k] + ' (' + av + ' vs ' + bv + ').'
          });
          break;
        }
      }
      if (!reasons.length) {
        reasons.push({ key: 'name', text: 'All criteria are level; alphabetical order breaks the display order.' });
      }
    } else {
      reasons.push({ key: 'top', text: row.name + ' leads on total points (' + row.total + ').' });
    }
    lines.push({
      key: 'totals',
      text: row.name + ': ' + row.total + ' points from ' + row.kills + ' kills, ' +
            row.placement + ' placement points, ' + row.bonus + ' bonus, ' + row.penalty + ' penalty across ' + row.played + ' match(es).'
    });
    return { row: row, reasons: reasons.concat(lines), teamId: teamId };
  }

  /** Data consistency checks surfaced in the UI. */
  function validateProject(project) {
    var issues = [];
    var matches = (project && project.matches) || [];
    var teams = (project && project.teams) || [];
    var ids = {};
    teams.forEach(function (t) { ids[t.id] = t; });

    matches.forEach(function (match, index) {
      var positions = {};
      var seen = {};
      (match.results || []).forEach(function (entry) {
        if (!entry.teamId || !ids[entry.teamId]) {
          issues.push({ type: 'orphan', matchId: match.id, message: 'A result in "' + (match.name || index + 1) + '" points at a team that no longer exists.' });
          return;
        }
        if (seen[entry.teamId]) {
          issues.push({ type: 'duplicate', matchId: match.id, message: '"' + ids[entry.teamId].name + '" appears twice in "' + (match.name || index + 1) + '".' });
        }
        seen[entry.teamId] = true;
        if (entry.position > 0) {
          if (positions[entry.position]) {
            issues.push({ type: 'position', matchId: match.id, message: 'Position ' + entry.position + ' is used more than once in "' + (match.name || index + 1) + '".' });
          }
          positions[entry.position] = true;
        }
        if (Number(entry.kills) < 0 || Number(entry.bonus) < 0 || Number(entry.penalty) < 0) {
          issues.push({ type: 'negative', matchId: match.id, message: 'Negative values are ignored for "' + ids[entry.teamId].name + '".' });
        }
      });
    });
    return issues;
  }

  return {
    DEFAULT_PLACEMENT: DEFAULT_PLACEMENT,
    DEFAULT_TIEBREAKERS: DEFAULT_TIEBREAKERS,
    TIEBREAKER_KEYS: TIEBREAKER_KEYS,
    normalizeConfig: normalizeConfig,
    defaultConfig: defaultConfig,
    placementPoints: placementPoints,
    entryPoints: entryPoints,
    aggregate: aggregate,
    rank: rank,
    computeProject: computeProject,
    computeMatch: computeMatch,
    candidates: candidates,
    explainRank: explainRank,
    validateProject: validateProject
  };
});
