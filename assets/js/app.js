/* ==========================================================================
   PointCalc 2.0 — application bootstrap, global chrome, theme & routing
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;

  var scheduled = null;
  var originalRender = null;

  /* ------------------------------- appearance ----------------------------- */
  function effectiveTheme() {
    var pref = PC.store.prefs.theme;
    if (pref === 'system') {
      return (global.matchMedia && global.matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
    }
    return pref === 'light' ? 'light' : 'dark';
  }

  PC.applyTheme = function () {
    var theme = effectiveTheme();
    document.documentElement.setAttribute('data-theme', theme);
    var btn = document.querySelector('[data-action="toggle-theme"] [data-icon]');
    if (btn) {
      btn.innerHTML = PC.icon(theme === 'light' ? 'sun' : 'moon', { size: 18 });
      btn.setAttribute('data-icon-ready', '1');
    }
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? 'light' : 'dark');
  };

  PC.applyMotion = function () {
    var pref = PC.store.prefs.motion;
    var reduced = pref === 'reduced' || (pref !== 'full' && PC.prefersReducedMotion());
    document.documentElement.setAttribute('data-motion', reduced ? 'reduced' : 'full');
  };

  PC.applyBranding = function () {
    var name = PC.store.prefs.appName || 'PointCalc 2.0';
    var el = document.getElementById('appName');
    if (el) el.textContent = name;
    document.title = name;
  };

  /* --------------------------------- chrome ------------------------------- */
  function updateChrome() {
    var nameEl = document.getElementById('activeProjectName');
    var project = PC.store.project;
    if (nameEl) nameEl.textContent = project ? project.name : PC.t('workspace.noProjects');

    var langLabel = document.getElementById('langLabel');
    if (langLabel) langLabel.textContent = PC.i18n.getLang() === 'bn' ? 'EN' : 'বাং';

    var saveState = document.getElementById('saveState');
    if (saveState) {
      var state = PC.store.saveState;
      saveState.setAttribute('data-state', state);
      var text = saveState.querySelector('.save-state__text');
      if (text) {
        text.textContent = state === 'saving' ? PC.t('app.saving') : state === 'error' ? PC.t('app.saveError') : PC.t('app.saved');
      }
      saveState.title = PC.t('data.localOnly');
    }
    PC.applyBranding();
    PC.applyTheme();
  }

  function projectSwitcher() {
    var projects = PC.store.projects || [];
    var body = PC.ui.el(
      '<div class="stack">' +
        (projects.length
          ? '<div class="stack" style="gap:6px">' + projects.map(function (p) {
              var active = PC.store.project && PC.store.project.id === p.id;
              return '<button class="project-card" data-open="' + p.id + '" style="width:100%">' +
                '<div class="project-card__top">' +
                  '<div class="project-card__avatar">' +
                    (p.logo ? '<img src="' + PC.escapeAttr(p.logo) + '" alt="">' : PC.escapeHtml(PC.teamInitials(p.name))) +
                  '</div>' +
                  '<div class="grow" style="min-width:0">' +
                    '<div class="project-card__name truncate">' + PC.escapeHtml(p.name) + '</div>' +
                    '<div class="project-card__meta">' + p.teamCount + ' ' + PC.escapeHtml(PC.t('common.teams')) + ' · ' +
                      p.matchCount + ' ' + PC.escapeHtml(PC.t('common.matches')) + '</div>' +
                  '</div>' +
                  (active ? '<span class="chip chip--green">' + PC.escapeHtml(PC.t('workspace.active')) + '</span>' : '') +
                '</div>' +
              '</button>';
            }).join('') + '</div>'
          : '<p class="text-sm muted">' + PC.escapeHtml(PC.t('workspace.noProjectsText')) + '</p>') +
        '<div class="row" style="margin-top:6px">' +
          '<button class="btn btn--primary btn--block" data-role="new">' + PC.icon('plus', { size: 16 }) + PC.escapeHtml(PC.t('workspace.new')) + '</button>' +
          '<button class="btn btn--block" data-role="import">' + PC.icon('upload', { size: 16 }) + PC.escapeHtml(PC.t('workspace.importBackup')) + '</button>' +
        '</div>' +
      '</div>'
    );
    var modal = PC.ui.modal({
      title: PC.t('workspace.recent'),
      sub: PC.t('workspace.sub'),
      size: 'sheet',
      body: body,
      actions: [{ label: PC.t('common.close'), variant: 'ghost' }]
    });
    body.querySelectorAll('[data-open]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-open');
        modal.close();
        PC.store.loadProject(id).then(function () {
          updateChrome();
          PC.router.render(true);
        });
      });
    });
    body.querySelector('[data-role="new"]').addEventListener('click', function () {
      modal.close();
      PC.router.go('workspace');
      if (PC.views.workspaceCreate) PC.views.workspaceCreate();
    });
    body.querySelector('[data-role="import"]').addEventListener('click', function () {
      modal.close();
      if (PC.views.workspaceImport) PC.views.workspaceImport();
    });
  }

  function bindGlobalChrome() {
    document.addEventListener('click', function (event) {
      var routeBtn = event.target.closest('[data-route]');
      if (routeBtn) {
        event.preventDefault();
        PC.router.go(routeBtn.getAttribute('data-route'));
        return;
      }
      var actionBtn = event.target.closest('[data-action]');
      if (!actionBtn) return;
      var action = actionBtn.getAttribute('data-action');
      if (action === 'toggle-rail') { PC.router.toggleRail(); }
      else if (action === 'close-rail') { PC.router.closeRail(); }
      else if (action === 'toggle-lang') {
        var next = PC.i18n.getLang() === 'bn' ? 'en' : 'bn';
        PC.store.setPref('lang', next);
        PC.i18n.setLang(next);
        updateChrome();
        PC.router.render(true);
      } else if (action === 'toggle-theme') {
        var order = ['dark', 'light', 'system'];
        var current = PC.store.prefs.theme;
        var nextTheme = order[(order.indexOf(current) + 1) % order.length];
        PC.store.setPref('theme', nextTheme);
        PC.applyTheme();
        PC.ui.toast(PC.t('settings.' + nextTheme), 'info', 1600);
      } else if (action === 'open-settings') {
        PC.router.go('settings');
      } else if (action === 'open-project-switcher') {
        projectSwitcher();
      }
    });
  }

  /* -------------------------------- boot ---------------------------------- */
  function boot() {
    var bootEl = document.getElementById('boot');
    var appEl = document.getElementById('app');

    PC.icons.mount(document);
    PC.i18n.apply(document);
    PC.applyMotion();

    // coalesce renders: a store change and an explicit render in the same tick
    // must not paint twice.
    originalRender = PC.router.render;
    PC.router.render = function (force) {
      if (scheduled) {
        cancelAnimationFrame(scheduled);
        scheduled = null;
      }
      return originalRender(force);
    };

    PC.store.on('change', function () {
      if (scheduled) return;
      scheduled = requestAnimationFrame(function () {
        scheduled = null;
        originalRender();
      });
    });

    PC.store.on('save-state', function () { updateChrome(); });

    PC.store.on('projects', function () {
      if (PC.router.current() === 'workspace') {
        if (scheduled) return;
        scheduled = requestAnimationFrame(function () {
          scheduled = null;
          originalRender();
        });
      }
    });

    PC.i18n.onChange(function () {
      updateChrome();
    });

    PC.store.init().then(function () {
      PC.i18n.apply(document);
      PC.applyTheme();
      PC.applyMotion();
      PC.applyBranding();
      bindGlobalChrome();

      if (bootEl) bootEl.hidden = true;
      if (appEl) appEl.hidden = false;

      var start = PC.router.fromHash() || PC.store.prefs.lastView || 'workspace';
      if (!PC.store.project && start !== 'workspace' && start !== 'settings') start = 'workspace';
      PC.router.go(start);
      updateChrome();

      if (global.matchMedia) {
        var mq = global.matchMedia('(prefers-color-scheme: light)');
        var handler = function () { if (PC.store.prefs.theme === 'system') PC.applyTheme(); };
        if (mq.addEventListener) mq.addEventListener('change', handler);
        else if (mq.addListener) mq.addListener(handler);
      }
    }).catch(function (err) {
      console.error('[PointCalc] boot failed', err);
      if (bootEl) {
        bootEl.innerHTML = '<div class="notice notice--danger" style="max-width:520px">' +
          PC.icon('alert', { size: 20 }) + '<div><strong>' + PC.escapeHtml(PC.t('common.error')) + '</strong><br>' +
          PC.escapeHtml(err && err.message ? err.message : String(err)) + '<br><br>' +
          PC.escapeHtml(PC.t('settings.dataNote')) + '</div></div>';
      }
    });

    global.addEventListener('hashchange', function () {
      var target = PC.router.fromHash();
      if (target && target !== PC.router.current()) PC.router.go(target, { keepScroll: true });
    });

    global.addEventListener('beforeunload', function () {
      if (PC.store.saveState === 'saving') PC.store.saveNow();
    });

    global.addEventListener('error', function (event) {
      console.error('[PointCalc] runtime error', event.error || event.message);
    });

    global.addEventListener('unhandledrejection', function (event) {
      console.error('[PointCalc] unhandled rejection', event.reason);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
