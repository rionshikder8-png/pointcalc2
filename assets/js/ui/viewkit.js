/* ==========================================================================
   PointCalc 2.0 — view helpers shared by every screen
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;

  function head(opts) {
    return '<div class="page-head">' +
      '<div class="page-head__titles">' +
        (opts.eyebrow ? '<div class="eyebrow">' + PC.escapeHtml(opts.eyebrow) + '</div>' : '') +
        '<h1 class="page-title">' + PC.escapeHtml(opts.title) + '</h1>' +
        (opts.sub ? '<p class="page-sub">' + PC.escapeHtml(opts.sub) + '</p>' : '') +
      '</div>' +
      (opts.actions ? '<div class="page-actions">' + opts.actions + '</div>' : '') +
    '</div>';
  }

  function stat(opts) {
    return '<div class="stat' + (opts.accent ? ' stat--accent' : '') + '">' +
      '<div class="stat__label">' + (opts.icon ? PC.icon(opts.icon, { size: 14 }) : '') +
        PC.escapeHtml(opts.label) + '</div>' +
      '<div class="stat__value">' + PC.escapeHtml(String(opts.value)) + '</div>' +
      (opts.meta ? '<div class="stat__meta">' + PC.escapeHtml(opts.meta) + '</div>' : '') +
    '</div>';
  }

  function panel(opts) {
    return '<section class="panel' + (opts.flush ? ' panel--flush' : '') + (opts.tight ? ' panel--tight' : '') +
      '"' + (opts.id ? ' id="' + opts.id + '"' : '') + '>' +
      ((opts.title || opts.actions) ?
        '<div class="panel__head">' +
          '<div><div class="panel__title">' + (opts.icon ? PC.icon(opts.icon, { size: 18 }) : '') +
            PC.escapeHtml(opts.title || '') + '</div>' +
            (opts.sub ? '<div class="panel__sub">' + PC.escapeHtml(opts.sub) + '</div>' : '') +
          '</div>' +
          (opts.actions ? '<div class="row row--wrap">' + opts.actions + '</div>' : '') +
        '</div>' : '') +
      (opts.body || '') +
    '</section>';
  }

  function empty(opts) {
    return '<div class="empty">' +
      '<div class="empty__icon">' + PC.icon(opts.icon || 'spark', { size: 24 }) + '</div>' +
      '<div class="empty__title">' + PC.escapeHtml(opts.title) + '</div>' +
      (opts.text ? '<p class="empty__text">' + PC.escapeHtml(opts.text) + '</p>' : '') +
      (opts.action || '') +
    '</div>';
  }

  function on(root, selector, event, handler) {
    root.querySelectorAll(selector).forEach(function (node) {
      node.addEventListener(event, function (ev) { handler(ev, node); });
    });
  }

  /** Delegated listener: matches the closest ancestor with the attribute. */
  function delegate(root, eventName, selector, handler) {
    root.addEventListener(eventName, function (ev) {
      var target = ev.target.closest(selector);
      if (target && root.contains(target)) handler(ev, target);
    });
  }

  function pickFile(accept) {
    return new Promise(function (resolve) {
      var input = document.createElement('input');
      input.type = 'file';
      input.accept = accept || 'image/*';
      input.style.position = 'fixed';
      input.style.left = '-9999px';
      document.body.appendChild(input);
      var done = false;
      input.addEventListener('change', function () {
        done = true;
        var file = input.files && input.files[0];
        setTimeout(function () { if (input.parentNode) input.parentNode.removeChild(input); }, 0);
        resolve(file || null);
      });
      input.addEventListener('cancel', function () {
        if (done) return;
        setTimeout(function () { if (input.parentNode) input.parentNode.removeChild(input); }, 0);
        resolve(null);
      });
      input.click();
    });
  }

  function imageError(err) {
    var key = { type: 'toast.invalidFile', size: 'toast.fileTooLarge', tiny: 'toast.imageTiny', decode: 'toast.imageDecode' }[err] || 'toast.imageDecode';
    PC.ui.toast(PC.t(key), 'error');
  }

  function askImage(opts) {
    opts = opts || {};
    return pickFile('image/png,image/jpeg,image/webp,image/svg+xml').then(function (file) {
      if (!file) return null;
      return PC.readImageFile(file, opts).then(function (res) {
        if (!res.ok) { imageError(res.error); return null; }
        return res;
      });
    });
  }

  function teamLogo(team, size) {
    var px = size || 26;
    if (team && team.logo) {
      return '<img class="cell-team__logo" style="width:' + px + 'px;height:' + px + 'px" src="' +
        PC.escapeAttr(team.logo) + '" alt="">';
    }
    return '<span class="cell-team__logo cell-team__logo--ph" style="width:' + px + 'px;height:' + px + 'px">' +
      PC.escapeHtml(PC.teamInitials(team ? team.name : '?')) + '</span>';
  }

  function delta(change) {
    if (!change) return '<span class="delta delta--same">—</span>';
    if (change > 0) return '<span class="delta delta--up">' + PC.icon('arrow-up', { size: 12 }) + change + '</span>';
    return '<span class="delta delta--down">' + PC.icon('arrow-down', { size: 12 }) + Math.abs(change) + '</span>';
  }

  function num(n) {
    return PC.i18n.num(n);
  }

  /** Wire every [data-bind="path"] control to a callback with the new value. */
  function bindFields(root, onChange) {
    root.querySelectorAll('[data-bind]').forEach(function (input) {
      var handler = function () {
        var value = input.type === 'checkbox' ? input.checked : input.value;
        onChange(input.getAttribute('data-bind'), value, input);
      };
      input.addEventListener(input.tagName === 'SELECT' || input.type === 'checkbox' ? 'change' : 'input', handler);
      if (input.type === 'number' || input.type === 'range') input.addEventListener('change', handler);
    });
  }

  function clampNumberInput(input, min, max) {
    var value = Number(input.value);
    if (!isFinite(value)) value = min || 0;
    value = Math.min(max === undefined ? 9999 : max, Math.max(min || 0, value));
    input.value = value;
    return value;
  }

  function confirmDelete(opts) {
    return PC.ui.confirm({
      title: opts.title || PC.t('confirm.title'),
      text: opts.text,
      confirmLabel: opts.confirmLabel || PC.t('confirm.delete')
    });
  }

  function downloadJsonButton(label, obj, filename) {
    PC.exporters.downloadJson(obj, filename);
    PC.ui.toast(PC.t('toast.exported'), 'success');
  }

  PC.viewKit = {
    head: head,
    stat: stat,
    panel: panel,
    empty: empty,
    on: on,
    delegate: delegate,
    pickFile: pickFile,
    askImage: askImage,
    imageError: imageError,
    teamLogo: teamLogo,
    delta: delta,
    num: num,
    bindFields: bindFields,
    clampNumberInput: clampNumberInput,
    confirmDelete: confirmDelete,
    downloadJsonButton: downloadJsonButton
  };
})(typeof window !== 'undefined' ? window : globalThis);
