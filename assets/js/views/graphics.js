/* ==========================================================================
   View — Graphics Studio (layered canvas editor)
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;
  var t = PC.t;
  var V = PC.viewKit;

  var HISTORY_LIMIT = 40;

  function emptyDoc(category) {
    var doc = PC.design.makeDoc(category || 'custom', { project: PC.store.project, result: PC.store.result, lang: PC.i18n.getLang() });
    return doc;
  }

  function getDoc(project) {
    if (!project.meta.graphicsDoc) {
      project.meta.graphicsDoc = emptyDoc('champion');
    }
    return project.meta.graphicsDoc;
  }

  function elIcon(type) {
    return { text: 'type', image: 'image', shape: 'square', sticker: 'award', table: 'list' }[type] || 'spark';
  }

  function render(root) {
    var project = PC.store.project;
    if (!project) { PC.router.go('workspace'); return; }
    var result = PC.store.result || PC.scoring.computeProject(project);
    var doc = getDoc(project);

    // a preset requested from the template library
    if (project.meta.pendingPreset) {
      doc = emptyDoc(project.meta.pendingPreset);
      project.meta.pendingPreset = null;
      project.meta.graphicsDoc = doc;
    }
    if (project.meta.pendingSticker) {
      var stickerId = project.meta.pendingSticker;
      project.meta.pendingSticker = null;
      doc.elements.push(PC.design.stickerEl(t('mvp.awardFor'), stickerId, {
        x: doc.width * 0.35, y: doc.height * 0.4, w: doc.width * 0.3, h: doc.width * 0.3
      }));
    }

    var selectedId = project.meta.graphicsSelected || null;
    var selected = doc.elements.filter(function (el) { return el.id === selectedId; })[0] || null;
    if (!selected) project.meta.graphicsSelected = null;

    var categories = PC.design.CATEGORIES.map(function (cat) {
      return '<button class="btn btn--xs" data-preset="' + cat + '" style="justify-content:flex-start">' +
        PC.icon('spark', { size: 13 }) + PC.escapeHtml(t('graphics.preset.' + cat)) + '</button>';
    }).join('');

    var layerItems = doc.elements.slice().reverse().map(function (el) {
      return '<div class="layer-item" data-layer="' + PC.escapeAttr(el.id) + '" aria-selected="' + (el.id === selectedId) + '">' +
        '<span class="layer-item__icon">' + PC.icon(elIcon(el.type), { size: 14 }) + '</span>' +
        '<span class="layer-item__name">' + PC.escapeHtml(el.name || el.type) + '</span>' +
        '<span class="layer-item__actions">' +
          '<button class="icon-btn" data-action="layer-visible" data-id="' + PC.escapeAttr(el.id) + '" title="' + PC.escapeAttr(t('graphics.hide')) + '">' +
            PC.icon(el.visible === false ? 'eye-off' : 'eye', { size: 13 }) + '</button>' +
          '<button class="icon-btn" data-action="layer-lock" data-id="' + PC.escapeAttr(el.id) + '" title="' + PC.escapeAttr(t('graphics.lock')) + '">' +
            PC.icon(el.locked ? 'lock' : 'unlock', { size: 13 }) + '</button>' +
        '</span>' +
      '</div>';
    }).join('');

    var propsHtml = selected ? propertiesHtml(selected) : '<div class="empty" style="padding:var(--sp-5)">' +
      '<div class="empty__icon">' + PC.icon('move', { size: 22 }) + '</div>' +
      '<div class="empty__title" style="font-size:var(--fs-md)">' + PC.escapeHtml(t('graphics.noSelection')) + '</div>' +
      '<p class="empty__text">' + PC.escapeHtml(t('graphics.selectHint')) + '</p></div>';

    var savedList = (project.designs || []).length
      ? project.designs.map(function (d) {
          return '<div class="row row--between" style="padding:6px 0;border-bottom:1px solid var(--glass-border)">' +
            '<span class="text-sm truncate">' + PC.escapeHtml(d.name) + '</span>' +
            '<span class="row" style="gap:2px">' +
              '<button class="icon-btn" data-action="load-design" data-id="' + PC.escapeAttr(d.id) + '" title="' + PC.escapeAttr(t('graphics.loadDesign')) + '">' + PC.icon('folder', { size: 14 }) + '</button>' +
              '<button class="icon-btn" data-action="delete-design" data-id="' + PC.escapeAttr(d.id) + '">' + PC.icon('trash', { size: 14 }) + '</button>' +
            '</span>' +
          '</div>';
        }).join('')
      : '<p class="text-xs muted">' + PC.escapeHtml(t('graphics.noDesigns')) + '</p>';

    root.innerHTML =
      V.head({
        eyebrow: t('nav.graphics'),
        title: t('graphics.title'),
        sub: t('graphics.sub'),
        actions:
          '<button class="btn" data-action="save-design">' + PC.icon('save', { size: 16 }) + PC.escapeHtml(t('graphics.saveDesign')) + '</button>' +
          '<button class="btn" data-action="export-jpg">' + PC.icon('image', { size: 16 }) + 'JPG</button>' +
          '<button class="btn" data-action="export-pdf">' + PC.icon('file-text', { size: 16 }) + 'PDF</button>' +
          '<button class="btn btn--primary" data-action="export-png">' + PC.icon('download', { size: 16 }) + 'PNG</button>'
      }) +
      '<div class="gfx-layout">' +
        '<div class="gfx-panel gfx-panel--left">' +
          '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.category')) + '</label>' +
            '<div class="stack" style="gap:4px">' + categories + '</div></div>' +
          '<hr class="divider">' +
          '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.addText')) + '</label>' +
            '<div class="grid grid--2" style="gap:6px">' +
              '<button class="btn btn--xs" data-action="add-text">' + PC.icon('type', { size: 13 }) + PC.escapeHtml(t('graphics.addText')) + '</button>' +
              '<button class="btn btn--xs" data-action="add-image">' + PC.icon('image', { size: 13 }) + PC.escapeHtml(t('graphics.addImage')) + '</button>' +
              '<button class="btn btn--xs" data-action="add-shape">' + PC.icon('square', { size: 13 }) + PC.escapeHtml(t('graphics.addShape')) + '</button>' +
              '<button class="btn btn--xs" data-action="add-sticker">' + PC.icon('award', { size: 13 }) + PC.escapeHtml(t('graphics.addSticker')) + '</button>' +
              '<button class="btn btn--xs" style="grid-column:1/-1" data-action="add-table">' + PC.icon('list', { size: 13 }) + PC.escapeHtml(t('graphics.addTable')) + '</button>' +
            '</div>' +
          '</div>' +
          '<hr class="divider">' +
          '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.background')) + '</label>' +
            '<div class="row" style="gap:6px">' +
              '<span class="color-swatch"><input type="color" data-bg="color1" value="' + PC.escapeAttr(doc.background.color1 || '#070a13') + '"></span>' +
              '<span class="color-swatch"><input type="color" data-bg="color2" value="' + PC.escapeAttr(doc.background.color2 || '#151b30') + '"></span>' +
              '<span class="color-swatch"><input type="color" data-bg="accent" value="' + PC.escapeAttr(doc.background.accent || '#2f7cff') + '"></span>' +
              '<span class="color-swatch"><input type="color" data-bg="accent2" value="' + PC.escapeAttr(doc.background.accent2 || '#8b5cf6') + '"></span>' +
            '</div>' +
            '<div class="row" style="gap:6px;margin-top:6px">' +
              '<button class="btn btn--xs" data-action="upload-bg">' + PC.icon('upload', { size: 13 }) + PC.escapeHtml(t('graphics.uploadBg')) + '</button>' +
              '<button class="btn btn--xs" data-action="reset-bg">' + PC.icon('refresh', { size: 13 }) + PC.escapeHtml(t('graphics.removeBg')) + '</button>' +
            '</div>' +
            '<label class="switch" style="margin-top:8px"><input type="checkbox" data-bg-toggle="grid"' + (doc.background.grid ? ' checked' : '') + '>' +
              '<span class="switch__track"></span><span class="text-xs">' + PC.escapeHtml(t('tables.grid') || 'Grid') + '</span></label>' +
            '<label class="switch"><input type="checkbox" data-bg-toggle="diagonal"' + (doc.background.diagonal ? ' checked' : '') + '>' +
              '<span class="switch__track"></span><span class="text-xs">' + PC.escapeHtml(t('graphics.gradient')) + '</span></label>' +
            '<label class="switch"><input type="checkbox" data-doc-toggle="transparent"' + (doc.transparent ? ' checked' : '') + '>' +
              '<span class="switch__track"></span><span class="text-xs">' + PC.escapeHtml(t('graphics.transparent')) + '</span></label>' +
          '</div>' +
          '<hr class="divider">' +
          '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.savedDesigns')) + '</label>' +
            '<div>' + savedList + '</div></div>' +
        '</div>' +

        '<div class="gfx-stage" id="gfxStage">' +
          '<div style="position:relative;display:inline-block;max-width:100%">' +
            '<canvas id="gfxCanvas" width="' + doc.width + '" height="' + doc.height + '"></canvas>' +
            '<canvas id="gfxOverlay" width="' + doc.width + '" height="' + doc.height + '" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas>' +
          '</div>' +
        '</div>' +

        '<div class="gfx-panel gfx-panel--right">' +
          '<div class="gfx-toolbar">' +
            '<button class="icon-btn" data-action="undo" title="' + PC.escapeAttr(t('graphics.undo')) + '">' + PC.icon('undo', { size: 16 }) + '</button>' +
            '<button class="icon-btn" data-action="redo" title="' + PC.escapeAttr(t('graphics.redo')) + '">' + PC.icon('redo', { size: 16 }) + '</button>' +
            '<span class="gfx-toolbar__sep"></span>' +
            '<button class="icon-btn" data-action="dup-layer" title="' + PC.escapeAttr(t('graphics.duplicate')) + '">' + PC.icon('copy', { size: 16 }) + '</button>' +
            '<button class="icon-btn" data-action="forward" title="' + PC.escapeAttr(t('graphics.forward')) + '">' + PC.icon('arrow-up', { size: 16 }) + '</button>' +
            '<button class="icon-btn" data-action="backward" title="' + PC.escapeAttr(t('graphics.backward')) + '">' + PC.icon('arrow-down', { size: 16 }) + '</button>' +
            '<button class="icon-btn" data-action="del-layer" title="' + PC.escapeAttr(t('graphics.delete')) + '">' + PC.icon('trash', { size: 16 }) + '</button>' +
          '</div>' +
          '<div class="field" style="margin-top:10px"><label class="field__label">' + PC.escapeHtml(t('graphics.layers')) + '</label>' +
            '<div class="stack" style="gap:2px;max-height:200px;overflow:auto">' + (layerItems || '<p class="text-xs muted">—</p>') + '</div></div>' +
          '<hr class="divider">' +
          '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.properties')) + '</label>' +
            '<div id="propBox">' + propsHtml + '</div></div>' +
        '</div>' +
      '</div>';

    /* -------------------------------- canvas ------------------------------ */
    var canvas = root.querySelector('#gfxCanvas');
    var overlay = root.querySelector('#gfxOverlay');
    var ctx = canvas.getContext('2d');
    var octx = overlay.getContext('2d');
    var ctxData = { project: project, result: result, lang: PC.i18n.getLang(), __images: {}, transparent: !!doc.transparent };
    var history = [];
    var future = [];
    var rafPending = false;

    function snapshot() {
      history.push(JSON.stringify(doc));
      if (history.length > HISTORY_LIMIT) history.shift();
      future.length = 0;
    }

    function draw() {
      if (rafPending) return;
      rafPending = true;
      PC.nextFrame(function () {
        rafPending = false;
        PC.canvasKit.fontsReady().then(function () {
          return PC.design.render(ctx, doc, ctxData);
        }).then(function () {
          drawOverlay();
        }).catch(function (err) { console.error('[PointCalc] design draw failed', err); });
      });
    }

    function drawOverlay() {
      octx.setTransform(1, 0, 0, 1, 0, 0);
      octx.clearRect(0, 0, overlay.width, overlay.height);
      var sel = doc.elements.filter(function (el) { return el.id === project.meta.graphicsSelected; })[0];
      if (!sel) return;
      var pad = Math.max(4, doc.width * 0.004);
      octx.save();
      octx.strokeStyle = '#5aa2ff';
      octx.lineWidth = Math.max(2, doc.width * 0.0022);
      octx.setLineDash([doc.width * 0.008, doc.width * 0.005]);
      octx.strokeRect(sel.x - pad, sel.y - pad, sel.w + pad * 2, sel.h + pad * 2);
      octx.setLineDash([]);

      var hs = Math.max(10, doc.width * 0.014);
      octx.fillStyle = '#ffffff';
      octx.strokeStyle = '#2f7cff';
      octx.lineWidth = Math.max(2, doc.width * 0.0022);
      function handle(hx, hy) {
        octx.beginPath();
        octx.rect(hx - hs / 2, hy - hs / 2, hs, hs);
        octx.fill();
        octx.stroke();
      }
      handle(sel.x + sel.w, sel.y + sel.h);
      handle(sel.x, sel.y + sel.h);
      handle(sel.x + sel.w, sel.y);
      // rotate handle
      octx.beginPath();
      octx.moveTo(sel.x + sel.w / 2, sel.y - pad);
      octx.lineTo(sel.x + sel.w / 2, sel.y - hs * 2.4);
      octx.stroke();
      octx.beginPath();
      octx.arc(sel.x + sel.w / 2, sel.y - hs * 2.8, hs * 0.5, 0, Math.PI * 2);
      octx.fill();
      octx.stroke();
      octx.restore();
    }

    function toDoc(ev) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: (ev.clientX - rect.left) * (doc.width / rect.width),
        y: (ev.clientY - rect.top) * (doc.height / rect.height)
      };
    }

    function hitTest(point) {
      for (var i = doc.elements.length - 1; i >= 0; i--) {
        var el = doc.elements[i];
        if (el.visible === false) continue;
        if (point.x >= el.x && point.x <= el.x + el.w && point.y >= el.y && point.y <= el.y + el.h) return el;
      }
      return null;
    }

    var drag = null;

    canvas.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0) return;
      var point = toDoc(ev);
      var sel = doc.elements.filter(function (el) { return el.id === project.meta.graphicsSelected; })[0];
      var hs = Math.max(16, doc.width * 0.02);

      if (sel && !sel.locked) {
        // rotate handle
        if (Math.abs(point.x - (sel.x + sel.w / 2)) < hs && Math.abs(point.y - (sel.y - hs * 2.8)) < hs * 1.6) {
          drag = { mode: 'rotate', el: sel, center: { x: sel.x + sel.w / 2, y: sel.y + sel.h / 2 }, startAngle: Math.atan2(point.y - (sel.y + sel.h / 2), point.x - (sel.x + sel.w / 2)), startRotation: sel.rotation || 0 };
          snapshot();
          canvas.classList.add('is-dragging');
          canvas.setPointerCapture(ev.pointerId);
          return;
        }
        if (Math.abs(point.x - (sel.x + sel.w)) < hs && Math.abs(point.y - (sel.y + sel.h)) < hs) {
          drag = { mode: 'resize', el: sel, start: point, w0: sel.w, h0: sel.h };
          snapshot();
          canvas.classList.add('is-dragging');
          canvas.setPointerCapture(ev.pointerId);
          return;
        }
      }

      var hit = hitTest(point);
      project.meta.graphicsSelected = hit ? hit.id : null;
      PC.store.update(function () {}, { render: false, recompute: false });
      if (hit && !hit.locked) {
        drag = { mode: 'move', el: hit, start: point, x0: hit.x, y0: hit.y };
        snapshot();
        canvas.classList.add('is-dragging');
        canvas.setPointerCapture(ev.pointerId);
      }
      drawOverlay();
      refreshProps();
    });

    canvas.addEventListener('pointermove', function (ev) {
      if (!drag) return;
      var point = toDoc(ev);
      if (drag.mode === 'move') {
        drag.el.x = drag.x0 + (point.x - drag.start.x);
        drag.el.y = drag.y0 + (point.y - drag.start.y);
      } else if (drag.mode === 'resize') {
        drag.el.w = Math.max(20, drag.w0 + (point.x - drag.start.x));
        drag.el.h = Math.max(20, drag.h0 + (point.y - drag.start.y));
      } else if (drag.mode === 'rotate') {
        var angle = Math.atan2(point.y - drag.center.y, point.x - drag.center.x);
        drag.el.rotation = Math.round((drag.startRotation + (angle - drag.startAngle) * 180 / Math.PI) * 10) / 10;
      }
      draw();
      drawOverlay();
      updateGeometryFields();
    });

    function endDrag(ev) {
      if (!drag) return;
      drag = null;
      canvas.classList.remove('is-dragging');
      try { canvas.releasePointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      PC.store.update(function () {}, { render: false, recompute: false });
      drawOverlay();
      refreshProps();
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    function updateGeometryFields() {
      var sel = doc.elements.filter(function (el) { return el.id === project.meta.graphicsSelected; })[0];
      if (!sel) return;
      ['x', 'y', 'w', 'h', 'rotation', 'opacity'].forEach(function (key) {
        var input = root.querySelector('[data-geom="' + key + '"]');
        if (input && document.activeElement !== input) {
          input.value = key === 'opacity' ? Math.round((sel.opacity === undefined ? 1 : sel.opacity) * 100) : Math.round(sel[key] || 0);
        }
      });
    }

    /* ------------------------------- properties --------------------------- */
    function propertiesHtml(el) {
      var common =
        '<div class="field"><label class="field__label">' + PC.escapeHtml(t('common.name')) + '</label>' +
          '<input class="input input--sm" data-prop="name" value="' + PC.escapeAttr(el.name || '') + '" maxlength="40"></div>' +
        '<div class="prop-grid">' +
          ['x', 'y', 'w', 'h'].map(function (key) {
            return '<div class="field"><label class="field__label">' + key.toUpperCase() + '</label>' +
              '<input class="input input--sm input--num" type="number" data-geom="' + key + '" value="' + Math.round(el[key] || 0) + '"></div>';
          }).join('') +
        '</div>' +
        '<div class="prop-grid">' +
          '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.rotation')) + '</label>' +
            '<input class="input input--sm input--num" type="number" data-geom="rotation" value="' + Math.round(el.rotation || 0) + '"></div>' +
          '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.opacity')) + ' %</label>' +
            '<input class="input input--sm input--num" type="number" min="0" max="100" data-geom="opacity" value="' +
              Math.round((el.opacity === undefined ? 1 : el.opacity) * 100) + '"></div>' +
        '</div>';

      var specific = '';
      if (el.type === 'text') {
        specific =
          '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.textContent')) + '</label>' +
            '<textarea class="textarea" rows="3" data-prop="text" style="min-height:70px">' + PC.escapeHtml(el.props.text || '') + '</textarea>' +
            (el.props.binding ? '<span class="field__hint">' + PC.escapeHtml(t('graphics.boundNote')) + ' · ' + PC.escapeHtml(el.props.binding) + '</span>' : '') +
          '</div>' +
          '<div class="prop-grid">' +
            '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.font')) + '</label>' +
              '<select class="select input--sm" data-prop="font">' +
                [['heading', 'Heading'], ['body', 'Body'], ['mono', 'Mono']].map(function (f) {
                  return '<option value="' + f[0] + '"' + (el.props.font === f[0] ? ' selected' : '') + '>' + f[1] + '</option>';
                }).join('') + '</select></div>' +
            '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.fontSize')) + '</label>' +
              '<input class="input input--sm input--num" type="number" min="8" max="400" data-prop="size" value="' + (el.props.size || 48) + '"></div>' +
          '</div>' +
          '<div class="prop-grid">' +
            '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.color')) + '</label>' +
              '<div class="row"><span class="color-swatch"><input type="color" data-prop="color" value="' + PC.escapeAttr(el.props.color || '#ffffff') + '"></span>' +
              '<input class="input input--sm" data-prop="color" value="' + PC.escapeAttr(el.props.color || '#ffffff') + '" maxlength="20"></div></div>' +
            '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.align')) + '</label>' +
              '<select class="select input--sm" data-prop="align">' +
                [['left', t('graphics.align') + ' ←'], ['center', '↔'], ['right', '→']].map(function (a) {
                  return '<option value="' + a[0] + '"' + (el.props.align === a[0] ? ' selected' : '') + '>' + a[1] + '</option>';
                }).join('') + '</select></div>' +
          '</div>' +
          '<div class="prop-grid">' +
            '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.letterSpacing')) + '</label>' +
              '<input class="input input--sm input--num" type="number" min="-5" max="30" data-prop="letterSpacing" value="' + (el.props.letterSpacing || 0) + '"></div>' +
            '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.fontSize')) + ' ×</label>' +
              '<input class="input input--sm input--num" type="number" min="0.8" max="2" step="0.05" data-prop="lineHeight" value="' + (el.props.lineHeight || 1.15) + '"></div>' +
          '</div>' +
          '<div class="row row--wrap" style="gap:6px">' +
            '<label class="switch"><input type="checkbox" data-prop="uppercase"' + (el.props.uppercase ? ' checked' : '') + '><span class="switch__track"></span><span class="text-xs">' + PC.escapeHtml(t('graphics.uppercase')) + '</span></label>' +
            '<label class="switch"><input type="checkbox" data-prop="shadow"' + (el.props.shadow ? ' checked' : '') + '><span class="switch__track"></span><span class="text-xs">Shadow</span></label>' +
            '<label class="switch"><input type="checkbox" data-prop="italic"' + (el.props.italic ? ' checked' : '') + '><span class="switch__track"></span><span class="text-xs">' + PC.escapeHtml(t('graphics.italic')) + '</span></label>' +
          '</div>';
      } else if (el.type === 'image') {
        specific =
          '<button class="btn btn--sm btn--block" data-action="replace-image">' + PC.icon('upload', { size: 14 }) + PC.escapeHtml(t('graphics.uploadImage')) + '</button>' +
          '<div class="prop-grid">' +
            '<div class="field"><label class="field__label">Fit</label>' +
              '<select class="select input--sm" data-prop="fit">' +
                [['contain', 'Contain'], ['cover', 'Cover']].map(function (f) {
                  return '<option value="' + f[0] + '"' + (el.props.fit === f[0] ? ' selected' : '') + '>' + f[1] + '</option>';
                }).join('') + '</select></div>' +
            '<div class="field"><label class="field__label">Radius</label>' +
              '<input class="input input--sm input--num" type="number" min="0" max="200" data-prop="radius" value="' + (el.props.radius || 0) + '"></div>' +
          '</div>';
      } else if (el.type === 'shape') {
        specific =
          '<div class="prop-grid">' +
            '<div class="field"><label class="field__label">Shape</label>' +
              '<select class="select input--sm" data-prop="shape">' +
                [['rect', t('graphics.shapeRect')], ['circle', t('graphics.shapeCircle')], ['line', t('graphics.shapeLine')]].map(function (s) {
                  return '<option value="' + s[0] + '"' + (el.props.shape === s[0] ? ' selected' : '') + '>' + s[1] + '</option>';
                }).join('') + '</select></div>' +
            '<div class="field"><label class="field__label">Radius</label>' +
              '<input class="input input--sm input--num" type="number" min="0" max="200" data-prop="radius" value="' + (el.props.radius || 0) + '"></div>' +
          '</div>' +
          '<div class="prop-grid">' +
            '<div class="field"><label class="field__label">Fill</label>' +
              '<input class="input input--sm" data-prop="fill" value="' + PC.escapeAttr(el.props.fill || '') + '"></div>' +
            '<div class="field"><label class="field__label">Stroke</label>' +
              '<input class="input input--sm" data-prop="stroke" value="' + PC.escapeAttr(el.props.stroke || '') + '"></div>' +
          '</div>' +
          '<div class="field"><label class="field__label">Stroke width</label>' +
            '<input class="input input--sm input--num" type="number" min="0" max="40" data-prop="strokeWidth" value="' + (el.props.strokeWidth || 0) + '"></div>';
      } else if (el.type === 'sticker') {
        specific =
          '<div class="field"><label class="field__label">Sticker</label>' +
            '<select class="select input--sm" data-prop="stickerId">' +
              PC.stickers.list.map(function (s) {
                return '<option value="' + s.id + '"' + (el.props.stickerId === s.id ? ' selected' : '') + '>' + PC.escapeHtml(t(s.key)) + '</option>';
              }).join('') + '</select></div>' +
          '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.textContent')) + '</label>' +
            '<input class="input input--sm" data-prop="label" value="' + PC.escapeAttr(el.props.label || '') + '" placeholder="' + PC.escapeAttr(t('common.auto')) + '"></div>' +
          '<div class="field"><label class="field__label">' + PC.escapeHtml(t('graphics.color')) + '</label>' +
            '<div class="row"><span class="color-swatch"><input type="color" data-prop="color" value="' +
              PC.escapeAttr(el.props.color || '#f5b544') + '"></span>' +
              '<button class="btn btn--xs btn--ghost" data-action="clear-sticker-color">' + PC.escapeHtml(t('common.reset')) + '</button></div></div>';
      } else if (el.type === 'table') {
        specific =
          '<div class="prop-grid">' +
            '<div class="field"><label class="field__label">' + PC.escapeHtml(t('tables.rows')) + '</label>' +
              '<input class="input input--sm input--num" type="number" min="1" max="20" data-prop="rows" value="' + (el.props.rows || 5) + '"></div>' +
            '<div class="field"><label class="field__label">' + PC.escapeHtml(t('tables.accent')) + '</label>' +
              '<div class="row"><span class="color-swatch"><input type="color" data-prop="accent" value="' +
                PC.escapeAttr(el.props.accent || '#2f7cff') + '"></span></div></div>' +
          '</div>' +
          '<div class="row row--wrap" style="gap:6px">' +
            '<label class="switch"><input type="checkbox" data-prop="showKills"' + (el.props.showKills ? ' checked' : '') + '><span class="switch__track"></span><span class="text-xs">' + PC.escapeHtml(t('common.kills')) + '</span></label>' +
            '<label class="switch"><input type="checkbox" data-prop="showPoints"' + (el.props.showPoints ? ' checked' : '') + '><span class="switch__track"></span><span class="text-xs">' + PC.escapeHtml(t('common.points')) + '</span></label>' +
          '</div>';
      }

      return '<div class="stack" style="gap:10px">' + specific + common + '</div>';
    }

    function refreshProps() {
      var box = root.querySelector('#propBox');
      if (!box) return;
      var sel = doc.elements.filter(function (el) { return el.id === project.meta.graphicsSelected; })[0];
      box.innerHTML = sel ? propertiesHtml(sel) : '<p class="text-xs muted">' + PC.escapeHtml(t('graphics.noSelection')) + '</p>';
      PC.icons.mount(box);
      bindProps(box);
    }

    function currentEl() {
      return doc.elements.filter(function (el) { return el.id === project.meta.graphicsSelected; })[0] || null;
    }

    function bindProps(box) {
      box.querySelectorAll('[data-prop]').forEach(function (input) {
        var key = input.getAttribute('data-prop');
        var handler = function () {
          var el = currentEl();
          if (!el) return;
          var value = input.type === 'checkbox' ? input.checked : input.value;
          if (input.type === 'number') value = PC.toNum(value, 0);
          if (key === 'opacity') return;
          el.props[key] = value;
          if (key === 'color' || key === 'fill' || key === 'stroke' || key === 'accent') {
            // keep the twin control in sync
            box.querySelectorAll('[data-prop="' + key + '"]').forEach(function (twin) {
              if (twin !== input) twin.value = value;
            });
          }
          PC.store.update(function () {}, { render: false, recompute: false });
          draw();
        };
        input.addEventListener(input.tagName === 'SELECT' || input.type === 'checkbox' ? 'change' : 'input', handler);
        if (input.type === 'color') input.addEventListener('input', handler);
      });

      box.querySelectorAll('[data-geom]').forEach(function (input) {
        input.addEventListener('change', function () {
          var el = currentEl();
          if (!el) return;
          var key = input.getAttribute('data-geom');
          var value = PC.toNum(input.value, 0);
          if (key === 'opacity') el.opacity = PC.clamp(value / 100, 0, 1);
          else if (key === 'w' || key === 'h') el[key] = Math.max(10, value);
          else el[key] = value;
          PC.store.update(function () {}, { render: false, recompute: false });
          draw();
          drawOverlay();
        });
      });
    }

    bindProps(root.querySelector('#propBox'));

    /* -------------------------------- actions ----------------------------- */
    V.on(root, '[data-layer]', 'click', function (ev, node) {
      if (ev.target.closest('[data-action]')) return;
      project.meta.graphicsSelected = node.getAttribute('data-layer');
      PC.store.update(function () {}, { render: false, recompute: false });
      PC.router.render();
    });

    V.on(root, '[data-action="layer-visible"]', 'click', function (ev, node) {
      var el = doc.elements.filter(function (x) { return x.id === node.getAttribute('data-id'); })[0];
      if (!el) return;
      el.visible = el.visible === false;
      PC.store.update(function () {}, { render: false, recompute: false });
      PC.router.render();
    });

    V.on(root, '[data-action="layer-lock"]', 'click', function (ev, node) {
      var el = doc.elements.filter(function (x) { return x.id === node.getAttribute('data-id'); })[0];
      if (!el) return;
      el.locked = !el.locked;
      PC.store.update(function () {}, { render: false, recompute: false });
      PC.router.render();
    });

    V.on(root, '[data-preset]', 'click', function (ev, node) {
      var cat = node.getAttribute('data-preset');
      snapshot();
      doc = emptyDoc(cat);
      project.meta.graphicsDoc = doc;
      project.meta.graphicsSelected = null;
      PC.store.update(function () {}, { render: false, recompute: false });
      PC.router.render();
    });

    function addElement(el) {
      snapshot();
      doc.elements.push(el);
      project.meta.graphicsSelected = el.id;
      PC.store.update(function () {}, { render: false, recompute: false });
      PC.router.render();
    }

    V.on(root, '[data-action="add-text"]', 'click', function () {
      addElement(PC.design.textEl(t('graphics.addText'), t('graphics.textDefault'), {
        x: doc.width * 0.1, y: doc.height * 0.45, w: doc.width * 0.8, h: doc.height * 0.12
      }, { size: Math.round(doc.width * 0.07), align: 'center' }));
    });

    V.on(root, '[data-action="add-image"]', 'click', function () {
      V.askImage({ maxDim: 1400 }).then(function (res) {
        if (!res) return;
        addElement(PC.design.imageEl(t('common.image'), res.dataUrl, {
          x: doc.width * 0.35, y: doc.height * 0.35, w: doc.width * 0.3, h: doc.width * 0.3
        }, { fit: 'contain' }));
      });
    });

    V.on(root, '[data-action="add-shape"]', 'click', function () {
      addElement(PC.design.shapeEl(t('graphics.addShape'), {
        x: doc.width * 0.2, y: doc.height * 0.45, w: doc.width * 0.6, h: doc.height * 0.06
      }, { fill: PC.store.project.org.primary || '#2f7cff', radius: 99 }));
    });

    V.on(root, '[data-action="add-sticker"]', 'click', function () {
      openStickerPicker(function (id) {
        addElement(PC.design.stickerEl(t('mvp.awardFor'), id, {
          x: doc.width * 0.35, y: doc.height * 0.35, w: doc.width * 0.3, h: doc.width * 0.3
        }));
      });
    });

    V.on(root, '[data-action="add-table"]', 'click', function () {
      addElement(PC.design.tableEl(t('graphics.tableElement'), {
        x: doc.width * 0.08, y: doc.height * 0.55, w: doc.width * 0.84, h: doc.height * 0.3
      }, { rows: 5, accent: project.org.primary || '#2f7cff' }));
    });

    V.on(root, '[data-action="replace-image"]', 'click', function () {
      var el = currentEl();
      if (!el || el.type !== 'image') return;
      V.askImage({ maxDim: 1400 }).then(function (res) {
        if (!res) return;
        snapshot();
        el.props.src = res.dataUrl;
        PC.store.update(function () {}, { render: false, recompute: false });
        PC.router.render();
      });
    });

    V.on(root, '[data-action="clear-sticker-color"]', 'click', function () {
      var el = currentEl();
      if (!el) return;
      el.props.color = '';
      PC.store.update(function () {}, { render: false, recompute: false });
      PC.router.render();
    });

    V.on(root, '[data-action="dup-layer"]', 'click', function () {
      var el = currentEl();
      if (!el) return;
      snapshot();
      var copy = PC.clone(el);
      copy.id = PC.uid('el');
      copy.x += doc.width * 0.02;
      copy.y += doc.width * 0.02;
      copy.name = (el.name || el.type) + ' ' + t('common.copy');
      doc.elements.push(copy);
      project.meta.graphicsSelected = copy.id;
      PC.store.update(function () {}, { render: false, recompute: false });
      PC.router.render();
    });

    V.on(root, '[data-action="forward"]', 'click', function () {
      var el = currentEl();
      if (!el) return;
      snapshot();
      var i = doc.elements.indexOf(el);
      if (i < doc.elements.length - 1) {
        doc.elements.splice(i, 1);
        doc.elements.splice(i + 1, 0, el);
      }
      PC.store.update(function () {}, { render: false, recompute: false });
      PC.router.render();
    });

    V.on(root, '[data-action="backward"]', 'click', function () {
      var el = currentEl();
      if (!el) return;
      snapshot();
      var i = doc.elements.indexOf(el);
      if (i > 0) {
        doc.elements.splice(i, 1);
        doc.elements.splice(i - 1, 0, el);
      }
      PC.store.update(function () {}, { render: false, recompute: false });
      PC.router.render();
    });

    V.on(root, '[data-action="del-layer"]', 'click', function () {
      var el = currentEl();
      if (!el) { PC.ui.toast(t('toast.noSelection'), 'warn'); return; }
      snapshot();
      doc.elements = doc.elements.filter(function (x) { return x.id !== el.id; });
      project.meta.graphicsSelected = null;
      PC.store.update(function () {}, { render: false, recompute: false });
      PC.router.render();
    });

    V.on(root, '[data-action="undo"]', 'click', function () {
      if (!history.length) { PC.ui.toast(t('toast.nothingToUndo'), 'info'); return; }
      future.push(JSON.stringify(doc));
      var prev = JSON.parse(history.pop());
      project.meta.graphicsDoc = prev;
      PC.router.render();
    });

    V.on(root, '[data-action="redo"]', 'click', function () {
      if (!future.length) return;
      history.push(JSON.stringify(doc));
      var next = JSON.parse(future.pop());
      project.meta.graphicsDoc = next;
      PC.router.render();
    });

    root.querySelectorAll('[data-bg]').forEach(function (input) {
      var key = input.getAttribute('data-bg');
      var handler = function () {
        doc.background[key] = input.value;
        if (doc.background.type === 'image') doc.background.type = 'gradient';
        PC.store.update(function () {}, { render: false, recompute: false });
        draw();
      };
      input.addEventListener('input', handler);
      input.addEventListener('change', handler);
    });

    root.querySelectorAll('[data-doc-toggle]').forEach(function (input) {
      input.addEventListener('change', function () {
        doc[input.getAttribute('data-doc-toggle')] = input.checked;
        ctxData.transparent = !!doc.transparent;
        PC.store.update(function () {}, { render: false, recompute: false });
        draw();
      });
    });

    root.querySelectorAll('[data-bg-toggle]').forEach(function (input) {
      input.addEventListener('change', function () {
        doc.background[input.getAttribute('data-bg-toggle')] = input.checked;
        PC.store.update(function () {}, { render: false, recompute: false });
        draw();
      });
    });

    V.on(root, '[data-action="upload-bg"]', 'click', function () {
      V.askImage({ maxDim: 1600 }).then(function (res) {
        if (!res) return;
        snapshot();
        doc.background.type = 'image';
        doc.background.image = res.dataUrl;
        doc.background.scrim = 0.35;
        PC.store.update(function () {}, { render: false, recompute: false });
        PC.router.render();
      });
    });

    V.on(root, '[data-action="reset-bg"]', 'click', function () {
      snapshot();
      doc.background.type = 'gradient';
      doc.background.image = '';
      doc.__bgImg = null;
      PC.store.update(function () {}, { render: false, recompute: false });
      PC.router.render();
    });

    V.on(root, '[data-action="save-design"]', 'click', function () {
      PC.ui.prompt({ title: t('graphics.saveDesign'), label: t('graphics.designName'), value: doc.name || '' })
        .then(function (name) {
          if (!name) return;
          PC.store.update(function (p) {
            p.designs = p.designs || [];
            p.designs.push({ id: PC.uid('design'), name: name.slice(0, 60), createdAt: PC.now(), doc: PC.clone(doc) });
          });
          PC.ui.toast(t('toast.designSaved'), 'success');
          PC.router.render();
        });
    });

    V.on(root, '[data-action="load-design"]', 'click', function (ev, node) {
      var id = node.getAttribute('data-id');
      var design = (project.designs || []).filter(function (d) { return d.id === id; })[0];
      if (!design) return;
      snapshot();
      project.meta.graphicsDoc = PC.clone(design.doc);
      project.meta.graphicsSelected = null;
      PC.store.update(function () {}, { render: false, recompute: false });
      PC.router.render();
    });

    V.on(root, '[data-action="delete-design"]', 'click', function (ev, node) {
      var id = node.getAttribute('data-id');
      var design = (project.designs || []).filter(function (d) { return d.id === id; })[0];
      if (!design) return;
      PC.ui.confirm({ title: t('graphics.deleteDesign'), text: t('graphics.deleteDesignText', { name: design.name }) })
        .then(function (ok) {
          if (!ok) return;
          PC.store.update(function (p) { p.designs = p.designs.filter(function (d) { return d.id !== id; }); });
          PC.router.render();
        });
    });

    function fileName(suffix) {
      return PC.exporters.safeName(project.name) + '-' + suffix;
    }

    V.on(root, '[data-action="export-png"]', 'click', function () {
      PC.exporters.downloadCanvas(canvas, {
        format: 'png', scale: PC.store.prefs.exportScale, filename: fileName('graphic')
      }).then(function () { PC.ui.toast(t('toast.exportedPng'), 'success'); });
    });

    V.on(root, '[data-action="export-jpg"]', 'click', function () {
      PC.exporters.downloadCanvas(canvas, {
        format: 'jpg', scale: PC.store.prefs.exportScale, quality: PC.store.prefs.jpgQuality, filename: fileName('graphic')
      }).then(function () { PC.ui.toast(t('toast.exportedJpg'), 'success'); });
    });

    V.on(root, '[data-action="export-pdf"]', 'click', function () {
      PC.exporters.pdfFromCanvas(canvas, {
        scale: PC.store.prefs.exportScale, filename: fileName('graphic'), title: doc.name || project.name
      }).then(function () { PC.ui.toast(t('toast.pdfDone'), 'success'); });
    });

    // keyboard shortcuts (undo / delete / nudge)
    var keyHandler = function (event) {
      if (PC.ui.hasOpenModal()) return;
      var tag = (document.activeElement && document.activeElement.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        var btn = event.shiftKey ? root.querySelector('[data-action="redo"]') : root.querySelector('[data-action="undo"]');
        if (btn) btn.click();
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        var del = root.querySelector('[data-action="del-layer"]');
        if (del && currentEl()) { event.preventDefault(); del.click(); }
      } else if (event.key.indexOf('Arrow') === 0) {
        var el = currentEl();
        if (!el) return;
        event.preventDefault();
        var step = event.shiftKey ? 10 : 1;
        if (event.key === 'ArrowLeft') el.x -= step;
        if (event.key === 'ArrowRight') el.x += step;
        if (event.key === 'ArrowUp') el.y -= step;
        if (event.key === 'ArrowDown') el.y += step;
        draw();
        drawOverlay();
        updateGeometryFields();
      }
    };
    document.addEventListener('keydown', keyHandler);
    // remove the listener when the view is replaced
    var observer = new MutationObserver(function () {
      if (!document.body.contains(root)) {
        document.removeEventListener('keydown', keyHandler);
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    draw();
  }

  function openStickerPicker(onPick) {
    var body = PC.ui.el('<div class="sticker-grid">' + PC.stickers.list.map(function (s) {
      return '<button class="sticker-tile" data-sticker="' + s.id + '">' + PC.stickers.svg(s.id, { size: 54 }) +
        '<span class="sticker-tile__label">' + PC.escapeHtml(t(s.key)) + '</span></button>';
    }).join('') + '</div>');
    var modal = PC.ui.modal({
      title: t('mvp.stickers'),
      sub: t('mvp.stickerHint'),
      size: 'wide',
      body: body,
      actions: [{ label: t('common.close'), variant: 'ghost' }]
    });
    body.querySelectorAll('[data-sticker]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        modal.close();
        onPick(btn.getAttribute('data-sticker'));
      });
    });
  }

  PC.router.register('graphics', { render: render });
  PC.views.openStickerPicker = openStickerPicker;
})(typeof window !== 'undefined' ? window : globalThis);
