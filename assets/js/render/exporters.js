/* ==========================================================================
   PointCalc 2.0 — export centre (PNG / JPG / PDF / CSV / JSON)
   No external libraries: PDF is written by hand with an embedded JPEG.
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;

  function safeName(name) {
    return PC.slug(name || 'pointcalc').slice(0, 48) || 'pointcalc';
  }

  function stamp() {
    var d = new Date();
    return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') +
      '-' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise(function (resolve, reject) {
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (blob) resolve(blob);
          else reject(new Error('blob-failed'));
        }, type, quality);
      } else {
        try {
          var dataUrl = canvas.toDataURL(type, quality);
          var bin = atob(dataUrl.split(',')[1]);
          var bytes = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          resolve(new Blob([bytes], { type: type }));
        } catch (e) { reject(e); }
      }
    });
  }

  /** Re-render at a different pixel scale. */
  function rescale(canvas, scale, background) {
    var s = Math.max(0.25, Math.min(6, Number(scale) || 1));
    if (s === 1) return canvas;
    var out = document.createElement('canvas');
    out.width = Math.round(canvas.width * s);
    out.height = Math.round(canvas.height * s);
    var ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, out.width, out.height);
    }
    ctx.drawImage(canvas, 0, 0, out.width, out.height);
    return out;
  }

  function downloadCanvas(canvas, options) {
    options = options || {};
    var format = options.format === 'jpg' ? 'jpeg' : 'png';
    var mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    var scale = options.scale || 1;
    var target = canvas;
    if (scale !== 1 || format === 'jpeg') {
      target = rescale(canvas, scale, format === 'jpeg' ? (options.background || '#0a0c14') : null);
    }
    var filename = (options.filename || 'pointcalc-graphic') + '-' + stamp() + '.' + (format === 'jpeg' ? 'jpg' : 'png');
    return canvasToBlob(target, mime, options.quality || 0.92).then(function (blob) {
      PC.download(blob, filename);
      return { blob: blob, filename: filename, size: blob.size };
    });
  }

  /* --------------------------------- PDF ---------------------------------- */
  function buildPdf(jpegBytes, imgW, imgH, meta) {
    meta = meta || {};
    var pageW = 841.89, pageH = 595.28; // A4 landscape
    var margin = 28;
    var availW = pageW - margin * 2;
    var availH = pageH - margin * 2;
    var scale = Math.min(availW / imgW, availH / imgH);
    var drawW = imgW * scale;
    var drawH = imgH * scale;
    var x = (pageW - drawW) / 2;
    var y = (pageH - drawH) / 2;

    var encoder = new TextEncoder();
    var chunks = [];
    var offsets = [];
    var length = 0;

    function push(data) {
      var bytes = typeof data === 'string' ? encoder.encode(data) : data;
      chunks.push(bytes);
      length += bytes.length;
    }
    function obj(index, body) {
      offsets[index] = length;
      push(index + ' 0 obj\n' + body + '\nendobj\n');
    }

    var title = String(meta.title || 'PointCalc standings').replace(/[()\\]/g, ' ');
    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pageW.toFixed(2) + ' ' + pageH.toFixed(2) +
      '] /Resources << /XObject << /Im0 5 0 R >> /ProcSet [/PDF /ImageC] >> /Contents 4 0 R >>');

    var content = 'q\n' + drawW.toFixed(2) + ' 0 0 ' + drawH.toFixed(2) + ' ' + x.toFixed(2) + ' ' + y.toFixed(2) +
      ' cm\n/Im0 Do\nQ\n';
    obj(4, '<< /Length ' + encoder.encode(content).length + ' >>\nstream\n' + content + 'endstream');

    offsets[5] = length;
    push('5 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + imgW + ' /Height ' + imgH +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpegBytes.length + ' >>\nstream\n');
    push(jpegBytes);
    push('\nendstream\nendobj\n');

    var infoIndex = 6;
    obj(infoIndex, '<< /Title (' + title + ') /Producer (PointCalc 2.0) /Creator (PointCalc 2.0) >>');

    var xrefStart = length;
    var count = infoIndex + 1;
    var xref = 'xref\n0 ' + count + '\n0000000000 65535 f \n';
    for (var i = 1; i < count; i++) {
      xref += String(offsets[i] || 0).padStart(10, '0') + ' 00000 n \n';
    }
    push(xref);
    push('trailer\n<< /Size ' + count + ' /Root 1 0 R /Info ' + infoIndex + ' 0 R >>\nstartxref\n' + xrefStart + '\n%%EOF');

    return new Blob(chunks, { type: 'application/pdf' });
  }

  function pdfFromCanvas(canvas, options) {
    options = options || {};
    var scaled = rescale(canvas, options.scale || 1, '#0a0c14');
    return canvasToBlob(scaled, 'image/jpeg', options.quality || 0.94).then(function (blob) {
      return blob.arrayBuffer();
    }).then(function (buffer) {
      var pdf = buildPdf(new Uint8Array(buffer), scaled.width, scaled.height, { title: options.title });
      var filename = (options.filename || 'pointcalc-sheet') + '-' + stamp() + '.pdf';
      PC.download(pdf, filename);
      return { blob: pdf, filename: filename };
    });
  }

  /* --------------------------------- CSV ---------------------------------- */
  function csvStandings(project, result) {
    var rows = [];
    var header = ['Rank', 'Team', 'Played', 'Kills', 'Placement', 'Bonus', 'Penalty', 'Total'];
    (project.matches || []).forEach(function (m, i) { header.push('M' + (i + 1)); });
    rows.push(header);
    (result.rows || []).forEach(function (row) {
      var line = [row.rank, row.name, row.played, row.kills, row.placement, row.bonus, row.penalty, row.total];
      (project.matches || []).forEach(function (m) {
        line.push(row.matchPoints[m.id] === undefined ? '' : row.matchPoints[m.id]);
      });
      rows.push(line);
    });
    return '\uFEFF' + PC.csv(rows);
  }

  function csvMatches(project, result) {
    var rows = [['Match', 'Status', 'Position', 'Team', 'Kills', 'Placement', 'Kill points', 'Bonus', 'Penalty', 'Total']];
    (result.matches || []).forEach(function (match) {
      if (!match.entries.length) {
        rows.push([match.name, match.status, '', '', '', '', '', '', '', '']);
        return;
      }
      match.entries.forEach(function (e) {
        rows.push([match.name, match.status, e.position || '', e.teamName, e.kills, e.placement, e.killPoints, e.bonus, e.penalty, e.total]);
      });
    });
    return '\uFEFF' + PC.csv(rows);
  }

  function downloadCsv(text, filename) {
    PC.downloadText(text, (filename || 'pointcalc') + '-' + stamp() + '.csv', 'text/csv;charset=utf-8');
  }

  function downloadJson(obj, filename) {
    var text = JSON.stringify(obj, null, 2);
    PC.downloadText(text, (filename || 'pointcalc-backup') + '-' + stamp() + '.json', 'application/json');
    return text.length;
  }

  function readJsonFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('no-file'));
      if (file.size > 24 * 1024 * 1024) return reject(new Error('too-large'));
      if (!/\.json$/i.test(file.name) && file.type !== 'application/json' && file.type !== 'text/plain') {
        return reject(new Error('type'));
      }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('read')); };
      reader.onload = function () {
        var parsed = PC.safeParse(String(reader.result || ''), null);
        if (!parsed) return reject(new Error('parse'));
        resolve(parsed);
      };
      reader.readAsText(file);
    });
  }

  PC.exporters = {
    canvasToBlob: canvasToBlob,
    rescale: rescale,
    downloadCanvas: downloadCanvas,
    pdfFromCanvas: pdfFromCanvas,
    buildPdf: buildPdf,
    csvStandings: csvStandings,
    csvMatches: csvMatches,
    downloadCsv: downloadCsv,
    downloadJson: downloadJson,
    readJsonFile: readJsonFile,
    safeName: safeName,
    stamp: stamp
  };
})(typeof window !== 'undefined' ? window : globalThis);
