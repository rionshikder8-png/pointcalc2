/* ==========================================================================
   PointCalc 2.0 — local analysis engine (no AI provider required)
   Every number here is computed from the tournament's own data.
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;

  var WORD_NUMBERS = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    '১': 1, '২': 2, '৩': 3, '৪': 4, '৫': 5, '৬': 6, '৭': 7, '৮': 8, '৯': 9, '১০': 10,
    ek: 1, dui: 2, tin: 3, char: 4, panch: 5
  };

  function fmt(n) {
    return String(Math.round(Number(n) * 100) / 100);
  }

  function ordinal(n, lang) {
    if (lang === 'bn') return n + ' নম্বর';
    var s = ['th', 'st', 'nd', 'rd'];
    var v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  function teamLabel(row) {
    return row.name || row.teamName || '—';
  }

  /** Deterministic tournament analysis used by the AI panel and the assistant. */
  function analyze(project, result) {
    if (!project || !result) {
      return {
        empty: true,
        best: null, topKills: null, consistent: null,
        lines: []
      };
    }
    var rows = result.rows.filter(function (r) { return r.played > 0; });
    var best = result.stats.bestTeam;
    var topKills = result.stats.topKills;
    var consistent = result.stats.mostConsistent;
    var lines = [];

    if (!rows.length) {
      return { empty: true, best: null, topKills: null, consistent: null, lines: [] };
    }

    if (best) {
      lines.push(best.name + ' leads with ' + fmt(best.total) + ' points from ' +
        best.played + ' match(es), ' + best.kills + ' kills and ' + best.firsts + ' win(s).');
    }
    if (topKills) {
      lines.push('Highest kill count: ' + topKills.name + ' with ' + topKills.kills + ' kills (' +
        (topKills.played ? fmt(topKills.kills / topKills.played) : 0) + ' per match).');
    }
    if (consistent) {
      var spread = result.stats.consistencySpread;
      lines.push('Most consistent: ' + consistent.name + ' — average finish ' +
        fmt(consistent.positions.reduce(function (s, p) { return s + p; }, 0) / consistent.positions.length) +
        ', spread ±' + fmt(spread) + '.');
    }
    lines.push('Tournament totals: ' + rows.length + ' teams scored, ' + result.stats.totalKills +
      ' kills, ' + fmt(result.stats.totalPoints) + ' points across ' + result.stats.completedMatches +
      ' completed match(es).');

    return {
      empty: false,
      best: best,
      topKills: topKills,
      consistent: consistent,
      rows: rows,
      lines: lines
    };
  }

  function standingsTable(rows, limit, lang) {
    var slice = limit ? rows.slice(0, limit) : rows;
    return slice.map(function (row) {
      return '• ' + ordinal(row.rank, lang) + ' — ' + teamLabel(row) + ': ' + fmt(row.total) +
        ' pts · ' + row.kills + ' kills · ' + row.played + ' played';
    }).join('\n');
  }

  function findTeamByName(project, query) {
    if (!query) return null;
    var q = PC.normalizeName(query);
    if (!q) return null;
    var best = null, bestScore = 0;
    project.teams.forEach(function (team) {
      var names = [team.name].concat(team.aliases || []);
      names.forEach(function (name) {
        var score = PC.similarity(name, query);
        if (PC.normalizeName(name) === q) score = 1;
        if (score > bestScore) { bestScore = score; best = team; }
      });
    });
    return bestScore >= 0.62 ? best : null;
  }

  function matchByToken(project, token) {
    if (!project) return null;
    var n = parseInt(token, 10);
    if (!isFinite(n)) return null;
    var matches = project.matches || [];
    if (matches[n - 1]) return matches[n - 1];
    for (var i = 0; i < matches.length; i++) {
      var num = (matches[i].name || '').match(/(\d+)/);
      if (num && parseInt(num[1], 10) === n) return matches[i];
    }
    return null;
  }

  /**
   * Answer a natural-language question from real data.
   * Returns { intent, text, actions: [] }
   */
  function answer(question, project, result) {
    var lang = PC.i18n.getLang();
    var q = String(question || '').toLowerCase();
    var bn = lang === 'bn';

    if (!project) {
      return {
        intent: 'no-project',
        text: bn ? 'আগে একটি টুর্নামেন্ট খুলুন বা তৈরি করুন।' : 'Open or create a tournament first.',
        actions: []
      };
    }
    if (!result || !result.rows.some(function (r) { return r.played > 0; })) {
      return {
        intent: 'no-data',
        text: bn
          ? 'এখনও কোনো ফলাফল নেই। ম্যাচ ম্যানেজমেন্টে গিয়ে ফলাফল যোগ করুন, তারপর আবার জিজ্ঞাসা করুন।'
          : 'There are no results yet. Add results in Match Management and ask again.',
        actions: []
      };
    }

    var rows = result.rows;
    var played = rows.filter(function (r) { return r.played > 0; });
    var isBn = bn;
    var has = function (re) { return re.test(q); };

    /* --- comparison of two matches --- */
    var cmp = q.match(/(?:compare|তুলনা)\s*(?:match\s*)?(\d+)\s*(?:and|vs|&|ও|এবং|-|–)\s*(?:match\s*)?(\d+)/i) ||
              q.match(/(?:match\s*)?(\d+)\s*(?:and|vs|&|ও|এবং)\s*(?:match\s*)?(\d+)/i);
    if (has(/compare|তুলনা/) && cmp) {
      var m1 = matchByToken(project, cmp[1]);
      var m2 = matchByToken(project, cmp[2]);
      if (!m1 || !m2) {
        return {
          intent: 'compare',
          text: isBn ? 'ম্যাচ খুঁজে পাওয়া যায়নি। ম্যাচের নম্বর বা নাম উল্লেখ করুন।'
                     : 'I could not find those matches. Mention the match number or name.',
          actions: []
        };
      }
      var s1 = result.matches.filter(function (m) { return m.id === m1.id; })[0];
      var s2 = result.matches.filter(function (m) { return m.id === m2.id; })[0];
      var lines = [];
      lines.push((isBn ? 'তুলনা: ' : 'Comparison: ') + s1.name + ' vs ' + s2.name);
      [s1, s2].forEach(function (s) {
        var top = s.entries.slice(0, 3).map(function (e) {
          return '#' + e.position + ' ' + e.teamName + ' (' + fmt(e.total) + ')';
        }).join(', ');
        lines.push('• ' + s.name + ' — ' + s.entries.filter(function (e) { return e.hasResult; }).length +
          (isBn ? ' টিম, শীর্ষ: ' : ' teams, top: ') + (top || '—'));
      });
      var winners1 = s1.entries.filter(function (e) { return e.position === 1; }).map(function (e) { return e.teamName; });
      var winners2 = s2.entries.filter(function (e) { return e.position === 1; }).map(function (e) { return e.teamName; });
      lines.push((isBn ? 'প্রথম স্থান: ' : 'Winners: ') + (winners1.join(', ') || '—') + ' / ' + (winners2.join(', ') || '—'));
      var d1 = {}, d2 = {};
      s1.entries.forEach(function (e) { d1[e.teamId] = e.total; });
      s2.entries.forEach(function (e) { d2[e.teamId] = e.total; });
      var swings = played.map(function (row) {
        var a = d1[row.teamId] || 0, b = d2[row.teamId] || 0;
        return { name: row.name, diff: b - a, a: a, b: b };
      }).sort(function (x, y) { return Math.abs(y.diff) - Math.abs(x.diff); }).slice(0, 3);
      if (swings.length) {
        lines.push(isBn ? 'সবচেয়ে বড় পরিবর্তন:' : 'Biggest swings:');
        swings.forEach(function (s) {
          lines.push('• ' + s.name + ': ' + fmt(s.a) + ' → ' + fmt(s.b) + ' (' + (s.diff >= 0 ? '+' : '') + fmt(s.diff) + ')');
        });
      }
      return { intent: 'compare', text: lines.join('\n'), actions: [] };
    }

    /* --- why is a team ranked where it is --- */
    if (has(/why|কেন|explain|ব্যাখ্যা/)) {
      var rankMatch = q.match(/(\d+)(?:st|nd|rd|th)?/);
      var target = null;
      if (rankMatch) {
        var wanted = parseInt(rankMatch[1], 10);
        target = rows.filter(function (r) { return r.rank === wanted; })[0];
      }
      if (!target) {
        var mentioned = project.teams.filter(function (team) { return q.indexOf(team.name.toLowerCase()) >= 0; })[0];
        if (mentioned) target = rows.filter(function (r) { return r.teamId === mentioned.id; })[0];
      }
      if (!target) {
        var words = question.replace(/[?!.,]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 2; });
        for (var i = 0; i < words.length && !target; i++) {
          var team = findTeamByName(project, words[i]);
          if (team) target = rows.filter(function (r) { return r.teamId === team.id; })[0];
        }
      }
      if (!target) {
        return {
          intent: 'explain',
          text: isBn ? 'কোন টিম বা র‍্যাংক বুঝতে চান তা স্পষ্ট করুন (যেমন “কেন ২ নম্বর টিম দ্বিতীয়?”)।'
                     : 'Tell me which team or rank you mean, for example “why is the 2nd team ranked second?”.',
          actions: []
        };
      }
      var why = PC.scoring.explainRank(result, target.teamId);
      var text = (isBn ? 'র‍্যাংক ব্যাখ্যা: ' : 'Ranking explanation: ') + teamLabel(target) +
        ' — ' + ordinal(target.rank, lang) + '\n' + why.reasons.map(function (r) { return '• ' + r.text; }).join('\n');
      return { intent: 'explain', text: text, actions: [] };
    }

    /* --- MVP --- */
    if (has(/mvp|এমভিপি|award|পুরস্কার/)) {
      var cand = PC.scoring.candidates(project, { mode: 'kills', scope: 'overall' });
      var top = cand.list[0];
      if (!top) return { intent: 'mvp', text: isBn ? 'এমভিপি নির্ধারণের জন্য ফলাফল দরকার।' : 'MVP needs results first.', actions: [] };
      var text2 = isBn
        ? 'এমভিপি প্রস্তাব: ' + top.teamName + ' — ' + top.kills + ' কিল, ' + fmt(top.points) + ' পয়েন্ট।'
        : 'MVP proposal: ' + top.teamName + ' — ' + top.kills + ' kills, ' + fmt(top.points) + ' points.';
      if (cand.ties.length > 1) {
        text2 += '\n' + (isBn ? cand.ties.length + ' জন প্রার্থী সমান — ম্যানুয়ালি বেছে নিন।'
                             : cand.ties.length + ' candidates are level — choose manually.');
      }
      text2 += '\n' + (isBn ? 'এমভিপি স্টুডিওতে গ্রাফিক্স তৈরি করা যাবে।' : 'You can build the graphic in the MVP Studio.');
      return {
        intent: 'mvp',
        text: text2,
        actions: [{ label: isBn ? 'এমভিপি স্টুডিও খুলুন' : 'Open MVP Studio', action: 'go', payload: 'mvp' }]
      };
    }

    /* --- highest kills --- */
    if (has(/kill|কিল|frag|ফ্র্যাগ/)) {
      var sorted = played.slice().sort(function (a, b) { return b.kills - a.kills || b.total - a.total; });
      var lines2 = [];
      lines2.push(isBn ? 'সর্বোচ্চ কিল:' : 'Kill leaders:');
      sorted.slice(0, 5).forEach(function (r) {
        lines2.push('• ' + r.name + ': ' + r.kills + (isBn ? ' কিল' : ' kills') +
          (r.played ? ' (' + fmt(r.kills / r.played) + (isBn ? ' প্রতি ম্যাচে' : ' per match') + ')' : ''));
      });
      return { intent: 'kills', text: lines2.join('\n'), actions: [] };
    }

    /* --- top N --- */
    var topMatch = q.match(/(?:top|শীর্ষ|টপ)\s*(\d+)/) ||
      q.match(/(?:top|শীর্ষ|টপ)\s+(one|two|three|four|five|six|seven|eight|nine|ten)/i);
    if (topMatch) {
      var raw = String(topMatch[1]).toLowerCase();
      var n = PC.clamp(WORD_NUMBERS[raw] || parseInt(raw, 10) || 5, 1, 50);
      return {
        intent: 'top',
        text: (isBn ? 'শীর্ষ ' : 'Top ') + n + (isBn ? ' টিম:' : ' teams:') + '\n' + standingsTable(rows, n, lang),
        actions: []
      };
    }

    /* --- consistency --- */
    if (has(/consistent|ধারাবাহিক|stable|স্থিতিশীল/)) {
      var c = result.stats.mostConsistent;
      if (!c) {
        return { intent: 'consistent', text: isBn ? 'ধারাবাহিকতা মাপতে অন্তত দুই ম্যাচের ফলাফল দরকার।' : 'Consistency needs at least two matches of results.', actions: [] };
      }
      return {
        intent: 'consistent',
        text: (isBn ? 'সবচেয়ে ধারাবাহিক: ' : 'Most consistent: ') + c.name + '\n' +
          '• ' + (isBn ? 'অবস্থান: ' : 'Finishes: ') + c.positions.join(', ') + '\n' +
          '• ' + (isBn ? 'গড়: ' : 'Average: ') + fmt(c.positions.reduce(function (s, p) { return s + p; }, 0) / c.positions.length),
        actions: []
      };
    }

    /* --- best team --- */
    if (has(/best|সেরা|leader|শীর্ষে|who is winning|কে এগিয়ে/)) {
      var b = result.stats.bestTeam;
      if (!b) return { intent: 'best', text: isBn ? 'এখনও কোনো ফলাফল নেই।' : 'No results yet.', actions: [] };
      return {
        intent: 'best',
        text: (isBn ? 'সেরা টিম: ' : 'Best team: ') + b.name + '\n' +
          '• ' + fmt(b.total) + (isBn ? ' পয়েন্ট' : ' points') + '\n' +
          '• ' + b.kills + (isBn ? ' কিল' : ' kills') + '\n' +
          '• ' + b.firsts + (isBn ? ' টি প্রথম স্থান' : ' wins'),
        actions: []
      };
    }

    /* --- standings / summary (default) --- */
    if (has(/stand|table|rank|point|পয়েন্ট|টেবিল|অবস্থান|সারসংক্ষেপ|summary|analy|বিশ্লেষণ/) ||
        /final|চূড়ান্ত/.test(q)) {
      var analysis = analyze(project, result);
      var out = [(isBn ? 'সামগ্রিক পয়েন্ট টেবিল:' : 'Current standings:'), standingsTable(rows, 10, lang), ''];
      out = out.concat(analysis.lines.map(function (l) { return '• ' + l; }));
      return {
        intent: 'standings',
        text: out.join('\n'),
        actions: [
          { label: isBn ? 'টেবিল স্টুডিও' : 'Table Studio', action: 'go', payload: 'tables' },
          { label: isBn ? 'স্ট্যান্ডিংস' : 'Standings', action: 'go', payload: 'standings' }
        ]
      };
    }

    /* --- help --- */
    return {
      intent: 'help',
      text: (isBn
        ? 'আমি আপনার টুর্নামেন্ট ডেটা থেকেই উত্তর দিই। যা জিজ্ঞাসা করতে পারেন:\n• পয়েন্ট টেবিল / চূড়ান্ত অবস্থান\n• শীর্ষ ৫ টিম\n• সর্বোচ্চ কিল\n• ম্যাচ ১ ও ২ তুলনা\n• কেন ২ নম্বর টিম দ্বিতীয়\n• এমভিপি প্রস্তাব\n• সবচেয়ে ধারাবাহিক টিম'
        : 'I answer from your tournament data. Try:\n• Calculate the final standings\n• Show the top five teams\n• Which team has the highest kills?\n• Compare match 1 and match 2\n• Why is the 2nd team ranked second?\n• Create an MVP announcement\n• Which team is the most consistent?'),
      actions: []
    };
  }

  /** Deterministic design recommendations for the design assistant. */
  function designSuggest(brief, project) {
    var text = String(brief || '').toLowerCase();
    var palettes = {
      gold: { a: '#f5b544', b: '#ffe8a3', name: 'Champion gold' },
      blue: { a: '#2f7cff', b: '#22d3ee', name: 'Electric blue' },
      violet: { a: '#8b5cf6', b: '#c4b5fd', name: 'Royal violet' },
      red: { a: '#ff4d5e', b: '#ff9f6b', name: 'Blaze red' },
      green: { a: '#22c55e', b: '#a3e635', name: 'Victory green' },
      cyan: { a: '#22d3ee', b: '#0ea5e9', name: 'Ice cyan' }
    };
    var palette = palettes.blue;
    Object.keys(palettes).forEach(function (key) {
      if (text.indexOf(key) >= 0) palette = palettes[key];
    });
    if (/gold|সোনালি|সোনা/.test(text)) palette = palettes.gold;
    if (/নীল|blue/.test(text)) palette = palettes.blue;
    if (/বেগুনি|violet|purple/.test(text)) palette = palettes.violet;
    if (/লাল|red|fire|আগুন/.test(text)) palette = palettes.red;
    if (/সবুজ|green/.test(text)) palette = palettes.green;

    var dark = !/light|সাদা|white/.test(text);
    var layout = /top 5|leaderboard|লিডারবোর্ড|top five/.test(text) ? 'top5'
      : /mvp|এমভিপি/.test(text) ? 'mvp'
      : /champion|চ্যাম্পিয়ন/.test(text) ? 'champion'
      : /result|ফলাফল/.test(text) ? 'result'
      : /match|ম্যাচ/.test(text) ? 'match'
      : 'announcement';

    var teamCount = project ? project.teams.length : 0;
    var lines = [];
    lines.push('Suggested preset: ' + layout);
    lines.push('Palette: ' + palette.name + ' (' + palette.a + ' → ' + palette.b + ') on a ' + (dark ? 'deep charcoal' : 'frosted white') + ' ground.');
    lines.push('Layout: ' + (layout === 'top5' || layout === 'result'
      ? 'leaderboard column on the right, headline left, sponsor strip at the bottom.'
      : 'centred headline with a wide accent bar, tournament name in the top third.'));
    lines.push('Type: heading 96–140 px, uppercase, tight tracking; body 34–44 px; never below 28 px at 1080 width.');
    lines.push('Contrast: keep text at least 4.5:1 against the background; use a 40% dark scrim under text over artwork.');
    if (teamCount) lines.push('Data: ' + teamCount + ' teams available — bind the leaderboard element so it fills automatically.');

    return {
      palette: palette,
      layout: layout,
      dark: dark,
      text: lines.join('\n'),
      preset: layout === 'top5' ? 'top5' : layout === 'result' ? 'result' : layout === 'mvp' ? 'mvp' : 'champion'
    };
  }

  /** Parse provider JSON for screenshot results. Never auto-applies. */
  function normalizeExtractedRows(raw, project) {
    if (!Array.isArray(raw)) return { rows: [], unmatched: 0 };
    var unmatched = 0;
    var rows = raw.map(function (item, index) {
      var teamName = PC.cleanText(item.team || item.teamName || item.name || '', 80);
      var matched = null;
      if (project && teamName) {
        var team = findTeamByName(project, teamName);
        matched = team ? team.id : null;
      }
      if (!matched) unmatched++;
      return {
        position: PC.clamp(PC.toInt(item.position || item.place || item.rank, index + 1), 1, 200),
        teamName: teamName,
        teamId: matched,
        kills: PC.clamp(PC.toInt(item.kills, 0), 0, 9999),
        bonus: PC.clamp(PC.toInt(item.bonus, 0), 0, 9999),
        penalty: PC.clamp(PC.toInt(item.penalty, 0), 0, 9999)
      };
    }).filter(function (r) { return r.teamName || r.teamId; });
    return { rows: rows, unmatched: unmatched };
  }

  PC.aiEngine = {
    analyze: analyze,
    answer: answer,
    designSuggest: designSuggest,
    normalizeExtractedRows: normalizeExtractedRows,
    findTeamByName: findTeamByName,
    matchByToken: matchByToken,
    standingsTable: standingsTable
  };
})(typeof window !== 'undefined' ? window : globalThis);
