/* ==========================================================================
   View — Team Management (bulk import, identity, matching assistant)
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;
  var t = PC.t;
  var V = PC.viewKit;

  function parseBulk(text) {
    var lines = String(text || '').split(/\r?\n/);
    var names = [], empty = 0, duplicates = 0;
    var seen = {};
    lines.forEach(function (raw) {
      var name = PC.cleanText(raw.replace(/^\s*[\d.)-]+\s*/, ''), 80);
      if (!name) { if (raw.trim() === '' ) empty++; return; }
      var key = PC.normalizeName(name);
      if (!key) return;
      if (seen[key]) { duplicates++; return; }
      seen[key] = true;
      names.push(name);
    });
    return { names: names, empty: empty, duplicates: duplicates, total: lines.length };
  }

  function teamRow(team, index) {
    return '<div class="team-row" data-team-id="' + PC.escapeAttr(team.id) + '">' +
      '<span class="team-row__seed mono">' + (index + 1) + '</span>' +
      (team.logo
        ? '<img class="team-row__logo" src="' + PC.escapeAttr(team.logo) + '" alt="">'
        : '<span class="team-row__logo" style="display:grid;place-items:center;font-size:11px;font-weight:700;color:var(--text-3)">' +
          PC.escapeHtml(PC.teamInitials(team.name)) + '</span>') +
      '<div class="team-row__body">' +
        '<div class="team-row__name truncate">' + PC.escapeHtml(team.name) + '</div>' +
        '<div class="team-row__aliases truncate">' +
          (team.aliases && team.aliases.length
            ? PC.escapeHtml(t('teams.alias')) + ': ' + PC.escapeHtml(team.aliases.join(', '))
            : (team.group ? PC.escapeHtml(t('teams.group') + ': ' + team.group) : PC.escapeHtml(t('teams.aliasEmpty')))) +
        '</div>' +
      '</div>' +
      '<div class="team-row__actions">' +
        '<button class="icon-btn" data-action="team-up" title="' + PC.escapeAttr(t('teams.moveUp')) + '">' + PC.icon('arrow-up', { size: 15 }) + '</button>' +
        '<button class="icon-btn" data-action="team-down" title="' + PC.escapeAttr(t('teams.moveDown')) + '">' + PC.icon('arrow-down', { size: 15 }) + '</button>' +
        '<button class="icon-btn" data-action="team-logo" title="' + PC.escapeAttr(t('teams.logo')) + '">' + PC.icon('image', { size: 15 }) + '</button>' +
        '<button class="icon-btn" data-action="team-alias" title="' + PC.escapeAttr(t('teams.addAlias')) + '">' + PC.icon('link', { size: 15 }) + '</button>' +
        '<button class="icon-btn" data-action="team-edit" title="' + PC.escapeAttr(t('common.edit')) + '">' + PC.icon('edit', { size: 15 }) + '</button>' +
        '<button class="icon-btn" data-action="team-delete" title="' + PC.escapeAttr(t('common.delete')) + '">' + PC.icon('trash', { size: 15 }) + '</button>' +
      '</div>' +
    '</div>';
  }

  function pairKey(a, b) { return [a, b].sort().join('::'); }

  function suggestions(project) {
    var dismissed = project.meta.dismissedPairs || [];
    var pool = [];
    project.teams.forEach(function (team) {
      pool.push({ name: team.name, teamId: team.id, kind: 'team' });
      (team.aliases || []).forEach(function (alias) {
        pool.push({ name: alias, teamId: team.id, kind: 'alias' });
      });
    });
    (project.meta.unmatchedNames || []).forEach(function (entry) {
      pool.push({ name: entry.name, teamId: null, kind: 'unmatched' });
    });

    var out = [];
    for (var i = 0; i < pool.length; i++) {
      for (var j = i + 1; j < pool.length; j++) {
        var a = pool[i], b = pool[j];
        if (a.teamId && b.teamId && a.teamId === b.teamId) continue;
        if (a.name.toLowerCase() === b.name.toLowerCase()) continue;
        var score = PC.similarity(a.name, b.name);
        if (score >= 0.72 && score < 1) {
          var key = pairKey(a.name, b.name);
          if (dismissed.indexOf(key) >= 0) continue;
          out.push({ a: a, b: b, score: score, key: key });
        }
      }
    }
    return out.sort(function (x, y) { return y.score - x.score; }).slice(0, 8);
  }

  function render(root) {
    var project = PC.store.project;
    if (!project) { PC.router.go('workspace'); return; }
    var teams = project.teams;
    var sugg = suggestions(project);

    var suggHtml = sugg.length
      ? sugg.map(function (s) {
          return '<div class="suggest-card" data-pair="' + PC.escapeAttr(s.key) + '">' +
            '<span class="chip chip--amber">' + PC.escapeHtml(t('teams.similarity', { pct: Math.round(s.score * 100) })) + '</span>' +
            '<div class="suggest-card__body">' +
              '<div class="suggest-card__pairs">' + PC.escapeHtml(s.a.name) + ' ↔ ' + PC.escapeHtml(s.b.name) + '</div>' +
              '<div class="text-xs muted">' + PC.escapeHtml(t('teams.suggestionFor', { a: s.a.name, b: s.b.name })) + '</div>' +
            '</div>' +
            '<div class="row">' +
              '<button class="btn btn--xs btn--primary" data-action="merge-pair" data-a="' + PC.escapeAttr(s.a.name) +
                '" data-b="' + PC.escapeAttr(s.b.name) + '" data-ta="' + PC.escapeAttr(s.a.teamId || '') +
                '" data-tb="' + PC.escapeAttr(s.b.teamId || '') + '">' + PC.escapeHtml(t('teams.merge')) + '</button>' +
              '<button class="btn btn--xs btn--ghost" data-action="dismiss-pair" data-key="' + PC.escapeAttr(s.key) + '">' +
                PC.escapeHtml(t('teams.keepSeparate')) + '</button>' +
            '</div>' +
          '</div>';
        }).join('')
      : '<p class="text-sm muted">' + PC.escapeHtml(t('teams.noSuggestions')) + '</p>';

    root.innerHTML =
      V.head({
        eyebrow: t('nav.teams'),
        title: t('teams.title'),
        sub: t('teams.sub'),
        actions:
          '<button class="btn" data-action="recheck">' + PC.icon('refresh', { size: 16 }) + PC.escapeHtml(t('teams.recheck')) + '</button>' +
          '<button class="btn btn--primary" data-action="focus-bulk">' + PC.icon('plus', { size: 16 }) + PC.escapeHtml(t('teams.addSingle')) + '</button>'
      }) +
      '<div class="grid grid--sidebar">' +
        '<div class="stack">' +
          V.panel({
            title: t('teams.bulkTitle'), sub: t('teams.bulkHint'), icon: 'users',
            body:
              '<div class="stack">' +
                '<textarea class="textarea" id="bulkTeams" rows="8" placeholder="' +
                  PC.escapeAttr(t('teams.bulkPlaceholder')) + '" spellcheck="false"></textarea>' +
                '<div class="row row--between row--wrap">' +
                  '<span class="text-xs muted" id="bulkStats"></span>' +
                  '<button class="btn btn--primary" data-action="import-teams">' + PC.icon('download', { size: 16 }) +
                    PC.escapeHtml(t('teams.import')) + '</button>' +
                '</div>' +
              '</div>'
          }) +
          V.panel({
            title: t('teams.list'),
            sub: t('teams.count', { n: teams.length }),
            icon: 'list',
            actions: '<button class="btn btn--sm" data-action="focus-bulk">' + PC.icon('plus', { size: 15 }) + PC.escapeHtml(t('common.add')) + '</button>',
            body: teams.length
              ? '<div class="stack" style="gap:6px">' + teams.map(teamRow).join('') + '</div>'
              : V.empty({ icon: 'users', title: t('teams.empty'), text: t('teams.emptyText') })
          }) +
        '</div>' +
        '<div class="stack">' +
          V.panel({
            title: t('teams.assistant'), sub: t('teams.assistantHint'), icon: 'spark',
            body: suggHtml
          }) +
          V.panel({
            title: t('scoring.formula'), icon: 'info',
            body: '<p class="text-sm muted" style="line-height:1.6">' + PC.escapeHtml(t('teams.aliasHint')) + '</p>'
          }) +
        '</div>' +
      '</div>';

    var bulk = root.querySelector('#bulkTeams');
    var stats = root.querySelector('#bulkStats');
    function updateStats() {
      var parsed = parseBulk(bulk.value);
      var bits = [];
      if (parsed.names.length) bits.push(parsed.names.length + ' ' + t('common.teams'));
      if (parsed.duplicates) bits.push(t('teams.duplicateDetected', { n: parsed.duplicates }));
      if (parsed.empty) bits.push(t('teams.emptyDetected', { n: parsed.empty }));
      stats.textContent = bits.join(' · ');
    }
    bulk.addEventListener('input', updateStats);
    updateStats();

    V.on(root, '[data-action="focus-bulk"]', 'click', function () {
      bulk.focus();
      bulk.scrollIntoView({ behavior: PC.store.prefs.motion === 'reduced' ? 'auto' : 'smooth', block: 'center' });
    });

    V.on(root, '[data-action="import-teams"]', 'click', function () {
      var parsed = parseBulk(bulk.value);
      if (!parsed.names.length) {
        PC.ui.toast(t('teams.nameRequired'), 'error');
        bulk.focus();
        return;
      }
      var added = 0;
      PC.store.update(function (p) {
        parsed.names.forEach(function (name) {
          var exists = p.teams.some(function (team) {
            return PC.normalizeName(team.name) === PC.normalizeName(name) ||
              (team.aliases || []).some(function (a) { return PC.normalizeName(a) === PC.normalizeName(name); });
          });
          if (exists) return;
          p.teams.push({ id: PC.uid('team'), name: name, aliases: [], logo: '', group: '' });
          added++;
        });
      });
      if (added) {
        bulk.value = '';
        updateStats();
        PC.ui.toast(t('toast.teamsImported') + ' · ' + added, 'success');
        PC.router.render();
      } else {
        PC.ui.toast(t('teams.duplicateDetected', { n: parsed.names.length }), 'warn');
      }
    });

    V.on(root, '[data-action="recheck"]', 'click', function () { PC.router.render(); });

    V.on(root, '[data-action="team-up"]', 'click', function (ev, node) {
      var id = node.closest('[data-team-id]').getAttribute('data-team-id');
      PC.store.update(function (p) {
        var i = p.teams.findIndex(function (team) { return team.id === id; });
        if (i > 0) {
          var tmp = p.teams[i - 1];
          p.teams[i - 1] = p.teams[i];
          p.teams[i] = tmp;
        }
      });
      PC.router.render();
    });

    V.on(root, '[data-action="team-down"]', 'click', function (ev, node) {
      var id = node.closest('[data-team-id]').getAttribute('data-team-id');
      PC.store.update(function (p) {
        var i = p.teams.findIndex(function (team) { return team.id === id; });
        if (i >= 0 && i < p.teams.length - 1) {
          var tmp = p.teams[i + 1];
          p.teams[i + 1] = p.teams[i];
          p.teams[i] = tmp;
        }
      });
      PC.router.render();
    });

    V.on(root, '[data-action="team-edit"]', 'click', function (ev, node) {
      var id = node.closest('[data-team-id]').getAttribute('data-team-id');
      var team = PC.store.project.teams.filter(function (x) { return x.id === id; })[0];
      PC.ui.prompt({ title: t('teams.renameTitle'), label: t('common.name'), value: team.name, confirmLabel: t('common.save') })
        .then(function (value) {
          if (!value) return;
          var clash = PC.store.project.teams.some(function (x) {
            return x.id !== id && PC.normalizeName(x.name) === PC.normalizeName(value);
          });
          if (clash) { PC.ui.toast(t('teams.duplicateName'), 'error'); return; }
          PC.store.update(function (p) {
            var target = p.teams.filter(function (x) { return x.id === id; })[0];
            if (target) target.name = value.slice(0, 80);
          });
          PC.router.render();
        });
    });

    V.on(root, '[data-action="team-alias"]', 'click', function (ev, node) {
      var id = node.closest('[data-team-id]').getAttribute('data-team-id');
      var team = PC.store.project.teams.filter(function (x) { return x.id === id; })[0];
      PC.ui.prompt({
        title: t('teams.addAlias'), label: t('teams.aliasHint'), value: '', placeholder: team.name
      }).then(function (value) {
        if (!value) return;
        PC.store.update(function (p) {
          var target = p.teams.filter(function (x) { return x.id === id; })[0];
          if (!target) return;
          if (!target.aliases) target.aliases = [];
          var literal = value.trim().toLowerCase();
          var exists = target.aliases.some(function (a) { return a.trim().toLowerCase() === literal; });
          if (!exists && literal !== target.name.trim().toLowerCase()) {
            target.aliases.push(value.slice(0, 80));
          }
          if (p.meta.unmatchedNames) {
            p.meta.unmatchedNames = p.meta.unmatchedNames.filter(function (u) {
              return PC.normalizeName(u.name) !== PC.normalizeName(value);
            });
          }
        });
        PC.router.render();
      });
    });

    V.on(root, '[data-action="team-logo"]', 'click', function (ev, node) {
      var id = node.closest('[data-team-id]').getAttribute('data-team-id');
      V.askImage({ maxDim: 512 }).then(function (res) {
        if (!res) return;
        PC.store.update(function (p) {
          var target = p.teams.filter(function (x) { return x.id === id; })[0];
          if (target) target.logo = res.dataUrl;
        });
        PC.router.render();
      });
    });

    V.on(root, '[data-action="team-delete"]', 'click', function (ev, node) {
      var id = node.closest('[data-team-id]').getAttribute('data-team-id');
      var team = PC.store.project.teams.filter(function (x) { return x.id === id; })[0];
      V.confirmDelete({ title: t('common.delete'), text: t('teams.deleteConfirm', { name: team.name }) })
        .then(function (ok) {
          if (!ok) return;
          PC.store.update(function (p) {
            p.teams = p.teams.filter(function (x) { return x.id !== id; });
            p.matches.forEach(function (m) {
              m.results = (m.results || []).filter(function (r) { return r.teamId !== id; });
            });
          });
          PC.ui.toast(t('toast.deleted'), 'success');
          PC.router.render();
        });
    });

    V.on(root, '[data-action="dismiss-pair"]', 'click', function (ev, node) {
      var key = node.getAttribute('data-key');
      PC.store.update(function (p) {
        if (!p.meta.dismissedPairs) p.meta.dismissedPairs = [];
        if (p.meta.dismissedPairs.indexOf(key) < 0) p.meta.dismissedPairs.push(key);
      });
      PC.ui.toast(t('teams.ignored'), 'info');
      PC.router.render();
    });

    V.on(root, '[data-action="merge-pair"]', 'click', function (ev, node) {
      var nameA = node.getAttribute('data-a');
      var nameB = node.getAttribute('data-b');
      var teamA = node.getAttribute('data-ta');
      var teamB = node.getAttribute('data-tb');
      openMergeModal(nameA, nameB, teamA, teamB);
    });
  }

  function openMergeModal(nameA, nameB, teamA, teamB) {
    var project = PC.store.project;
    var options = [];
    if (teamA) options.push({ id: teamA, label: nameA + ' (' + t('teams.mergeKeep') + ')' });
    if (teamB) options.push({ id: teamB, label: nameB + ' (' + t('teams.mergeKeep') + ')' });

    if (!options.length) {
      // both unmatched: ask which team they belong to
      var body = PC.ui.el(
        '<div class="stack">' +
          '<p class="text-sm muted">' + PC.escapeHtml(t('teams.mergeText')) + '</p>' +
          '<div class="field"><label class="field__label">' + PC.escapeHtml(t('common.team')) + '</label>' +
            '<select class="select" data-role="target">' +
              project.teams.map(function (team) {
                return '<option value="' + PC.escapeAttr(team.id) + '">' + PC.escapeHtml(team.name) + '</option>';
              }).join('') +
            '</select></div>' +
        '</div>'
      );
      PC.ui.modal({
        title: t('teams.mergeTitle'), body: body, size: 'sheet',
        actions: [
          { label: t('common.cancel'), variant: 'ghost' },
          {
            label: t('teams.merge'), variant: 'primary',
            onClick: function (controller, box) {
              var target = box.querySelector('[data-role="target"]').value;
              applyMerge(target, [nameA, nameB], []);
              controller.close();
            }
          }
        ]
      });
      return;
    }

    var modalBody = PC.ui.el(
      '<div class="stack">' +
        '<p class="text-sm muted">' + PC.escapeHtml(t('teams.mergeText')) + '</p>' +
        '<div class="stack" style="gap:8px">' +
          options.map(function (o) {
            return '<label class="switch" style="justify-content:flex-start">' +
              '<input type="radio" name="keep" value="' + PC.escapeAttr(o.id) + '"' + (o.id === options[0].id ? ' checked' : '') + '>' +
              '<span class="switch__track" style="border-radius:99px"></span>' +
              '<span>' + PC.escapeHtml(o.label) + '</span></label>';
          }).join('') +
        '</div>' +
      '</div>'
    );
    PC.ui.modal({
      title: t('teams.mergeTitle'), body: modalBody, size: 'sheet',
      actions: [
        { label: t('common.cancel'), variant: 'ghost' },
        {
          label: t('teams.merge'), variant: 'primary',
          onClick: function (controller, box) {
            var checked = box.querySelector('input[name="keep"]:checked');
            var keepId = checked ? checked.value : options[0].id;
            var dropId = keepId === teamA ? teamB : teamA;
            applyMerge(keepId, [], dropId ? [dropId] : []);
            controller.close();
          }
        }
      ]
    });
  }

  function applyMerge(keepId, extraAliases, dropTeamIds) {
    PC.store.update(function (p) {
      var keep = p.teams.filter(function (x) { return x.id === keepId; })[0];
      if (!keep) return;
      if (!keep.aliases) keep.aliases = [];
      dropTeamIds.forEach(function (dropId) {
        if (!dropId || dropId === keepId) return;
        var drop = p.teams.filter(function (x) { return x.id === dropId; })[0];
        if (!drop) return;
        if (keep.aliases.indexOf(drop.name) < 0 && drop.name.trim().toLowerCase() !== keep.name.trim().toLowerCase()) {
          keep.aliases.push(drop.name);
        }
        (drop.aliases || []).forEach(function (a) {
          if (keep.aliases.indexOf(a) < 0) keep.aliases.push(a);
        });
        p.matches.forEach(function (match) {
          var keepEntry = match.results.filter(function (r) { return r.teamId === keepId; })[0];
          match.results = match.results.filter(function (r) {
            if (r.teamId !== dropId) return true;
            if (keepEntry) return false; // keep existing keep-entry, drop duplicate
            r.teamId = keepId;
            keepEntry = r;
            return true;
          });
        });
        p.teams = p.teams.filter(function (x) { return x.id !== dropId; });
      });
      (extraAliases || []).forEach(function (name) {
        if (!name) return;
        if (keep.aliases.indexOf(name) < 0 && name.trim().toLowerCase() !== keep.name.trim().toLowerCase()) keep.aliases.push(name);
      });
      if (p.meta.unmatchedNames) {
        var all = [keep.name].concat(keep.aliases || [], extraAliases || []);
        p.meta.unmatchedNames = p.meta.unmatchedNames.filter(function (u) {
          return !all.some(function (n) { return PC.normalizeName(n) === PC.normalizeName(u.name); });
        });
      }
    });
    PC.ui.toast(t('teams.mergedInto', { name: PC.store.project.teams.filter(function (x) { return x.id === keepId; })[0].name }), 'success');
    PC.router.render();
  }

  PC.router.register('teams', { render: render });
  PC.views.teamsMerge = applyMerge;
  PC.views.parseBulk = parseBulk;
})(typeof window !== 'undefined' ? window : globalThis);
