/* ==========================================================================
   View — Table Studio (professional leaderboard graphics)
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;
  var t = PC.t;
  var V = PC.viewKit;

  var SIZES = {
    landscape: { w: 1920, h: 1080 },
    portrait: { w: 1080, h: 1350 },
    square: { w: 1080, h: 1080 },
    story: { w: 1080, h: 1920 }
  };

  function ensureColumns(design, matches) {
    var cols = design.columns || [];
    var byKey = {};
    cols.forEach(function (c) { byKey[c.key] = c; });
    var out = [];
    out.push(byKey.rank || { key: 'rank', label: '', visible: true, width: 54 });
    out.push(byKey.team || { key: 'team', label: t('common.team'), visible: true, width: 0 });
    matches.forEach(function (m, i) {
      var key = 'match:' + i;
      out.push(byKey[key] || { key: key, label: 'M' + (i + 1), visible: true, width: 62 });
    });
    ['kills', 'placement', 'bonus', 'penalty', 'total'].forEach(function (key) {
      out.push(byKey[key] || {
        key: key,
        label: { kills: t('common.kills'), placement: t('standings.placement'), bonus: t('standings.bonus'), penalty: t('standings.penalty'), total: t('common.points') }[key],
        visible: key === 'kills' || key === 'total',
        width: key === 'placement' ? 78 : 68
      });
    });
    // keep user-added match-kill columns that still point at an existing match
    matches.forEach(function (m, i) {
      var key = 'matchkills:' + i;
      if (byKey[key]) out.push(byKey[key]);
    });
    // keep anything else the user added (custom labels), except stale match columns
    cols.forEach(function (c) {
      if (out.some(function (o) { return o.key === c.key; })) return;
      if (/^match(kills)?:\d+$/.test(c.key)) return;
      out.push(c);
    });
    design.columns = out;
    return out;
  }

  function buildRows(project, result, design) {
    var type = design.type || 'overall';
    var matches = project.matches;
    var limit = design.rows === 'all' ? 0 : Math.max(1, PC.toInt(design.rows, 10));
    var rows = [];

    function enrich(baseRows) {
      return baseRows.map(function (row) {
        var matchKills = {};
        project.matches.forEach(function (m) {
          var entry = (m.results || []).filter(function (r) { return r.teamId === row.teamId; })[0];
          if (entry) matchKills[m.id] = entry.kills;
        });
        return Object.assign({}, row, { matchKills: matchKills });
      });
    }

    if (type === 'single') {
      var matchId = design.selectedMatch || (matches[0] && matches[0].id);
      var single = PC.scoring.computeMatch(project, matchId);
      rows = single ? single.rows.map(function (r) {
        return {
          teamId: r.teamId, name: r.name, logo: r.logo, rank: r.rank, kills: r.kills,
          placement: r.placement, bonus: r.bonus, penalty: r.penalty, total: r.total,
          played: 1, matchPoints: {}, matchKills: {}
        };
      }) : [];
      if (limit) rows = rows.slice(0, limit);
      return enrich(rows);
    }

    var base = result.rows.slice();
    if (type === 'custom') {
      var selected = design.selectedTeams || [];
      if (selected.length) {
        base = base.filter(function (r) { return selected.indexOf(r.teamId) >= 0; });
        base.forEach(function (r, i) { r.rank = i + 1; });
      }
    } else if (type === 'group') {
      var group = design.group || '';
      base = base.filter(function (r) {
        var team = project.teams.filter(function (x) { return x.id === r.teamId; })[0];
        return team && team.group === group;
      });
      base.forEach(function (r, i) { r.rank = i + 1; });
    } else if (type === 'top3') {
      base = base.slice(0, 3);
    } else if (type === 'top5') {
      base = base.slice(0, 5);
    } else if (type === 'top10') {
      base = base.slice(0, 10);
    } else if (type === 'qualify') {
      base = base.slice(0, Math.max(1, PC.toInt(design.qualifyCount, 4)));
    } else if (type === 'eliminate') {
      var cut = Math.max(0, PC.toInt(design.qualifyCount, 4));
      base = base.slice(cut);
      base.forEach(function (r, i) { r.rank = i + 1; });
    } else if (type === 'multi') {
      var from = Math.max(1, PC.toInt(design.matchFrom, 1));
      var to = Math.min(matches.length, Math.max(from, PC.toInt(design.matchTo, matches.length)));
      var subset = { teams: project.teams, matches: matches.slice(from - 1, to), scoring: project.scoring };
      var subResult = PC.scoring.computeProject(subset);
      base = subResult.rows;
    }
    if (limit) base = base.slice(0, limit);
    return enrich(base);
  }

  function render(root) {
    var project = PC.store.project;
    if (!project) { PC.router.go('workspace'); return; }
    var result = PC.store.result || PC.scoring.computeProject(project);
    var design = project.design = project.design || PC.store.normalizeDesign({}, project.matches.length);
    ensureColumns(design, project.matches);
    var size = SIZES[design.size] || SIZES.landscape;
    var hasRows = result.rows.some(function (r) { return r.played > 0; });

    var templateStrip = PC.tableTemplates.map(function (tpl) {
      var access = PC.store.templateAccess(tpl);
      return '<button class="tpl-card" data-template="' + tpl.id + '" aria-pressed="' + (design.templateId === tpl.id) + '">' +
        '<span class="tpl-card__swatch" style="background:linear-gradient(150deg,' + tpl.theme.bg1 + ',' + tpl.theme.bg2 + ')">' +
          '<span style="position:absolute;left:8px;right:8px;top:10px;height:8px;border-radius:3px;background:' + tpl.theme.accent + '"></span>' +
          '<span style="position:absolute;left:8px;right:8px;top:24px;height:6px;border-radius:3px;background:' + tpl.theme.accent2 + '66"></span>' +
          '<span style="position:absolute;left:8px;right:30px;bottom:22px;height:4px;border-radius:2px;background:' + tpl.theme.text + '33"></span>' +
        '</span>' +
        (access.access === 'locked' ? '<span class="tpl-card__lock">' + PC.icon('lock', { size: 11 }) + '</span>' : '') +
        '<span class="tpl-card__label">' + PC.escapeHtml(tpl.name) + '</span>' +
      '</button>';
    }).join('');

    var typeOptions = [
      ['overall', t('tables.overall')], ['final', t('tables.final')], ['single', t('tables.single')],
      ['multi', t('tables.multi')], ['top3', t('tables.top3')], ['top5', t('tables.top5')],
      ['top10', t('tables.top10')], ['custom', t('tables.custom')], ['group', t('tables.group')],
      ['qualify', t('tables.qualify')], ['eliminate', t('tables.eliminate')]
    ];

    var groups = [];
    project.teams.forEach(function (team) { if (team.group && groups.indexOf(team.group) < 0) groups.push(team.group); });

    var extraControls = '';
    if (design.type === 'single') {
      extraControls = '<div class="field"><label class="field__label">' + PC.escapeHtml(t('tables.selectMatch')) + '</label>' +
        '<select class="select" data-design="selectedMatch">' + project.matches.map(function (m) {
          return '<option value="' + PC.escapeAttr(m.id) + '"' + (design.selectedMatch === m.id ? ' selected' : '') + '>' + PC.escapeHtml(m.name) + '</option>';
        }).join('') + '</select></div>';
    } else if (design.type === 'multi') {
      extraControls = '<div class="grid grid--2">' +
        '<div class="field"><label class="field__label">' + PC.escapeHtml(t('matches.name')) + ' 1</label>' +
          '<input class="input input--num" type="number" min="1" max="' + Math.max(1, project.matches.length) + '" data-design="matchFrom" value="' + PC.toInt(design.matchFrom, 1) + '"></div>' +
        '<div class="field"><label class="field__label">' + PC.escapeHtml(t('matches.name')) + ' 2</label>' +
          '<input class="input input--num" type="number" min="1" max="' + Math.max(1, project.matches.length) + '" data-design="matchTo" value="' + PC.toInt(design.matchTo, project.matches.length) + '"></div>' +
      '</div>';
    } else if (design.type === 'group') {
      extraControls = '<div class="field"><label class="field__label">' + PC.escapeHtml(t('teams.group')) + '</label>' +
        '<select class="select" data-design="group">' + (groups.length ? groups.map(function (g) {
          return '<option value="' + PC.escapeAttr(g) + '"' + (design.group === g ? ' selected' : '') + '>' + PC.escapeHtml(g) + '</option>';
        }).join('') : '<option value="">—</option>') + '</select></div>';
    } else if (design.type === 'custom') {
      extraControls = '<div class="field"><label class="field__label">' + PC.escapeHtml(t('tables.selectTeams')) + '</label>' +
        '<div class="stack" style="gap:4px;max-height:180px;overflow:auto">' + project.teams.map(function (team) {
          var checked = (design.selectedTeams || []).indexOf(team.id) >= 0;
          return '<label class="switch" style="justify-content:flex-start;font-size:var(--fs-sm)">' +
            '<input type="checkbox" data-team-pick="' + PC.escapeAttr(team.id) + '"' + (checked ? ' checked' : '') + '>' +
            '<span class="switch__track" style="width:34px;height:20px"></span>' +
            '<span class="truncate">' + PC.escapeHtml(team.name) + '</span></label>';
        }).join('') + '</div></div>';
    } else if (design.type === 'qualify' || design.type === 'eliminate') {
      extraControls = '<div class="field"><label class="field__label">' + PC.escapeHtml(t('tables.type')) + '</label>' +
        '<input class="input input--num" type="number" min="1" max="64" data-design="qualifyCount" value="' +
          PC.toInt(design.qualifyCount, 4) + '"></div>';
    }

    var columnsHtml = design.columns.map(function (col, index) {
      return '<div class="column-item" data-col="' + PC.escapeAttr(col.key) + '">' +
        '<span class="column-item__handle">' + PC.icon('grip', { size: 14 }) + '</span>' +
        '<label class="switch" style="gap:6px">' +
          '<input type="checkbox" data-col-visible="' + PC.escapeAttr(col.key) + '"' + (col.visible !== false ? ' checked' : '') + '>' +
          '<span class="switch__track" style="width:32px;height:18px"></span>' +
        '</label>' +
        '<input class="input input--sm" style="min-width:0;flex:1;font-size:var(--fs-xs)" data-col-label="' + PC.escapeAttr(col.key) +
          '" value="' + PC.escapeAttr(col.label || '') + '" placeholder="' + PC.escapeAttr(col.key) + '">' +
        '<span class="column-item__actions">' +
          '<button class="icon-btn" data-action="col-up" data-key="' + PC.escapeAttr(col.key) + '">' + PC.icon('arrow-up', { size: 13 }) + '</button>' +
          '<button class="icon-btn" data-action="col-down" data-key="' + PC.escapeAttr(col.key) + '">' + PC.icon('arrow-down', { size: 13 }) + '</button>' +
        '</span>' +
      '</div>';
    }).join('');

    root.innerHTML =
      V.head({
        eyebrow: t('nav.tables'),
        title: t('tables.title'),
        sub: t('tables.sub'),
        actions:
          '<button class="btn" data-action="export-jpg">' + PC.icon('image', { size: 16 }) + 'JPG</button>' +
          '<button class="btn" data-action="export-pdf">' + PC.icon('file-text', { size: 16 }) + 'PDF</button>' +
          '<button class="btn btn--primary" data-action="export-png">' + PC.icon('download', { size: 16 }) + 'PNG</button>'
      }) +
      (hasRows ? '' : '<div class="notice notice--warn">' + PC.icon('alert', { size: 18 }) + '<div><strong>' +
        PC.escapeHtml(t('tables.noData')) + '</strong><br>' + PC.escapeHtml(t('tables.noDataText')) + '</div></div>') +
      '<div class="studio-layout">' +
        '<div class="studio-side">' +
          V.panel({
            title: t('tables.type'), icon: 'filter', tight: true,
            body:
              '<div class="stack">' +
                '<select class="select" data-design="type">' + typeOptions.map(function (o) {
                  return '<option value="' + o[0] + '"' + (design.type === o[0] ? ' selected' : '') + '>' + PC.escapeHtml(o[1]) + '</option>';
                }).join('') + '</select>' +
                extraControls +
                '<div class="grid grid--2">' +
                  '<div class="field"><label class="field__label">' + PC.escapeHtml(t('tables.size')) + '</label>' +
                    '<select class="select" data-design="size">' +
                      ['landscape', 'portrait', 'square', 'story'].map(function (s) {
                        return '<option value="' + s + '"' + (design.size === s ? ' selected' : '') + '>' + PC.escapeHtml(t('tables.' + s)) + '</option>';
                      }).join('') + '</select></div>' +
                  '<div class="field"><label class="field__label">' + PC.escapeHtml(t('tables.rows')) + '</label>' +
                    '<select class="select" data-design="rows">' +
                      ['all', 5, 8, 10, 12, 16, 20].map(function (r) {
                        return '<option value="' + r + '"' + (String(design.rows) === String(r) ? ' selected' : '') + '>' +
                          (r === 'all' ? PC.escapeHtml(t('tables.showAll')) : r) + '</option>';
                      }).join('') + '</select></div>' +
                '</div>' +
              '</div>'
          }) +
          V.panel({
            title: t('tables.templates'), icon: 'layers', tight: true,
            body: '<div class="template-strip">' + templateStrip + '</div>' +
              '<p class="text-xs muted" style="margin-top:8px">' + PC.escapeHtml(t('tables.lockedHint')) + '</p>'
          }) +
          V.panel({
            title: t('tables.design'), icon: 'palette', tight: true,
            body:
              '<div class="stack">' +
                '<div class="grid grid--2">' +
                  '<div class="field"><label class="field__label">' + PC.escapeHtml(t('tables.accent')) + '</label>' +
                    '<div class="row"><span class="color-swatch"><input type="color" data-design="accent" value="' + PC.escapeAttr(design.accent) + '"></span>' +
                    '<input class="input input--sm" data-design="accent" value="' + PC.escapeAttr(design.accent) + '" maxlength="7"></div></div>' +
                  '<div class="field"><label class="field__label">' + PC.escapeHtml(t('tables.watermarkPos')) + '</label>' +
                    '<select class="select" data-design="watermarkPos">' +
                      ['bottom-right', 'bottom-left', 'top-right', 'top-left'].map(function (p) {
                        return '<option value="' + p + '"' + (design.watermarkPos === p ? ' selected' : '') + '>' + p.replace('-', ' ') + '</option>';
                      }).join('') + '</select></div>' +
                '</div>' +
                '<div class="field"><label class="field__label">' + PC.escapeHtml(t('tables.titleText')) + '</label>' +
                  '<input class="input" data-design="title" value="' + PC.escapeAttr(design.title || '') + '" maxlength="60"></div>' +
                '<div class="field"><label class="field__label">' + PC.escapeHtml(t('tables.footer')) + '</label>' +
                  '<input class="input" data-design="footer" value="' + PC.escapeAttr(design.footer || '') + '" maxlength="80"></div>' +
                '<div class="field"><label class="field__label">' + PC.escapeHtml(t('tables.badgeStyle')) + '</label>' +
                  '<select class="select" data-design="badgeStyle">' +
                    [['medal', 'Medal'], ['pill', 'Pill'], ['square', 'Square'], ['none', 'Plain']].map(function (b) {
                      return '<option value="' + b[0] + '"' + ((design.badgeStyle || '') === b[0] ? ' selected' : '') + '>' + b[1] + '</option>';
                    }).join('') + '</select></div>' +
                '<label class="switch"><input type="checkbox" data-design="showLogos"' + (design.showLogos !== false ? ' checked' : '') + '>' +
                  '<span class="switch__track"></span><span>' + PC.escapeHtml(t('tables.showLogos')) + '</span></label>' +
                '<label class="switch"><input type="checkbox" data-design="showWatermark"' + (design.showWatermark !== false ? ' checked' : '') + '>' +
                  '<span class="switch__track"></span><span>' + PC.escapeHtml(t('tables.showWatermark')) + '</span></label>' +
                '<label class="switch"><input type="checkbox" data-design="uppercaseNames"' + (design.uppercaseNames ? ' checked' : '') + '>' +
                  '<span class="switch__track"></span><span>' + PC.escapeHtml(t('graphics.uppercase')) + '</span></label>' +
              '</div>'
          }) +
          V.panel({
            title: t('tables.columns'), sub: t('tables.columnsHint'), icon: 'table', tight: true,
            body: '<div class="column-list">' + columnsHtml + '</div>' +
              '<button class="btn btn--sm btn--block" style="margin-top:8px" data-action="toggle-kill-cols">' +
                PC.icon('plus', { size: 14 }) + PC.escapeHtml(t('common.kills')) + '</button>'
          }) +
        '</div>' +
        '<div class="studio-preview">' +
          V.panel({
            title: t('common.preview'),
            sub: size.w + ' × ' + size.h + ' px',
            icon: 'eye',
            actions:
              '<span class="chip">' + PC.escapeHtml(t('tables.autoNote')) + '</span>',
            body:
              '<div class="canvas-frame">' +
                '<canvas id="tableCanvas" width="' + size.w + '" height="' + size.h + '"></canvas>' +
              '</div>'
          }) +
          V.panel({
            title: t('export.title'), icon: 'download', tight: true,
            body:
              '<div class="row row--wrap">' +
                '<button class="btn btn--primary" data-action="export-png">' + PC.icon('download', { size: 16 }) + PC.escapeHtml(t('tables.exportPng')) + '</button>' +
                '<button class="btn" data-action="export-jpg">' + PC.icon('image', { size: 16 }) + PC.escapeHtml(t('tables.exportJpg')) + '</button>' +
                '<button class="btn" data-action="export-pdf">' + PC.icon('file-text', { size: 16 }) + PC.escapeHtml(t('tables.exportPdf')) + '</button>' +
                '<span class="grow"></span>' +
                '<span class="text-xs muted">' + PC.escapeHtml(t('tables.freeNote')) + '</span>' +
              '</div>'
          }) +
        '</div>' +
      '</div>';

    /* -------------------------------- drawing ----------------------------- */
    var canvas = root.querySelector('#tableCanvas');
    var drawing = false;
    var pending = false;

    function draw() {
      if (drawing) { pending = true; return; }
      drawing = true;
      var rows = buildRows(project, result, design);
      var matchIds = project.matches.map(function (m) { return m.id; });
      var ctx = canvas.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      var images = { logo: null, watermark: null };
      var loads = [];
      if (project.org.logo) loads.push(PC.design.loadImg(project.org.logo).then(function (img) { images.logo = img; }));
      if (project.org.watermarkImage) loads.push(PC.design.loadImg(project.org.watermarkImage).then(function (img) { images.watermark = img; }));
      rows.forEach(function (row) {
        if (!row.logo) return;
        loads.push(PC.design.loadImg(row.logo).then(function (img) { row.logoImg = img; }));
      });
      PC.canvasKit.fontsReady().then(function () { return Promise.all(loads); }).then(function () {
        PC.tableRenderer.render(ctx, {
          width: size.w,
          height: size.h,
          rows: rows,
          columns: design.columns,
          design: design,
          org: project.org,
          project: project,
          matchIds: matchIds,
          logoImg: images.logo,
          watermarkImg: images.watermark,
          title: design.title !== undefined ? design.title : '',
          subtitle: project.subtitle || [project.season, project.edition].filter(Boolean).join(' · '),
          footer: design.footer,
          stamp: design.showWatermark !== false ? (project.org.organizer || '') : ''
        });
        drawing = false;
        if (pending) { pending = false; draw(); }
      }).catch(function (err) {
        console.error('[PointCalc] table draw failed', err);
        drawing = false;
      });
    }

    draw();

    /* -------------------------------- controls ---------------------------- */
    function commit(full) {
      PC.store.update(function () { /* design already mutated */ }, { render: !!full, recompute: false });
      if (!full) draw();
    }

    root.querySelectorAll('[data-design]').forEach(function (input) {
      var key = input.getAttribute('data-design');
      var handler = function () {
        var value;
        if (input.type === 'checkbox') value = input.checked;
        else if (input.type === 'number') value = PC.toInt(input.value, 0);
        else value = input.value;
        design[key] = value;
        if (key === 'type' || key === 'size' || key === 'selectedMatch' || key === 'rows') {
          commit(true);
        } else {
          commit(false);
        }
      };
      input.addEventListener(input.type === 'checkbox' || input.tagName === 'SELECT' ? 'change' : 'change', handler);
      if (input.type === 'color') input.addEventListener('input', handler);
    });

    V.on(root, '[data-template]', 'click', function (ev, node) {
      var id = node.getAttribute('data-template');
      var tpl = PC.tableRenderer.byId(id);
      var access = PC.store.templateAccess(tpl);
      if (access.access === 'locked') {
        PC.templatesUnlock(id, function () {
          design.templateId = id;
          design.accent = tpl.theme.accent;
          design.accent2 = tpl.theme.accent2;
          PC.store.update(function () {});
          PC.router.render();
        });
        return;
      }
      design.templateId = id;
      design.accent = tpl.theme.accent;
      design.accent2 = tpl.theme.accent2;
      PC.store.update(function () {});
      PC.router.render();
    });

    V.on(root, '[data-col-visible]', 'change', function (ev, node) {
      var key = node.getAttribute('data-col-visible');
      var col = design.columns.filter(function (c) { return c.key === key; })[0];
      if (col) col.visible = node.checked;
      commit(false);
    });

    root.querySelectorAll('[data-col-label]').forEach(function (input) {
      input.addEventListener('input', function () {
        var key = input.getAttribute('data-col-label');
        var col = design.columns.filter(function (c) { return c.key === key; })[0];
        if (col) col.label = input.value.slice(0, 18);
        commit(false);
      });
    });

    V.on(root, '[data-action="col-up"]', 'click', function (ev, node) {
      var key = node.getAttribute('data-key');
      var i = design.columns.findIndex(function (c) { return c.key === key; });
      if (i > 0) {
        var tmp = design.columns[i - 1];
        design.columns[i - 1] = design.columns[i];
        design.columns[i] = tmp;
      }
      PC.store.update(function () {});
      PC.router.render();
    });

    V.on(root, '[data-action="col-down"]', 'click', function (ev, node) {
      var key = node.getAttribute('data-key');
      var i = design.columns.findIndex(function (c) { return c.key === key; });
      if (i >= 0 && i < design.columns.length - 1) {
        var tmp = design.columns[i + 1];
        design.columns[i + 1] = design.columns[i];
        design.columns[i] = tmp;
      }
      PC.store.update(function () {});
      PC.router.render();
    });

    V.on(root, '[data-action="toggle-kill-cols"]', 'click', function () {
      var has = design.columns.some(function (c) { return c.key.indexOf('matchkills:') === 0; });
      design.columns = design.columns.filter(function (c) { return c.key.indexOf('matchkills:') !== 0; });
      if (!has) {
        var insertAt = design.columns.findIndex(function (c) { return c.key === 'kills'; });
        project.matches.forEach(function (m, i) {
          design.columns.splice(insertAt + i, 0, { key: 'matchkills:' + i, label: 'K' + (i + 1), visible: true, width: 58 });
        });
      }
      PC.store.update(function () {});
      PC.router.render();
    });

    root.querySelectorAll('[data-team-pick]').forEach(function (input) {
      input.addEventListener('change', function () {
        var id = input.getAttribute('data-team-pick');
        design.selectedTeams = design.selectedTeams || [];
        if (input.checked) {
          if (design.selectedTeams.indexOf(id) < 0) design.selectedTeams.push(id);
        } else {
          design.selectedTeams = design.selectedTeams.filter(function (x) { return x !== id; });
        }
        commit(false);
      });
    });

    function fileName(suffix) {
      return PC.exporters.safeName(project.name) + '-' + suffix;
    }

    V.on(root, '[data-action="export-png"]', 'click', function () {
      if (!hasRows) { PC.ui.toast(t('tables.noData'), 'warn'); return; }
      PC.exporters.downloadCanvas(canvas, {
        format: 'png', scale: PC.store.prefs.exportScale, filename: fileName('table')
      }).then(function () { PC.ui.toast(t('toast.exportedPng'), 'success'); });
    });

    V.on(root, '[data-action="export-jpg"]', 'click', function () {
      if (!hasRows) { PC.ui.toast(t('tables.noData'), 'warn'); return; }
      PC.exporters.downloadCanvas(canvas, {
        format: 'jpg', scale: PC.store.prefs.exportScale, quality: PC.store.prefs.jpgQuality, filename: fileName('table')
      }).then(function () { PC.ui.toast(t('toast.exportedJpg'), 'success'); });
    });

    V.on(root, '[data-action="export-pdf"]', 'click', function () {
      if (!hasRows) { PC.ui.toast(t('tables.noData'), 'warn'); return; }
      PC.exporters.pdfFromCanvas(canvas, {
        scale: PC.store.prefs.exportScale, filename: fileName('sheet'), title: project.title || project.name
      }).then(function () { PC.ui.toast(t('toast.pdfDone'), 'success'); });
    });
  }

  PC.router.register('tables', { render: render });
  PC.views.tableBuildRows = buildRows;
})(typeof window !== 'undefined' ? window : globalThis);
