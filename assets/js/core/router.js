/* ==========================================================================
   PointCalc 2.0 — router, navigation rail and mobile tab bar
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;

  var ROUTES = [
    { name: 'workspace', icon: 'grid', group: 'tournament', tab: true },
    { name: 'teams', icon: 'users', group: 'tournament', tab: true },
    { name: 'matches', icon: 'target', group: 'tournament', tab: true },
    { name: 'standings', icon: 'list', group: 'tournament', tab: true },
    { name: 'tables', icon: 'table', group: 'studio' },
    { name: 'graphics', icon: 'image', group: 'studio' },
    { name: 'mvp', icon: 'award', group: 'studio' },
    { name: 'templates', icon: 'layers', group: 'studio' },
    { name: 'organization', icon: 'building', group: 'tournament' },
    { name: 'ai', icon: 'ai', group: 'studio' },
    { name: 'export', icon: 'download', group: 'system' },
    { name: 'settings', icon: 'settings', group: 'system' }
  ];

  var TAB_ROUTES = ['workspace', 'teams', 'matches', 'standings'];

  var current = 'workspace';
  var renderToken = 0;

  function routeByName(name) {
    for (var i = 0; i < ROUTES.length; i++) if (ROUTES[i].name === name) return ROUTES[i];
    return ROUTES[0];
  }

  function view(name) {
    return PC.views && PC.views[name] ? PC.views[name] : null;
  }

  function renderRail() {
    var rail = document.getElementById('rail');
    if (!rail) return;
    var groups = [
      { key: 'tournament', label: PC.t('nav.group.tournament') },
      { key: 'studio', label: PC.t('nav.group.studio') },
      { key: 'system', label: PC.t('nav.group.system') }
    ];
    var html = '';
    groups.forEach(function (group) {
      html += '<div class="rail__group-label">' + PC.escapeHtml(group.label) + '</div>';
      ROUTES.filter(function (r) { return r.group === group.key; }).forEach(function (r) {
        html += '<button class="rail__item" data-route="' + r.name + '" aria-current="' +
          (r.name === current ? 'page' : 'false') + '">' +
          PC.icon(r.icon, { size: 18 }) +
          '<span class="rail__label">' + PC.escapeHtml(PC.t('nav.' + r.name)) + '</span>' +
          '</button>';
      });
    });
    html += '<div class="rail__spacer"></div>';
    html += '<div class="rail__foot">' +
      '<div class="rail__hint">' + PC.escapeHtml(PC.t('nav.railHint')) + '</div>' +
      '</div>';
    rail.innerHTML = html;
  }

  function renderTabbar() {
    var bar = document.getElementById('tabbar');
    if (!bar) return;
    var html = TAB_ROUTES.map(function (name) {
      var r = routeByName(name);
      return '<button class="tabbar__item" data-route="' + name + '" aria-current="' +
        (name === current ? 'page' : 'false') + '">' +
        PC.icon(r.icon, { size: 20 }) +
        '<span>' + PC.escapeHtml(PC.t('nav.' + name)) + '</span>' +
        '</button>';
    }).join('');
    html += '<button class="tabbar__item" data-action="toggle-rail">' +
      PC.icon('menu', { size: 20 }) + '<span>' + PC.escapeHtml(PC.t('nav.more')) + '</span></button>';
    bar.innerHTML = html;
  }

  function renderNav() {
    renderRail();
    renderTabbar();
  }

  function closeRail() {
    var rail = document.getElementById('rail');
    if (rail) rail.classList.remove('is-open');
    var scrim = document.querySelector('.rail__scrim');
    if (scrim && scrim.parentNode) scrim.parentNode.removeChild(scrim);
  }

  function toggleRail() {
    var rail = document.getElementById('rail');
    if (!rail) return;
    if (rail.classList.contains('is-open')) return closeRail();
    rail.classList.add('is-open');
    var scrim = PC.ui.el('<div class="rail__scrim" data-action="close-rail"></div>');
    document.body.appendChild(scrim);
  }

  function render(force) {
    var main = document.getElementById('view');
    if (!main) return;
    var v = view(current);
    if (!v) {
      main.innerHTML = '<div class="empty"><div class="empty__title">' + PC.escapeHtml(current) + '</div></div>';
      return;
    }
    if (!PC.store.project && current !== 'workspace' && current !== 'settings') {
      // No project open: send the user to the workspace rather than an empty studio
      current = 'workspace';
    }
    var token = ++renderToken;
    main.innerHTML = '';
    var wrapper = PC.ui.el('<div class="view" data-view="' + current + '"></div>');
    main.appendChild(wrapper);
    try {
      v.render(wrapper);
    } catch (err) {
      console.error('[PointCalc] view render failed:', current, err);
      wrapper.innerHTML = '<div class="panel"><div class="notice notice--danger">' +
        PC.icon('alert', { size: 18 }) + '<div><strong>' + PC.escapeHtml(PC.t('common.error')) + '</strong><br>' +
        PC.escapeHtml(err && err.message ? err.message : String(err)) + '</div></div></div>';
    }
    PC.icons.mount(wrapper);
    renderNav();
    if (token === renderToken) {
      document.title = PC.t('nav.' + current) + ' · ' + (PC.store.project ? PC.store.project.name : PC.t('app.name'));
    }
    var hash = '#/' + current;
    if (global.location.hash !== hash) {
      try { global.history.replaceState(null, '', hash); } catch (e) { /* file:// may block */ }
    }
  }

  function go(name, opts) {
    opts = opts || {};
    if (!routeByName(name)) name = 'workspace';
    var changed = name !== current;
    current = name;
    closeRail();
    if (!opts.keepScroll) {
      var main = document.getElementById('view');
      if (main) main.scrollTop = 0;
      global.scrollTo({ top: 0, behavior: PC.store.prefs.motion === 'reduced' ? 'auto' : 'smooth' });
    }
    PC.store.setPref('lastView', name);
    render(changed);
  }

  function currentName() { return current; }

  function fromHash() {
    var raw = (global.location.hash || '').replace(/^#\/?/, '');
    return raw && routeByName(raw) ? raw : null;
  }

  PC.router = {
    routes: ROUTES,
    register: function (name, viewObject) {
      PC.views = PC.views || {};
      PC.views[name] = viewObject;
    },
    go: go,
    render: render,
    renderNav: renderNav,
    current: currentName,
    toggleRail: toggleRail,
    closeRail: closeRail,
    fromHash: fromHash
  };
  PC.views = PC.views || {};
})(typeof window !== 'undefined' ? window : globalThis);
