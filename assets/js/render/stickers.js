/* ==========================================================================
   PointCalc 2.0 — original vector sticker/badge system
   Pure geometry (no emoji, no bitmap assets). The same definitions power the
   library tiles (inline SVG) and the canvas renderer (Path2D).
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;

  var ICONS = {
    star: 'M12 2.5l2.9 6.2 6.8.9-5 4.7 1.2 6.7L12 17.8 6.1 21l1.2-6.7-5-4.7 6.8-.9z',
    flame: 'M12 22a7 7 0 0 0 7-7c0-5-4-6-4-11-3 1-5 4-5 7-1-1-2-2-2-4-2 2-3 5-3 8a7 7 0 0 0 7 7z',
    crown: 'M3 7l4 5 5-7 5 7 4-5v11H3z',
    bolt: 'M13 2 4 14h6l-1 8 9-12h-6z',
    trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3',
    check: 'M20 6 9 17l-5-5',
    x: 'M6 6l12 12M18 6L6 18',
    target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18m0 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10m0 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2',
    shield: 'M12 2 4 5v7c0 5 3.5 8 8 10 4.5-2 8-5 8-10V5z',
    medal: 'M8 3l4 6M16 3l-4 6M12 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12'
  };

  var STICKERS = [
    { id: 'mvp', key: 'mvp.mvp', palette: 'gold', shape: 'circle', icon: 'star' },
    { id: 'booyah', key: 'mvp.booyah', palette: 'ember', shape: 'circle', icon: 'flame' },
    { id: 'champion', key: 'mvp.champion', palette: 'gold', shape: 'shield', icon: 'crown' },
    { id: 'runnerup', key: 'mvp.runnerUp', palette: 'silver', shape: 'shield', icon: 'medal' },
    { id: 'topfragger', key: 'mvp.topFragger', palette: 'violet', shape: 'circle', icon: 'target' },
    { id: 'mostkills', key: 'mvp.mostKills', palette: 'crimson', shape: 'circle', icon: 'bolt' },
    { id: 'first', key: 'mvp.first', palette: 'gold', shape: 'circle', icon: 'num1' },
    { id: 'second', key: 'mvp.second', palette: 'silver', shape: 'circle', icon: 'num2' },
    { id: 'third', key: 'mvp.third', palette: 'bronze', shape: 'circle', icon: 'num3' },
    { id: 'qualified', key: 'mvp.qualified', palette: 'emerald', shape: 'shield', icon: 'check' },
    { id: 'eliminated', key: 'mvp.eliminated', palette: 'slate', shape: 'shield', icon: 'x' }
  ];

  var PALETTES = {
    gold: { light: '#fff3c4', mid: '#f5b544', dark: '#8a5a00', ink: '#2a1a00', glow: '#f5b544' },
    silver: { light: '#ffffff', mid: '#c3ccdd', dark: '#5d6b82', ink: '#141a26', glow: '#c3ccdd' },
    bronze: { light: '#ffd9b3', mid: '#d98a4f', dark: '#7a3f18', ink: '#2a1206', glow: '#d98a4f' },
    violet: { light: '#ddd0ff', mid: '#8b5cf6', dark: '#3b1d7a', ink: '#ffffff', glow: '#8b5cf6' },
    crimson: { light: '#ffd0d6', mid: '#ff4d5e', dark: '#7a1020', ink: '#ffffff', glow: '#ff4d5e' },
    emerald: { light: '#c8ffe6', mid: '#22c55e', dark: '#0a5132', ink: '#ffffff', glow: '#22c55e' },
    ember: { light: '#ffe0b8', mid: '#ff8a3d', dark: '#7a2c00', ink: '#ffffff', glow: '#ff8a3d' },
    slate: { light: '#dfe6f2', mid: '#7c8798', dark: '#2b323d', ink: '#ffffff', glow: '#7c8798' }
  };

  function def(id) {
    for (var i = 0; i < STICKERS.length; i++) if (STICKERS[i].id === id) return STICKERS[i];
    return STICKERS[0];
  }

  function paletteFor(sticker, override) {
    if (override) {
      return {
        light: PC.canvasKit.mix(override, '#ffffff', 0.55),
        mid: override,
        dark: PC.canvasKit.mix(override, '#000000', 0.55),
        ink: PC.canvasKit.contrastText(override),
        glow: override
      };
    }
    return PALETTES[sticker.palette] || PALETTES.gold;
  }

  function shieldPath(cx, cy, r) {
    var w = r * 1.72, h = r * 1.95;
    var x = cx - w / 2, y = cy - h / 2;
    var p = new Path2D();
    p.moveTo(cx, y);
    p.lineTo(x + w, y + h * 0.18);
    p.lineTo(x + w, y + h * 0.56);
    p.bezierCurveTo(x + w, y + h * 0.86, cx + w * 0.24, y + h * 0.96, cx, y + h);
    p.bezierCurveTo(cx - w * 0.24, y + h * 0.96, x, y + h * 0.86, x, y + h * 0.56);
    p.lineTo(x, y + h * 0.18);
    p.closePath();
    return p;
  }

  /* ------------------------------ canvas draw ----------------------------- */
  function draw(ctx, stickerId, x, y, size, options) {
    options = options || {};
    var sticker = def(stickerId);
    var pal = paletteFor(sticker, options.color);
    var label = (options.label || PC.t(sticker.key) || '').toUpperCase();
    var cx = x + size / 2;
    var cy = y + size / 2;
    var r = size * 0.44;
    var shape = options.shape || sticker.shape;

    ctx.save();

    // outer glow
    var glow = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 1.35);
    glow.addColorStop(0, PC.canvasKit.rgba(pal.glow, 0.36));
    glow.addColorStop(1, PC.canvasKit.rgba(pal.glow, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.35, 0, Math.PI * 2);
    ctx.fill();

    var clipPath = shape === 'shield' ? shieldPath(cx, cy, r * 0.96) : null;

    // metallic rim
    var rim = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    rim.addColorStop(0, pal.light);
    rim.addColorStop(0.42, pal.mid);
    rim.addColorStop(0.62, pal.light);
    rim.addColorStop(1, pal.dark);

    if (clipPath) {
      ctx.save();
      ctx.lineWidth = size * 0.055;
      ctx.strokeStyle = rim;
      ctx.fillStyle = rim;
      ctx.fill(clipPath);
      ctx.stroke(clipPath);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = rim;
      ctx.fill();
    }

    // inner disc
    ctx.save();
    if (clipPath) { ctx.clip(clipPath); } else { ctx.beginPath(); ctx.arc(cx, cy, r * 0.93, 0, Math.PI * 2); ctx.clip(); }
    var innerR = r * 0.84;
    var inner = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.35, r * 0.1, cx, cy, innerR);
    inner.addColorStop(0, PC.canvasKit.mix(pal.mid, '#ffffff', 0.18));
    inner.addColorStop(0.55, pal.mid);
    inner.addColorStop(1, pal.dark);
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.fillStyle = inner;
    ctx.fill();

    // rays
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, size * 0.006);
    for (var i = 0; i < 16; i++) {
      var a = (Math.PI * 2 * i) / 16;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * innerR * 0.42, cy + Math.sin(a) * innerR * 0.42);
      ctx.lineTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // specular sheen
    var sheenGrad = ctx.createLinearGradient(cx - innerR, cy - innerR, cx + innerR * 0.4, cy + innerR);
    sheenGrad.addColorStop(0, 'rgba(255,255,255,0.34)');
    sheenGrad.addColorStop(0.45, 'rgba(255,255,255,0.04)');
    sheenGrad.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(cx - innerR, cy - innerR, innerR * 2, innerR * 2);
    ctx.restore();

    // icon
    var iconSize = size * (label ? 0.3 : 0.44);
    var iconY = cy - (label ? size * 0.1 : 0);
    drawIcon(ctx, sticker.icon, cx, iconY, iconSize, pal.ink);

    // label
    if (label) {
      ctx.save();
      var fontSize = size * 0.135;
      var maxWidth = r * 1.5;
      var fitted = PC.canvasKit.fitText(ctx, label, maxWidth, fontSize, 800, 'heading', size * 0.075);
      ctx.font = PC.canvasKit.font(fitted.size, 800, 'heading');
      ctx.fillStyle = pal.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fitted.text, cx, cy + size * 0.22);
      ctx.restore();
    }

    // rim highlight arc
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.965, Math.PI * 1.05, Math.PI * 1.55);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = Math.max(1, size * 0.012);
    ctx.stroke();

    ctx.restore();
  }

  function drawIcon(ctx, icon, cx, cy, size, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(size / 24, size / 24);
    ctx.translate(-12, -12);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (icon === 'num1' || icon === 'num2' || icon === 'num3') {
      ctx.fillStyle = color;
      ctx.font = '800 19px "Hind Siliguri", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(icon.slice(3), 12, 12.5);
    } else if (icon === 'shield') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.9;
      ctx.stroke(new Path2D(ICONS.shield));
    } else if (icon === 'medal') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.stroke(new Path2D(ICONS.medal));
    } else {
      var path = new Path2D(ICONS[icon] || ICONS.star);
      if (icon === 'crown' || icon === 'flame' || icon === 'bolt' || icon === 'star') {
        ctx.fillStyle = color;
        ctx.fill(path);
      } else {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.stroke(path);
      }
    }
    ctx.restore();
  }

  /* -------------------------------- svg tile ------------------------------ */
  function svg(stickerId, options) {
    options = options || {};
    var sticker = def(stickerId);
    var pal = paletteFor(sticker, options.color);
    var label = (options.label || PC.t(sticker.key) || '').toUpperCase();
    var uid = 'st' + Math.random().toString(36).slice(2, 8);
    var size = options.size || 100;
    var shape = sticker.shape;

    var shapeEl;
    if (shape === 'shield') {
      shapeEl = '<path d="M50 4 L88 17 L88 52 C88 72 70 86 50 96 C30 86 12 72 12 52 L12 17 Z" fill="url(#' + uid + 'rim)" stroke="url(#' + uid + 'rim)" stroke-width="3"/>' +
        '<path d="M50 11 L82 22 L82 52 C82 69 67 81 50 89 C33 81 18 69 18 52 L18 22 Z" fill="url(#' + uid + 'in)"/>';
    } else {
      shapeEl = '<circle cx="50" cy="50" r="45" fill="url(#' + uid + 'rim)"/>' +
        '<circle cx="50" cy="50" r="41.5" fill="url(#' + uid + 'in)"/>';
    }

    var iconMarkup;
    if (sticker.icon === 'num1' || sticker.icon === 'num2' || sticker.icon === 'num3') {
      iconMarkup = '<text x="50" y="50" text-anchor="middle" dominant-baseline="central" font-family="Hind Siliguri, Arial" font-size="30" font-weight="800" fill="' + pal.ink + '">' + sticker.icon.slice(3) + '</text>';
    } else if (sticker.icon === 'crown' || sticker.icon === 'flame' || sticker.icon === 'bolt' || sticker.icon === 'star') {
      iconMarkup = '<g transform="translate(32,24) scale(1.5)"><path d="' + ICONS[sticker.icon] + '" fill="' + pal.ink + '"/></g>';
    } else {
      iconMarkup = '<g transform="translate(32,24) scale(1.5)" fill="none" stroke="' + pal.ink + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="' + ICONS[sticker.icon] + '"/></g>';
    }

    var labelMarkup = label
      ? '<text x="50" y="72" text-anchor="middle" font-family="Hind Siliguri, Arial" font-size="9.5" font-weight="800" letter-spacing=".4" fill="' + pal.ink + '">' + PC.escapeHtml(label) + '</text>'
      : '';

    return '<svg viewBox="0 0 100 100" width="' + size + '" height="' + size + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + PC.escapeAttr(label) + '">' +
      '<defs>' +
        '<linearGradient id="' + uid + 'rim" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="' + pal.light + '"/><stop offset=".45" stop-color="' + pal.mid + '"/>' +
          '<stop offset=".65" stop-color="' + pal.light + '"/><stop offset="1" stop-color="' + pal.dark + '"/>' +
        '</linearGradient>' +
        '<radialGradient id="' + uid + 'in" cx=".35" cy=".3" r=".85">' +
          '<stop offset="0" stop-color="' + PC.canvasKit.mix(pal.mid, '#ffffff', 0.2) + '"/>' +
          '<stop offset=".6" stop-color="' + pal.mid + '"/><stop offset="1" stop-color="' + pal.dark + '"/>' +
        '</radialGradient>' +
      '</defs>' +
      shapeEl +
      '<g opacity=".18" stroke="#fff" stroke-width=".6">' +
        Array.from({ length: 12 }).map(function (_, i) {
          var a = (Math.PI * 2 * i) / 12;
          return '<line x1="' + (50 + Math.cos(a) * 16) + '" y1="' + (50 + Math.sin(a) * 16) + '" x2="' + (50 + Math.cos(a) * 38) + '" y2="' + (50 + Math.sin(a) * 38) + '"/>';
        }).join('') +
      '</g>' +
      iconMarkup + labelMarkup +
    '</svg>';
  }

  function toImage(stickerId, options) {
    var markup = svg(stickerId, options);
    var url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
    return PC.loadImage(url).catch(function () { return null; });
  }

  PC.stickers = {
    list: STICKERS,
    palettes: PALETTES,
    get: def,
    draw: draw,
    svg: svg,
    toImage: toImage
  };
})(typeof window !== 'undefined' ? window : globalThis);
