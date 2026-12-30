/* ==========================================================================
   View — Standings + Point Calculation Engine settings
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;
  var t = PC.t;
  var V = PC.viewKit;

  function podiumCard(row, place) {
    var medals = ['#f5b544', '#c3ccdd', '#d98a4f'];
    return '<div class="stat" style="border-color:' + medals[place - 1] + '55">' +
      '<div class="stat__label">' + PC.icon('award', { size: 14 }) + '#' + row.rank + ' ' + PC.escapeHtml(t('common.rank')) + '</div>' +
      '<div class="row" style="gap:8px;margin-top:6px">' +
        V.teamLogo({ name: row.name, logo: row.logo }, 30) +
        '<span class="truncate" style="font-weight:650">' + PC.escapeHtml(row.name) + '</span>' +
      '</div>' +
      '<div class="stat__value" style="font-size:var(--fs-xl);margin-top:8px">' + V.num(row.total) + '</div>' +
      '<div class="stat__meta">' + row.kills + ' ' + PC.escapeHtml(t('common.kills')) + ' · ' + row.played + ' ' + PC.escapeHtml(t('standings.played')) + '</div>' +
    '</div>';
  }

  function overallTable(project, result) {
    var matches = project.matches;
    return '<div class="table-wrap"><table class="data-table standings-table">' +
      '<thead><tr>' +
        '<th style="width:56px">' + PC.escapeHtml(t('standings.rank')) + '</th>' +
        '<th>' + PC.escapeHtml(t('common.team')) + '</th>' +
        '<th class="num">' + PC.escapeHtml(t('standings.played')) + '</th>' +
        matches.map(function (m, i) { return '<th class="num">M' + (i + 1) + '</th>'; }).join('') +
        '<th class="num">' + PC.escapeHtml(t('standings.kills')) + '</th>' +
        '<th class="num">' + PC.escapeHtml(t('standings.placement')) + '</th>' +
        '<th class="num">' + PC.escapeHtml(t('standings.bonus')) + '</th>' +
        '<th class="num">' + PC.escapeHtml(t('standings.penalty')) + '</th>' +
        '<th class="num">' + PC.escapeHtml(t('standings.total')) + '</th>' +
        '<th style="width:44px"></th>' +
      '</tr></thead>' +
      '<tbody>' +
        result.rows.map(function (row) {
          return '<tr data-team="' + PC.escapeAttr(row.teamId) + '"' + (row.rank <= 3 ? ' data-podium="' + row.rank + '"' : '') +
            (row.tied ? ' class="is-tied"' : '') + '>' +
            '<td class="rank"><div class="rank-cell"><span class="badge-pos" data-rank="' + row.rank + '">' +
              V.num(row.rank) + '</span>' + V.delta(row.change) + '</div></td>' +
            '<td><div class="cell-team">' + V.teamLogo({ name: row.name, logo: row.logo }, 24) +
              '<span class="cell-team__name strong">' + PC.escapeHtml(row.name) + '</span>' +
              (row.tied ? '<span class="chip" style="height:18px;font-size:9px">' + PC.escapeHtml(t('standings.tied')) + '</span>' : '') +
            '</div></td>' +
            '<td class="num">' + V.num(row.played) + '</td>' +
            matches.map(function (m) {
              var pts = row.matchPoints[m.id];
              return '<td class="num">' + (pts === undefined ? '<span class="muted">—</span>' : V.num(pts)) + '</td>';
            }).join('') +
            '<td class="num">' + V.num(row.kills) + '</td>' +
            '<td class="num">' + V.num(row.placement) + '</td>' +
            '<td class="num">' + V.num(row.bonus) + '</td>' +
            '<td class="num">' + V.num(row.penalty) + '</td>' +
            '<td class="num strong">' + V.num(row.total) + '</td>' +
            '<td><button class="icon-btn" data-action="explain" data-team="' + PC.escapeAttr(row.teamId) +
              '" title="' + PC.escapeAttr(t('standings.explain')) + '">' + PC.icon('info', { size: 15 }) + '</button></td>' +
          '</tr>';
        }).join('') +
      '</tbody></table></div>';
  }

  function matchTable(project, result, matchId) {
    var match = result.matches.filter(function (m) { return m.id === matchId; })[0];
    if (!match) return '<p class="text-sm muted">' + PC.escapeHtml(t('standings.noData')) + '</p>';
    var entries = match.entries.filter(function (e) { return e.hasResult; });
    if (!entries.length) return '<p class="text-sm muted">' + PC.escapeHtml(t('matches.missing')) + '</p>';
    return '<div class="table-wrap"><table class="data-table">' +
      '<thead><tr>' +
        '<th style="width:56px">' + PC.escapeHtml(t('common.position')) + '</th>' +
        '<th>' + PC.escapeHtml(t('common.team')) + '</th>' +
        '<th class="num">' + PC.escapeHtml(t('common.kills')) + '</th>' +
        '<th class="num">' + PC.escapeHtml(t('standings.placement')) + '</th>' +
        '<th class="num">' + PC.escapeHtml(t('standings.bonus')) + '</th>' +
        '<th class="num">' + PC.escapeHtml(t('standings.penalty')) + '</th>' +
        '<th class="num">' + PC.escapeHtml(t('standings.total')) + '</th>' +
      '</tr></thead><tbody>' +
      entries.map(function (e) {
        return '<tr>' +
          '<td><span class="badge-pos" data-rank="' + e.position + '">' + V.num(e.position) + '</span></td>' +
          '<td><div class="cell-team">' + V.teamLogo({ name: e.teamName, logo: e.logo }, 24) +
            '<span class="cell-team__name">' + PC.escapeHtml(e.teamName) + '</span></div></td>' +
          '<td class="num">' + V.num(e.kills) + '</td>' +
          '<td class="num">' + V.num(e.placement) + '</td>' +
          '<td class="num">' + V.num(e.bonus) + '</td>' +
          '<td class="num">' + V.num(e.penalty) + '</td>' +
          '<td class="num strong">' + V.num(e.total) + '</td>' +
        '</tr>';
      }).join('') +
      '</tbody></table></div>';
  }

  function tieLabel(key) {
    return { points: t('scoring.tiePoints'), kills: t('scoring.tieKills'), placement: t('scoring.tiePlacement'), firsts: t('scoring.tieFirsts'), seconds: t('scoring.tieSeconds') }[key] || key;
  }

  function scoringPanel(project) {
    var cfg = project.scoring;
    var placements = cfg.placement.map(function (points, index) {
      return '<div class="score-cell">' +
        '<span class="score-cell__label">' + PC.escapeHtml(t('scoring.pos', { n: index + 1 })) + '</span>' +
        '<input class="input input--num" type="number" min="0" max="999" step="1" data-placement="' + index + '" value="' + points + '">' +
      '</div>';
    }).join('');

    var tieList = cfg.tieBreakers.map(function (key, index) {
      var locked = key === 'points';
      return '<div class="tiebreak-item">' +
        '<span class="tiebreak-item__num">' + (index + 1) + '</span>' +
        '<span class="grow">' + PC.escapeHtml(tieLabel(key)) + '</span>' +
        (locked
          ? '<span class="chip" style="height:20px;font-size:9px">' + PC.escapeHtml(t('common.auto')) + '</span>'
          : '<div class="tiebreak-item__actions">' +
              '<button class="icon-btn" data-action="tie-up" data-key="' + key + '" title="' + PC.escapeAttr(t('scoring.moveUp')) + '">' + PC.icon('arrow-up', { size: 14 }) + '</button>' +
              '<button class="icon-btn" data-action="tie-down" data-key="' + key + '" title="' + PC.escapeAttr(t('scoring.moveDown')) + '">' + PC.icon('arrow-down', { size: 14 }) + '</button>' +
            '</div>') +
      '</div>';
    }).join('');

    var presets = (project.presets || []).length
      ? project.presets.map(function (p) {
          return '<div class="row row--between" style="padding:6px 0;border-bottom:1px solid var(--glass-border)">' +
            '<span class="text-sm truncate">' + PC.escapeHtml(p.name) + '</span>' +
            '<div class="row" style="gap:4px">' +
              '<button class="btn btn--xs" data-action="load-preset" data-id="' + PC.escapeAttr(p.id) + '">' + PC.escapeHtml(t('scoring.loadPreset')) + '</button>' +
              '<button class="btn btn--xs btn--icon btn--danger" data-action="delete-preset" data-id="' + PC.escapeAttr(p.id) + '">' + PC.icon('trash', { size: 13 }) + '</button>' +
            '</div>' +
          '</div>';
        }).join('')
      : '<p class="text-sm muted">' + PC.escapeHtml(t('scoring.noPresets')) + '</p>';

    return V.panel({
      title: t('scoring.title'),
      sub: t('scoring.sub'),
      icon: 'sliders',
      actions:
        '<button class="btn btn--sm" data-action="save-preset">' + PC.icon('save', { size: 15 }) + PC.escapeHtml(t('scoring.savePreset')) + '</button>' +
        '<button class="btn btn--sm btn--danger" data-action="reset-scoring">' + PC.icon('refresh', { size: 15 }) + PC.escapeHtml(t('scoring.reset')) + '</button>',
      body:
        '<div class="stack">' +
          '<div class="notice notice--info">' + PC.icon('info', { size: 16 }) + '<div><strong>' + PC.escapeHtml(t('scoring.formula')) + ':</strong> ' +
            PC.escapeHtml(t('scoring.formulaText')) + '</div></div>' +
          '<div class="grid grid--2">' +
            '<div class="field"><label class="field__label">' + PC.escapeHtml(t('scoring.killPoints')) + '</label>' +
              '<input class="input input--num" type="number" min="0" max="100" step="0.5" data-scoring="killPoints" value="' + cfg.killPoints + '"></div>' +
            '<div class="field"><label class="field__label">' + PC.escapeHtml(t('scoring.maxTeams')) + '</label>' +
              '<input class="input input--num" type="number" min="1" max="64" step="1" data-scoring="maxTeams" value="' + cfg.maxTeams + '"></div>' +
          '</div>' +
          '<div class="field"><label class="field__label">' + PC.escapeHtml(t('scoring.placement')) + '</label>' +
            '<div class="score-grid">' + placements + '</div>' +
            '<span class="field__hint">' + PC.escapeHtml(t('scoring.exampleNote')) + '</span></div>' +
          '<div class="field"><label class="field__label">' + PC.escapeHtml(t('scoring.tieBreakers')) + '</label>' +
            '<div class="tiebreak-list">' + tieList + '</div>' +
            '<span class="field__hint">' + PC.escapeHtml(t('scoring.tieHint')) + '</span></div>' +
          '<div class="field"><label class="field__label">' + PC.escapeHtml(t('scoring.savedPresets')) + '</label>' +
            '<div>' + presets + '</div></div>' +
        '</div>'
    });
  }

  function render(root) {
    var project = PC.store.project;
    if (!project) { PC.router.go('workspace'); return; }
    var result = PC.store.result || PC.scoring.computeProject(project);
    var viewMode = project.meta.standingsView || 'overall';
    var matchId = project.meta.standingsMatch || (project.matches[0] && project.matches[0].id);

    var hasData = result.rows.some(function (r) { return r.played > 0; });
    var podium = result.rows.slice(0, 3).filter(function (r) { return r.played > 0; });

    var statsHtml = '<div class="grid grid--3">' +
      V.stat({ label: t('standings.bestTeam'), value: result.stats.bestTeam ? result.stats.bestTeam.name : '—', meta: result.stats.bestTeam ? result.stats.bestTeam.total + ' ' + t('common.points') : '', icon: 'trophy', accent: true }) +
      V.stat({ label: t('standings.topKills'), value: result.stats.topKills ? result.stats.topKills.name : '—', meta: result.stats.topKills ? result.stats.topKills.kills + ' ' + t('common.kills') : '', icon: 'target' }) +
      V.stat({ label: t('standings.consistent'), value: result.stats.mostConsistent ? result.stats.mostConsistent.name : '—', meta: result.stats.mostConsistent ? '±' + PC.round(result.stats.consistencySpread || 0, 1) : '', icon: 'chart' }) +
      V.stat({ label: t('standings.avgPoints'), value: PC.round(result.stats.averagePoints || 0, 1), icon: 'hash' }) +
      V.stat({ label: t('standings.completed'), value: result.stats.completedMatches + ' / ' + result.stats.matchCount, icon: 'check-circle' }) +
      V.stat({ label: t('standings.highest'), value: result.stats.highestMatchScore || 0, icon: 'zap' }) +
    '</div>';

    var tableHtml;
    if (!hasData) {
      tableHtml = V.empty({
        icon: 'list', title: t('standings.empty'), text: t('standings.emptyText'),
        action: '<button class="btn btn--primary" data-action="goto-matches">' + PC.icon('target', { size: 16 }) + t('nav.matches') + '</button>'
      });
    } else if (viewMode === 'match') {
      tableHtml = matchTable(project, result, matchId);
    } else {
      tableHtml = overallTable(project, result);
    }

    root.innerHTML =
      V.head({
        eyebrow: t('nav.standings'),
        title: t('standings.title'),
        sub: t('standings.sub'),
        actions:
          '<button class="btn" data-action="export-csv">' + PC.icon('download', { size: 16 }) + PC.escapeHtml(t('standings.exportCsv')) + '</button>' +
          '<button class="btn btn--primary" data-action="goto-tables">' + PC.icon('table', { size: 16 }) + PC.escapeHtml(t('nav.tables')) + '</button>'
      }) +
      (podium.length ? '<div class="grid grid--3">' + podium.map(function (row, i) { return podiumCard(row, i + 1); }).join('') + '</div>' : '') +
      statsHtml +
      V.panel({
        title: t('common.preview'),
        sub: t('standings.movementNote'),
        icon: 'list',
        actions:
          '<div class="segmented" role="group">' +
            '<button class="segmented__item" data-action="view-mode" data-mode="overall" aria-pressed="' + (viewMode === 'overall') + '">' + PC.escapeHtml(t('standings.overall')) + '</button>' +
            '<button class="segmented__item" data-action="view-mode" data-mode="match" aria-pressed="' + (viewMode === 'match') + '">' + PC.escapeHtml(t('standings.byMatch')) + '</button>' +
          '</div>' +
          (viewMode === 'match' && project.matches.length
            ? '<select class="select" data-role="match-picker" style="max-width:180px">' +
                project.matches.map(function (m) {
                  return '<option value="' + PC.escapeAttr(m.id) + '"' + (m.id === matchId ? ' selected' : '') + '>' +
                    PC.escapeHtml(m.name) + '</option>';
                }).join('') + '</select>'
            : ''),
        body: tableHtml
      }) +
      scoringPanel(project);

    /* -------------------------------- handlers ---------------------------- */
    V.on(root, '[data-action="goto-tables"]', 'click', function () { PC.router.go('tables'); });
    V.on(root, '[data-action="goto-matches"]', 'click', function () { PC.router.go('matches'); });

    V.on(root, '[data-action="view-mode"]', 'click', function (ev, node) {
      PC.store.update(function (p) { p.meta.standingsView = node.getAttribute('data-mode'); }, { render: false, recompute: false });
      PC.router.render();
    });

    var picker = root.querySelector('[data-role="match-picker"]');
    if (picker) {
      picker.addEventListener('change', function () {
        PC.store.update(function (p) { p.meta.standingsMatch = picker.value; }, { render: false, recompute: false });
        PC.router.render();
      });
    }

    V.on(root, '[data-action="explain"]', 'click', function (ev, node) {
      var teamId = node.getAttribute('data-team');
      var why = PC.scoring.explainRank(result, teamId);
      if (!why) return;
      PC.ui.modal({
        title: t('standings.explainTitle'),
        sub: why.row.name + ' · #' + why.row.rank,
        size: 'sheet',
        body: '<div class="stack">' + why.reasons.map(function (r) {
          return '<div class="notice">' + PC.icon('info', { size: 16 }) + '<div>' + PC.escapeHtml(r.text) + '</div></div>';
        }).join('') + '</div>'
      });
    });

    V.on(root, '[data-action="export-csv"]', 'click', function () {
      PC.exporters.downloadCsv(PC.exporters.csvStandings(project, result), PC.exporters.safeName(project.name) + '-standings');
      PC.ui.toast(t('toast.exported'), 'success');
    });

    /* ------------------------------ scoring edits ------------------------- */
    root.querySelectorAll('[data-scoring]').forEach(function (input) {
      input.addEventListener('change', function () {
        var key = input.getAttribute('data-scoring');
        var value = key === 'killPoints'
          ? PC.clamp(PC.toNum(input.value, 1), 0, 100)
          : PC.clamp(PC.toInt(input.value, 12), 1, 64);
        PC.store.update(function (p) { p.scoring[key] = value; });
        PC.router.render();
      });
    });

    root.querySelectorAll('[data-placement]').forEach(function (input) {
      input.addEventListener('change', function () {
        var index = parseInt(input.getAttribute('data-placement'), 10);
        var value = PC.clamp(PC.toInt(input.value, 0), 0, 999);
        PC.store.update(function (p) {
          p.scoring.placement[index] = value;
          p.scoring.maxTeams = Math.max(p.scoring.maxTeams, p.scoring.placement.length);
        });
        PC.router.render();
      });
    });

    V.on(root, '[data-action="tie-up"]', 'click', function (ev, node) {
      var key = node.getAttribute('data-key');
      PC.store.update(function (p) {
        var arr = p.scoring.tieBreakers;
        var i = arr.indexOf(key);
        if (i > 1) { arr.splice(i, 1); arr.splice(i - 1, 0, key); }
      });
      PC.router.render();
    });

    V.on(root, '[data-action="tie-down"]', 'click', function (ev, node) {
      var key = node.getAttribute('data-key');
      PC.store.update(function (p) {
        var arr = p.scoring.tieBreakers;
        var i = arr.indexOf(key);
        if (i >= 1 && i < arr.length - 1) { arr.splice(i, 1); arr.splice(i + 1, 0, key); }
      });
      PC.router.render();
    });

    V.on(root, '[data-action="reset-scoring"]', 'click', function () {
      PC.ui.confirm({ title: t('scoring.reset'), text: t('scoring.resetConfirm'), confirmLabel: t('common.reset') })
        .then(function (ok) {
          if (!ok) return;
          PC.store.update(function (p) { p.scoring = PC.scoring.defaultConfig(); });
          PC.router.render();
          PC.ui.toast(t('toast.reset'), 'success');
        });
    });

    V.on(root, '[data-action="save-preset"]', 'click', function () {
      PC.ui.prompt({ title: t('scoring.savePreset'), label: t('scoring.presetName'), value: '' })
        .then(function (name) {
          if (!name) return;
          PC.store.update(function (p) {
            p.presets = p.presets || [];
            p.presets.push({ id: PC.uid('preset'), name: name.slice(0, 60), scoring: PC.clone(p.scoring) });
          });
          PC.router.render();
          PC.ui.toast(t('scoring.presetSaved', { name: name }), 'success');
        });
    });

    V.on(root, '[data-action="load-preset"]', 'click', function (ev, node) {
      var id = node.getAttribute('data-id');
      PC.store.update(function (p) {
        var preset = (p.presets || []).filter(function (x) { return x.id === id; })[0];
        if (preset) p.scoring = PC.scoring.normalizeConfig(preset.scoring);
      });
      PC.router.render();
      PC.ui.toast(t('toast.updated'), 'success');
    });

    V.on(root, '[data-action="delete-preset"]', 'click', function (ev, node) {
      var id = node.getAttribute('data-id');
      PC.store.update(function (p) {
        p.presets = (p.presets || []).filter(function (x) { return x.id !== id; });
      });
      PC.router.render();
    });
  }

  PC.router.register('standings', { render: render });
})(typeof window !== 'undefined' ? window : globalThis);
