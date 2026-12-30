/* ==========================================================================
   View — Organization Profile (per-tournament branding)
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;
  var t = PC.t;
  var V = PC.viewKit;

  function field(label, path, value, opts) {
    opts = opts || {};
    return '<div class="field">' +
      '<label class="field__label">' + PC.escapeHtml(label) + '</label>' +
      '<input class="input" type="' + (opts.type || 'text') + '" data-bind="' + path + '" value="' +
        PC.escapeAttr(value || '') + '" placeholder="' + PC.escapeAttr(opts.placeholder || '') + '"' +
        (opts.maxlength ? ' maxlength="' + opts.maxlength + '"' : '') + '>' +
      (opts.hint ? '<span class="field__hint">' + PC.escapeHtml(opts.hint) + '</span>' : '') +
    '</div>';
  }

  function previewHtml(org) {
    return '<div class="panel panel--tight" style="background:linear-gradient(150deg,' + PC.escapeAttr(org.primary || '#2f7cff') + '33,' +
      PC.escapeAttr(org.secondary || '#8b5cf6') + '22),var(--glass-3)">' +
      '<div class="row" style="gap:12px">' +
        '<div class="project-card__avatar" style="width:52px;height:52px">' +
          (org.logo ? '<img src="' + PC.escapeAttr(org.logo) + '" alt="">' : PC.escapeHtml(PC.teamInitials(org.name || 'PC'))) +
        '</div>' +
        '<div class="grow" style="min-width:0">' +
          '<div class="truncate" style="font-weight:650">' + PC.escapeHtml(org.name || t('org.name')) + '</div>' +
          '<div class="text-xs muted truncate">' + PC.escapeHtml([org.organizer, org.producer].filter(Boolean).join(' · ') || t('org.credits')) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="row" style="gap:6px;margin-top:12px">' +
        '<span style="flex:1;height:6px;border-radius:99px;background:' + PC.escapeAttr(org.primary || '#2f7cff') + '"></span>' +
        '<span style="flex:1;height:6px;border-radius:99px;background:' + PC.escapeAttr(org.secondary || '#8b5cf6') + '"></span>' +
      '</div>' +
    '</div>';
  }

  function render(root) {
    var project = PC.store.project;
    if (!project) { PC.router.go('workspace'); return; }
    var org = project.org;

    root.innerHTML =
      V.head({
        eyebrow: t('nav.organization'),
        title: t('org.title'),
        sub: t('org.sub'),
        actions:
          '<button class="btn" data-action="goto-tables">' + PC.icon('table', { size: 16 }) + PC.escapeHtml(t('nav.tables')) + '</button>' +
          '<button class="btn" data-action="save-default">' + PC.icon('shield', { size: 16 }) + PC.escapeHtml(t('org.saveDefault')) + '</button>' +
          '<button class="btn btn--primary" data-action="save-now">' + PC.icon('save', { size: 16 }) + PC.escapeHtml(t('common.save')) + '</button>'
      }) +
      '<div class="grid grid--sidebar">' +
        '<div class="stack">' +
          V.panel({
            title: t('org.identity'), icon: 'building',
            body:
              '<div class="stack">' +
                '<div class="logo-drop" data-action="upload-logo">' +
                  '<div class="logo-drop__preview" id="logoPreview">' +
                    (org.logo ? '<img src="' + PC.escapeAttr(org.logo) + '" alt="">' : PC.icon('image', { size: 22 })) +
                  '</div>' +
                  '<div class="grow">' +
                    '<div class="logo-drop__text">' + PC.escapeHtml(org.logo ? t('org.replaceLogo') : t('org.uploadLogo')) + '</div>' +
                    '<div class="logo-drop__hint">' + PC.escapeHtml(t('org.logoHint')) + '</div>' +
                  '</div>' +
                  (org.logo ? '<button class="btn btn--xs btn--danger" data-action="remove-logo">' + PC.escapeHtml(t('common.remove')) + '</button>' : '') +
                '</div>' +
                '<div class="grid grid--2">' +
                  field(t('org.name'), 'org.name', org.name, { maxlength: 80 }) +
                  field(t('org.organizer'), 'org.organizer', org.organizer, { maxlength: 80 }) +
                  field(t('org.producer'), 'org.producer', org.producer, { maxlength: 80 }) +
                  field(t('org.tournamentName'), 'org.tournamentName', org.tournamentName, { maxlength: 100 }) +
                '</div>' +
                field(t('org.subtitle'), 'org.subtitle', org.subtitle, { maxlength: 120 }) +
              '</div>'
          }) +
          V.panel({
            title: t('org.branding'), icon: 'palette',
            body:
              '<div class="grid grid--2">' +
                '<div class="field"><label class="field__label">' + PC.escapeHtml(t('org.primary')) + '</label>' +
                  '<div class="row"><span class="color-swatch"><input type="color" data-bind="org.primary" value="' +
                    PC.escapeAttr(org.primary) + '"></span>' +
                    '<input class="input" data-bind="org.primary" value="' + PC.escapeAttr(org.primary) + '" maxlength="7"></div></div>' +
                '<div class="field"><label class="field__label">' + PC.escapeHtml(t('org.secondary')) + '</label>' +
                  '<div class="row"><span class="color-swatch"><input type="color" data-bind="org.secondary" value="' +
                    PC.escapeAttr(org.secondary) + '"></span>' +
                    '<input class="input" data-bind="org.secondary" value="' + PC.escapeAttr(org.secondary) + '" maxlength="7"></div></div>' +
              '</div>' +
              '<div class="notice notice--info" style="margin-top:var(--sp-4)">' + PC.icon('info', { size: 16 }) +
                '<div>' + PC.escapeHtml(t('org.appliedNote')) + '</div></div>'
          }) +
          V.panel({
            title: t('org.watermark'), icon: 'shield',
            body:
              '<div class="stack">' +
                field(t('org.watermarkText'), 'org.watermarkText', org.watermarkText, { maxlength: 40, hint: t('org.watermarkHint') }) +
                '<div class="logo-drop" data-action="upload-watermark">' +
                  '<div class="logo-drop__preview">' +
                    (org.watermarkImage ? '<img src="' + PC.escapeAttr(org.watermarkImage) + '" alt="">' : PC.icon('image', { size: 20 })) +
                  '</div>' +
                  '<div class="grow"><div class="logo-drop__text">' + PC.escapeHtml(t('org.watermarkImage')) + '</div></div>' +
                  (org.watermarkImage ? '<button class="btn btn--xs btn--danger" data-action="remove-watermark">' + PC.escapeHtml(t('common.remove')) + '</button>' : '') +
                '</div>' +
              '</div>'
          }) +
          V.panel({
            title: t('org.social'), icon: 'globe',
            body:
              '<div class="grid grid--2">' +
                field(t('org.facebook'), 'org.social.facebook', org.social.facebook, { placeholder: 'https://' }) +
                field(t('org.youtube'), 'org.social.youtube', org.social.youtube, { placeholder: 'https://' }) +
                field(t('org.instagram'), 'org.social.instagram', org.social.instagram, { placeholder: 'https://' }) +
                field(t('org.tiktok'), 'org.social.tiktok', org.social.tiktok, { placeholder: 'https://' }) +
                field(t('org.discord'), 'org.social.discord', org.social.discord, { placeholder: 'https://' }) +
                field(t('org.website'), 'org.social.website', org.social.website, { placeholder: 'https://' }) +
              '</div>'
          }) +
          V.panel({
            title: t('org.contact'), icon: 'mail',
            body:
              '<div class="grid grid--2">' +
                field(t('org.email'), 'org.contact.email', org.contact.email, { type: 'email' }) +
                field(t('org.phone'), 'org.contact.phone', org.contact.phone) +
              '</div>'
          }) +
        '</div>' +
        '<div class="stack">' +
          V.panel({ title: t('common.preview'), icon: 'eye', body: '<div id="orgPreview">' + previewHtml(org) + '</div>' }) +
          V.panel({
            title: t('workspace.storage'), icon: 'database',
            body: '<p class="text-sm muted" style="line-height:1.6">' + PC.escapeHtml(t('app.localNote')) + '</p>' +
              '<div class="row" style="margin-top:var(--sp-3)">' +
                '<button class="btn btn--sm btn--block" data-action="goto-teams">' + PC.icon('users', { size: 15 }) + PC.escapeHtml(t('nav.teams')) + '</button>' +
              '</div>'
          }) +
        '</div>' +
      '</div>';

    var previewTimer = null;
    function refreshPreview() {
      var box = root.querySelector('#orgPreview');
      if (box) box.innerHTML = previewHtml(PC.store.project.org);
      var logoBox = root.querySelector('#logoPreview');
      if (logoBox) {
        logoBox.innerHTML = PC.store.project.org.logo
          ? '<img src="' + PC.escapeAttr(PC.store.project.org.logo) + '" alt="">'
          : PC.icon('image', { size: 22 });
        PC.icons.mount(logoBox);
      }
    }

    V.bindFields(root, function (path, value) {
      if (path === 'org.primary' || path === 'org.secondary') {
        if (!/^#[0-9a-f]{6}$/i.test(String(value))) return;
      }
      PC.store.update(function (p) {
        PC.deepSet(p, path, path.indexOf('org.contact.') === 0 || path.indexOf('org.social.') === 0
          ? String(value).slice(0, 300)
          : String(value).slice(0, 200));
      }, { render: false, recompute: false });
      clearTimeout(previewTimer);
      previewTimer = setTimeout(refreshPreview, 160);
    });

    V.on(root, '[data-action="upload-logo"]', 'click', function (ev) {
      if (ev.target.closest('[data-action="remove-logo"]')) return;
      V.askImage({ maxDim: 1024 }).then(function (res) {
        if (!res) return;
        PC.store.update(function (p) { p.org.logo = res.dataUrl; });
        PC.router.render();
        PC.ui.toast(t('toast.updated'), 'success');
      });
    });

    V.on(root, '[data-action="remove-logo"]', 'click', function (ev) {
      ev.stopPropagation();
      PC.store.update(function (p) { p.org.logo = ''; });
      PC.router.render();
    });

    V.on(root, '[data-action="upload-watermark"]', 'click', function (ev) {
      if (ev.target.closest('[data-action="remove-watermark"]')) return;
      V.askImage({ maxDim: 900 }).then(function (res) {
        if (!res) return;
        PC.store.update(function (p) { p.org.watermarkImage = res.dataUrl; });
        PC.router.render();
      });
    });

    V.on(root, '[data-action="remove-watermark"]', 'click', function (ev) {
      ev.stopPropagation();
      PC.store.update(function (p) { p.org.watermarkImage = ''; });
      PC.router.render();
    });

    V.on(root, '[data-action="save-default"]', 'click', function () {
      PC.store.setPref('defaultOrg', PC.clone(PC.store.project.org));
      PC.ui.toast(t('org.defaultSaved'), 'success');
    });

    V.on(root, '[data-action="save-now"]', 'click', function () {
      PC.store.saveNow().then(function () { PC.ui.toast(t('toast.saved'), 'success'); });
    });
    V.on(root, '[data-action="goto-tables"]', 'click', function () { PC.router.go('tables'); });
    V.on(root, '[data-action="goto-teams"]', 'click', function () { PC.router.go('teams'); });
  }

  PC.router.register('organization', { render: render });
})(typeof window !== 'undefined' ? window : globalThis);
