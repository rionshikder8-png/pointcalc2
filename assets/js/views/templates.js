/* ==========================================================================
   View — Template Library + premium unlock (rewarded ad / access code)
   Verification happens on the server. Nothing unlocks from a click or timer.
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;
  var t = PC.t;
  var V = PC.viewKit;

  function apiBase() {
    var configured = (PC.store.prefs.serverBase) || 'server/api/';
    if (/^https?:/i.test(configured)) return configured;
    try { return new URL(configured, global.location.href).toString(); } catch (e) { return configured; }
  }

  function post(path, body, timeout) {
    if (global.location.protocol === 'file:') {
      return Promise.resolve({ ok: false, error: 'no-server' });
    }
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, timeout || 15000) : null;
    return fetch(apiBase() + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
      signal: controller ? controller.signal : undefined,
      credentials: 'same-origin',
      cache: 'no-store'
    }).then(function (response) {
      if (timer) clearTimeout(timer);
      return response.text().then(function (text) {
        var data = PC.safeParse(text, null);
        if (!data) return { ok: false, error: 'invalid-response' };
        if (!response.ok) return { ok: false, error: data.error || ('HTTP ' + response.status) };
        return data;
      });
    }).catch(function () {
      if (timer) clearTimeout(timer);
      return { ok: false, error: 'unreachable' };
    });
  }

  /* ------------------------------- rewards -------------------------------- */
  var rewards = {
    /** Ask the server to open a rewarded-ad session. */
    start: function (templateId) {
      return post('reward.php', { action: 'start', templateId: templateId }).then(function (res) {
        if (!res.ok) return { available: false, reason: res.error || 'not-configured' };
        if (!res.available) return { available: false, reason: res.reason || 'not-configured' };
        return {
          available: true,
          session: res.session,
          // provider URLs are opened in a new tab when the provider needs a web surface
          url: res.url || '',
          minSeconds: res.minSeconds || 0
        };
      });
    },
    /** Poll server-side verification for a session. */
    status: function (session) {
      return post('reward.php', { action: 'status', session: session }).then(function (res) {
        return {
          ok: !!res.ok,
          verified: !!res.verified,
          pending: !!res.pending,
          ttlHours: res.ttlHours || 24,
          error: res.error || ''
        };
      });
    }
  };

  function verifyCode(code) {
    return post('premium.php', { action: 'verify', code: code }).then(function (res) {
      if (!res.ok) return { ok: false, error: res.error || 'invalid' };
      if (!res.valid) return { ok: false, error: res.error || 'invalid' };
      return { ok: true, token: res.token, expiresAt: res.expiresAt || null };
    });
  }

  /* ------------------------------ unlock flow ----------------------------- */
  function unlockModal(template, onDone) {
    var body = PC.ui.el(
      '<div class="stack">' +
        '<div class="notice notice--info">' + PC.icon('lock', { size: 16 }) +
          '<div>' + PC.escapeHtml(t('templates.unlockText', { name: template.name })) + '</div></div>' +
        '<div class="panel panel--tight">' +
          '<div class="row row--between" style="align-items:flex-start">' +
            '<div class="grow">' +
              '<div style="font-weight:600;font-size:var(--fs-md)">' + PC.escapeHtml(t('templates.watchAd')) + '</div>' +
              '<div class="text-xs muted" style="margin-top:2px">' + PC.escapeHtml(t('templates.watchAdHint')) + '</div>' +
            '</div>' +
            '<button class="btn btn--sm btn--soft" data-role="ad">' + PC.icon('play', { size: 15 }) + PC.escapeHtml(t('common.open')) + '</button>' +
          '</div>' +
          '<div class="ai-status" data-role="ad-status" style="margin-top:10px" data-state="off">' +
            '<span class="ai-status__dot"></span><span data-role="ad-text">' + PC.escapeHtml(t('templates.providerNote')) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="panel panel--tight">' +
          '<div class="field">' +
            '<label class="field__label">' + PC.escapeHtml(t('templates.code')) + '</label>' +
            '<div class="input-group">' +
              '<input class="input" data-role="code" placeholder="' + PC.escapeAttr(t('templates.codePlaceholder')) + '" autocomplete="off">' +
              '<button class="btn btn--primary" data-role="verify">' + PC.escapeHtml(t('templates.verify')) + '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );

    var modal = PC.ui.modal({
      title: t('templates.unlockTitle'),
      sub: template.name,
      size: 'sheet',
      body: body,
      actions: [{ label: t('common.close'), variant: 'ghost' }]
    });

    var adBtn = body.querySelector('[data-role="ad"]');
    var adStatus = body.querySelector('[data-role="ad-status"]');
    var adText = body.querySelector('[data-role="ad-text"]');
    var codeInput = body.querySelector('[data-role="code"]');
    var verifyBtn = body.querySelector('[data-role="verify"]');

    function setAdState(state, text) {
      adStatus.setAttribute('data-state', state);
      adText.textContent = text;
    }

    adBtn.addEventListener('click', function () {
      adBtn.disabled = true;
      setAdState('off', t('templates.rewardPending'));
      rewards.start(template.id).then(function (res) {
        if (!res.available) {
          setAdState('off', t('templates.adUnavailableText'));
          adBtn.disabled = false;
          return;
        }
        if (res.url) {
          try { global.open(res.url, '_blank', 'noopener'); } catch (e) { /* popup blocked */ }
        }
        var attempts = 0;
        var poll = setInterval(function () {
          attempts++;
          rewards.status(res.session).then(function (status) {
            if (status.verified) {
              clearInterval(poll);
              PC.store.unlockTemplate(template.id, (status.ttlHours || 24) * 3600 * 1000);
              setAdState('on', t('templates.codeSuccess'));
              PC.ui.toast(t('toast.unlocked'), 'success');
              modal.close();
              if (onDone) onDone();
            } else if (!status.pending && !status.ok) {
              clearInterval(poll);
              setAdState('off', t('templates.rewardFailed'));
              adBtn.disabled = false;
            } else if (attempts > 45) {
              clearInterval(poll);
              setAdState('off', t('templates.rewardFailed'));
              adBtn.disabled = false;
            }
          });
        }, 2000);
      });
    });

    verifyBtn.addEventListener('click', function () {
      var code = codeInput.value.trim();
      if (!code) { codeInput.focus(); return; }
      verifyBtn.disabled = true;
      verifyBtn.textContent = t('templates.verifying');
      verifyCode(code).then(function (res) {
        verifyBtn.disabled = false;
        verifyBtn.textContent = t('templates.verify');
        if (!res.ok) {
          PC.ui.toast(t('templates.codeInvalid'), 'error');
          codeInput.setAttribute('aria-invalid', 'true');
          return;
        }
        PC.store.setEntitlement({ token: res.token, expiresAt: res.expiresAt, code: '' });
        PC.ui.toast(t('templates.codeSuccess'), 'success');
        modal.close();
        if (onDone) onDone();
      });
    });
  }

  PC.templatesUnlock = function (templateId, onDone) {
    var tpl = PC.tableRenderer.byId(templateId);
    unlockModal({ id: templateId, name: tpl.name }, onDone);
  };
  PC.rewards = rewards;

  /* --------------------------------- view --------------------------------- */
  var BANNER_TEMPLATES = [
    { id: 'announcement', preset: 'announcement', name: 'Arena Announcement', premium: false },
    { id: 'match', preset: 'match', name: 'Match Day', premium: false },
    { id: 'result', preset: 'result', name: 'Result Board', premium: false },
    { id: 'top3', preset: 'top3', name: 'Top Three Podium', premium: false },
    { id: 'mvp', preset: 'mvp', name: 'MVP Spotlight', premium: true },
    { id: 'booyah', preset: 'booyah', name: 'Booyah Burst', premium: true },
    { id: 'top5', preset: 'top5', name: 'Top Five Board', premium: true },
    { id: 'final', preset: 'final', name: 'Final Standings', premium: true },
    { id: 'champion', preset: 'champion', name: 'Champion Crown', premium: true }
  ];

  function bannerTemplateAccess(tpl) {
    return PC.store.templateAccess({ id: 'banner-' + tpl.id, premium: tpl.premium });
  }

  function render(root) {
    var project = PC.store.project;
    var filter = PC.store.state.ui && PC.store.state.ui.templateFilter || 'all';
    var result = project ? (PC.store.result || PC.scoring.computeProject(project)) : null;
    var unlocks = PC.store.getUnlocks();
    var entitlement = PC.store.getEntitlement();

    var tableTiles = PC.tableTemplates.filter(function (tpl) {
      if (filter === 'free') return !tpl.premium;
      if (filter === 'premium') return tpl.premium;
      if (filter === 'banner' || filter === 'sticker') return false;
      return true;
    }).map(function (tpl) {
      var access = PC.store.templateAccess(tpl);
      return '<div class="tpl-tile" data-table-tpl="' + tpl.id + '">' +
        '<div class="tpl-tile__preview" style="background:linear-gradient(150deg,' + tpl.theme.bg1 + ',' + tpl.theme.bg2 + ')">' +
          '<canvas data-preview-table="' + tpl.id + '" width="360" height="225"></canvas>' +
          (access.access === 'locked' ? '<div class="tpl-tile__lock"><span class="lock">' + PC.icon('lock', { size: 12 }) + '</span></div>' : '') +
        '</div>' +
        '<div class="tpl-tile__body">' +
          '<span class="tpl-tile__name">' + PC.escapeHtml(tpl.name) + '</span>' +
          (tpl.premium
            ? '<span class="chip ' + (access.access === 'premium' ? 'chip--gold' : access.access === 'temporary' ? 'chip--blue' : 'chip--amber') + '" style="height:20px;font-size:9px">' +
                PC.escapeHtml(access.access === 'premium' ? t('common.premium') : access.access === 'temporary' ? t('templates.temporary') : t('common.locked')) + '</span>'
            : '<span class="chip chip--green" style="height:20px;font-size:9px">' + PC.escapeHtml(t('common.free')) + '</span>') +
        '</div>' +
      '</div>';
    }).join('');

    var bannerTiles = BANNER_TEMPLATES.filter(function (tpl) {
      if (filter === 'free') return !tpl.premium;
      if (filter === 'premium') return tpl.premium;
      if (filter === 'table' || filter === 'sticker') return false;
      return true;
    }).map(function (tpl) {
      var access = bannerTemplateAccess(tpl);
      return '<div class="tpl-tile" data-banner-tpl="' + tpl.id + '">' +
        '<div class="tpl-tile__preview" style="background:linear-gradient(150deg,#0a0e18,#1a2136)">' +
          '<canvas data-preview-banner="' + tpl.preset + '" width="320" height="200"></canvas>' +
          (access.access === 'locked' ? '<div class="tpl-tile__lock"><span class="lock">' + PC.icon('lock', { size: 12 }) + '</span></div>' : '') +
        '</div>' +
        '<div class="tpl-tile__body">' +
          '<span class="tpl-tile__name">' + PC.escapeHtml(tpl.name) + '</span>' +
          (tpl.premium
            ? '<span class="chip ' + (access.access === 'premium' ? 'chip--gold' : access.access === 'temporary' ? 'chip--blue' : 'chip--amber') + '" style="height:20px;font-size:9px">' +
                PC.escapeHtml(access.access === 'premium' ? t('common.premium') : access.access === 'temporary' ? t('templates.temporary') : t('common.locked')) + '</span>'
            : '<span class="chip chip--green" style="height:20px;font-size:9px">' + PC.escapeHtml(t('common.free')) + '</span>') +
        '</div>' +
      '</div>';
    }).join('');

    var stickerTiles = (filter === 'table' || filter === 'banner' || filter === 'free') ? '' :
      '<div class="tpl-grid">' + PC.stickers.list.map(function (s) {
        return '<div class="tpl-tile" style="padding:12px">' +
          '<div style="display:grid;place-items:center;padding:8px">' + PC.stickers.svg(s.id, { size: 96 }) + '</div>' +
          '<div class="tpl-tile__body" style="justify-content:center">' +
            '<span class="tpl-tile__name" style="text-align:center">' + PC.escapeHtml(t(s.key)) + '</span>' +
          '</div>' +
        '</div>';
      }).join('') + '</div>';

    var accessHtml = '<div class="stack">' +
      '<div class="row row--between"><span class="text-sm">' + PC.escapeHtml(t('templates.accessFree')) + '</span>' +
        '<span class="chip chip--green">' + PC.escapeHtml(t('common.on')) + '</span></div>' +
      (entitlement
        ? '<div class="row row--between"><span class="text-sm">' + PC.escapeHtml(t('templates.accessPremium')) + '</span>' +
          '<span class="chip chip--gold">' + PC.escapeHtml(entitlement.expiresAt ? t('templates.expires', { when: PC.formatDateShort(entitlement.expiresAt, PC.i18n.getLang()) }) : t('templates.permanent')) + '</span></div>'
        : '<div class="row row--between"><span class="text-sm muted">' + PC.escapeHtml(t('templates.permanent')) + '</span>' +
          '<span class="chip">' + PC.escapeHtml(t('common.off')) + '</span></div>') +
      (Object.keys(unlocks).length
        ? '<div class="text-xs muted">' + Object.keys(unlocks).map(function (id) {
            var tpl = PC.tableRenderer.byId(id);
            return PC.escapeHtml(tpl.name) + ' · ' + PC.escapeHtml(PC.formatDateShort(new Date(unlocks[id]).toISOString(), PC.i18n.getLang()));
          }).join('<br>') + '</div>'
        : '') +
      '<button class="btn btn--sm btn--block" data-action="enter-code">' + PC.icon('key', { size: 14 }) + PC.escapeHtml(t('templates.code')) + '</button>' +
      '<p class="text-xs muted">' + PC.escapeHtml(t('templates.verifiedNote')) + '</p>' +
    '</div>';

    root.innerHTML =
      V.head({
        eyebrow: t('nav.templates'),
        title: t('templates.title'),
        sub: t('templates.sub'),
        actions:
          '<div class="segmented" role="group">' +
            [['all', t('common.all')], ['free', t('common.free')], ['premium', t('common.premium')],
             ['table', t('templates.tables')], ['banner', t('templates.banners')], ['sticker', t('templates.stickers')]].map(function (f) {
              return '<button class="segmented__item" data-filter="' + f[0] + '" aria-pressed="' + (filter === f[0]) + '">' + PC.escapeHtml(f[1]) + '</button>';
            }).join('') +
          '</div>'
      }) +
      '<div class="grid grid--sidebar">' +
        '<div class="stack">' +
          (tableTiles ? V.panel({ title: t('templates.tables'), icon: 'table', body: '<div class="tpl-grid">' + tableTiles + '</div>' }) : '') +
          (bannerTiles ? V.panel({ title: t('templates.banners'), icon: 'image', body: '<div class="tpl-grid">' + bannerTiles + '</div>' }) : '') +
          (stickerTiles ? V.panel({ title: t('templates.stickers'), icon: 'award', body: stickerTiles }) : '') +
        '</div>' +
        '<div class="stack">' +
          V.panel({ title: t('templates.access'), icon: 'shield', body: accessHtml }) +
          V.panel({
            title: t('common.example'), icon: 'info',
            body: '<p class="text-sm muted" style="line-height:1.6">' + PC.escapeHtml(t('templates.lockedNote')) + '</p>' +
              '<p class="text-xs muted" style="margin-top:8px">' + PC.escapeHtml(t('templates.providerNote')) + '</p>'
          }) +
        '</div>' +
      '</div>';

    /* -------------------------- preview thumbnails ------------------------ */
    if (project && result && result.rows.some(function (r) { return r.played > 0; })) {
      PC.canvasKit.fontsReady().then(function () {
        root.querySelectorAll('[data-preview-table]').forEach(function (canvas) {
          var tpl = PC.tableRenderer.byId(canvas.getAttribute('data-preview-table'));
          var ctx = canvas.getContext('2d');
          var scale = canvas.width / 1200;
          ctx.setTransform(scale, 0, 0, scale, 0, 0);
          var rows = result.rows.slice(0, 6).map(function (r) { return Object.assign({}, r); });
          PC.tableRenderer.render(ctx, {
            width: 1200, height: 750, rows: rows,
            columns: [
              { key: 'rank', visible: true, width: 54 },
              { key: 'team', visible: true },
              { key: 'kills', visible: true, width: 70 },
              { key: 'total', visible: true, width: 80 }
            ],
            design: { templateId: tpl.id, showLogos: false, showWatermark: false, uppercaseNames: true, title: '' },
            org: project.org, project: project,
            matchIds: project.matches.map(function (m) { return m.id; }),
            showBranding: false, footer: '', stamp: ''
          });
        });

        root.querySelectorAll('[data-preview-banner]').forEach(function (canvas) {
          var preset = canvas.getAttribute('data-preview-banner');
          var doc = PC.design.makeDoc(preset, { project: project, result: result, lang: PC.i18n.getLang() }, { w: 1080, h: 675 });
          var ctx = canvas.getContext('2d');
          var scale = canvas.width / doc.width;
          ctx.setTransform(scale, 0, 0, scale, 0, 0);
          PC.design.render(ctx, doc, {
            project: project, result: result, lang: PC.i18n.getLang(), __images: {}
          });
        });
      });
    } else {
      root.querySelectorAll('[data-preview-table], [data-preview-banner]').forEach(function (canvas) {
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = 'rgba(255,255,255,.06)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(255,255,255,.4)';
        ctx.font = '600 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('—', canvas.width / 2, canvas.height / 2);
      });
    }

    /* ------------------------------- handlers ----------------------------- */
    V.on(root, '[data-filter]', 'click', function (ev, node) {
      PC.store.state.ui = PC.store.state.ui || {};
      PC.store.state.ui.templateFilter = node.getAttribute('data-filter');
      PC.router.render();
    });

    V.on(root, '[data-table-tpl]', 'click', function (ev, node) {
      var id = node.getAttribute('data-table-tpl');
      var tpl = PC.tableRenderer.byId(id);
      var access = PC.store.templateAccess(tpl);
      if (access.access === 'locked') {
        unlockModal(tpl, function () { PC.router.render(); });
        return;
      }
      if (!project) { PC.ui.toast(t('toast.noTeams'), 'warn'); return; }
      PC.store.update(function (p) {
        p.design = p.design || PC.store.normalizeDesign({}, p.matches.length);
        p.design.templateId = id;
        p.design.accent = tpl.theme.accent;
        p.design.accent2 = tpl.theme.accent2;
      });
      PC.ui.toast(t('templates.applied'), 'success');
      PC.router.go('tables');
    });

    V.on(root, '[data-banner-tpl]', 'click', function (ev, node) {
      var id = node.getAttribute('data-banner-tpl');
      var tpl = BANNER_TEMPLATES.filter(function (x) { return x.id === id; })[0];
      if (!tpl) return;
      var access = bannerTemplateAccess(tpl);
      if (access.access === 'locked') {
        unlockModal({ id: 'banner-' + tpl.id, name: tpl.name }, function () { PC.router.render(); });
        return;
      }
      if (!project) { PC.ui.toast(t('toast.noTeams'), 'warn'); return; }
      PC.store.update(function (p) { p.meta.pendingPreset = tpl.preset; }, { render: false });
      PC.router.go('graphics');
    });

    V.on(root, '[data-action="enter-code"]', 'click', function () {
      unlockModal({ id: 'premium-access', name: t('templates.permanent') }, function () { PC.router.render(); });
    });
  }

  PC.router.register('templates', { render: render });
  PC.views.bannerTemplates = BANNER_TEMPLATES;
})(typeof window !== 'undefined' ? window : globalThis);
