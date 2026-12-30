/* ==========================================================================
   PointCalc 2.0 — UI kit: toasts, modals, confirms, small DOM helpers
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;

  function el(html) {
    var tpl = document.createElement('template');
    tpl.innerHTML = String(html).trim();
    return tpl.content.firstElementChild;
  }

  function iconsIn(root) {
    if (root) PC.icons.mount(root);
    return root;
  }

  /* -------------------------------- toasts -------------------------------- */
  var toastRoot = null;
  var ICON_BY_TYPE = { success: 'check-circle', error: 'alert', warn: 'alert', info: 'info' };

  function toast(message, type, ms) {
    if (!toastRoot) toastRoot = document.getElementById('toastRoot');
    if (!toastRoot) return;
    type = type || 'info';
    var node = el(
      '<div class="toast" data-type="' + type + '" role="status">' +
        '<span class="toast__icon" data-icon="' + (ICON_BY_TYPE[type] || 'info') + '"></span>' +
        '<span class="toast__msg"></span>' +
      '</div>'
    );
    node.querySelector('.toast__msg').textContent = String(message);
    iconsIn(node);
    toastRoot.appendChild(node);
    while (toastRoot.children.length > 4) toastRoot.removeChild(toastRoot.firstElementChild);
    var timer = setTimeout(function () {
      node.classList.add('is-out');
      setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 240);
    }, ms || 3200);
    node.addEventListener('click', function () {
      clearTimeout(timer);
      if (node.parentNode) node.parentNode.removeChild(node);
    });
    return node;
  }

  /* -------------------------------- modals -------------------------------- */
  var stack = [];

  function modal(options) {
    options = options || {};
    var root = document.getElementById('modalRoot');
    var scrim = el('<div class="modal-scrim" role="presentation"></div>');
    var sizeClass = options.size === 'wide' ? ' modal--wide'
      : options.size === 'full' ? ' modal--full'
      : options.size === 'sheet' ? ' modal--sheet' : '';

    var titleHtml = options.title
      ? '<div class="modal__head">' +
          '<div class="grow">' +
            '<div class="modal__title"></div>' +
            (options.sub ? '<div class="modal__sub"></div>' : '') +
          '</div>' +
          '<button class="icon-btn modal__close" data-modal-close aria-label="Close">' + PC.icon('x', { size: 18 }) + '</button>' +
        '</div>'
      : '';

    var box = el(
      '<div class="modal' + sizeClass + '" role="dialog" aria-modal="true" aria-label="Dialog">' +
        titleHtml +
        '<div class="modal__body"></div>' +
        '<div class="modal__foot" hidden></div>' +
      '</div>'
    );
    if (options.title) {
      box.querySelector('.modal__title').textContent = options.title;
      if (options.sub) box.querySelector('.modal__sub').textContent = options.sub;
    }

    var bodyEl = box.querySelector('.modal__body');
    if (typeof options.body === 'string') bodyEl.innerHTML = options.body;
    else if (options.body) bodyEl.appendChild(options.body);

    var footEl = box.querySelector('.modal__foot');
    var actions = options.actions || [];
    if (actions.length) {
      footEl.hidden = false;
      if (options.footerNote) {
        var note = el('<div class="grow text-xs muted"></div>');
        note.textContent = options.footerNote;
        footEl.appendChild(note);
      }
      actions.forEach(function (action) {
        var btn = el('<button class="btn ' + (action.variant === 'primary' ? 'btn--primary'
          : action.variant === 'danger' ? 'btn--danger'
          : action.variant === 'ghost' ? 'btn--ghost' : '') + '"></button>');
        if (action.icon) btn.innerHTML = PC.icon(action.icon, { size: 16 });
        btn.appendChild(document.createTextNode(action.label));
        btn.addEventListener('click', function () {
          var result = action.onClick ? action.onClick(controller, box, btn) : undefined;
          if (result === false || (result && result.keepOpen)) return;
          if (action.closeOnClick === false) return;
          controller.close();
        });
        footEl.appendChild(btn);
      });
    } else {
      footEl.remove();
    }

    scrim.appendChild(box);
    root.appendChild(scrim);
    iconsIn(box);

    var previousFocus = document.activeElement;
    var dismissed = false;

    var controller = {
      el: box,
      body: bodyEl,
      close: function (result) {
        if (dismissed) return;
        dismissed = true;
        scrim.style.pointerEvents = 'none';
        box.style.transition = 'opacity 140ms ease, transform 140ms ease';
        box.style.opacity = '0';
        box.style.transform = 'translateY(8px) scale(.99)';
        scrim.style.opacity = '0';
        scrim.style.transition = 'opacity 140ms ease';
        setTimeout(function () {
          if (scrim.parentNode) scrim.parentNode.removeChild(scrim);
          var idx = stack.indexOf(controller);
          if (idx >= 0) stack.splice(idx, 1);
          if (previousFocus && previousFocus.focus) { try { previousFocus.focus(); } catch (e) {} }
          if (options.onClose) options.onClose(result);
        }, 150);
      },
      setTitle: function (text) {
        var t = box.querySelector('.modal__title');
        if (t) t.textContent = text;
      }
    };

    scrim.addEventListener('mousedown', function (event) {
      if (event.target === scrim && options.dismissible !== false) controller.close();
    });
    box.querySelectorAll('[data-modal-close]').forEach(function (btn) {
      btn.addEventListener('click', function () { controller.close(); });
    });
    scrim.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && options.dismissible !== false) {
        event.stopPropagation();
        controller.close();
      }
      if (event.key === 'Tab') {
        var focusables = box.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        var list = Array.prototype.filter.call(focusables, function (f) { return f.offsetParent !== null && !f.disabled; });
        if (!list.length) return;
        var first = list[0], last = list[list.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });

    stack.push(controller);
    setTimeout(function () {
      var focusTarget = box.querySelector('[data-autofocus]') ||
        box.querySelector('input:not([type="hidden"]), textarea, select') ||
        box.querySelector('.modal__foot .btn--primary') || box;
      if (focusTarget && focusTarget.focus) {
        try { focusTarget.focus({ preventScroll: true }); } catch (e) { focusTarget.focus(); }
      }
      if (options.onMount) options.onMount(box, controller);
    }, 20);

    return controller;
  }

  function closeAll() {
    stack.slice().forEach(function (m) { m.close(); });
  }

  function confirm(options) {
    options = typeof options === 'string' ? { text: options } : (options || {});
    return new Promise(function (resolve) {
      var settled = false;
      var m = modal({
        title: options.title || PC.t('confirm.title'),
        size: 'sheet',
        body: '<p class="text-sm" style="line-height:1.6;color:var(--text-2)">' +
          PC.escapeHtml(options.text || '') + '</p>',
        actions: [
          { label: options.cancelLabel || PC.t('confirm.cancel'), variant: 'ghost', onClick: function () { settled = true; resolve(false); } },
          {
            label: options.confirmLabel || PC.t('confirm.delete'),
            variant: options.danger === false ? 'primary' : 'danger',
            onClick: function () { settled = true; resolve(true); }
          }
        ],
        onClose: function () { if (!settled) resolve(false); }
      });
      return m;
    });
  }

  function prompt(options) {
    options = options || {};
    return new Promise(function (resolve) {
      var settled = false;
      var body = el(
        '<div class="stack">' +
          '<div class="field">' +
            '<label class="field__label"></label>' +
            '<input class="input" type="text" data-autofocus>' +
          '</div>' +
        '</div>'
      );
      body.querySelector('.field__label').textContent = options.label || PC.t('common.name');
      var input = body.querySelector('input');
      input.value = options.value || '';
      input.placeholder = options.placeholder || '';
      var m = modal({
        title: options.title || PC.t('common.rename'),
        size: 'sheet',
        body: body,
        actions: [
          { label: PC.t('common.cancel'), variant: 'ghost', onClick: function () { settled = true; resolve(null); } },
          {
            label: options.confirmLabel || PC.t('common.save'),
            variant: 'primary',
            onClick: function () {
              var v = input.value.trim();
              settled = true;
              resolve(v || null);
            }
          }
        ],
        onClose: function () { if (!settled) resolve(null); }
      });
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
          event.preventDefault();
          var btn = m.el.querySelector('.modal__foot .btn--primary');
          if (btn) btn.click();
        }
      });
    });
  }

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && stack.length) {
      // individual modals handle their own Escape; this is a fallback for the topmost
      var top = stack[stack.length - 1];
      if (top) top.close();
    }
  });

  /* ------------------------------ small helpers --------------------------- */
  function fieldHtml(opts) {
    var id = opts.id || PC.uid('f');
    var label = opts.label ? '<label class="field__label" for="' + id + '">' + PC.escapeHtml(opts.label) + '</label>' : '';
    var hint = opts.hint ? '<span class="field__hint">' + PC.escapeHtml(opts.hint) + '</span>' : '';
    var control;
    if (opts.type === 'textarea') {
      control = '<textarea class="textarea" id="' + id + '" data-path="' + (opts.path || '') + '"' +
        (opts.placeholder ? ' placeholder="' + PC.escapeAttr(opts.placeholder) + '"' : '') +
        (opts.maxlength ? ' maxlength="' + opts.maxlength + '"' : '') + '>' +
        PC.escapeHtml(opts.value || '') + '</textarea>';
    } else if (opts.type === 'select') {
      control = '<select class="select" id="' + id + '" data-path="' + (opts.path || '') + '">' +
        (opts.options || []).map(function (o) {
          return '<option value="' + PC.escapeAttr(o.value) + '"' +
            (String(o.value) === String(opts.value) ? ' selected' : '') + '>' + PC.escapeHtml(o.label) + '</option>';
        }).join('') + '</select>';
    } else {
      control = '<input class="input" id="' + id + '" type="' + (opts.type || 'text') + '" data-path="' + (opts.path || '') + '"' +
        (opts.value !== undefined && opts.value !== null ? ' value="' + PC.escapeAttr(opts.value) + '"' : '') +
        (opts.placeholder ? ' placeholder="' + PC.escapeAttr(opts.placeholder) + '"' : '') +
        (opts.min !== undefined ? ' min="' + opts.min + '"' : '') +
        (opts.max !== undefined ? ' max="' + opts.max + '"' : '') +
        (opts.step !== undefined ? ' step="' + opts.step + '"' : '') + '>';
    }
    return '<div class="field ' + (opts.className || '') + '">' + label + control + hint + '</div>';
  }

  function sectionTitle(title, sub, iconName) {
    return '<div class="panel__head">' +
      '<div><div class="panel__title">' + (iconName ? PC.icon(iconName, { size: 18 }) : '') +
      PC.escapeHtml(title) + '</div>' + (sub ? '<div class="panel__sub">' + PC.escapeHtml(sub) + '</div>' : '') +
      '</div></div>';
  }

  PC.ui = {
    el: el,
    iconsIn: iconsIn,
    toast: toast,
    modal: modal,
    confirm: confirm,
    prompt: prompt,
    closeAll: closeAll,
    fieldHtml: fieldHtml,
    sectionTitle: sectionTitle,
    hasOpenModal: function () { return stack.length > 0; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
