/* ==========================================================================
   View — Export Center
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

  function buildCanvas(project, result, sizeKey, includeBranding) {
    var design = project.design || PC.store.normalizeDesign({}, project.matches.length);
    var size = SIZES[sizeKey] || SIZES.landscape;
    var canvas = document.createElement('canvas');
    canvas.width = size.w;
    canvas.height = size.h;
    var ctx = canvas.getContext('2d');
    var rows = PC.views.tableBuildRows ? PC.views.tableBuildRows(project, result, design) : result.rows;
    var loads = [];
    var logoImg = null, watermarkImg = null;
    if (includeBranding && project.org.logo) loads.push(PC.design.loadImg(project.org.logo).then(function (img) { logoImg = img; }));
    if (includeBranding && project.org.watermarkImage) loads.push(PC.design.loadImg(project.org.watermarkImage).then(function (img) { watermarkImg = img; }));
    rows.forEach(function (row) {
      if (row.logo) loads.push(PC.design.loadImg(row.logo).then(function (img) { row.logoImg = img; }));
    });
    return PC.canvasKit.fontsReady().then(function () { return Promise.all(loads); }).then(function () {
      PC.tableRenderer.render(ctx, {
        width: size.w, height: size.h, rows: rows, columns: design.columns, design: design,
        org: project.org, project: project,
        matchIds: project.matches.map(function (m) { return m.id; }),
        logoImg: logoImg, watermarkImg: watermarkImg,
        showBranding: includeBranding,
        title: design.title || '', footer: design.footer
      });
      return canvas;
    });
  }

  function render(root) {
    var project = PC.store.project;
    if (!project) { PC.router.go('workspace'); return; }
    var result = PC.store.result || PC.scoring.computeProject(project);
    var prefs = PC.store.prefs;
    var design = project.design || PC.store.normalizeDesign({}, project.matches.length);
    var hasData = result.rows.some(function (r) { return r.played > 0; });

    function card(icon, title, text, actions) {
      return '<div class="export-card">' +
        '<div class="export-card__icon">' + PC.icon(icon, { size: 20 }) + '</div>' +
        '<div class="export-card__title">' + PC.escapeHtml(title) + '</div>' +
        '<div class="export-card__text">' + PC.escapeHtml(text) + '</div>' +
        '<div class="row row--wrap">' + actions + '</div>' +
      '</div>';
    }

    root.innerHTML =
      V.head({
        eyebrow: t('nav.export'),
        title: t('export.title'),
        sub: t('export.sub'),
        actions:
          '<button class="btn" data-action="import-json">' + PC.icon('upload', { size: 16 }) + PC.escapeHtml(t('export.importJson')) + '</button>'
      }) +
      (hasData ? '' : '<div class="notice notice--warn">' + PC.icon('alert', { size: 18 }) + '<div><strong>' +
        PC.escapeHtml(t('export.noData')) + '</strong><br>' + PC.escapeHtml(t('export.noDataText')) + '</div></div>') +
      V.panel({
        title: t('export.graphics'), icon: 'image',
        body: '<div class="grid grid--3">' +
          card('download', t('export.png'), t('export.pngText'),
            '<button class="btn btn--sm btn--primary" data-action="export-png">' + PC.icon('download', { size: 14 }) + 'PNG</button>') +
          card('image', t('export.jpg'), t('export.jpgText'),
            '<button class="btn btn--sm" data-action="export-jpg">' + PC.icon('download', { size: 14 }) + 'JPG</button>') +
          card('file-text', t('export.pdf'), t('export.pdfText'),
            '<button class="btn btn--sm" data-action="export-pdf">' + PC.icon('download', { size: 14 }) + 'PDF</button>') +
        '</div>' +
        '<p class="text-xs muted" style="margin-top:10px">' + PC.escapeHtml(t('export.pdfNote')) + '</p>'
      }) +
      V.panel({
        title: t('export.data'), icon: 'database',
        body: '<div class="grid grid--3">' +
          card('table', t('export.csv'), t('export.csvText'),
            '<button class="btn btn--sm" data-action="csv-standings">' + PC.icon('download', { size: 14 }) + 'CSV</button>') +
          card('list', t('export.json'), t('export.jsonText'),
            '<button class="btn btn--sm" data-action="json-project">' + PC.icon('download', { size: 14 }) + 'JSON</button>') +
          card('shield', t('export.backup'), t('export.backupText'),
            '<button class="btn btn--sm" data-action="backup">' + PC.icon('download', { size: 14 }) + PC.escapeHtml(t('export.backup')) + '</button>') +
        '</div>' +
        '<div class="row row--wrap" style="margin-top:10px">' +
          '<button class="btn btn--sm btn--ghost" data-action="csv-matches">' + PC.icon('download', { size: 14 }) +
            PC.escapeHtml(t('common.matches')) + ' CSV</button>' +
          '<span class="text-xs muted">' + PC.escapeHtml(t('export.csvNote')) + '</span>' +
        '</div>'
      }) +
      V.panel({
        title: t('settings.exportPrefs'), icon: 'sliders',
        body:
          '<div class="settings-section">' +
            '<div class="settings-row">' +
              '<div class="settings-row__label"><div class="settings-row__title">' + PC.escapeHtml(t('export.scale')) + '</div>' +
                '<div class="settings-row__hint">' + PC.escapeHtml(t('tables.autoNote')) + '</div></div>' +
              '<div class="settings-row__control">' +
                '<div class="segmented">' + [1, 2, 3, 4].map(function (s) {
                  return '<button class="segmented__item" data-scale="' + s + '" aria-pressed="' + (Number(prefs.exportScale) === s) + '">' + s + '×</button>';
                }).join('') + '</div></div>' +
            '</div>' +
            '<div class="settings-row">' +
              '<div class="settings-row__label"><div class="settings-row__title">' + PC.escapeHtml(t('export.quality')) + '</div></div>' +
              '<div class="settings-row__control">' +
                '<input class="input input--sm" type="range" min="0.6" max="1" step="0.02" style="width:160px" data-quality value="' + prefs.jpgQuality + '">' +
                '<span class="text-xs mono" data-quality-label>' + Math.round(prefs.jpgQuality * 100) + '%</span>' +
              '</div>' +
            '</div>' +
            '<div class="settings-row">' +
              '<div class="settings-row__label"><div class="settings-row__title">' + PC.escapeHtml(t('export.includeBranding')) + '</div>' +
                '<div class="settings-row__hint">' + PC.escapeHtml(t('org.appliedNote')) + '</div></div>' +
              '<div class="settings-row__control">' +
                '<label class="switch"><input type="checkbox" data-branding' + (prefs.includeBranding !== false ? ' checked' : '') + '>' +
                '<span class="switch__track"></span></label></div>' +
            '</div>' +
          '</div>'
      }) +
      V.panel({
        title: t('export.social'), icon: 'grid',
        body: '<div class="grid grid--4">' +
          [['landscape', t('export.presetWide')], ['portrait', t('export.presetPost')], ['square', t('export.presetSquare')], ['story', t('export.presetStory')]].map(function (p) {
            return '<button class="export-card" data-size="' + p[0] + '" style="text-align:left">' +
              '<div class="export-card__icon">' + PC.icon('image', { size: 18 }) + '</div>' +
              '<div class="export-card__title">' + PC.escapeHtml(p[1]) + '</div>' +
              '<div class="text-xs muted">' + (design.size === p[0] ? PC.escapeHtml(t('common.select')) : '') + '</div>' +
            '</button>';
          }).join('') +
        '</div>' +
        '<p class="text-xs muted" style="margin-top:8px">' + PC.escapeHtml(t('export.importHint')) + '</p>'
      });

    /* ------------------------------- handlers ----------------------------- */
    function guard() {
      if (!hasData) { PC.ui.toast(t('export.noData'), 'warn'); return false; }
      return true;
    }

    function exportGraphic(format) {
      if (!guard()) return;
      var includeBranding = PC.store.prefs.includeBranding !== false;
      buildCanvas(project, result, design.size, includeBranding).then(function (canvas) {
        if (format === 'pdf') {
          return PC.exporters.pdfFromCanvas(canvas, {
            scale: PC.store.prefs.exportScale, filename: PC.exporters.safeName(project.name) + '-standings',
            title: project.title || project.name
          }).then(function () { PC.ui.toast(t('toast.pdfDone'), 'success'); });
        }
        return PC.exporters.downloadCanvas(canvas, {
          format: format, scale: PC.store.prefs.exportScale, quality: PC.store.prefs.jpgQuality,
          filename: PC.exporters.safeName(project.name) + '-standings'
        }).then(function () {
          PC.ui.toast(format === 'png' ? t('toast.exportedPng') : t('toast.exportedJpg'), 'success');
        });
      }).catch(function (err) {
        console.error(err);
        PC.ui.toast(t('common.error'), 'error');
      });
    }

    V.on(root, '[data-action="export-png"]', 'click', function () { exportGraphic('png'); });
    V.on(root, '[data-action="export-jpg"]', 'click', function () { exportGraphic('jpg'); });
    V.on(root, '[data-action="export-pdf"]', 'click', function () { exportGraphic('pdf'); });

    V.on(root, '[data-action="csv-standings"]', 'click', function () {
      if (!guard()) return;
      PC.exporters.downloadCsv(PC.exporters.csvStandings(project, result), PC.exporters.safeName(project.name) + '-standings');
      PC.ui.toast(t('toast.exported'), 'success');
    });

    V.on(root, '[data-action="csv-matches"]', 'click', function () {
      if (!guard()) return;
      PC.exporters.downloadCsv(PC.exporters.csvMatches(project, result), PC.exporters.safeName(project.name) + '-matches');
      PC.ui.toast(t('toast.exported'), 'success');
    });

    V.on(root, '[data-action="json-project"]', 'click', function () {
      PC.exporters.downloadJson({
        format: 'pointcalc2-project', version: 2, exportedAt: PC.now(), project: project
      }, PC.exporters.safeName(project.name));
      PC.ui.toast(t('toast.exported'), 'success');
    });

    V.on(root, '[data-action="backup"]', 'click', function () {
      PC.store.exportProjectObject(project.id).then(function (payload) {
        PC.exporters.downloadJson(payload, PC.exporters.safeName(project.name) + '-backup');
        PC.ui.toast(t('toast.exported'), 'success');
      });
    });

    V.on(root, '[data-action="import-json"]', 'click', function () {
      V.pickFile('application/json,.json').then(function (file) {
        if (!file) return;
        PC.exporters.readJsonFile(file).then(function (payload) {
          return PC.store.importProjectObject(payload).then(function (imported) {
            PC.ui.toast(t('export.imported', { name: imported.name }), 'success');
            PC.router.go('workspace');
          });
        }).catch(function (err) {
          PC.ui.toast(err && err.message === 'too-large' ? t('toast.fileTooLarge') : t('export.invalid'), 'error', 4200);
        });
      });
    });

    V.on(root, '[data-scale]', 'click', function (ev, node) {
      PC.store.setPref('exportScale', Number(node.getAttribute('data-scale')));
      PC.router.render();
    });

    var quality = root.querySelector('[data-quality]');
    if (quality) {
      quality.addEventListener('input', function () {
        var value = PC.clamp(PC.toNum(quality.value, 0.92), 0.6, 1);
        var label = root.querySelector('[data-quality-label]');
        if (label) label.textContent = Math.round(value * 100) + '%';
        PC.store.setPref('jpgQuality', value);
      });
    }

    var branding = root.querySelector('[data-branding]');
    if (branding) {
      branding.addEventListener('change', function () {
        PC.store.setPref('includeBranding', branding.checked);
      });
    }

    V.on(root, '[data-size]', 'click', function (ev, node) {
      var size = node.getAttribute('data-size');
      PC.store.update(function (p) {
        p.design = p.design || PC.store.normalizeDesign({}, p.matches.length);
        p.design.size = size;
      });
      PC.ui.toast(t('toast.updated'), 'success');
      PC.router.go('tables');
    });
  }

  PC.router.register('export', { render: render });
})(typeof window !== 'undefined' ? window : globalThis);
