/* ==========================================================================
   PointCalc 2.0 — table templates + canvas leaderboard renderer
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;
  var K = PC.canvasKit;

  var TEMPLATES = [
    {
      id: 'glass-night', name: 'Glass Night', premium: false,
      theme: {
        bg1: '#070a13', bg2: '#121a2c', accent: '#2f7cff', accent2: '#8b5cf6',
        text: '#f5f8ff', muted: 'rgba(235,242,255,.62)', border: 'rgba(255,255,255,.10)',
        rowBg: 'rgba(255,255,255,.035)', rowAlt: 'rgba(255,255,255,.065)',
        headerBg: 'rgba(255,255,255,.07)', headerText: 'rgba(235,242,255,.66)',
        glow: true, grid: true, gridColor: '#ffffff', gridStep: 0, diagonal: false
      },
      radius: 22, headerStyle: 'gradient', rowStyle: 'glass', badgeStyle: 'medal'
    },
    {
      id: 'broadcast-blue', name: 'Broadcast Blue', premium: false,
      theme: {
        bg1: '#06122b', bg2: '#0b2450', accent: '#38bdf8', accent2: '#2f7cff',
        text: '#ffffff', muted: 'rgba(255,255,255,.66)', border: 'rgba(120,180,255,.18)',
        rowBg: 'rgba(255,255,255,.04)', rowAlt: 'rgba(56,189,248,.10)',
        headerBg: 'rgba(56,189,248,.18)', headerText: 'rgba(220,240,255,.8)',
        glow: true, grid: false, diagonal: true
      },
      radius: 8, headerStyle: 'bar', rowStyle: 'lines', badgeStyle: 'square'
    },
    {
      id: 'paper-clean', name: 'Paper Clean', premium: false,
      theme: {
        bg1: '#ffffff', bg2: '#eef2fa', accent: '#1d4ed8', accent2: '#0ea5e9',
        text: '#0b1220', muted: 'rgba(16,24,48,.55)', border: 'rgba(16,24,48,.10)',
        rowBg: 'rgba(255,255,255,.9)', rowAlt: 'rgba(16,24,48,.035)',
        headerBg: 'rgba(16,24,48,.05)', headerText: 'rgba(16,24,48,.6)',
        glow: false, grid: false
      },
      radius: 10, headerStyle: 'minimal', rowStyle: 'lines', badgeStyle: 'pill'
    },
    {
      id: 'neon-grid', name: 'Neon Grid', premium: false,
      theme: {
        bg1: '#04070d', bg2: '#081420', accent: '#22d3ee', accent2: '#a3e635',
        text: '#eafcff', muted: 'rgba(160,240,255,.6)', border: 'rgba(34,211,238,.22)',
        rowBg: 'rgba(34,211,238,.045)', rowAlt: 'rgba(34,211,238,.09)',
        headerBg: 'rgba(34,211,238,.12)', headerText: 'rgba(180,250,255,.85)',
        glow: true, grid: true, gridColor: '#22d3ee', gridStep: 0, diagonal: false
      },
      radius: 4, headerStyle: 'bar', rowStyle: 'zebra', badgeStyle: 'square'
    },
    {
      id: 'royal-gold', name: 'Royal Gold', premium: true,
      theme: {
        bg1: '#0a0803', bg2: '#1c1408', accent: '#f5b544', accent2: '#8a5a00',
        text: '#fff8e6', muted: 'rgba(255,238,200,.62)', border: 'rgba(245,181,68,.22)',
        rowBg: 'rgba(245,181,68,.045)', rowAlt: 'rgba(245,181,68,.09)',
        headerBg: 'rgba(245,181,68,.14)', headerText: 'rgba(255,230,170,.9)',
        glow: true, grid: false, diagonal: true
      },
      radius: 14, headerStyle: 'gradient', rowStyle: 'glass', badgeStyle: 'medal'
    },
    {
      id: 'crimson-live', name: 'Crimson Live', premium: true,
      theme: {
        bg1: '#12040a', bg2: '#2a0712', accent: '#ff4d5e', accent2: '#ff9f6b',
        text: '#fff1f3', muted: 'rgba(255,220,225,.62)', border: 'rgba(255,77,94,.22)',
        rowBg: 'rgba(255,77,94,.05)', rowAlt: 'rgba(255,77,94,.1)',
        headerBg: 'rgba(255,77,94,.16)', headerText: 'rgba(255,200,206,.85)',
        glow: true, grid: false, diagonal: true
      },
      radius: 6, headerStyle: 'bar', rowStyle: 'zebra', badgeStyle: 'medal'
    },
    {
      id: 'midnight-violet', name: 'Midnight Violet', premium: true,
      theme: {
        bg1: '#0a0616', bg2: '#1b1030', accent: '#a78bfa', accent2: '#22d3ee',
        text: '#f6f2ff', muted: 'rgba(226,214,255,.62)', border: 'rgba(167,139,250,.22)',
        rowBg: 'rgba(167,139,250,.05)', rowAlt: 'rgba(167,139,250,.1)',
        headerBg: 'rgba(167,139,250,.16)', headerText: 'rgba(226,214,255,.85)',
        glow: true, grid: true, gridColor: '#a78bfa', gridStep: 0, diagonal: false
      },
      radius: 18, headerStyle: 'gradient', rowStyle: 'glass', badgeStyle: 'medal'
    },
    {
      id: 'mint-editorial', name: 'Mint Editorial', premium: true,
      theme: {
        bg1: '#f2fbf6', bg2: '#dff3e8', accent: '#0f766e', accent2: '#22c55e',
        text: '#08211b', muted: 'rgba(8,33,27,.55)', border: 'rgba(8,33,27,.12)',
        rowBg: 'rgba(255,255,255,.82)', rowAlt: 'rgba(15,118,110,.07)',
        headerBg: 'rgba(15,118,110,.1)', headerText: 'rgba(8,33,27,.62)',
        glow: false, grid: false
      },
      radius: 12, headerStyle: 'minimal', rowStyle: 'lines', badgeStyle: 'pill'
    },
    {
      id: 'mono-editorial', name: 'Mono Editorial', premium: true,
      theme: {
        bg1: '#f7f7f5', bg2: '#e8e8e4', accent: '#111111', accent2: '#555555',
        text: '#0a0a0a', muted: 'rgba(10,10,10,.55)', border: 'rgba(10,10,10,.16)',
        rowBg: 'rgba(255,255,255,.85)', rowAlt: 'rgba(10,10,10,.04)',
        headerBg: 'rgba(10,10,10,.08)', headerText: 'rgba(10,10,10,.6)',
        glow: false, grid: false
      },
      radius: 2, headerStyle: 'minimal', rowStyle: 'lines', badgeStyle: 'square'
    },
    {
      id: 'aurora', name: 'Aurora', premium: true,
      theme: {
        bg1: '#04121a', bg2: '#0b2a33', accent: '#2dd4bf', accent2: '#818cf8',
        text: '#effcff', muted: 'rgba(200,240,250,.62)', border: 'rgba(45,212,191,.22)',
        rowBg: 'rgba(45,212,191,.045)', rowAlt: 'rgba(129,140,248,.10)',
        headerBg: 'rgba(45,212,191,.14)', headerText: 'rgba(200,250,250,.85)',
        glow: true, grid: true, gridColor: '#2dd4bf', gridStep: 0, diagonal: true
      },
      radius: 20, headerStyle: 'gradient', rowStyle: 'glass', badgeStyle: 'medal'
    }
  ];

  function templateById(id) {
    for (var i = 0; i < TEMPLATES.length; i++) if (TEMPLATES[i].id === id) return TEMPLATES[i];
    return TEMPLATES[0];
  }

  /** Resolve a column value for a row. */
  function cellValue(row, key, matchIds) {
    if (key === 'kills') return row.kills || 0;
    if (key === 'placement') return row.placement || 0;
    if (key === 'bonus') return row.bonus || 0;
    if (key === 'penalty') return row.penalty || 0;
    if (key === 'total') return row.total || 0;
    if (key === 'played') return row.played || 0;
    if (key.indexOf('match:') === 0) {
      var idx = parseInt(key.split(':')[1], 10);
      var id = matchIds && matchIds[idx];
      if (!id) return 0;
      return (row.matchPoints && row.matchPoints[id]) || 0;
    }
    if (key.indexOf('matchkills:') === 0) {
      var idx2 = parseInt(key.split(':')[1], 10);
      var id2 = matchIds && matchIds[idx2];
      if (!id2) return 0;
      return (row.matchKills && row.matchKills[id2]) || 0;
    }
    return '';
  }

  function visibleColumns(columns) {
    return (columns || []).filter(function (c) { return c.visible !== false; });
  }

  function drawBadge(ctx, x, y, size, rank, theme, style) {
    if (style === 'none') {
      ctx.fillStyle = theme.text;
      ctx.font = K.font(size * 0.62, 700, 'mono');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(rank), x + size / 2, y + size / 2 + 1);
      return;
    }
    if (style === 'medal' && rank <= 3) {
      var grad = ctx.createLinearGradient(x, y, x + size, y + size);
      if (rank === 1) { grad.addColorStop(0, '#ffe8a3'); grad.addColorStop(0.55, '#f5b544'); grad.addColorStop(1, '#b97b1f'); }
      else if (rank === 2) { grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.55, '#c3ccdd'); grad.addColorStop(1, '#8d99ad'); }
      else { grad.addColorStop(0, '#ffcda3'); grad.addColorStop(0.55, '#d98a4f'); grad.addColorStop(1, '#95552a'); }
      ctx.beginPath();
      ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.fillStyle = '#20140a';
      ctx.font = K.font(size * 0.52, 800, 'heading');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(rank), x + size / 2, y + size / 2 + 1);
      return;
    }
    var r = style === 'pill' ? size / 2 : size * 0.26;
    K.roundRect(ctx, x, y, size, size, r);
    ctx.fillStyle = theme.rowBg;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = theme.text;
    ctx.font = K.font(size * 0.5, 700, 'mono');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(rank), x + size / 2, y + size / 2 + 1);
  }

  function drawHeader(ctx, opts, layout, theme, tpl) {
    var W = opts.width, pad = layout.pad;
    var org = opts.org || {};
    var project = opts.project || {};
    var logoImg = opts.logoImg || null;
    var textLeft = pad;
    var logoSize = layout.logoSize;

    if (logoImg && layout.showBrand) {
      K.drawImageContain(ctx, logoImg, pad, layout.headerTop, logoSize, logoSize);
      textLeft = pad + logoSize + layout.gap;
    }

    var name = org.tournamentName || project.title || project.name || '';
    var sub = opts.subtitle !== undefined ? opts.subtitle
      : (project.subtitle || [project.season, project.edition].filter(Boolean).join(' · '));

    if (name) {
      var fitted = K.fitText(ctx, name, W - textLeft - pad - layout.rightReserve, layout.orgSize, 700, 'heading', layout.orgSize * 0.7);
      ctx.font = K.font(fitted.size, 700, 'heading');
      ctx.fillStyle = theme.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(fitted.text, textLeft, layout.headerTop + layout.orgSize * 0.92);
    }
    if (sub) {
      var subFit = K.fitText(ctx, sub, W - textLeft - pad - layout.rightReserve, layout.subSize, 500, 'body', layout.subSize * 0.72);
      ctx.font = K.font(subFit.size, 500, 'body');
      ctx.fillStyle = theme.muted;
      ctx.textAlign = 'left';
      ctx.fillText(subFit.text, textLeft, layout.headerTop + layout.orgSize * 0.92 + layout.subSize * 1.5);
    }

    // right side: organizer credit
    var credit = org.organizer || org.name || '';
    if (credit && layout.showBrand) {
      var cf = K.fitText(ctx, credit, W * 0.32, layout.subSize * 0.95, 600, 'body', layout.subSize * 0.6);
      ctx.font = K.font(cf.size, 600, 'body');
      ctx.fillStyle = theme.muted;
      ctx.textAlign = 'right';
      ctx.fillText(cf.text, W - pad, layout.headerTop + layout.orgSize * 0.92);
    }

    // divider
    var lineY = layout.headerTop + layout.orgSize * 0.92 + layout.subSize * 1.9;
    ctx.beginPath();
    ctx.moveTo(pad, lineY);
    ctx.lineTo(W - pad, lineY);
    var lg = ctx.createLinearGradient(pad, 0, W - pad, 0);
    lg.addColorStop(0, K.rgba(theme.accent, 0.85));
    lg.addColorStop(0.55, K.rgba(theme.accent2, 0.5));
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = lg;
    ctx.lineWidth = Math.max(1.5, layout.h * 0.0022);
    ctx.stroke();
  }

  /**
   * Main entry point.
   * opts: { width, height, rows, columns, design, org, project, matchIds, title, subtitle, footer, logoImg, watermarkImg }
   */
  function render(ctx, opts) {
    var W = opts.width;
    var H = opts.height;
    var design = opts.design || {};
    var tpl = templateById(design.templateId);
    var theme = Object.assign({}, tpl.theme);
    if (design.accent) theme.accent = design.accent;
    if (design.accent2) theme.accent2 = design.accent2;

    var cols = visibleColumns(opts.columns);
    var badgeStyle = design.badgeStyle || tpl.badgeStyle;
    var rows = opts.rows || [];
    var pad = Math.round(Math.min(W, H) * 0.045);

    ctx.save();
    ctx.clearRect(0, 0, W, H);
    K.paintBackground(ctx, W, H, theme);

    if (opts.watermarkImg && design.showWatermark !== false) {
      ctx.save();
      ctx.globalAlpha = 0.14;
      var wmSize = Math.min(W, H) * 0.4;
      var pos = design.watermarkPos || 'bottom-right';
      var wx = pos.indexOf('left') >= 0 ? pad : W - pad - wmSize;
      var wy = pos.indexOf('top') >= 0 ? pad : H - pad - wmSize;
      K.drawImageContain(ctx, opts.watermarkImg, wx, wy, wmSize, wmSize);
      ctx.restore();
    } else if (design.showWatermark !== false) {
      K.drawWatermark(ctx, (opts.org && opts.org.watermarkText) || '', W, H, {
        alpha: 0.1, color: theme.text, size: Math.round(H * 0.06)
      });
    }

    var layout = {
      pad: pad,
      h: H,
      headerTop: pad,
      logoSize: Math.round(Math.min(W, H) * 0.085),
      orgSize: Math.round(Math.min(W, H) * 0.052),
      subSize: Math.round(Math.min(W, H) * 0.024),
      gap: Math.round(W * 0.014),
      rightReserve: W * 0.3,
      showBrand: opts.showBranding !== false
    };

    if (layout.showBrand) drawHeader(ctx, opts, layout, theme, tpl);

    var y = layout.headerTop + layout.logoSize * 0.32 + layout.orgSize * 1.1 + layout.subSize * 2.4;
    if (!layout.showBrand) y = pad + layout.orgSize * 0.6;

    // Table heading
    var heading = opts.title !== undefined ? opts.title : (design.title || '');
    var headingSize = Math.round(Math.min(W, H) * 0.062);
    if (heading) {
      var hf = K.fitText(ctx, String(heading).toUpperCase(), W - pad * 2, headingSize, 800, 'heading', headingSize * 0.5);
      ctx.font = K.font(hf.size, 800, 'heading');
      ctx.fillStyle = theme.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(hf.text, pad, y + hf.size * 0.82);
      // accent underline
      ctx.fillStyle = theme.accent;
      K.roundRect(ctx, pad, y + hf.size * 1.0, Math.min(hf.size * 2.6, W * 0.18), Math.max(2, hf.size * 0.075), 99);
      ctx.fill();
      y += hf.size * 1.45;
    }

    var footerH = opts.footer || (opts.org && opts.org.social && opts.org.social.website) || true
      ? Math.round(H * 0.075) : Math.round(H * 0.03);
    var tableTop = y + Math.round(H * 0.012);
    var tableBottom = H - pad - footerH;
    var available = tableBottom - tableTop;
    var rowCount = Math.max(1, rows.length);
    var headerRowH = Math.round(Math.min(H * 0.045, available / (rowCount + 2) * 0.9));
    var rowH = Math.floor((available - headerRowH) / rowCount);
    rowH = PC.clamp(rowH, 18, Math.round(H * 0.1));

    // Column widths
    var totalFixed = 0;
    var flexible = [];
    cols.forEach(function (col) {
      if (col.key === 'team') flexible.push(col);
      else totalFixed += (col.width || 70);
    });
    var tableW = W - pad * 2;
    var teamW = Math.max(W * 0.2, tableW - totalFixed * (tableW / Math.max(tableW, totalFixed + W * 0.4)));
    // normalise: distribute remaining width proportionally
    var remaining = tableW - teamW;
    var fixedSum = totalFixed || 1;
    var widths = cols.map(function (col) {
      if (col.key === 'team') return teamW;
      return Math.max(38, Math.round((col.width || 70) * (remaining / fixedSum)));
    });
    // correct rounding drift
    var sum = widths.reduce(function (s, w) { return s + w; }, 0);
    widths[widths.length - 1] += tableW - sum;

    var nameSize = PC.clamp(rowH * 0.4, 11, Math.round(H * 0.032));
    var numSize = PC.clamp(rowH * 0.38, 10, Math.round(H * 0.03));
    var headSize = PC.clamp(headerRowH * 0.42, 9, Math.round(H * 0.022));

    // Column header
    var cx = pad;
    ctx.textBaseline = 'middle';
    var headerY = tableTop + headerRowH / 2;
    if (tpl.headerStyle !== 'minimal') {
      K.roundRect(ctx, pad, tableTop, tableW, headerRowH, Math.min(10, headerRowH / 2));
      ctx.fillStyle = theme.headerBg;
      ctx.fill();
    }
    cols.forEach(function (col, i) {
      var w = widths[i];
      var label = (col.label || '').toUpperCase();
      var isNum = col.key !== 'team' && col.key !== 'rank';
      ctx.font = K.font(headSize, 700, 'body');
      ctx.fillStyle = theme.headerText;
      ctx.textAlign = isNum ? 'right' : 'left';
      var tx = isNum ? cx + w - nameSize * 0.5 : cx + (col.key === 'rank' ? w * 0.5 : nameSize * 0.2);
      if (col.key === 'rank') ctx.textAlign = 'center';
      if (label) ctx.fillText(label, tx, headerY + 1);
      cx += w;
    });

    // Rows
    var rowTop = tableTop + headerRowH + Math.max(2, H * 0.004);
    var rowGap = Math.max(1, Math.round(H * 0.0045));
    var rowBoxH = Math.min(rowH - rowGap, (tableBottom - rowTop) / rowCount - rowGap * 0.2);
    rowBoxH = Math.max(14, rowBoxH);

    rows.forEach(function (row, index) {
      var ry = rowTop + index * (rowBoxH + rowGap);
      if (ry + rowBoxH > tableBottom + 1) return;
      var radius = tpl.rowStyle === 'glass' ? Math.min(12, rowBoxH / 3) : tpl.rowStyle === 'lines' ? 0 : Math.min(6, rowBoxH / 4);

      if (tpl.rowStyle === 'lines') {
        if (index > 0) {
          ctx.beginPath();
          ctx.moveTo(pad, ry - rowGap / 2);
          ctx.lineTo(W - pad, ry - rowGap / 2);
          ctx.strokeStyle = theme.border;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      } else {
        K.roundRect(ctx, pad, ry, tableW, rowBoxH, radius);
        ctx.fillStyle = index % 2 === 0 ? theme.rowBg : theme.rowAlt;
        ctx.fill();
        if (tpl.rowStyle === 'glass') {
          ctx.strokeStyle = theme.border;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // top-3 accent
      if (row.rank <= 3) {
        var accentGrad = ctx.createLinearGradient(pad, ry, pad + tableW * 0.35, ry);
        var c = row.rank === 1 ? '#f5b544' : row.rank === 2 ? '#c3ccdd' : '#d98a4f';
        accentGrad.addColorStop(0, K.rgba(c, 0.16));
        accentGrad.addColorStop(1, K.rgba(c, 0));
        ctx.fillStyle = accentGrad;
        K.roundRect(ctx, pad, ry, tableW, rowBoxH, radius);
        ctx.fill();
      }

      var x = pad;
      var midY = ry + rowBoxH / 2;
      cols.forEach(function (col, i) {
        var w = widths[i];
        if (col.key === 'rank') {
          var badgeSize = Math.min(rowBoxH * 0.66, 46);
          drawBadge(ctx, x + (w - badgeSize) / 2, midY - badgeSize / 2, badgeSize, row.rank, theme, badgeStyle);
        } else if (col.key === 'team') {
          var logoBox = Math.min(rowBoxH * 0.62, 40);
          var textX = x + nameSize * 0.2;
          if (design.showLogos !== false && row.logo) {
            K.drawImageCover(ctx, row.logoImg, x + nameSize * 0.15, midY - logoBox / 2, logoBox, logoBox, Math.min(8, logoBox / 4));
            ctx.strokeStyle = theme.border;
            ctx.lineWidth = 1;
            K.roundRect(ctx, x + nameSize * 0.15, midY - logoBox / 2, logoBox, logoBox, Math.min(8, logoBox / 4));
            ctx.stroke();
            textX = x + nameSize * 0.15 + logoBox + nameSize * 0.45;
          }
          var name = design.uppercaseNames ? String(row.name).toUpperCase() : String(row.name);
          var fitted = K.fitText(ctx, name, x + w - textX - nameSize * 0.3, nameSize, 650, 'heading', nameSize * 0.62);
          ctx.font = K.font(fitted.size, 650, 'heading');
          ctx.fillStyle = theme.text;
          ctx.textAlign = 'left';
          ctx.fillText(fitted.text, textX, midY + 1);
        } else {
          var val = cellValue(row, col.key, opts.matchIds);
          ctx.font = K.font(numSize, col.key === 'total' ? 800 : 600, 'mono');
          ctx.fillStyle = col.key === 'total' ? theme.text : theme.muted;
          ctx.textAlign = 'right';
          ctx.fillText(String(val), x + w - nameSize * 0.5, midY + 1);
        }
        x += w;
      });
    });

    // Footer
    var footY = H - pad;
    var footerText = opts.footer !== undefined ? opts.footer
      : (opts.org && opts.org.social && opts.org.social.website) || '';
    var footSize = Math.round(Math.min(W, H) * 0.019);
    if (footerText) {
      var ff = K.fitText(ctx, footerText, W * 0.6, footSize, 500, 'body', footSize * 0.7);
      ctx.font = K.font(ff.size, 500, 'body');
      ctx.fillStyle = theme.muted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(ff.text, pad, footY - footSize * 0.2);
    }
    var stamp = opts.stamp || '';
    if (stamp) {
      ctx.font = K.font(footSize, 600, 'body');
      ctx.fillStyle = theme.muted;
      ctx.textAlign = 'right';
      ctx.fillText(stamp, W - pad, footY - footSize * 0.2);
    }

    ctx.restore();
  }

  PC.tableTemplates = TEMPLATES;
  PC.tableRenderer = {
    templates: TEMPLATES,
    byId: templateById,
    render: render,
    cellValue: cellValue,
    visibleColumns: visibleColumns
  };
})(typeof window !== 'undefined' ? window : globalThis);
