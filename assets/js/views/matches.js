/* ==========================================================================
   View — Match Management (results entry, live totals, paste import)
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;
  var t = PC.t;
  var V = PC.viewKit;

  function selectedId(project) {
    var id = project.meta.selectedMatch;
    var exists = project.matches.some(function (m) { return m.id === id; });
    if (!exists) id = project.matches[0] ? project.matches[0].id : null;
    return id;
  }

  function getMatch(project, id) {
    return project.matches.filter(function (m) { return m.id === id; })[0] || null;
  }

  function entryFor(match, teamId) {
    return (match.results || []).filter(function (r) { return r.teamId === teamId; })[0] || null;
  }

  function resultRow(project, team, match, index) {
    var entry = entryFor(match, team.id);
    var pts = PC.scoring.entryPoints(project.scoring, entry || {});
    return '<div class="result-row" data-team="' + PC.escapeAttr(team.id) + '"' + (entry ? '' : ' data-missing="true"') + '>' +
      '<span class="mono text-xs muted" style="text-align:center">' + (index + 1) + '</span>' +
      '<div class="result-row__team">' +
        V.teamLogo(team, 24) +
        '<span class="cell-team__name">' + PC.escapeHtml(team.name) + '</span>' +
      '</div>' +
      '<input class="input input--sm input--num" type="number" min="0" max="200" step="1" inputmode="numeric" ' +
        'data-field="position" value="' + (entry ? entry.position : '') + '" aria-label="' + PC.escapeAttr(t('common.position')) + '">' +
      '<input class="input input--sm input--num" type="number" min="0" max="9999" step="1" inputmode="numeric" ' +
        'data-field="kills" value="' + (entry ? entry.kills : '') + '" aria-label="' + PC.escapeAttr(t('common.kills')) + '">' +
      '<input class="input input--sm input--num" type="number" min="0" max="9999" step="1" inputmode="numeric" ' +
        'data-field="bonus" value="' + (entry ? entry.bonus : '') + '" aria-label="' + PC.escapeAttr(t('matches.bonus')) + '">' +
      '<input class="input input--sm input--num" type="number" min="0" max="9999" step="1" inputmode="numeric" ' +
        'data-field="penalty" value="' + (entry ? entry.penalty : '') + '" aria-label="' + PC.escapeAttr(t('matches.penalty')) + '">' +
      '<span class="result-row__total" data-total>' + pts.total + '</span>' +
    '</div>';
  }

  function render(root) {
    var project = PC.store.project;
    if (!project) { PC.router.go('workspace'); return; }
    if (!project.teams.length) {
      root.innerHTML = V.head({ eyebrow: t('nav.matches'), title: t('matches.title'), sub: t('matches.sub') }) +
        V.panel({ body: V.empty({
          icon: 'users', title: t('teams.empty'), text: t('teams.emptyText'),
          action: '<button class="btn btn--primary" data-action="goto-teams">' + PC.icon('users', { size: 16 }) + t('nav.teams') + '</button>'
        }) });
      V.on(root, '[data-action="goto-teams"]', 'click', function () { PC.router.go('teams'); });
      return;
    }

    var matchId = selectedId(project);
    var match = matchId ? getMatch(project, matchId) : null;
    if (match) project.meta.selectedMatch = matchId;

    var listHtml = project.matches.length
      ? project.matches.map(function (m, i) {
          var entered = (m.results || []).filter(function (r) { return r.position > 0; }).length;
          return '<button class="match-item" data-match="' + PC.escapeAttr(m.id) + '" aria-current="' + (m.id === matchId) + '">' +
            '<span class="match-item__idx">' + (i + 1) + '</span>' +
            '<span class="match-item__body">' +
              '<span class="match-item__name">' + PC.escapeHtml(m.name) + '</span>' +
              '<span class="match-item__meta">' + entered + '/' + project.teams.length + ' · ' +
                PC.escapeHtml(m.status === 'completed' ? t('matches.statusCompleted') : t('matches.statusPending')) + '</span>' +
            '</span>' +
            (m.status === 'completed' ? '<span class="chip chip--green" style="height:20px;font-size:9px">' + PC.escapeHtml(t('common.completed')) + '</span>' : '') +
          '</button>';
        }).join('')
      : '';

    var editorHtml = '';
    if (!project.matches.length) {
      editorHtml = V.panel({
        body: V.empty({
          icon: 'target', title: t('matches.empty'), text: t('matches.emptyText'),
          action: '<button class="btn btn--primary" data-action="add-match">' + PC.icon('plus', { size: 16 }) + t('matches.add') + '</button>'
        })
      });
    } else if (!match) {
      editorHtml = V.panel({ body: V.empty({ icon: 'target', title: t('matches.select') }) });
    } else {
      var enteredCount = (match.results || []).filter(function (r) { return r.position > 0; }).length;
      var dupPositions = {};
      (match.results || []).forEach(function (r) {
        if (r.position > 0) dupPositions[r.position] = (dupPositions[r.position] || 0) + 1;
      });
      var dupCount = Object.keys(dupPositions).filter(function (k) { return dupPositions[k] > 1; }).length;

      editorHtml =
        V.panel({
          title: match.name,
          sub: t('matches.progress', { done: enteredCount, total: project.teams.length }),
          icon: 'target',
          actions:
            '<div class="segmented" role="group">' +
              '<button class="segmented__item" data-action="set-status" data-status="pending" aria-pressed="' +
                (match.status !== 'completed') + '">' + PC.escapeHtml(t('matches.statusPending')) + '</button>' +
              '<button class="segmented__item" data-action="set-status" data-status="completed" aria-pressed="' +
                (match.status === 'completed') + '">' + PC.escapeHtml(t('matches.statusCompleted')) + '</button>' +
            '</div>' +
            '<button class="btn btn--sm btn--icon" data-action="match-up" title="' + PC.escapeAttr(t('teams.moveUp')) + '">' + PC.icon('arrow-up', { size: 15 }) + '</button>' +
            '<button class="btn btn--sm btn--icon" data-action="match-down" title="' + PC.escapeAttr(t('teams.moveDown')) + '">' + PC.icon('arrow-down', { size: 15 }) + '</button>' +
            '<button class="btn btn--sm btn--icon" data-action="duplicate-match" title="' + PC.escapeAttr(t('matches.duplicate')) + '">' + PC.icon('copy', { size: 15 }) + '</button>' +
            '<button class="btn btn--sm btn--icon btn--danger" data-action="delete-match" title="' + PC.escapeAttr(t('common.delete')) + '">' + PC.icon('trash', { size: 15 }) + '</button>',
          body:
            '<div class="stack">' +
              '<div class="grid grid--2">' +
                '<div class="field"><label class="field__label">' + PC.escapeHtml(t('matches.name')) + '</label>' +
                  '<input class="input" data-match-field="name" value="' + PC.escapeAttr(match.name) + '" maxlength="80"></div>' +
                '<div class="field"><label class="field__label">' + PC.escapeHtml(t('matches.notes')) + '</label>' +
                  '<input class="input" data-match-field="notes" value="' + PC.escapeAttr(match.notes || '') +
                    '" placeholder="' + PC.escapeAttr(t('matches.notesPlaceholder')) + '" maxlength="300"></div>' +
              '</div>' +
              '<div class="row row--wrap row--between">' +
                '<span class="chip chip--blue">' + PC.escapeHtml(t('matches.killValue', { n: project.scoring.killPoints })) + '</span>' +
                '<span class="text-xs muted">' + PC.escapeHtml(t('matches.positionHint')) + '</span>' +
              '</div>' +
              (dupCount ? '<div class="notice notice--warn">' + PC.icon('alert', { size: 16 }) + '<div>' +
                PC.escapeHtml(t('matches.autoRank')) + '</div></div>' : '') +
              '<div class="result-grid" id="resultGrid">' +
                '<div class="result-row result-row--head">' +
                  '<span></span><span>' + PC.escapeHtml(t('common.team')) + '</span>' +
                  '<span style="text-align:center">' + PC.escapeHtml(t('matches.placement')) + '</span>' +
                  '<span style="text-align:center">' + PC.escapeHtml(t('common.kills')) + '</span>' +
                  '<span style="text-align:center">' + PC.escapeHtml(t('matches.bonus')) + '</span>' +
                  '<span style="text-align:center">' + PC.escapeHtml(t('matches.penalty')) + '</span>' +
                '</div>' +
                project.teams.map(function (team, i) { return resultRow(project, team, match, i); }).join('') +
              '</div>' +
              '<div class="row row--wrap row--between">' +
                '<div class="row row--wrap">' +
                  '<button class="btn btn--sm" data-action="fill-all">' + PC.icon('hash', { size: 15 }) + PC.escapeHtml(t('matches.addResult')) + '</button>' +
                  '<button class="btn btn--sm" data-action="toggle-paste">' + PC.icon('file-text', { size: 15 }) + PC.escapeHtml(t('matches.pasteTitle')) + '</button>' +
                  '<button class="btn btn--sm btn--danger" data-action="clear-results">' + PC.icon('x', { size: 15 }) + PC.escapeHtml(t('matches.clearResults')) + '</button>' +
                '</div>' +
                '<span class="text-xs muted">' + PC.escapeHtml(t('data.autoSaved')) + '</span>' +
              '</div>' +
              '<div id="pasteBox" hidden>' +
                '<div class="field">' +
                  '<label class="field__label">' + PC.escapeHtml(t('matches.pasteTitle')) + '</label>' +
                  '<textarea class="textarea" id="pasteArea" rows="6" placeholder="' +
                    PC.escapeAttr(t('matches.pastePlaceholder')) + '" spellcheck="false"></textarea>' +
                  '<span class="field__hint">' + PC.escapeHtml(t('matches.pasteHint')) + '</span>' +
                '</div>' +
                '<div class="row row--end" style="margin-top:8px">' +
                  '<button class="btn btn--sm" data-action="parse-paste">' + PC.icon('search', { size: 15 }) + PC.escapeHtml(t('matches.parse')) + '</button>' +
                '</div>' +
              '</div>' +
            '</div>'
        });
    }

    root.innerHTML =
      V.head({
        eyebrow: t('nav.matches'),
        title: t('matches.title'),
        sub: t('matches.sub'),
        actions:
          '<button class="btn" data-action="goto-standings">' + PC.icon('list', { size: 16 }) + PC.escapeHtml(t('nav.standings')) + '</button>' +
          '<button class="btn btn--primary" data-action="add-match">' + PC.icon('plus', { size: 16 }) + PC.escapeHtml(t('matches.add')) + '</button>'
      }) +
      '<div class="match-layout">' +
        V.panel({
          title: t('common.matches'),
          sub: t('workspace.stats', { teams: project.teams.length, matches: project.matches.length }),
          icon: 'target',
          body: project.matches.length
            ? '<div class="match-list">' + listHtml + '</div>'
            : '<p class="text-sm muted">' + PC.escapeHtml(t('matches.emptyText')) + '</p>'
        }) +
        editorHtml +
      '</div>';

    /* --------------------------- match selection -------------------------- */
    V.on(root, '[data-match]', 'click', function (ev, node) {
      PC.store.update(function (p) { p.meta.selectedMatch = node.getAttribute('data-match'); }, { render: false, recompute: false });
      PC.router.render();
    });

    V.on(root, '[data-action="goto-standings"]', 'click', function () { PC.router.go('standings'); });
    V.on(root, '[data-action="add-match"]', 'click', function () { addMatch(); });

    if (!match) return;

    /* ------------------------------ live results -------------------------- */
    var grid = root.querySelector('#resultGrid');
    if (grid) {
      grid.addEventListener('input', function (event) {
        var input = event.target.closest('[data-field]');
        if (!input) return;
        var row = input.closest('[data-team]');
        var teamId = row.getAttribute('data-team');
        var field = input.getAttribute('data-field');
        var value = PC.clamp(PC.toInt(input.value, 0), 0, field === 'position' ? 200 : 9999);
        PC.store.update(function (p) {
          var m = getMatch(p, match.id);
          if (!m) return;
          var entry = entryFor(m, teamId);
          if (!entry) {
            entry = { teamId: teamId, position: 0, kills: 0, bonus: 0, penalty: 0 };
            m.results.push(entry);
          }
          entry[field] = value;
          if (field === 'position' && value === 0 && !entry.kills && !entry.bonus && !entry.penalty) {
            m.results = m.results.filter(function (r) { return r.teamId !== teamId; });
          }
        }, { render: false });

        var m = getMatch(PC.store.project, match.id);
        var pts = PC.scoring.entryPoints(PC.store.project.scoring, entryFor(m, teamId) || {});
        var totalEl = row.querySelector('[data-total]');
        if (totalEl) {
          totalEl.textContent = pts.total;
          totalEl.classList.add('is-bump');
          setTimeout(function () { totalEl.classList.remove('is-bump'); }, 260);
        }
        row.setAttribute('data-missing', entryFor(m, teamId) ? 'false' : 'true');
      });

      grid.addEventListener('change', function (event) {
        if (!event.target.closest('[data-field]')) return;
        PC.router.render();
      });
    }

    /* ------------------------------ match fields -------------------------- */
    root.querySelectorAll('[data-match-field]').forEach(function (input) {
      input.addEventListener('input', function () {
        var field = input.getAttribute('data-match-field');
        PC.store.update(function (p) {
          var m = getMatch(p, match.id);
          if (m) m[field] = input.value.slice(0, field === 'notes' ? 2000 : 80);
        }, { render: false });
      });
      input.addEventListener('change', function () { PC.router.render(); });
    });

    V.on(root, '[data-action="set-status"]', 'click', function (ev, node) {
      var status = node.getAttribute('data-status');
      PC.store.update(function (p) {
        var m = getMatch(p, match.id);
        if (m) m.status = status;
      });
      PC.router.render();
    });

    V.on(root, '[data-action="fill-all"]', 'click', function () {
      PC.store.update(function (p) {
        var m = getMatch(p, match.id);
        if (!m) return;
        p.teams.forEach(function (team, index) {
          var entry = entryFor(m, team.id);
          if (!entry) {
            entry = { teamId: team.id, position: 0, kills: 0, bonus: 0, penalty: 0 };
            m.results.push(entry);
          }
          if (!entry.position) entry.position = index + 1;
        });
      });
      PC.router.render();
      PC.ui.toast(t('toast.updated'), 'success');
    });

    V.on(root, '[data-action="toggle-paste"]', 'click', function () {
      var box = root.querySelector('#pasteBox');
      if (!box) return;
      box.hidden = !box.hidden;
      if (!box.hidden) {
        var area = box.querySelector('#pasteArea');
        if (area) area.focus();
      }
    });

    V.on(root, '[data-action="parse-paste"]', 'click', function () {
      var area = root.querySelector('#pasteArea');
      parsePaste(area.value, match);
    });

    V.on(root, '[data-action="clear-results"]', 'click', function () {
      V.confirmDelete({ title: t('common.clear'), text: t('matches.clearConfirm'), confirmLabel: t('common.clear') })
        .then(function (ok) {
          if (!ok) return;
          PC.store.update(function (p) {
            var m = getMatch(p, match.id);
            if (m) m.results = [];
          });
          PC.router.render();
        });
    });

    V.on(root, '[data-action="match-up"]', 'click', function () {
      PC.store.update(function (p) {
        var i = p.matches.findIndex(function (m) { return m.id === match.id; });
        if (i > 0) {
          var tmp = p.matches[i - 1];
          p.matches[i - 1] = p.matches[i];
          p.matches[i] = tmp;
        }
      });
      PC.router.render();
    });

    V.on(root, '[data-action="match-down"]', 'click', function () {
      PC.store.update(function (p) {
        var i = p.matches.findIndex(function (m) { return m.id === match.id; });
        if (i >= 0 && i < p.matches.length - 1) {
          var tmp = p.matches[i + 1];
          p.matches[i + 1] = p.matches[i];
          p.matches[i] = tmp;
        }
      });
      PC.router.render();
    });

    V.on(root, '[data-action="duplicate-match"]', 'click', function () {
      PC.store.update(function (p) {
        var i = p.matches.findIndex(function (m) { return m.id === match.id; });
        var source = p.matches[i];
        var copy = {
          id: PC.uid('match'),
          name: source.name + ' ' + t('common.copy'),
          notes: source.notes,
          status: 'pending',
          results: source.results.map(function (r) { return Object.assign({}, r); })
        };
        p.matches.splice(i + 1, 0, copy);
        p.meta.selectedMatch = copy.id;
      });
      PC.router.render();
      PC.ui.toast(t('matches.duplicated', { name: PC.store.project.matches.filter(function (m) {
        return m.id === PC.store.project.meta.selectedMatch;
      })[0].name }), 'success');
    });

    V.on(root, '[data-action="delete-match"]', 'click', function () {
      V.confirmDelete({ title: t('common.delete'), text: t('matches.deleteConfirm', { name: match.name }) })
        .then(function (ok) {
          if (!ok) return;
          PC.store.update(function (p) {
            p.matches = p.matches.filter(function (m) { return m.id !== match.id; });
            if (p.meta.selectedMatch === match.id) p.meta.selectedMatch = p.matches[0] ? p.matches[0].id : null;
          });
          PC.ui.toast(t('toast.deleted'), 'success');
          PC.router.render();
        });
    });
  }

  function addMatch() {
    var project = PC.store.project;
    var index = project.matches.length + 1;
    PC.store.update(function (p) {
      var match = {
        id: PC.uid('match'),
        name: 'Match ' + String(index).padStart(2, '0'),
        notes: '',
        status: 'pending',
        results: []
      };
      p.matches.push(match);
      p.meta.selectedMatch = match.id;
    });
    PC.router.render();
    PC.ui.toast(t('toast.added'), 'success');
  }

  /* ------------------------------ paste parser ---------------------------- */
  function parsePaste(text, match) {
    var project = PC.store.project;
    var lines = String(text || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) {
      PC.ui.toast(t('matches.pasteHint'), 'warn');
      return;
    }
    var rows = [];
    var unmatched = [];
    lines.forEach(function (line) {
      var cleaned = line.replace(/[|;]/g, ' ').replace(/\s+/g, ' ').trim();
      var tokens = cleaned.split(' ');
      var position = null, kills = null;
      if (/^\d+[.)]?$/.test(tokens[0])) {
        position = parseInt(tokens[0], 10);
        tokens.shift();
      }
      if (tokens.length && /^\d+$/.test(tokens[tokens.length - 1])) {
        kills = parseInt(tokens[tokens.length - 1], 10);
        tokens.pop();
      }
      var name = tokens.join(' ').replace(/[-–:]+$/, '').trim();
      if (!name) return;
      var team = PC.aiEngine.findTeamByName(project, name);
      if (!team) {
        var byAlias = project.teams.filter(function (x) {
          return (x.aliases || []).some(function (a) { return PC.normalizeName(a) === PC.normalizeName(name); });
        })[0];
        team = byAlias || null;
      }
      var row = {
        position: position || (rows.length + 1),
        kills: kills || 0,
        name: name,
        teamId: team ? team.id : ''
      };
      if (!team) unmatched.push(name);
      rows.push(row);
    });

    var body = PC.ui.el(
      '<div class="stack">' +
        '<div class="row row--wrap row--between">' +
          '<span class="chip chip--blue">' + PC.escapeHtml(t('matches.parsed', { n: rows.length })) + '</span>' +
          (unmatched.length ? '<span class="chip chip--amber">' + PC.escapeHtml(t('matches.unmatched', { n: unmatched.length })) + '</span>' : '') +
        '</div>' +
        '<div class="stack" style="gap:6px;max-height:46dvh;overflow:auto">' +
          rows.map(function (row, i) {
            return '<div class="ocr-row" data-row="' + i + '">' +
              '<input class="input input--sm input--num" type="number" min="1" max="200" value="' + row.position + '" data-role="pos">' +
              '<select class="select input--sm" data-role="team">' +
                '<option value="">' + PC.escapeHtml(row.name) + '</option>' +
                project.teams.map(function (team) {
                  return '<option value="' + PC.escapeAttr(team.id) + '"' + (team.id === row.teamId ? ' selected' : '') + '>' +
                    PC.escapeHtml(team.name) + '</option>';
                }).join('') +
              '</select>' +
              '<input class="input input--sm input--num" type="number" min="0" max="9999" value="' + row.kills + '" data-role="kills">' +
              '<span class="text-xs muted" data-role="state">' + (row.teamId ? PC.escapeHtml(t('common.team')) : '—') + '</span>' +
              '<button class="icon-btn" data-role="drop">' + PC.icon('x', { size: 14 }) + '</button>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</div>'
    );

    var modal = PC.ui.modal({
      title: t('matches.pasteTitle'),
      sub: t('matches.pasteHint'),
      size: 'wide',
      body: body,
      actions: [
        { label: t('common.cancel'), variant: 'ghost' },
        {
          label: t('matches.apply'),
          variant: 'primary',
          icon: 'check',
          onClick: function (controller, box) {
            var applied = 0;
            PC.store.update(function (p) {
              var m = getMatch(p, match.id);
              if (!m) return;
              box.querySelectorAll('[data-row]').forEach(function (rowEl) {
                var teamId = rowEl.querySelector('[data-role="team"]').value;
                if (!teamId) return;
                var position = PC.clamp(PC.toInt(rowEl.querySelector('[data-role="pos"]').value, 0), 0, 200);
                var kills = PC.clamp(PC.toInt(rowEl.querySelector('[data-role="kills"]').value, 0), 0, 9999);
                var entry = entryFor(m, teamId);
                if (!entry) {
                  entry = { teamId: teamId, position: 0, kills: 0, bonus: 0, penalty: 0 };
                  m.results.push(entry);
                }
                entry.position = position;
                entry.kills = kills;
                applied++;
              });
              if (m.status !== 'completed') m.status = 'completed';
            });
            controller.close();
            PC.router.render();
            PC.ui.toast(t('toast.resultsApplied') + ' · ' + applied, 'success');
          }
        }
      ]
    });

    // live state + drop
    body.querySelectorAll('[data-row]').forEach(function (rowEl) {
      var select = rowEl.querySelector('[data-role="team"]');
      var state = rowEl.querySelector('[data-role="state"]');
      select.addEventListener('change', function () {
        state.textContent = select.value ? '✓' : '—';
      });
      rowEl.querySelector('[data-role="drop"]').addEventListener('click', function () {
        rowEl.remove();
      });
    });
    return modal;
  }

  PC.router.register('matches', { render: render });
  PC.views.matchesParsePaste = parsePaste;
})(typeof window !== 'undefined' ? window : globalThis);
