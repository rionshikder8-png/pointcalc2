/* ==========================================================================
   View — AI Assistant (local analytics + optional provider)
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;
  var t = PC.t;
  var V = PC.viewKit;

  var providerStatus = { configured: false, vision: false, reason: '', model: '' };

  function chatLog(project) {
    project.meta.aiChat = Array.isArray(project.meta.aiChat) ? project.meta.aiChat.slice(-40) : [];
    return project.meta.aiChat;
  }

  function renderMessage(msg) {
    var lines = String(msg.text || '').split('\n');
    var html = '';
    var list = [];
    function flushList() {
      if (list.length) {
        html += '<ul>' + list.map(function (li) { return '<li>' + li + '</li>'; }).join('') + '</ul>';
        list = [];
      }
    }
    lines.forEach(function (line) {
      var trimmed = line.trim();
      if (!trimmed) { flushList(); return; }
      if (trimmed.indexOf('• ') === 0) {
        list.push(PC.escapeHtml(trimmed.slice(2)));
      } else {
        flushList();
        html += '<p>' + PC.escapeHtml(trimmed).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>') + '</p>';
      }
    });
    flushList();
    return '<div class="msg msg--' + (msg.role === 'user' ? 'user' : 'assistant') + '">' +
      '<div class="msg__avatar">' + PC.icon(msg.role === 'user' ? 'user' : 'ai', { size: 15 }) + '</div>' +
      '<div class="msg__bubble">' + html +
        (msg.meta ? '<div class="msg__meta">' + PC.escapeHtml(msg.meta) + '</div>' : '') +
      '</div>' +
    '</div>';
  }

  function contextSummary(project, result) {
    if (!project || !result) return '';
    var lines = [];
    lines.push('Tournament: ' + (project.title || project.name));
    lines.push('Teams: ' + project.teams.length + ', matches: ' + project.matches.length + ', completed: ' + result.stats.completedMatches);
    lines.push('Scoring: kill = ' + result.config.killPoints + ' pt, placement table = [' + result.config.placement.join(', ') + ']');
    lines.push('Standings:');
    result.rows.slice(0, 12).forEach(function (r) {
      lines.push('#' + r.rank + ' ' + r.name + ' — ' + r.total + ' pts, ' + r.kills + ' kills, ' + r.played + ' matches');
    });
    return lines.join('\n');
  }

  function render(root) {
    var project = PC.store.project;
    var result = PC.store.result;
    var log = project ? chatLog(project) : [];
    var analysis = PC.aiEngine.analyze(project, result);

    var chips = ['ai.q.standings', 'ai.q.top5', 'ai.q.kills', 'ai.q.compare', 'ai.q.why', 'ai.q.mvp'].map(function (key) {
      return '<button class="chip" data-prompt="' + PC.escapeAttr(t(key)) + '">' + PC.escapeHtml(t(key)) + '</button>';
    }).join('');

    root.innerHTML =
      V.head({
        eyebrow: t('nav.ai'),
        title: t('ai.title'),
        sub: t('ai.sub'),
        actions:
          '<button class="btn" data-action="clear-chat">' + PC.icon('trash', { size: 16 }) + PC.escapeHtml(t('ai.clear')) + '</button>' +
          '<button class="btn btn--primary" data-action="goto-settings">' + PC.icon('settings', { size: 16 }) + PC.escapeHtml(t('ai.providerSettings')) + '</button>'
      }) +
      '<div class="ai-layout">' +
        '<div class="stack">' +
          '<div class="chat">' +
            '<div class="chat__log" id="chatLog">' +
              (log.length ? log.map(renderMessage).join('') :
                '<div class="msg msg--assistant"><div class="msg__avatar">' + PC.icon('ai', { size: 15 }) + '</div>' +
                '<div class="msg__bubble"><p>' + PC.escapeHtml(t('ai.localOnlyNote')) + '</p></div></div>') +
            '</div>' +
            '<div class="prompt-chips">' + chips + '</div>' +
            '<form class="chat__form" id="chatForm">' +
              '<textarea class="textarea" id="chatInput" rows="1" placeholder="' + PC.escapeAttr(t('ai.placeholder')) + '"></textarea>' +
              '<button class="btn btn--primary btn--icon" type="submit" title="' + PC.escapeAttr(t('ai.send')) + '">' + PC.icon('send', { size: 17 }) + '</button>' +
            '</form>' +
          '</div>' +
          V.panel({
            title: t('ai.analysis'),
            sub: t('ai.analysisText'),
            icon: 'chart',
            body: analysis.empty
              ? '<p class="text-sm muted">' + PC.escapeHtml(t('standings.noData')) + '</p>'
              : '<div class="grid grid--3">' +
                  V.stat({ label: t('ai.best'), value: analysis.best ? analysis.best.name : '—', meta: analysis.best ? analysis.best.total + ' ' + t('common.points') : '', icon: 'trophy', accent: true }) +
                  V.stat({ label: t('ai.highestKills'), value: analysis.topKills ? analysis.topKills.name : '—', meta: analysis.topKills ? analysis.topKills.kills + ' ' + t('common.kills') : '', icon: 'target' }) +
                  V.stat({ label: t('ai.consistent'), value: analysis.consistent ? analysis.consistent.name : '—', icon: 'chart' }) +
                '</div>' +
                '<div class="stack" style="margin-top:var(--sp-4)">' +
                  analysis.lines.map(function (line) {
                    return '<div class="notice">' + PC.icon('info', { size: 16 }) + '<div>' + PC.escapeHtml(line) + '</div></div>';
                  }).join('') +
                '</div>'
          }) +
          V.panel({
            title: t('ai.screenshot'),
            sub: t('ai.screenshotHint'),
            icon: 'camera',
            body:
              '<div class="row row--wrap">' +
                '<button class="btn btn--primary" data-action="ocr-upload">' + PC.icon('upload', { size: 16 }) + PC.escapeHtml(t('ai.uploadScreenshot')) + '</button>' +
                '<span class="chip" id="ocrChip">' + PC.escapeHtml(t('common.unavailable')) + '</span>' +
              '</div>' +
              '<div class="notice notice--warn" style="margin-top:var(--sp-3)" id="ocrNotice">' +
                PC.icon('alert', { size: 16 }) + '<div>' + PC.escapeHtml(t('ai.noProviderText')) + '</div></div>'
          }) +
        '</div>' +
        '<div class="stack">' +
          V.panel({
            title: t('ai.status'), icon: 'ai',
            body:
              '<div class="stack">' +
                '<div class="ai-status" data-state="on"><span class="ai-status__dot"></span><span>' +
                  PC.escapeHtml(t('ai.localEngine')) + ' — ' + PC.escapeHtml(t('ai.localEngineOn')) + '</span></div>' +
                '<div class="ai-status" id="providerStatus" data-state="off"><span class="ai-status__dot"></span><span id="providerText">' +
                  PC.escapeHtml(t('common.loading')) + '</span></div>' +
                '<p class="text-xs muted" style="line-height:1.55">' + PC.escapeHtml(t('ai.providerNote')) + '</p>' +
              '</div>'
          }) +
          V.panel({
            title: t('ai.design'), sub: t('ai.designHint'), icon: 'palette',
            body:
              '<div class="stack">' +
                '<textarea class="textarea" id="designBrief" rows="3" placeholder="' + PC.escapeAttr(t('ai.designPlaceholder')) + '"></textarea>' +
                '<button class="btn btn--soft btn--block" data-action="design-suggest">' + PC.icon('spark', { size: 15 }) +
                  PC.escapeHtml(t('ai.suggest')) + '</button>' +
                '<div id="designOut"></div>' +
              '</div>'
          }) +
          V.panel({
            title: t('ai.providerSettings'), icon: 'sliders',
            body:
              '<div class="stack">' +
                '<div class="field"><label class="field__label">' + PC.escapeHtml(t('ai.endpoint')) + '</label>' +
                  '<input class="input" id="aiEndpoint" value="' + PC.escapeAttr(PC.store.prefs.aiEndpoint || 'server/api/ai.php') + '"></div>' +
                '<p class="text-xs muted">' + PC.escapeHtml(t('ai.keyNote')) + '</p>' +
                '<button class="btn btn--sm btn--block" data-action="test-provider">' + PC.icon('refresh', { size: 14 }) +
                  PC.escapeHtml(t('ai.test')) + '</button>' +
                '<div id="testOut" class="text-xs muted"></div>' +
              '</div>'
          }) +
        '</div>' +
      '</div>';

    /* ------------------------------- chat --------------------------------- */
    var logEl = root.querySelector('#chatLog');
    var input = root.querySelector('#chatInput');
    var form = root.querySelector('#chatForm');

    function appendMessage(msg) {
      if (!logEl.querySelector('.msg--assistant') && logEl.children.length === 1 && !logEl.querySelector('.msg__meta')) {
        // leave the intro bubble in place
      }
      logEl.insertAdjacentHTML('beforeend', renderMessage(msg));
      logEl.scrollTop = logEl.scrollHeight;
      PC.icons.mount(logEl);
    }

    function storeMessage(msg) {
      PC.store.update(function (p) {
        var list = chatLog(p);
        list.push(msg);
        p.meta.aiChat = list.slice(-40);
      }, { render: false, recompute: false });
    }

    function send(text) {
      var question = String(text || '').trim();
      if (!question) return;
      var userMsg = { role: 'user', text: question };
      appendMessage(userMsg);
      storeMessage(userMsg);
      input.value = '';

      var typing = PC.ui.el('<div class="msg msg--assistant"><div class="msg__avatar">' + PC.icon('ai', { size: 15 }) +
        '</div><div class="msg__bubble">' + PC.escapeHtml(t('ai.thinking')) + '</div></div>');
      logEl.appendChild(typing);
      logEl.scrollTop = logEl.scrollHeight;

      var localAnswer = PC.aiEngine.answer(question, PC.store.project, PC.store.result);

      function finish(msg) {
        if (typing.parentNode) typing.parentNode.removeChild(typing);
        appendMessage(msg);
        storeMessage(msg);
      }

      if (!providerStatus.configured) {
        setTimeout(function () {
          finish({
            role: 'assistant',
            text: localAnswer.text,
            meta: t('ai.localEngine') + ' · ' + t('ai.providerOff')
          });
        }, 220);
        return;
      }

      var system = 'You are a tournament assistant inside PointCalc 2.0. Answer only from the tournament data below. ' +
        'Be concise, use the same language as the question, and never invent numbers.\n\n' + contextSummary(PC.store.project, PC.store.result);
      PC.aiClient.chat([{ role: 'user', content: question }], system).then(function (res) {
        if (res.ok) {
          finish({ role: 'assistant', text: res.text, meta: providerStatus.model || 'AI' });
        } else {
          finish({
            role: 'assistant',
            text: localAnswer.text,
            meta: t('ai.localEngine') + ' · ' + (res.error || '')
          });
        }
      });
    }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      send(input.value);
    });
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && !ev.shiftKey) {
        ev.preventDefault();
        send(input.value);
      }
    });

    V.on(root, '[data-prompt]', 'click', function (ev, node) {
      send(node.getAttribute('data-prompt'));
    });

    V.on(root, '[data-action="clear-chat"]', 'click', function () {
      PC.store.update(function (p) { p.meta.aiChat = []; }, { render: false });
      PC.router.render();
    });

    V.on(root, '[data-action="goto-settings"]', 'click', function () { PC.router.go('settings'); });

    /* ---------------------------- provider status ------------------------- */
    var statusEl = root.querySelector('#providerStatus');
    var statusText = root.querySelector('#providerText');
    var ocrChip = root.querySelector('#ocrChip');
    var ocrNotice = root.querySelector('#ocrNotice');

    PC.aiClient.status().then(function (status) {
      providerStatus = status;
      statusEl.setAttribute('data-state', status.configured ? 'on' : 'off');
      statusText.textContent = status.configured
        ? t('ai.providerOn') + (status.model ? ' · ' + status.model : '')
        : t('ai.providerOff');
      if (ocrChip) {
        ocrChip.textContent = status.configured && status.vision ? t('ai.providerOn') : t('common.unavailable');
        ocrChip.className = 'chip ' + (status.configured && status.vision ? 'chip--green' : 'chip--amber');
      }
      if (ocrNotice) ocrNotice.hidden = !!(status.configured && status.vision);
    });

    V.on(root, '[data-action="test-provider"]', 'click', function () {
      var out = root.querySelector('#testOut');
      out.textContent = t('common.loading');
      PC.aiClient.test().then(function (res) {
        out.textContent = res.ok ? t('ai.testOk') : t('ai.testFail') + (res.error ? ' · ' + res.error : '');
        out.style.color = res.ok ? '#4ade80' : '#ff8a94';
        PC.aiClient.reset();
      });
    });

    var endpointInput = root.querySelector('#aiEndpoint');
    endpointInput.addEventListener('change', function () {
      PC.store.setPref('aiEndpoint', endpointInput.value.trim());
      PC.aiClient.reset();
      PC.aiClient.status(true).then(function (status) {
        providerStatus = status;
        statusEl.setAttribute('data-state', status.configured ? 'on' : 'off');
        statusText.textContent = status.configured ? t('ai.providerOn') : t('ai.providerOff');
      });
    });

    /* ------------------------------- OCR ---------------------------------- */
    V.on(root, '[data-action="ocr-upload"]', 'click', function () {
      if (!providerStatus.configured) {
        PC.ui.toast(t('ai.noProvider'), 'warn');
        return;
      }
      if (!providerStatus.vision) {
        PC.ui.toast(t('ai.visionUnavailable'), 'warn');
        return;
      }
      V.askImage({ maxDim: 1600 }).then(function (res) {
        if (!res) return;
        PC.ui.toast(t('ai.extracting'), 'info', 2000);
        var prompt = 'Extract the battle-royale result table from this screenshot. Return ONLY a JSON array of objects ' +
          'with keys position (number), team (string), kills (number). No commentary.';
        PC.aiClient.vision(res.dataUrl, prompt).then(function (out) {
          if (!out.ok) {
            PC.ui.toast(t('ai.extractFailed'), 'error', 4200);
            return;
          }
          var normalized = PC.aiEngine.normalizeExtractedRows(out.rows, PC.store.project);
          reviewExtracted(normalized);
        });
      });
    });

    function reviewExtracted(normalized) {
      var project = PC.store.project;
      var body = PC.ui.el(
        '<div class="stack">' +
          '<div class="notice notice--warn">' + PC.icon('alert', { size: 16 }) + '<div>' + PC.escapeHtml(t('ai.reviewHint')) + '</div></div>' +
          '<div class="field"><label class="field__label">' + PC.escapeHtml(t('mvp.match')) + '</label>' +
            '<select class="select" data-role="match">' + project.matches.map(function (m) {
              return '<option value="' + PC.escapeAttr(m.id) + '">' + PC.escapeHtml(m.name) + '</option>';
            }).join('') + '</select></div>' +
          '<div class="stack" style="gap:6px;max-height:44dvh;overflow:auto">' +
            normalized.rows.map(function (row, i) {
              return '<div class="ocr-row" data-row="' + i + '">' +
                '<input class="input input--sm input--num" type="number" min="1" max="200" value="' + row.position + '" data-role="pos">' +
                '<select class="select input--sm" data-role="team">' +
                  '<option value="">' + PC.escapeHtml(row.teamName) + '</option>' +
                  project.teams.map(function (team) {
                    return '<option value="' + PC.escapeAttr(team.id) + '"' + (team.id === row.teamId ? ' selected' : '') + '>' +
                      PC.escapeHtml(team.name) + '</option>';
                  }).join('') + '</select>' +
                '<input class="input input--sm input--num" type="number" min="0" max="9999" value="' + row.kills + '" data-role="kills">' +
                '<span class="text-xs muted">' + (row.teamId ? '✓' : '—') + '</span>' +
                '<button class="icon-btn" data-role="drop">' + PC.icon('x', { size: 14 }) + '</button>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>'
      );
      var modal = PC.ui.modal({
        title: t('ai.review'),
        size: 'wide',
        body: body,
        actions: [
          { label: t('common.cancel'), variant: 'ghost' },
          {
            label: t('ai.import'),
            variant: 'primary',
            icon: 'check',
            onClick: function (controller, box) {
              var matchId = box.querySelector('[data-role="match"]').value;
              var count = 0;
              PC.store.update(function (p) {
                var match = p.matches.filter(function (m) { return m.id === matchId; })[0];
                if (!match) return;
                box.querySelectorAll('[data-row]').forEach(function (rowEl) {
                  var teamId = rowEl.querySelector('[data-role="team"]').value;
                  if (!teamId) return;
                  var entry = match.results.filter(function (r) { return r.teamId === teamId; })[0];
                  if (!entry) {
                    entry = { teamId: teamId, position: 0, kills: 0, bonus: 0, penalty: 0 };
                    match.results.push(entry);
                  }
                  entry.position = PC.clamp(PC.toInt(rowEl.querySelector('[data-role="pos"]').value, 0), 0, 200);
                  entry.kills = PC.clamp(PC.toInt(rowEl.querySelector('[data-role="kills"]').value, 0), 0, 9999);
                  count++;
                });
                p.meta.selectedMatch = matchId;
              });
              controller.close();
              PC.router.go('matches');
              PC.ui.toast(t('ai.imported', { n: count, match: '' }), 'success');
            }
          }
        ]
      });
      body.querySelectorAll('[data-row]').forEach(function (rowEl) {
        rowEl.querySelector('[data-role="drop"]').addEventListener('click', function () { rowEl.remove(); });
      });
      return modal;
    }

    /* --------------------------- design assistant ------------------------- */
    V.on(root, '[data-action="design-suggest"]', 'click', function () {
      var brief = root.querySelector('#designBrief').value.trim();
      var out = root.querySelector('#designOut');
      if (!brief) { root.querySelector('#designBrief').focus(); return; }
      out.innerHTML = '<p class="text-xs muted">' + PC.escapeHtml(t('ai.thinking')) + '</p>';
      var local = PC.aiEngine.designSuggest(brief, project);

      function paint(text, meta) {
        out.innerHTML = '<div class="notice">' + PC.icon('spark', { size: 16 }) + '<div style="white-space:pre-line">' +
          PC.escapeHtml(text) + '</div></div>' +
          '<div class="row" style="margin-top:8px">' +
            '<button class="btn btn--sm btn--soft btn--block" data-apply-preset="' + local.preset + '">' +
              PC.icon('image', { size: 14 }) + PC.escapeHtml(t('graphics.preset.' + local.preset)) + '</button>' +
          '</div>' +
          (meta ? '<div class="text-xs muted" style="margin-top:6px">' + PC.escapeHtml(meta) + '</div>' : '');
        PC.icons.mount(out);
        var btn = out.querySelector('[data-apply-preset]');
        if (btn) {
          btn.addEventListener('click', function () {
            PC.store.update(function (p) { p.meta.pendingPreset = btn.getAttribute('data-apply-preset'); }, { render: false });
            PC.router.go('graphics');
          });
        }
      }

      if (!providerStatus.configured) {
        paint(local.text, t('ai.localEngine'));
        return;
      }
      var system = 'You are an esports graphics art director. Give a short, concrete layout brief: palette with hex values, ' +
        'typography sizes, layout structure, and contrast advice. Maximum 8 lines. Tournament: ' +
        (project ? (project.title || project.name) : 'unknown') + '.';
      PC.aiClient.chat([{ role: 'user', content: brief }], system).then(function (res) {
        paint(res.ok ? res.text : local.text, res.ok ? providerStatus.model : t('ai.localEngine'));
      });
    });
  }

  PC.router.register('ai', { render: render });
  PC.views.aiReview = function (rows) { /* exposed for tests */ };
})(typeof window !== 'undefined' ? window : globalThis);
