/* ==========================================================================
   PointCalc 2.0 — design documents, preset generator and canvas renderer
   Used by the Graphics Studio, the MVP studio and banner templates.
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;
  var K = PC.canvasKit;

  var CATEGORIES = ['announcement', 'match', 'result', 'mvp', 'booyah', 'top3', 'top5', 'final', 'champion', 'custom'];

  var imageCache = {};

  function loadImg(src) {
    if (!src) return Promise.resolve(null);
    if (imageCache[src]) return imageCache[src];
    imageCache[src] = PC.loadImage(src).catch(function () { return null; });
    return imageCache[src];
  }

  /* ------------------------------- elements ------------------------------- */
  function textEl(name, text, box, style) {
    return Object.assign({
      id: PC.uid('el'),
      type: 'text',
      name: name,
      x: box.x, y: box.y, w: box.w, h: box.h,
      rotation: 0, opacity: 1, visible: true, locked: false,
      props: Object.assign({
        text: text,
        font: 'heading',
        size: 64,
        weight: 800,
        italic: false,
        color: '#ffffff',
        align: 'left',
        uppercase: false,
        letterSpacing: 0,
        lineHeight: 1.15,
        shadow: false,
        binding: ''
      }, style || {})
    }, {});
  }

  function imageEl(name, src, box, style) {
    return {
      id: PC.uid('el'),
      type: 'image',
      name: name,
      x: box.x, y: box.y, w: box.w, h: box.h,
      rotation: 0, opacity: 1, visible: true, locked: false,
      props: Object.assign({ src: src || '', fit: 'contain', radius: 0 }, style || {})
    };
  }

  function shapeEl(name, box, style) {
    return {
      id: PC.uid('el'),
      type: 'shape',
      name: name,
      x: box.x, y: box.y, w: box.w, h: box.h,
      rotation: 0, opacity: 1, visible: true, locked: false,
      props: Object.assign({ shape: 'rect', fill: 'rgba(255,255,255,.12)', stroke: 'rgba(255,255,255,.3)', strokeWidth: 0, radius: 18 }, style || {})
    };
  }

  function stickerEl(name, stickerId, box, style) {
    return {
      id: PC.uid('el'),
      type: 'sticker',
      name: name,
      x: box.x, y: box.y, w: box.w, h: box.h,
      rotation: 0, opacity: 1, visible: true, locked: false,
      props: Object.assign({ stickerId: stickerId, color: '', label: '', shape: '' }, style || {})
    };
  }

  function tableEl(name, box, style) {
    return {
      id: PC.uid('el'),
      type: 'table',
      name: name,
      x: box.x, y: box.y, w: box.w, h: box.h,
      rotation: 0, opacity: 1, visible: true, locked: false,
      props: Object.assign({
        rows: 5, mode: 'overall', accent: '#2f7cff', text: '#ffffff',
        muted: 'rgba(255,255,255,.6)', rowBg: 'rgba(255,255,255,.06)', showPoints: true, showKills: true
      }, style || {})
    };
  }

  /* ------------------------------- bindings ------------------------------- */
  function resolveBinding(binding, ctx) {
    if (!binding) return '';
    var project = ctx.project || {};
    var result = ctx.result;
    var org = project.org || {};
    var lang = ctx.lang || PC.i18n.getLang();
    var parts = binding.split('.');
    var root = parts[0];

    function rankRow(n) {
      if (!result) return null;
      return result.rows.filter(function (r) { return r.rank === n; })[0] || result.rows[n - 1] || null;
    }

    if (root === 'org') {
      var key = parts.slice(1).join('.');
      var val = key.split('.').reduce(function (o, k) { return o && o[k] !== undefined ? o[k] : ''; }, org);
      return val || '';
    }
    if (root === 'project') {
      var pkey = parts[1];
      return project[pkey] || '';
    }
    if (root === 'champion' || root === 'top1' || root === 'top2' || root === 'top3' || root === 'top4' || root === 'top5') {
      var n = root === 'champion' ? 1 : parseInt(root.replace('top', ''), 10);
      var row = rankRow(n);
      if (!row) return '—';
      if (parts[1] === 'points') return String(row.total);
      if (parts[1] === 'kills') return String(row.kills);
      return row.name;
    }
    if (root === 'standings') {
      if (!result) return '';
      var count = parseInt(parts[1], 10) || 5;
      return result.rows.slice(0, count).map(function (row) {
        return row.rank + '  ' + row.name + '  ' + row.total;
      }).join('\n');
    }
    if (root === 'mvp') {
      var mvp = ctx.mvp || (result ? PC.scoring.candidates(project, { mode: 'kills', scope: 'overall' }).list[0] : null);
      if (!mvp) return '—';
      if (parts[1] === 'kills') return String(mvp.kills);
      if (parts[1] === 'points') return String(mvp.points);
      return mvp.teamName || mvp.name || '—';
    }
    if (root === 'match') {
      var match = ctx.match || (project.matches && project.matches[0]);
      if (!match) return '—';
      if (parts[1] === 'name') return match.name || '';
      if (parts[1] === 'notes') return match.notes || '';
      if (parts[1] === 'winner') {
        var win = (match.results || []).filter(function (r) { return r.position === 1; })[0];
        var team = win && (project.teams || []).filter(function (t) { return t.id === win.teamId; })[0];
        return team ? team.name : '—';
      }
      return match.name || '';
    }
    if (root === 'stats') {
      if (!result) return '—';
      if (parts[1] === 'kills') return String(result.stats.totalKills);
      if (parts[1] === 'teams') return String(result.stats.teamCount);
      if (parts[1] === 'matches') return String(result.stats.matchCount);
      return '';
    }
    if (root === 'date') return PC.formatDateShort(new Date().toISOString(), lang);
    if (root === 'label') return PC.t(parts.slice(1).join('.'));
    return '';
  }

  /* ------------------------------- rendering ------------------------------ */
  function drawText(ctx, el, ctxData) {
    var p = el.props;
    var text = p.binding ? resolveBinding(p.binding, ctxData) : (p.text || '');
    if (p.uppercase) text = String(text).toUpperCase();
    var color = p.color || '#ffffff';
    var size = Number(p.size) || 48;
    var family = p.font === 'mono' ? 'mono' : p.font === 'body' ? 'body' : 'heading';

    ctx.save();
    ctx.globalAlpha = el.opacity === undefined ? 1 : el.opacity;
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    ctx.textAlign = p.align === 'center' ? 'center' : p.align === 'right' ? 'right' : 'left';
    var x = p.align === 'center' ? el.x + el.w / 2 : p.align === 'right' ? el.x + el.w : el.x;

    if ('letterSpacing' in ctx) {
      ctx.letterSpacing = (Number(p.letterSpacing) || 0) + 'px';
    }
    if (p.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,.55)';
      ctx.shadowBlur = Math.max(4, size * 0.18);
      ctx.shadowOffsetY = Math.max(2, size * 0.05);
    }

    var lines = String(text).split('\n');
    var lineHeight = size * (Number(p.lineHeight) || 1.15);

    // auto-fit: shrink so the widest line and the block height fit the box
    if (p.autoFit !== false && el.h) {
      var guard = 0;
      while (guard++ < 120) {
        ctx.font = K.font(size, p.weight, family, p.italic);
        var widest = 0;
        lines.forEach(function (line) { widest = Math.max(widest, ctx.measureText(line).width); });
        var blockH = lines.length * lineHeight;
        var fitsW = !el.w || widest <= el.w + 1;
        var fitsH = blockH <= el.h + 1;
        if ((fitsW && fitsH) || size <= 8) break;
        size = Math.max(8, size * 0.96);
        lineHeight = size * (Number(p.lineHeight) || 1.15);
      }
    }

    ctx.font = K.font(size, p.weight, family, p.italic);
    lines.forEach(function (line, i) {
      ctx.fillText(line, x, el.y + i * lineHeight);
    });
    ctx.restore();
  }

  function drawImageEl(ctx, el, images) {
    var p = el.props;
    var img = images[el.id];
    ctx.save();
    ctx.globalAlpha = el.opacity === undefined ? 1 : el.opacity;
    if (img) {
      if (p.fit === 'cover') K.drawImageCover(ctx, img, el.x, el.y, el.w, el.h, p.radius || 0);
      else K.drawImageContain(ctx, img, el.x, el.y, el.w, el.h);
    } else {
      K.roundRect(ctx, el.x, el.y, el.w, el.h, p.radius || 8);
      ctx.fillStyle = 'rgba(255,255,255,.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.24)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.font = K.font(Math.min(22, el.h * 0.16), 600, 'body');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('IMAGE', el.x + el.w / 2, el.y + el.h / 2);
    }
    ctx.restore();
  }

  function drawShape(ctx, el) {
    var p = el.props;
    ctx.save();
    ctx.globalAlpha = el.opacity === undefined ? 1 : el.opacity;
    ctx.fillStyle = p.fill || 'transparent';
    ctx.strokeStyle = p.stroke || 'transparent';
    ctx.lineWidth = Number(p.strokeWidth) || 0;
    if (p.shape === 'circle') {
      ctx.beginPath();
      ctx.ellipse(el.x + el.w / 2, el.y + el.h / 2, el.w / 2, el.h / 2, 0, 0, Math.PI * 2);
      if (p.fill) ctx.fill();
      if (p.strokeWidth) ctx.stroke();
    } else if (p.shape === 'line') {
      ctx.beginPath();
      ctx.moveTo(el.x, el.y + el.h / 2);
      ctx.lineTo(el.x + el.w, el.y + el.h / 2);
      ctx.lineWidth = Number(p.strokeWidth) || Math.max(2, el.h);
      ctx.strokeStyle = p.fill || p.stroke || '#ffffff';
      ctx.stroke();
    } else {
      K.roundRect(ctx, el.x, el.y, el.w, el.h, Number(p.radius) || 0);
      if (p.fill) ctx.fill();
      if (p.strokeWidth) ctx.stroke();
    }
    ctx.restore();
  }

  function drawStickerEl(ctx, el) {
    var p = el.props;
    var size = Math.min(el.w, el.h);
    ctx.save();
    ctx.globalAlpha = el.opacity === undefined ? 1 : el.opacity;
    PC.stickers.draw(ctx, p.stickerId, el.x + (el.w - size) / 2, el.y + (el.h - size) / 2, size, {
      color: p.color || '',
      label: p.label || '',
      shape: p.shape || ''
    });
    ctx.restore();
  }

  function drawTableEl(ctx, el, ctxData) {
    var p = el.props;
    var result = ctxData.result;
    var project = ctxData.project;
    if (!result || !project) return;
    var rows = result.rows.slice(0, Math.max(1, Number(p.rows) || 5));
    var rowH = Math.min(el.h / Math.max(rows.length, 1), el.h / 5);
    var size = Math.max(12, rowH * 0.42);

    ctx.save();
    ctx.globalAlpha = el.opacity === undefined ? 1 : el.opacity;
    rows.forEach(function (row, i) {
      var ry = el.y + i * rowH;
      K.roundRect(ctx, el.x, ry + rowH * 0.06, el.w, rowH * 0.88, Math.min(10, rowH * 0.22));
      ctx.fillStyle = p.rowBg;
      ctx.fill();
      ctx.font = K.font(size * 0.92, 800, 'mono');
      ctx.fillStyle = p.accent;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(row.rank), el.x + rowH * 0.3, ry + rowH / 2);
      var nameFit = K.fitText(ctx, row.name, el.w * (p.showKills ? 0.5 : 0.68), size, 650, 'heading', size * 0.6);
      ctx.font = K.font(nameFit.size, 650, 'heading');
      ctx.fillStyle = p.text;
      ctx.fillText(nameFit.text, el.x + rowH * 0.95, ry + rowH / 2);
      if (p.showKills) {
        ctx.font = K.font(size * 0.8, 600, 'mono');
        ctx.fillStyle = p.muted;
        ctx.textAlign = 'right';
        ctx.fillText(String(row.kills), el.x + el.w * 0.78, ry + rowH / 2);
      }
      if (p.showPoints) {
        ctx.font = K.font(size, 800, 'mono');
        ctx.fillStyle = p.text;
        ctx.textAlign = 'right';
        ctx.fillText(String(row.total), el.x + el.w - rowH * 0.3, ry + rowH / 2);
      }
    });
    ctx.restore();
  }

  function paintBg(ctx, doc) {
    var bg = doc.background || {};
    if (bg.type === 'image' && bg.image && imageCache[bg.image]) {
      // handled by caller (async image already loaded into doc.__bgImg)
    }
    if (bg.image && doc.__bgImg) {
      K.drawImageCover(ctx, doc.__bgImg, 0, 0, doc.width, doc.height, 0);
      if (bg.scrim) {
        ctx.fillStyle = 'rgba(0,0,0,' + bg.scrim + ')';
        ctx.fillRect(0, 0, doc.width, doc.height);
      }
      return;
    }
    if (bg.type === 'solid') {
      ctx.fillStyle = bg.color1 || '#0a0c14';
      ctx.fillRect(0, 0, doc.width, doc.height);
      return;
    }
    var theme = {
      bg1: bg.color1 || '#070a13',
      bg2: bg.color2 || '#141a2b',
      accent: bg.accent || '#2f7cff',
      accent2: bg.accent2 || '#8b5cf6',
      glow: bg.glow !== false,
      grid: !!bg.grid,
      gridColor: '#ffffff',
      gridStep: 0,
      diagonal: !!bg.diagonal
    };
    K.paintBackground(ctx, doc.width, doc.height, theme);
    K.sheen(ctx, doc.width, doc.height);
  }

  /** Async: loads every image the document needs, then paints. */
  function render(ctx, doc, ctxData) {
    var loads = [];
    (doc.elements || []).forEach(function (el) {
      if (el.type === 'image' && el.props.src) {
        loads.push(loadImg(el.props.src).then(function (img) { ctxData.__images[el.id] = img; }));
      }
    });
    if (doc.background && doc.background.image) {
      loads.push(loadImg(doc.background.image).then(function (img) { doc.__bgImg = img; }));
    }
    return Promise.all(loads).then(function () {
      ctx.save();
      ctx.clearRect(0, 0, doc.width, doc.height);
      if (!ctxData.transparent) paintBg(ctx, doc);
      else if (doc.background && doc.background.image && doc.__bgImg) paintBg(ctx, doc);
      (doc.elements || []).forEach(function (el) {
        if (el.visible === false) return;
        ctx.save();
        if (el.rotation) {
          ctx.translate(el.x + el.w / 2, el.y + el.h / 2);
          ctx.rotate((Number(el.rotation) || 0) * Math.PI / 180);
          ctx.translate(-(el.x + el.w / 2), -(el.y + el.h / 2));
        }
        if (el.type === 'text') drawText(ctx, el, ctxData);
        else if (el.type === 'image') drawImageEl(ctx, el, ctxData.__images);
        else if (el.type === 'shape') drawShape(ctx, el);
        else if (el.type === 'sticker') drawStickerEl(ctx, el);
        else if (el.type === 'table') drawTableEl(ctx, el, ctxData);
        ctx.restore();
      });
      ctx.restore();
      return doc;
    });
  }

  /* -------------------------------- presets ------------------------------- */
  function baseDoc(category, size) {
    return {
      id: PC.uid('doc'),
      name: PC.t('graphics.preset.' + category) || category,
      category: category,
      width: size && size.w || 1080,
      height: size && size.h || 1350,
      background: {
        type: 'gradient',
        color1: '#070a13', color2: '#151b30',
        accent: '#2f7cff', accent2: '#8b5cf6',
        glow: true, grid: false, diagonal: false
      },
      elements: []
    };
  }

  function makeDoc(category, ctxData, size) {
    var project = ctxData.project || {};
    var result = ctxData.result;
    var org = project.org || {};
    var doc = baseDoc(category, size);
    var W = doc.width;
    var H = doc.height;
    var accent = org.primary || '#2f7cff';
    var accent2 = org.secondary || '#8b5cf6';
    doc.background.accent = accent;
    doc.background.accent2 = accent2;

    var topTeam = result && result.rows.length ? result.rows[0] : null;
    var pad = Math.round(W * 0.075);

    function brand() {
      if (org.logo) doc.elements.push(imageEl('Logo', org.logo, { x: pad, y: pad, w: W * 0.13, h: W * 0.13 }, { fit: 'contain' }));
      doc.elements.push(textEl('Organization', org.tournamentName || project.title || project.name || '',
        { x: pad, y: pad * 0.9 + W * 0.145, w: W - pad * 2, h: H * 0.06 },
        { size: Math.round(W * 0.038), weight: 700, color: '#ffffff', letterSpacing: 1 }));
      doc.elements.push(textEl('Subtitle', [project.season, project.edition].filter(Boolean).join(' · ') || project.subtitle || '',
        { x: pad, y: pad * 0.9 + W * 0.145 + H * 0.06, w: W - pad * 2, h: H * 0.045 },
        { size: Math.round(W * 0.026), weight: 500, color: 'rgba(255,255,255,.66)' }));
    }

    function footer() {
      doc.elements.push(shapeEl('Rule', { x: pad, y: H - pad - H * 0.075, w: W - pad * 2, h: 2 }, {
        shape: 'rect', fill: 'rgba(255,255,255,.16)', radius: 2
      }));
      doc.elements.push(textEl('Footer', (org.social && org.social.website) || org.name || org.organizer || '',
        { x: pad, y: H - pad - H * 0.05, w: W - pad * 2, h: H * 0.035 },
        { size: Math.round(W * 0.022), weight: 500, color: 'rgba(255,255,255,.55)' }));
    }

    if (category === 'announcement') {
      brand();
      doc.elements.push(stickerEl('Badge', 'champion', { x: W / 2 - W * 0.11, y: H * 0.24, w: W * 0.22, h: W * 0.22 }));
      doc.elements.push(textEl('Headline', 'TOURNAMENT', { x: pad, y: H * 0.47, w: W - pad * 2, h: H * 0.1 },
        { size: Math.round(W * 0.105), weight: 800, align: 'center', uppercase: true, letterSpacing: 2 }));
      doc.elements.push(textEl('Name', '{{project.title}}', { x: pad, y: H * 0.57, w: W - pad * 2, h: H * 0.12 },
        { size: Math.round(W * 0.07), weight: 700, align: 'center', color: accent2, binding: 'project.title' }));
      doc.elements.push(textEl('Info', PC.t('graphics.preset.announcement'), { x: pad, y: H * 0.71, w: W - pad * 2, h: H * 0.08 },
        { size: Math.round(W * 0.032), weight: 500, align: 'center', color: 'rgba(255,255,255,.7)' }));
      footer();
    } else if (category === 'match') {
      brand();
      doc.elements.push(textEl('Headline', 'MATCH DAY', { x: pad, y: H * 0.24, w: W - pad * 2, h: H * 0.1 },
        { size: Math.round(W * 0.11), weight: 800, align: 'center', uppercase: true }));
      doc.elements.push(textEl('Match', '', { x: pad, y: H * 0.35, w: W - pad * 2, h: H * 0.08 },
        { size: Math.round(W * 0.055), weight: 700, align: 'center', color: accent2, binding: 'match.name' }));
      doc.elements.push(textEl('Teams', '', { x: pad, y: H * 0.45, w: W - pad * 2, h: H * 0.28 },
        { size: Math.round(W * 0.034), weight: 500, align: 'center', lineHeight: 1.6, binding: 'standings.8' }));
      footer();
    } else if (category === 'result') {
      brand();
      doc.elements.push(textEl('Headline', 'MATCH RESULT', { x: pad, y: H * 0.19, w: W - pad * 2, h: H * 0.075 },
        { size: Math.round(W * 0.07), weight: 800, align: 'center', uppercase: true }));
      doc.elements.push(textEl('Match', '', { x: pad, y: H * 0.26, w: W - pad * 2, h: H * 0.05 },
        { size: Math.round(W * 0.034), weight: 600, align: 'center', color: 'rgba(255,255,255,.7)', binding: 'match.name' }));
      doc.elements.push(tableEl('Leaderboard', { x: pad, y: H * 0.33, w: W - pad * 2, h: H * 0.52 },
        { rows: 8, accent: accent, rowBg: 'rgba(255,255,255,.07)' }));
      footer();
    } else if (category === 'mvp') {
      brand();
      doc.elements.push(stickerEl('MVP Badge', 'mvp', { x: W / 2 - W * 0.14, y: H * 0.17, w: W * 0.28, h: W * 0.28 }));
      doc.elements.push(textEl('Label', 'MVP', { x: pad, y: H * 0.42, w: W - pad * 2, h: H * 0.075 },
        { size: Math.round(W * 0.075), weight: 800, align: 'center', uppercase: true, color: '#f5b544', letterSpacing: 6 }));
      doc.elements.push(textEl('Player', '', { x: pad, y: H * 0.49, w: W - pad * 2, h: H * 0.13 },
        { size: Math.round(W * 0.085), weight: 800, align: 'center', binding: 'mvp.name' }));
      doc.elements.push(textEl('Stats', '', { x: pad, y: H * 0.63, w: W - pad * 2, h: H * 0.08 },
        { size: Math.round(W * 0.04), weight: 600, align: 'center', color: 'rgba(255,255,255,.75)', binding: 'mvp.kills' }));
      footer();
    } else if (category === 'booyah') {
      brand();
      doc.elements.push(stickerEl('Booyah', 'booyah', { x: W / 2 - W * 0.16, y: H * 0.2, w: W * 0.32, h: W * 0.32 }));
      doc.elements.push(textEl('Label', 'BOOYAH', { x: pad, y: H * 0.5, w: W - pad * 2, h: H * 0.09 },
        { size: Math.round(W * 0.095), weight: 800, align: 'center', uppercase: true, color: '#ff8a3d', letterSpacing: 4 }));
      doc.elements.push(textEl('Team', '', { x: pad, y: H * 0.6, w: W - pad * 2, h: H * 0.1 },
        { size: Math.round(W * 0.075), weight: 800, align: 'center', binding: 'champion' }));
      doc.elements.push(textEl('Match', '', { x: pad, y: H * 0.71, w: W - pad * 2, h: H * 0.06 },
        { size: Math.round(W * 0.03), weight: 500, align: 'center', color: 'rgba(255,255,255,.66)', binding: 'match.name' }));
      footer();
    } else if (category === 'top3' || category === 'top5' || category === 'final') {
      var count = category === 'top3' ? 3 : category === 'top5' ? 5 : 8;
      brand();
      doc.elements.push(textEl('Headline', category === 'final' ? 'FINAL STANDINGS' : 'TOP ' + count,
        { x: pad, y: H * 0.19, w: W - pad * 2, h: H * 0.08 },
        { size: Math.round(W * 0.075), weight: 800, align: 'center', uppercase: true }));
      doc.elements.push(textEl('Sub', PC.t('graphics.preset.' + category), { x: pad, y: H * 0.27, w: W - pad * 2, h: H * 0.045 },
        { size: Math.round(W * 0.028), weight: 500, align: 'center', color: 'rgba(255,255,255,.66)' }));
      doc.elements.push(tableEl('Leaderboard', { x: pad, y: H * 0.34, w: W - pad * 2, h: H * (count > 5 ? 0.52 : 0.42) },
        { rows: count, accent: accent }));
      footer();
    } else if (category === 'champion') {
      brand();
      doc.elements.push(stickerEl('Crown', 'champion', { x: W / 2 - W * 0.15, y: H * 0.17, w: W * 0.3, h: W * 0.3 }));
      doc.elements.push(textEl('Label', 'CHAMPION', { x: pad, y: H * 0.43, w: W - pad * 2, h: H * 0.08 },
        { size: Math.round(W * 0.08), weight: 800, align: 'center', uppercase: true, color: '#f5b544', letterSpacing: 5 }));
      doc.elements.push(textEl('Team', '', { x: pad, y: H * 0.51, w: W - pad * 2, h: H * 0.14 },
        { size: Math.round(W * 0.095), weight: 800, align: 'center', binding: 'champion' }));
      doc.elements.push(textEl('Points', '', { x: pad, y: H * 0.66, w: W - pad * 2, h: H * 0.07 },
        { size: Math.round(W * 0.038), weight: 600, align: 'center', color: 'rgba(255,255,255,.75)', binding: 'champion.points' }));
      doc.elements.push(tableEl('Runners', { x: pad, y: H * 0.74, w: W - pad * 2, h: H * 0.15 },
        { rows: 3, accent: accent, rowBg: 'rgba(255,255,255,.05)' }));
      footer();
    } else {
      // custom blank canvas with brand header
      brand();
      doc.elements.push(textEl('Headline', 'YOUR HEADLINE', { x: pad, y: H * 0.42, w: W - pad * 2, h: H * 0.12 },
        { size: Math.round(W * 0.09), weight: 800, align: 'center', uppercase: true }));
      footer();
    }
    if (topTeam && (category === 'top3' || category === 'top5' || category === 'final')) {
      doc.elements.push(textEl('Champion note', topTeam.name, { x: pad, y: H * 0.88, w: W - pad * 2, h: H * 0.04 },
        { size: Math.round(W * 0.026), weight: 600, align: 'center', color: 'rgba(255,255,255,.55)', binding: 'champion' }));
    }
    return doc;
  }

  PC.design = {
    CATEGORIES: CATEGORIES,
    makeDoc: makeDoc,
    render: render,
    resolveBinding: resolveBinding,
    loadImg: loadImg,
    textEl: textEl,
    imageEl: imageEl,
    shapeEl: shapeEl,
    stickerEl: stickerEl,
    tableEl: tableEl,
    paintBg: paintBg
  };
})(typeof window !== 'undefined' ? window : globalThis);
