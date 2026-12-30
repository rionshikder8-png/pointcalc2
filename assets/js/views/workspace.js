/* ==========================================================================
   View — Tournament Workspace
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;
  var t = PC.t;
  var V = PC.viewKit;

  function projectCard(meta, active) {
    return '<div class="project-card" data-active="' + (active ? 'true' : 'false') + '">' +
      '<div class="project-card__top">' +
        '<div class="project-card__avatar">' +
          (meta.logo ? '<img src="' + PC.escapeAttr(meta.logo) + '" alt="">' : PC.escapeHtml(PC.teamInitials(meta.name))) +
        '</div>' +
        '<div class="grow" style="min-width:0">' +
          '<div class="project-card__name truncate">' + PC.escapeHtml(meta.name) + '</div>' +
          '<div class="project-card__meta">' + PC.escapeHtml(t('workspace.lastEdited', { when: PC.relativeTime(meta.updatedAt, PC.i18n.getLang()) })) + '</div>' +
        '</div>' +
        (active ? '<span class="chip chip--green">' + PC.escapeHtml(t('workspace.active')) + '</span>' : '') +
      '</div>' +
      '<div class="project-card__stats">' +
        '<span><b>' + meta.teamCount + '</b> ' + PC.escapeHtml(t('common.teams')) + '</span>' +
        '<span><b>' + meta.matchCount + '</b> ' + PC.escapeHtml(t('common.matches')) + '</span>' +
        (meta.orgName ? '<span class="truncate">' + PC.escapeHtml(meta.orgName) + '</span>' : '') +
      '</div>' +
      '<div class="project-card__actions">' +
        '<button class="btn btn--sm btn--soft" data-action="open-project" data-id="' + meta.id + '">' +
          PC.icon('arrow-right', { size: 15 }) + PC.escapeHtml(t('workspace.openProject')) + '</button>' +
        '<button class="btn btn--sm btn--icon" data-action="duplicate-project" data-id="' + meta.id + '" title="' +
          PC.escapeAttr(t('common.duplicate')) + '">' + PC.icon('copy', { size: 15 }) + '</button>' +
        '<button class="btn btn--sm btn--icon" data-action="export-backup" data-id="' + meta.id + '" title="' +
          PC.escapeAttr(t('workspace.exportBackup')) + '">' + PC.icon('download', { size: 15 }) + '</button>' +
        '<button class="btn btn--sm btn--icon btn--danger" data-action="delete-project" data-id="' + meta.id + '" title="' +
          PC.escapeAttr(t('common.delete')) + '">' + PC.icon('trash', { size: 15 }) + '</button>' +
      '</div>' +
    '</div>';
  }

  function render(root) {
    var store = PC.store;
    var project = store.project;
    var projects = store.projects || [];
    var totalTeams = 0, totalMatches = 0;
    projects.forEach(function (p) { totalTeams += p.teamCount || 0; totalMatches += p.matchCount || 0; });

    var heroHtml = '';
    if (project) {
      var result = store.result;
      var teamsCount = project.teams.length;
      var matchesCount = project.matches.length;
      var completed = result ? result.stats.completedMatches : 0;
      heroHtml =
        '<section class="hero">' +
          '<div class="row row--wrap row--between" style="gap:var(--sp-4);align-items:flex-start">' +
            '<div style="min-width:0">' +
              '<div class="eyebrow">' + PC.escapeHtml(t('workspace.overview')) + '</div>' +
              '<div class="hero__title">' + PC.escapeHtml(project.title || project.name) + '</div>' +
              '<div class="hero__sub">' + PC.escapeHtml([project.subtitle, project.season, project.edition].filter(Boolean).join(' · ') || t('workspace.quickStartText')) + '</div>' +
            '</div>' +
            (project.org.logo ? '<img src="' + PC.escapeAttr(project.org.logo) + '" alt="" style="width:64px;height:64px;object-fit:contain;border-radius:14px;background:rgba(255,255,255,.06);padding:6px">' : '') +
          '</div>' +
          '<div class="hero__actions">' +
            '<button class="btn btn--primary" data-action="goto" data-view="matches">' + PC.icon('target', { size: 16 }) + PC.escapeHtml(t('nav.matches')) + '</button>' +
            '<button class="btn" data-action="goto" data-view="standings">' + PC.icon('list', { size: 16 }) + PC.escapeHtml(t('nav.standings')) + '</button>' +
            '<button class="btn" data-action="goto" data-view="tables">' + PC.icon('table', { size: 16 }) + PC.escapeHtml(t('nav.tables')) + '</button>' +
            '<button class="btn btn--ghost" data-action="goto" data-view="graphics">' + PC.icon('image', { size: 16 }) + PC.escapeHtml(t('nav.graphics')) + '</button>' +
          '</div>' +
          '<div class="hero__meta">' +
            '<span class="hero__meta-item">' + PC.icon('users', { size: 14 }) + teamsCount + ' ' + PC.escapeHtml(t('common.teams')) + '</span>' +
            '<span class="hero__meta-item">' + PC.icon('target', { size: 14 }) + matchesCount + ' ' + PC.escapeHtml(t('common.matches')) + '</span>' +
            '<span class="hero__meta-item">' + PC.icon('check-circle', { size: 14 }) + completed + ' ' + PC.escapeHtml(t('common.completed')) + '</span>' +
            '<span class="hero__meta-item">' + PC.icon('database', { size: 14 }) + PC.escapeHtml(t('data.localOnly')) + '</span>' +
          '</div>' +
        '</section>';
    }

    var listHtml = projects.length
      ? '<div class="grid grid--auto">' + projects.map(function (p) {
          return projectCard(p, project && p.id === project.id);
        }).join('') + '</div>'
      : V.empty({
          icon: 'folder',
          title: t('workspace.noProjects'),
          text: t('workspace.noProjectsText'),
          action: '<button class="btn btn--primary" data-action="new-project">' + PC.icon('plus', { size: 16 }) + t('workspace.new') + '</button>'
        });

    root.innerHTML =
      V.head({
        eyebrow: t('nav.workspace'),
        title: t('workspace.title'),
        sub: t('workspace.sub'),
        actions:
          '<button class="btn btn--primary" data-action="new-project">' + PC.icon('plus', { size: 16 }) + PC.escapeHtml(t('workspace.new')) + '</button>' +
          '<button class="btn" data-action="import-backup">' + PC.icon('upload', { size: 16 }) + PC.escapeHtml(t('workspace.importBackup')) + '</button>'
      }) +
      '<div class="grid grid--4">' +
        V.stat({ label: t('workspace.projectCount'), value: projects.length, icon: 'folder' }) +
        V.stat({ label: t('workspace.teamsTotal'), value: totalTeams, icon: 'users' }) +
        V.stat({ label: t('workspace.matchesTotal'), value: totalMatches, icon: 'target' }) +
        V.stat({ label: t('settings.storageMode'), value: PC.db.mode === 'idb' ? 'IndexedDB' : 'LocalStorage', icon: 'database', meta: t('data.localOnly') }) +
      '</div>' +
      heroHtml +
      V.panel({
        title: t('workspace.recent'),
        sub: t('workspace.stats', { teams: totalTeams, matches: totalMatches }),
        icon: 'folder',
        actions: projects.length ? '<button class="btn btn--sm" data-action="load-sample">' + PC.icon('spark', { size: 15 }) + PC.escapeHtml(t('workspace.sample')) + '</button>' : '',
        body: listHtml
      }) +
      '<div class="grid grid--2">' +
        V.panel({
          title: t('workspace.backupTitle'),
          sub: t('workspace.backupText'),
          icon: 'shield',
          body:
            '<div class="stack">' +
              '<div class="row row--wrap">' +
                '<button class="btn" data-action="export-backup"' + (project ? '' : ' disabled') + '>' + PC.icon('download', { size: 16 }) + PC.escapeHtml(t('workspace.exportBackup')) + '</button>' +
                '<button class="btn" data-action="import-backup">' + PC.icon('upload', { size: 16 }) + PC.escapeHtml(t('workspace.importBackup')) + '</button>' +
              '</div>' +
              '<div class="notice notice--warn">' + PC.icon('info', { size: 16 }) + '<div>' + PC.escapeHtml(t('app.localNote')) + '</div></div>' +
            '</div>'
        }) +
        V.panel({
          title: t('workspace.quickStart'),
          sub: t('workspace.quickStartText'),
          icon: 'spark',
          body:
            '<div class="stack">' +
              '<div class="row row--between"><span class="text-sm">' + PC.escapeHtml(t('nav.teams')) + '</span>' +
                '<button class="btn btn--xs" data-action="goto" data-view="teams">' + PC.escapeHtml(t('common.open')) + '</button></div>' +
              '<div class="row row--between"><span class="text-sm">' + PC.escapeHtml(t('nav.matches')) + '</span>' +
                '<button class="btn btn--xs" data-action="goto" data-view="matches">' + PC.escapeHtml(t('common.open')) + '</button></div>' +
              '<div class="row row--between"><span class="text-sm">' + PC.escapeHtml(t('nav.organization')) + '</span>' +
                '<button class="btn btn--xs" data-action="goto" data-view="organization">' + PC.escapeHtml(t('common.open')) + '</button></div>' +
              '<div class="row row--between"><span class="text-sm">' + PC.escapeHtml(t('workspace.sample')) + '</span>' +
                '<button class="btn btn--xs" data-action="load-sample">' + PC.escapeHtml(t('common.add')) + '</button></div>' +
            '</div>'
        }) +
      '</div>';

    /* ------------------------------- handlers ------------------------------ */
    V.on(root, '[data-action="goto"]', 'click', function (ev, node) {
      PC.router.go(node.getAttribute('data-view'));
    });

    V.on(root, '[data-action="new-project"]', 'click', function () { openCreateModal(); });
    V.on(root, '[data-action="load-sample"]', 'click', function () {
      PC.store.loadSample().then(function () {
        PC.ui.toast(t('toast.added'), 'success');
        PC.router.go('workspace');
      }).catch(function () { PC.ui.toast(t('toast.saveFailed'), 'error'); });
    });

    V.on(root, '[data-action="open-project"]', 'click', function (ev, node) {
      PC.store.loadProject(node.getAttribute('data-id')).then(function () {
        PC.router.go('workspace');
      }).catch(function () { PC.ui.toast(t('common.error'), 'error'); });
    });

    V.on(root, '[data-action="duplicate-project"]', 'click', function (ev, node) {
      PC.store.duplicateProject(node.getAttribute('data-id')).then(function () {
        PC.ui.toast(t('toast.duplicated'), 'success');
        PC.router.render();
      }).catch(function () { PC.ui.toast(t('common.error'), 'error'); });
    });

    V.on(root, '[data-action="delete-project"]', 'click', function (ev, node) {
      var id = node.getAttribute('data-id');
      var meta = (PC.store.projects || []).filter(function (p) { return p.id === id; })[0];
      PC.ui.confirm({
        title: t('workspace.deleteTitle'),
        text: t('workspace.deleteText', { name: meta ? meta.name : '' }),
        confirmLabel: t('confirm.delete')
      }).then(function (ok) {
        if (!ok) return;
        PC.store.deleteProject(id).then(function () {
          PC.ui.toast(t('toast.deleted'), 'success');
          PC.router.go('workspace');
        });
      });
    });

    V.on(root, '[data-action="export-backup"]', 'click', function (ev, node) {
      var id = node.getAttribute('data-id');
      PC.store.exportProjectObject(id || (PC.store.project && PC.store.project.id)).then(function (payload) {
        PC.exporters.downloadJson(payload, PC.exporters.safeName(payload.project.name) + '-backup');
        PC.ui.toast(t('toast.exported'), 'success');
      }).catch(function () { PC.ui.toast(t('common.error'), 'error'); });
    });

    V.on(root, '[data-action="import-backup"]', 'click', function () { importBackup(); });
  }

  function openCreateModal() {
    var body = PC.ui.el(
      '<div class="stack">' +
        '<div class="grid grid--2">' +
          PC.ui.fieldHtml({ label: t('workspace.fieldName'), value: '', path: 'name', placeholder: 'Weekend Showdown', hint: t('workspace.fieldNameHint') }) +
          PC.ui.fieldHtml({ label: t('workspace.fieldTitle'), value: '', path: 'title', placeholder: 'WEEKEND SHOWDOWN' }) +
        '</div>' +
        '<div class="grid grid--2">' +
          PC.ui.fieldHtml({ label: t('workspace.fieldSubtitle'), value: '', path: 'subtitle' }) +
          PC.ui.fieldHtml({
            label: t('workspace.fieldType'), path: 'type', type: 'select', value: 'battle-royale',
            options: [
              { value: 'battle-royale', label: t('workspace.typeBR') },
              { value: 'custom', label: t('workspace.typeCustom') }
            ]
          }) +
        '</div>' +
        '<div class="grid grid--2">' +
          PC.ui.fieldHtml({ label: t('workspace.fieldSeason'), value: '', path: 'season', placeholder: 'S4' }) +
          PC.ui.fieldHtml({ label: t('workspace.fieldEdition'), value: '', path: 'edition', placeholder: 'Grand Final' }) +
        '</div>' +
        '<div class="grid grid--2">' +
          PC.ui.fieldHtml({ label: t('workspace.fieldMatchCount'), type: 'number', value: 4, path: 'matchCount', min: 0, max: 60 }) +
          PC.ui.fieldHtml({ label: t('workspace.fieldTeamCount'), type: 'number', value: 12, path: 'teamCount', min: 0, max: 200 }) +
        '</div>' +
      '</div>'
    );
    PC.ui.modal({
      title: t('workspace.createTitle'),
      sub: t('workspace.createSub'),
      body: body,
      size: 'wide',
      actions: [
        { label: t('common.cancel'), variant: 'ghost' },
        {
          label: t('workspace.new'),
          variant: 'primary',
          icon: 'plus',
          onClick: function (controller, box) {
            var data = {};
            box.querySelectorAll('[data-path]').forEach(function (input) {
              data[input.getAttribute('data-path')] = input.value;
            });
            if (!PC.cleanText(data.name)) {
              var nameInput = box.querySelector('[data-path="name"]');
              nameInput.setAttribute('aria-invalid', 'true');
              nameInput.focus();
              PC.ui.toast(t('teams.nameRequired'), 'error');
              return false;
            }
            PC.store.createProject(data).then(function () {
              PC.ui.toast(t('toast.added'), 'success');
              controller.close();
              PC.router.go('teams');
            }).catch(function (err) {
              PC.ui.toast(err && /quota/i.test(err.message) ? t('toast.quota') : t('toast.saveFailed'), 'error');
            });
            return false;
          }
        }
      ]
    });
  }

  function importBackup() {
    V.pickFile('application/json,.json').then(function (file) {
      if (!file) return;
      return PC.exporters.readJsonFile(file).then(function (payload) {
        return PC.store.importProjectObject(payload).then(function (project) {
          PC.ui.toast(t('export.imported', { name: project.name }), 'success');
          PC.router.go('workspace');
        });
      }).catch(function (err) {
        PC.ui.toast(err && err.message === 'too-large' ? t('toast.fileTooLarge') : t('export.invalid'), 'error', 4200);
      });
    });
  }

  PC.router.register('workspace', { render: render });
  PC.views.workspaceImport = importBackup;
  PC.views.workspaceCreate = openCreateModal;
})(typeof window !== 'undefined' ? window : globalThis);
