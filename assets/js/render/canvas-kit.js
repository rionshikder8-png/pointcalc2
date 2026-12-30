/* ==========================================================================
   PointCalc 2.0 — canvas toolkit shared by every renderer
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;

  var FONTS = {
    heading: '"Hind Siliguri", "SF Pro Display", -apple-system, "Segoe UI", Arial, sans-serif',
    body: '"Hind Siliguri", -apple-system, "Segoe UI", Arial, sans-serif',
    mono: '"SF Mono", ui-monospace, Menlo, Consolas, monospace',
    condensed: '"Hind Siliguri", "Arial Narrow", "Helvetica Neue", Arial, sans-serif'
  };

  var HEADING_STACKS = {
    display: '"Hind Siliguri", "SF Pro Display", -apple-system, "Segoe UI", Arial, sans-serif',
    serif: '"Hind Siliguri", Georgia, "Times New Roman", serif',
    condensed: '"Hind Siliguri", "Arial Narrow", "Helvetica Neue", Arial, sans-serif',
    mono: '"SF Mono", ui-monospace, Menlo, Consolas, monospace'
  };

  function headingStack() {
    try {
      var pref = global.PC && global.PC.store && global.PC.store.prefs && global.PC.store.prefs.headingFont;
      if (pref && HEADING_STACKS[pref]) return HEADING_STACKS[pref];
    } catch (e) { /* store not ready */ }
    return HEADING_STACKS.display;
  }

  function font(size, weight, family, italic) {
    var stack = family === 'heading' ? headingStack() : (FONTS[family] || FONTS.body);
    return (italic ? 'italic ' : '') + (weight || 600) + ' ' + Math.round(size) + 'px ' + stack;
  }

  function roundRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function hexToRgb(hex) {
    var h = String(hex || '#000').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (!isFinite(n)) return { r: 0, g: 0, b: 0 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgba(hex, alpha) {
    var c = hexToRgb(hex);
    return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + (alpha === undefined ? 1 : alpha) + ')';
  }

  function mix(hexA, hexB, amount) {
    var a = hexToRgb(hexA), b = hexToRgb(hexB);
    var f = Math.max(0, Math.min(1, amount));
    function ch(x, y) { return Math.round(x + (y - x) * f); }
    return '#' + [ch(a.r, b.r), ch(a.g, b.g), ch(a.b, b.b)].map(function (v) {
      return v.toString(16).padStart(2, '0');
    }).join('');
  }

  function luminance(hex) {
    var c = hexToRgb(hex);
    var vals = [c.r, c.g, c.b].map(function (v) {
      var s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * vals[0] + 0.7152 * vals[1] + 0.0722 * vals[2];
  }

  function contrastText(bg) {
    return luminance(bg) > 0.45 ? '#0b1020' : '#ffffff';
  }

  /** Fit text inside maxWidth by shrinking; falls back to ellipsis at min size. */
  function fitText(ctx, text, maxWidth, startSize, weight, family, minSize) {
    text = String(text == null ? '' : text);
    var size = startSize;
    var floor = minSize || Math.max(9, startSize * 0.55);
    while (size > floor) {
      ctx.font = font(size, weight, family);
      if (ctx.measureText(text).width <= maxWidth) return { size: size, text: text };
      size -= 1;
    }
    ctx.font = font(floor, weight, family);
    var trimmed = text;
    while (trimmed.length > 1 && ctx.measureText(trimmed + '…').width > maxWidth) {
      trimmed = trimmed.slice(0, -1);
    }
    return { size: floor, text: trimmed === text ? text : trimmed + '…' };
  }

  function wrapText(ctx, text, maxWidth) {
    var words = String(text || '').split(/\s+/);
    var lines = [];
    var line = '';
    words.forEach(function (word) {
      var test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    });
    if (line) lines.push(line);
    return lines;
  }

  function drawImageCover(ctx, img, x, y, w, h, radius) {
    if (!img) return;
    var iw = img.width || img.naturalWidth || 1;
    var ih = img.height || img.naturalHeight || 1;
    var scale = Math.max(w / iw, h / ih);
    var sw = w / scale, sh = h / scale;
    var sx = (iw - sw) / 2, sy = (ih - sh) / 2;
    ctx.save();
    if (radius) { roundRect(ctx, x, y, w, h, radius); ctx.clip(); }
    else { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    ctx.restore();
  }

  function drawImageContain(ctx, img, x, y, w, h) {
    if (!img) return;
    var iw = img.width || img.naturalWidth || 1;
    var ih = img.height || img.naturalHeight || 1;
    var scale = Math.min(w / iw, h / ih);
    var dw = iw * scale, dh = ih * scale;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  /** Premium background: layered gradient + soft glows + optional grid. */
  function paintBackground(ctx, w, h, theme) {
    var bg1 = theme.bg1 || '#070a12';
    var bg2 = theme.bg2 || '#111726';
    var grad = ctx.createLinearGradient(0, 0, w * 0.6, h);
    grad.addColorStop(0, bg1);
    grad.addColorStop(1, bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (theme.glow !== false) {
      var accent = theme.accent || '#2f7cff';
      var accent2 = theme.accent2 || '#8b5cf6';
      var g1 = ctx.createRadialGradient(w * 0.12, h * -0.1, 0, w * 0.12, h * -0.1, w * 0.7);
      g1.addColorStop(0, rgba(accent, 0.38));
      g1.addColorStop(1, rgba(accent, 0));
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, w, h);

      var g2 = ctx.createRadialGradient(w * 0.95, h * 1.05, 0, w * 0.95, h * 1.05, w * 0.65);
      g2.addColorStop(0, rgba(accent2, 0.32));
      g2.addColorStop(1, rgba(accent2, 0));
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, w, h);
    }

    if (theme.grid) {
      ctx.save();
      ctx.strokeStyle = rgba(theme.gridColor || '#ffffff', 0.045);
      ctx.lineWidth = 1;
      var step = theme.gridStep || Math.round(w / 26);
      for (var x = 0; x < w; x += step) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (var y = 0; y < h; y += step) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      ctx.restore();
    }

    if (theme.diagonal) {
      ctx.save();
      ctx.globalAlpha = 0.05;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, w * 0.004);
      for (var i = -h; i < w; i += w * 0.09) {
        ctx.beginPath(); ctx.moveTo(i, h); ctx.lineTo(i + h, 0); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawWatermark(ctx, text, w, h, options) {
    if (!text) return;
    options = options || {};
    ctx.save();
    ctx.globalAlpha = options.alpha === undefined ? 0.16 : options.alpha;
    ctx.fillStyle = options.color || '#ffffff';
    var size = options.size || Math.round(h * 0.055);
    ctx.font = font(size, 700, 'heading');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 9);
    ctx.fillText(String(text).toUpperCase(), 0, 0);
    ctx.restore();
  }

  function sheen(ctx, w, h) {
    var g = ctx.createLinearGradient(0, 0, 0, h * 0.4);
    g.addColorStop(0, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h * 0.4);
  }

  function vignette(ctx, w, h) {
    var g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  /** Create a canvas at logical size with device pixel scaling for crisp export. */
  function makeCanvas(width, height, scale) {
    var canvas = document.createElement('canvas');
    var s = scale || 1;
    canvas.width = Math.round(width * s);
    canvas.height = Math.round(height * s);
    canvas.style.width = width + 'px';
    var ctx = canvas.getContext('2d');
    ctx.scale(s, s);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    return { canvas: canvas, ctx: ctx, width: width, height: height, scale: s };
  }

  /** Wait for the Bangla + UI fonts to be ready before painting text. */
  function fontsReady() {
    if (!document.fonts || !document.fonts.ready) return Promise.resolve();
    var loads = [];
    try {
      ['400 24px "Hind Siliguri"', '600 24px "Hind Siliguri"', '700 24px "Hind Siliguri"'].forEach(function (spec) {
        loads.push(document.fonts.load(spec, 'অআকখগঘইঈ১২৩'));
      });
    } catch (e) { /* ignore */ }
    return Promise.all(loads).then(function () { return document.fonts.ready; }).catch(function () {});
  }

  PC.canvasKit = {
    FONTS: FONTS,
    font: font,
    roundRect: roundRect,
    hexToRgb: hexToRgb,
    rgba: rgba,
    mix: mix,
    luminance: luminance,
    contrastText: contrastText,
    fitText: fitText,
    wrapText: wrapText,
    drawImageCover: drawImageCover,
    drawImageContain: drawImageContain,
    paintBackground: paintBackground,
    drawWatermark: drawWatermark,
    sheen: sheen,
    vignette: vignette,
    makeCanvas: makeCanvas,
    fontsReady: fontsReady
  };
})(typeof window !== 'undefined' ? window : globalThis);
