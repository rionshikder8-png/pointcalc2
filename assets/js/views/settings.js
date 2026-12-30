/* ==========================================================================
   View — Settings
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;
  var t = PC.t;
  var V = PC.viewKit;

  var SECTIONS = ['general', 'appearance', 'defaults', 'data', 'about'];
  var section = 'general';

  function row(title, hint, control) {
    return '<div class="settings-row">' +
      '<div class="settings-row__label"><div class="settings-row__title">' + PC.escapeHtml(title) + '</div>' +
        (hint ? '<div class="settings-row__hint">' + PC.escapeHtml(hint) + '</div>' : '') + '</div>' +
      '<div class="settings-row__control">' + control + '</div>' +
    '</div>';
  }

  function render(root) {
    var prefs = PC.store.prefs;
    var project = PC.store.project;

    var nav = SECTIONS.map(function (key) {
      var label = key === 'defaults' ? t('settings.scoring') : key === 'data' ? t('settings.data') : t('settings.' + key);
      return '<button class="settings-nav__item" data-section="' + key + '" aria-current="' + (section === key) + '">' +
        PC.escapeHtml(label) + '</button>';
    }).join('');

    var body = '';

    if (section === 'general') {
      body = V.panel({
        title: t('settings.general'), icon: 'sliders',
        body:
          '<div class="settings-section">' +
            row(t('settings.language'), t('app.localNote'),
              '<div class="segmented">' +
                '<button class="segmented__item" data-lang="en" aria-pressed="' + (PC.i18n.getLang() === 'en') + '">English</button>' +
                '<button class="segmented__item" data-lang="bn" aria-pressed="' + (PC.i18n.getLang() === 'bn') + '">বাংলা</button>' +
              '</div>') +
            row(t('settings.appName'), t('common.optional'),
              '<input class="input input--sm" style="width:220px" data-pref="appName" value="' + PC.escapeAttr(prefs.appName) + '" maxlength="40">') +
            row(t('settings.numerals'), t('settings.numeralsHint'),
              '<div class="segmented">' +
                '<button class="segmented__item" data-numerals="latin" aria-pressed="' + (!prefs.banglaNumerals) + '">' + PC.escapeHtml(t('settings.numeralsLatin')) + '</button>' +
                '<button class="segmented__item" data-numerals="bn" aria-pressed="' + (prefs.banglaNumerals) + '">' + PC.escapeHtml(t('settings.numeralsBangla')) + '</button>' +
              '</div>') +
          '</div>'
      });
    } else if (section === 'appearance') {
      body = V.panel({
        title: t('settings.appearance'), icon: 'palette',
        body:
          '<div class="settings-section">' +
            row(t('settings.appearance'), '',
              '<div class="segmented">' +
                [['dark', t('settings.dark'), 'moon'], ['light', t('settings.light'), 'sun'], ['system', t('settings.system'), 'settings']].map(function (o) {
                  return '<button class="segmented__item" data-theme="' + o[0] + '" aria-pressed="' + (prefs.theme === o[0]) + '">' +
                    PC.icon(o[2], { size: 14 }) + ' ' + PC.escapeHtml(o[1]) + '</button>';
                }).join('') +
              '</div>') +
            row(t('settings.motion'), '',
              '<div class="segmented">' +
                '<button class="segmented__item" data-motion="full" aria-pressed="' + (prefs.motion !== 'reduced') + '">' + PC.escapeHtml(t('settings.motionFull')) + '</button>' +
                '<button class="segmented__item" data-motion="reduced" aria-pressed="' + (prefs.motion === 'reduced') + '">' + PC.escapeHtml(t('settings.motionReduced')) + '</button>' +
              '</div>') +
            row(t('settings.headingFont'), t('settings.fontPrefs'),
              '<select class="select input--sm" style="width:200px" data-pref="headingFont">' +
                [['display', 'Display (SF / Segoe)'], ['serif', 'Editorial serif'], ['condensed', 'Condensed'], ['mono', 'Mono']].map(function (f) {
                  return '<option value="' + f[0] + '"' + ((prefs.headingFont || 'display') === f[0] ? ' selected' : '') + '>' + f[1] + '</option>';
                }).join('') + '</select>') +
            row(t('settings.bodyFont'), '',
              '<span class="chip">Hind Siliguri · system sans</span>') +
          '</div>'
      });
    } else if (section === 'defaults') {
      body = V.panel({
        title: t('settings.scoring'), icon: 'target',
        body:
          '<div class="settings-section">' +
            row(t('settings.defaultTemplate'), '',
              '<select class="select input--sm" style="width:220px" data-pref="defaultTemplate">' +
                PC.tableTemplates.map(function (tpl) {
                  return '<option value="' + tpl.id + '"' + (prefs.defaultTemplate === tpl.id ? ' selected' : '') + '>' +
                    PC.escapeHtml(tpl.name) + (tpl.premium ? ' · ' + PC.escapeHtml(t('common.premium')) : '') + '</option>';
                }).join('') + '</select>') +
            row(t('settings.defaultBanner'), '',
              '<select class="select input--sm" style="width:220px" data-pref="defaultBanner">' +
                PC.design.CATEGORIES.map(function (cat) {
                  return '<option value="' + cat + '"' + (prefs.defaultBanner === cat ? ' selected' : '') + '>' +
                    PC.escapeHtml(t('graphics.preset.' + cat)) + '</option>';
                }).join('') + '</select>') +
            row(t('settings.exportScale'), '',
              '<div class="segmented">' + [1, 2, 3, 4].map(function (s) {
                return '<button class="segmented__item" data-scale="' + s + '" aria-pressed="' + (Number(prefs.exportScale) === s) + '">' + s + '×</button>';
              }).join('') + '</div>') +
            (project ? '<div class="row" style="margin-top:8px">' +
              '<button class="btn btn--sm" data-action="goto-scoring">' + PC.icon('sliders', { size: 15 }) +
                PC.escapeHtml(t('scoring.title')) + '</button>' +
              '<span class="text-xs muted">' + PC.escapeHtml(t('scoring.sub')) + '</span></div>' : '') +
          '</div>'
      });
    } else if (section === 'data') {
      body = V.panel({
        title: t('settings.data'), icon: 'database',
        body:
          '<div class="settings-section">' +
            '<div class="notice notice--warn">' + PC.icon('info', { size: 16 }) + '<div>' + PC.escapeHtml(t('settings.dataNote')) + '</div></div>' +
            row(t('settings.storageMode'), '', '<span class="chip chip--blue">' + (PC.db.mode === 'idb' ? 'IndexedDB' : 'localStorage') + '</span>') +
            row(t('settings.projects'), '', '<span class="chip">' + (PC.store.projects || []).length + '</span>') +
            row(t('settings.storageUsed'), '', '<span class="chip" id="storageUsed">…</span>') +
            row(t('settings.backupAll'), t('app.localNote'),
              '<div class="row"><button class="btn btn--sm" data-action="backup-all">' + PC.icon('download', { size: 15 }) +
                PC.escapeHtml(t('common.export')) + '</button>' +
              '<button class="btn btn--sm" data-action="restore-all">' + PC.icon('upload', { size: 15 }) +
                PC.escapeHtml(t('common.import')) + '</button></div>') +
            row(t('settings.clearData'), t('settings.dataNote'),
              '<button class="btn btn--sm btn--danger" data-action="clear-data">' + PC.icon('trash', { size: 15 }) +
                PC.escapeHtml(t('settings.clearData')) + '</button>') +
            row(t('settings.resetPrefs'), '',
              '<button class="btn btn--sm" data-action="reset-prefs">' + PC.icon('refresh', { size: 15 }) +
                PC.escapeHtml(t('common.reset')) + '</button>') +
          '</div>'
      });
    } else {
      body = V.panel({
        title: t('settings.about'), icon: 'info',
        body:
          '<div class="stack">' +
            '<div class="row"><span class="brand__mark" data-icon="spark"></span>' +
              '<div><div style="font-weight:650">' + PC.escapeHtml(prefs.appName) + '</div>' +
              '<div class="text-xs muted">' + PC.escapeHtml(t('common.version')) + ' ' + PC.version + '</div></div></div>' +
            '<p class="text-sm muted" style="line-height:1.6">' + PC.escapeHtml(t('settings.aboutText')) + '</p>' +
            '<div class="kv">' +
              '<dt>' + PC.escapeHtml(t('settings.language')) + '</dt><dd>English · বাংলা</dd>' +
              '<dt>' + PC.escapeHtml(t('settings.storageMode')) + '</dt><dd>' + (PC.db.mode === 'idb' ? 'IndexedDB' : 'localStorage') + '</dd>' +
              '<dt>' + PC.escapeHtml(t('common.templates')) + '</dt><dd>' + PC.tableTemplates.length + '</dd>' +
              '<dt>' + PC.escapeHtml(t('mvp.stickers')) + '</dt><dd>' + PC.stickers.list.length + '</dd>' +
            '</div>' +
            '<div class="notice">' + PC.icon('shield', { size: 16 }) + '<div>' + PC.escapeHtml(t('settings.docsText')) + '</div></div>' +
            '<div class="notice">' + PC.icon('ai', { size: 16 }) + '<div>' + PC.escapeHtml(t('settings.aiNote')) + '</div></div>' +
          '</div>'
      });
    }

    root.innerHTML =
      V.head({ eyebrow: t('nav.settings'), title: t('settings.title'), sub: t('settings.sub') }) +
      '<div class="settings-layout">' +
        '<div class="settings-nav">' + nav + '</div>' +
        '<div>' + body + '</div>' +
      '</div>';

    /* ------------------------------- handlers ----------------------------- */
    V.on(root, '[data-section]', 'click', function (ev, node) {
      section = node.getAttribute('data-section');
      PC.router.render();
    });

    V.on(root, '[data-lang]', 'click', function (ev, node) {
      var lang = node.getAttribute('data-lang');
      PC.store.setPref('lang', lang);
      PC.i18n.setLang(lang);
      PC.router.render();
    });

    V.on(root, '[data-theme]', 'click', function (ev, node) {
      PC.store.setPref('theme', node.getAttribute('data-theme'));
      PC.applyTheme();
      PC.router.render();
    });

    V.on(root, '[data-motion]', 'click', function (ev, node) {
      PC.store.setPref('motion', node.getAttribute('data-motion'));
      PC.applyMotion();
      PC.router.render();
    });

    V.on(root, '[data-numerals]', 'click', function (ev, node) {
      var bn = node.getAttribute('data-numerals') === 'bn';
      PC.store.setPref('banglaNumerals', bn);
      PC.i18n.setBanglaNumerals(bn);
      PC.router.render();
    });

    V.on(root, '[data-scale]', 'click', function (ev, node) {
      PC.store.setPref('exportScale', Number(node.getAttribute('data-scale')));
      PC.router.render();
    });

    root.querySelectorAll('[data-pref]').forEach(function (input) {
      input.addEventListener('change', function () {
        PC.store.setPref(input.getAttribute('data-pref'), input.value);
        PC.ui.toast(t('settings.saved'), 'success');
        if (input.getAttribute('data-pref') === 'appName') PC.applyBranding();
        if (input.getAttribute('data-pref') === 'headingFont') PC.router.render();
      });
    });

    V.on(root, '[data-action="goto-scoring"]', 'click', function () { PC.router.go('standings'); });

    var used = root.querySelector('#storageUsed');
    if (used) {
      PC.db.estimate().then(function (info) {
        used.textContent = info.usage ? PC.bytes(info.usage) + (info.quota ? ' / ' + PC.bytes(info.quota) : '') : '—';
      });
    }

    V.on(root, '[data-action="clear-data"]', 'click', function () {
      PC.ui.confirm({ title: t('settings.clearData'), text: t('settings.clearConfirm'), confirmLabel: t('common.delete') })
        .then(function (ok) {
          if (!ok) return;
          PC.db.clearAll().then(function () {
            PC.ui.toast(t('settings.cleared'), 'success');
            PC.store.state.project = null;
            PC.store.state.result = null;
            return PC.store.refreshProjectList();
          }).then(function () { PC.router.go('workspace'); });
        });
    });

    V.on(root, '[data-action="reset-prefs"]', 'click', function () {
      PC.ui.confirm({ title: t('settings.resetPrefs'), text: t('settings.resetConfirm'), confirmLabel: t('common.reset') })
        .then(function (ok) {
          if (!ok) return;
          var defaults = PC.store.DEFAULT_PREFS;
          Object.keys(defaults).forEach(function (key) {
            PC.store.state.prefs[key] = key === 'lang' ? PC.detectLang() : defaults[key];
          });
          PC.store.savePrefs();
          PC.i18n.setLang(PC.store.prefs.lang);
          PC.i18n.setBanglaNumerals(PC.store.prefs.banglaNumerals);
          PC.applyTheme();
          PC.applyMotion();
          PC.applyBranding();
          PC.router.render();
          PC.ui.toast(t('toast.prefsReset'), 'success');
        });
    });

    V.on(root, '[data-action="backup-all"]', 'click', function () {
      var ids = (PC.store.projects || []).map(function (p) { return p.id; });
      if (!ids.length) { PC.ui.toast(t('export.noData'), 'warn'); return; }
      Promise.all(ids.map(function (id) { return PC.db.loadProject(id); })).then(function (projects) {
        PC.exporters.downloadJson({
          format: 'pointcalc2-archive', version: 2, exportedAt: PC.now(), projects: projects.filter(Boolean)
        }, 'pointcalc-archive');
        PC.ui.toast(t('toast.exported'), 'success');
      });
    });

    V.on(root, '[data-action="restore-all"]', 'click', function () {
      V.pickFile('application/json,.json').then(function (file) {
        if (!file) return;
        PC.exporters.readJsonFile(file).then(function (payload) {
          var list = payload && payload.format === 'pointcalc2-archive' && Array.isArray(payload.projects)
            ? payload.projects
            : (payload && payload.project ? [payload.project] : null);
          if (!list) throw new Error('invalid');
          return list.reduce(function (chain, item) {
            return chain.then(function (count) {
              return PC.store.importProjectObject(item).then(function () { return count + 1; });
            });
          }, Promise.resolve(0));
        }).then(function (count) {
          PC.ui.toast(t('export.imported', { name: count + ' ×' }), 'success');
          PC.router.go('workspace');
        }).catch(function () {
          PC.ui.toast(t('export.invalid'), 'error', 4200);
        });
      });
    });
  }

  PC.router.register('settings', { render: render });
})(typeof window !== 'undefined' ? window : globalThis);
