/* ==========================================================================
   View — MVP & Sticker Studio
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;
  var t = PC.t;
  var V = PC.viewKit;

  var CATEGORY_LABEL = {
    mvp: 'mvp.mvp', booyah: 'mvp.booyah', champion: 'mvp.champion', runnerup: 'mvp.runnerUp',
    topfragger: 'mvp.topFragger', mostkills: 'mvp.mostKills', first: 'mvp.first', second: 'mvp.second',
    third: 'mvp.third', qualified: 'mvp.qualified', eliminated: 'mvp.eliminated'
  };

  var CATEGORY_STICKER = {
    mvp: 'mvp', booyah: 'booyah', champion: 'champion', runnerup: 'runnerup',
    topfragger: 'topfragger', mostkills: 'mostkills', first: 'first', second: 'second',
    third: 'third', qualified: 'qualified', eliminated: 'eliminated'
  };

  function settings(project) {
    project.meta.mvp = Object.assign({
      category: 'mvp', mode: 'kills', scope: 'overall', teamId: '', playerName: '', photo: ''
    }, project.meta.mvp || {});
    return project.meta.mvp;
  }

  function buildDoc(project, result, cfg, candidate) {
    var org = project.org || {};
    var doc = {
      id: 'mvp-doc', name: t('mvp.title'), category: cfg.category,
      width: 1080, height: 1350,
      background: {
        type: 'gradient', color1: '#080a12', color2: '#171d31',
        accent: org.primary || '#2f7cff', accent2: org.secondary || '#8b5cf6',
        glow: true, grid: true, diagonal: false
      },
      elements: []
    };
    var pad = 76;
    var W = doc.width, H = doc.height;

    if (org.logo) doc.elements.push(PC.design.imageEl('Logo', org.logo, { x: pad, y: pad, w: 120, h: 120 }, { fit: 'contain' }));
    doc.elements.push(PC.design.textEl('Tournament', org.tournamentName || project.title || project.name,
      { x: pad + (org.logo ? 140 : 0), y: pad + 14, w: W - pad * 2 - (org.logo ? 140 : 0), h: 60 },
      { size: 34, weight: 700, color: '#ffffff' }));
    doc.elements.push(PC.design.textEl('Subtitle', [project.season, project.edition].filter(Boolean).join(' · ') || project.subtitle || '',
      { x: pad + (org.logo ? 140 : 0), y: pad + 66, w: W - pad * 2 - (org.logo ? 140 : 0), h: 40 },
      { size: 24, weight: 500, color: 'rgba(255,255,255,.6)' }));

    doc.elements.push(PC.design.stickerEl('Badge', CATEGORY_STICKER[cfg.category] || 'mvp',
      { x: W / 2 - 165, y: H * 0.2, w: 330, h: 330 }, { label: '' }));

    doc.elements.push(PC.design.textEl('Award', t(CATEGORY_LABEL[cfg.category] || 'mvp.mvp'),
      { x: pad, y: H * 0.45, w: W - pad * 2, h: 90 },
      { size: 56, weight: 800, align: 'center', uppercase: true, letterSpacing: 6, color: '#f5b544' }));

    var name = (cfg.playerName || (candidate ? candidate.teamName : '')) || '—';
    doc.elements.push(PC.design.textEl('Player', name,
      { x: pad, y: H * 0.52, w: W - pad * 2, h: 110 },
      { size: 86, weight: 800, align: 'center', color: '#ffffff' }));

    if (candidate) {
      doc.elements.push(PC.design.textEl('Team', candidate.teamName || '',
        { x: pad, y: H * 0.62, w: W - pad * 2, h: 60 },
        { size: 36, weight: 600, align: 'center', color: 'rgba(255,255,255,.72)' }));
      doc.elements.push(PC.design.textEl('Kills', t('mvp.killsValue', { n: candidate.kills }) + '  ·  ' + candidate.points + ' ' + t('common.points'),
        { x: pad, y: H * 0.68, w: W - pad * 2, h: 56 },
        { size: 32, weight: 600, align: 'center', color: org.primary || '#5aa2ff' }));
    }

    var scopeLabel = cfg.scope === 'overall' ? t('standings.overall') :
      (project.matches.filter(function (m) { return m.id === cfg.scope; })[0] || {}).name || '';
    doc.elements.push(PC.design.textEl('Scope', scopeLabel,
      { x: pad, y: H * 0.74, w: W - pad * 2, h: 44 },
      { size: 24, weight: 500, align: 'center', color: 'rgba(255,255,255,.5)' }));

    if (cfg.photo) {
      var photoSize = 300;
      doc.elements.push(PC.design.imageEl('Photo', cfg.photo,
        { x: W / 2 - photoSize / 2, y: H * 0.78, w: photoSize, h: photoSize },
        { fit: 'cover', radius: photoSize / 2 }));
    }

    doc.elements.push(PC.design.shapeEl('Rule', { x: pad, y: H - 128, w: W - pad * 2, h: 2 }, {
      shape: 'rect', fill: 'rgba(255,255,255,.16)', radius: 2
    }));
    doc.elements.push(PC.design.textEl('Footer', (org.social && org.social.website) || org.name || org.organizer || '',
      { x: pad, y: H - 108, w: W - pad * 2, h: 44 },
      { size: 24, weight: 500, align: 'center', color: 'rgba(255,255,255,.55)' }));

    return doc;
  }

  function render(root) {
    var project = PC.store.project;
    if (!project) { PC.router.go('workspace'); return; }
    var result = PC.store.result || PC.scoring.computeProject(project);
    var cfg = settings(project);
    var cand = PC.scoring.candidates(project, { mode: cfg.mode, scope: cfg.scope });
    var candidate = null;
    if (cfg.teamId) candidate = cand.list.filter(function (c) { return c.teamId === cfg.teamId; })[0] || null;
    if (!candidate && cand.list.length) candidate = cand.list[0];
    if (candidate && !cfg.teamId) cfg.teamId = candidate.teamId;

    var categoryOptions = Object.keys(CATEGORY_STICKER).map(function (key) {
      return '<option value="' + key + '"' + (cfg.category === key ? ' selected' : '') + '>' + PC.escapeHtml(t(CATEGORY_LABEL[key])) + '</option>';
    }).join('');

    var candidateHtml = cand.list.length
      ? cand.list.slice(0, 10).map(function (c) {
          return '<button class="team-row" data-candidate="' + PC.escapeAttr(c.teamId) + '" style="width:100%;text-align:left;' +
            (candidate && candidate.teamId === c.teamId ? 'border-color:rgba(90,162,255,.6)' : '') + '">' +
            V.teamLogo({ name: c.teamName, logo: c.logo }, 30) +
            '<span class="grow" style="min-width:0">' +
              '<span class="team-row__name truncate" style="display:block">' + PC.escapeHtml(c.teamName) + '</span>' +
              '<span class="team-row__aliases">' + c.kills + ' ' + PC.escapeHtml(t('common.kills')) + ' · ' + c.points + ' ' + PC.escapeHtml(t('common.points')) + '</span>' +
            '</span>' +
            (candidate && candidate.teamId === c.teamId ? '<span class="chip chip--blue">' + PC.escapeHtml(t('common.select')) + '</span>' : '') +
          '</button>';
        }).join('')
      : '<p class="text-sm muted">' + PC.escapeHtml(t('mvp.noCandidates')) + '</p>';

    root.innerHTML =
      V.head({
        eyebrow: t('nav.mvp'),
        title: t('mvp.title'),
        sub: t('mvp.sub'),
        actions:
          '<button class="btn" data-action="open-graphics">' + PC.icon('image', { size: 16 }) + PC.escapeHtml(t('mvp.openInGraphics')) + '</button>' +
          '<button class="btn" data-action="export-jpg">' + PC.icon('image', { size: 16 }) + 'JPG</button>' +
          '<button class="btn btn--primary" data-action="export-png">' + PC.icon('download', { size: 16 }) + 'PNG</button>'
      }) +
      '<div class="mvp-grid">' +
        '<div class="stack">' +
          V.panel({
            title: t('mvp.category'), icon: 'award', tight: true,
            body:
              '<div class="stack">' +
                '<div class="grid grid--2">' +
                  '<div class="field"><label class="field__label">' + PC.escapeHtml(t('mvp.category')) + '</label>' +
                    '<select class="select" data-mvp="category">' + categoryOptions + '</select></div>' +
                  '<div class="field"><label class="field__label">' + PC.escapeHtml(t('mvp.selectBy')) + '</label>' +
                    '<select class="select" data-mvp="mode">' +
                      [['kills', t('mvp.byKills')], ['points', t('mvp.byMatch')], ['overall', t('mvp.byOverall')], ['custom', t('mvp.custom')]].map(function (m) {
                        return '<option value="' + m[0] + '"' + (cfg.mode === m[0] ? ' selected' : '') + '>' + PC.escapeHtml(m[1]) + '</option>';
                      }).join('') + '</select></div>' +
                '</div>' +
                '<div class="field"><label class="field__label">' + PC.escapeHtml(t('mvp.match')) + '</label>' +
                  '<select class="select" data-mvp="scope">' +
                    '<option value="overall"' + (cfg.scope === 'overall' ? ' selected' : '') + '>' + PC.escapeHtml(t('standings.overall')) + '</option>' +
                    project.matches.map(function (m) {
                      return '<option value="' + PC.escapeAttr(m.id) + '"' + (cfg.scope === m.id ? ' selected' : '') + '>' + PC.escapeHtml(m.name) + '</option>';
                    }).join('') + '</select></div>' +
                (cand.ties.length > 1 && cfg.mode !== 'custom'
                  ? '<div class="notice notice--warn">' + PC.icon('alert', { size: 16 }) + '<div>' +
                    PC.escapeHtml(t('mvp.tiedNote', { n: cand.ties.length })) + '</div></div>' : '') +
                '<div class="grid grid--2">' +
                  '<div class="field"><label class="field__label">' + PC.escapeHtml(t('mvp.playerName')) + '</label>' +
                    '<input class="input" data-mvp="playerName" value="' + PC.escapeAttr(cfg.playerName) + '" placeholder="' +
                      PC.escapeAttr(candidate ? candidate.teamName : '') + '" maxlength="40"></div>' +
                  '<div class="field"><label class="field__label">' + PC.escapeHtml(t('mvp.photo')) + '</label>' +
                    '<div class="row"><button class="btn btn--sm" data-action="upload-photo">' + PC.icon('upload', { size: 14 }) +
                      PC.escapeHtml(t('common.upload')) + '</button>' +
                      (cfg.photo ? '<button class="btn btn--sm btn--danger" data-action="remove-photo">' + PC.icon('x', { size: 14 }) + '</button>' : '') +
                    '</div></div>' +
                '</div>' +
              '</div>'
          }) +
          V.panel({
            title: t('mvp.candidates'), sub: t('mvp.overrideHint'), icon: 'users',
            body: '<div class="stack" style="gap:6px">' + candidateHtml + '</div>'
          }) +
          V.panel({
            title: t('mvp.stickers'), sub: t('mvp.stickerHint'), icon: 'layers',
            body: '<div class="sticker-grid">' + PC.stickers.list.map(function (s) {
              return '<button class="sticker-tile" data-add-sticker="' + s.id + '" title="' + PC.escapeAttr(t('mvp.addToCanvas')) + '">' +
                PC.stickers.svg(s.id, { size: 54 }) +
                '<span class="sticker-tile__label">' + PC.escapeHtml(t(s.key)) + '</span></button>';
            }).join('') + '</div>'
          }) +
        '</div>' +
        '<div class="stack">' +
          V.panel({
            title: t('common.preview'), icon: 'eye',
            body: '<div class="canvas-frame"><canvas id="mvpCanvas" width="1080" height="1350"></canvas></div>'
          }) +
          V.panel({
            title: t('export.title'), icon: 'download', tight: true,
            body: '<div class="row row--wrap">' +
              '<button class="btn btn--primary btn--block" data-action="export-png">' + PC.icon('download', { size: 16 }) +
                PC.escapeHtml(t('graphics.exportPng')) + '</button>' +
              '<button class="btn btn--block" data-action="export-jpg">' + PC.icon('image', { size: 16 }) +
                PC.escapeHtml(t('graphics.exportJpg')) + '</button>' +
              '<button class="btn btn--block" data-action="export-pdf">' + PC.icon('file-text', { size: 16 }) +
                PC.escapeHtml(t('graphics.exportPdf')) + '</button>' +
            '</div>'
          }) +
        '</div>' +
      '</div>';

    var canvas = root.querySelector('#mvpCanvas');
    var doc = buildDoc(project, result, cfg, candidate);
    var ctx = canvas.getContext('2d');
    PC.canvasKit.fontsReady().then(function () {
      return PC.design.render(ctx, doc, {
        project: project, result: result, lang: PC.i18n.getLang(), mvp: candidate, __images: {}
      });
    }).catch(function (err) { console.error('[PointCalc] mvp draw failed', err); });

    /* ------------------------------- handlers ----------------------------- */
    root.querySelectorAll('[data-mvp]').forEach(function (input) {
      input.addEventListener(input.tagName === 'SELECT' ? 'change' : 'input', function () {
        var key = input.getAttribute('data-mvp');
        PC.store.update(function (p) {
          var mvp = settings(p);
          mvp[key] = input.value;
          if (key === 'mode' || key === 'scope') mvp.teamId = '';
        }, { render: false });
        if (input.tagName === 'SELECT') PC.router.render();
      });
    });

    V.on(root, '[data-candidate]', 'click', function (ev, node) {
      var teamId = node.getAttribute('data-candidate');
      PC.store.update(function (p) {
        var mvp = settings(p);
        mvp.teamId = teamId;
        mvp.mode = 'custom';
      });
      PC.router.render();
    });

    V.on(root, '[data-action="upload-photo"]', 'click', function () {
      V.askImage({ maxDim: 900 }).then(function (res) {
        if (!res) return;
        PC.store.update(function (p) { settings(p).photo = res.dataUrl; });
        PC.router.render();
      });
    });

    V.on(root, '[data-action="remove-photo"]', 'click', function () {
      PC.store.update(function (p) { settings(p).photo = ''; });
      PC.router.render();
    });

    V.on(root, '[data-add-sticker]', 'click', function (ev, node) {
      PC.store.update(function (p) { p.meta.pendingSticker = node.getAttribute('data-add-sticker'); }, { render: false });
      PC.router.go('graphics');
    });

    V.on(root, '[data-action="open-graphics"]', 'click', function () { PC.router.go('graphics'); });

    V.on(root, '[data-action="export-png"]', 'click', function () {
      PC.exporters.downloadCanvas(canvas, {
        format: 'png', scale: PC.store.prefs.exportScale, filename: PC.exporters.safeName(project.name) + '-mvp'
      }).then(function () { PC.ui.toast(t('toast.exportedPng'), 'success'); });
    });

    V.on(root, '[data-action="export-jpg"]', 'click', function () {
      PC.exporters.downloadCanvas(canvas, {
        format: 'jpg', scale: PC.store.prefs.exportScale, quality: PC.store.prefs.jpgQuality,
        filename: PC.exporters.safeName(project.name) + '-mvp'
      }).then(function () { PC.ui.toast(t('toast.exportedJpg'), 'success'); });
    });

    V.on(root, '[data-action="export-pdf"]', 'click', function () {
      PC.exporters.pdfFromCanvas(canvas, {
        scale: PC.store.prefs.exportScale, filename: PC.exporters.safeName(project.name) + '-mvp', title: t('mvp.title')
      }).then(function () { PC.ui.toast(t('toast.pdfDone'), 'success'); });
    });
  }

  PC.router.register('mvp', { render: render });
})(typeof window !== 'undefined' ? window : globalThis);
