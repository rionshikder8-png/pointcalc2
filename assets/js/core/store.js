/* ==========================================================================
   PointCalc 2.0 — application store
   Single source of truth: preferences, project list, active project,
   derived scoring result, auto-save and import/export.
   ========================================================================== */
(function (global) {
  'use strict';
  var PC = global.PC;
  var t = PC.t;

  var PREF_KEY = 'pc2.prefs';
  var UNLOCK_KEY = 'pc2.unlocks';
  var ENTITLEMENT_KEY = 'pc2.entitlement';
  var LAST_PROJECT_KEY = 'pc2.lastProject';

  var DEFAULT_PREFS = {
    lang: PC.detectLang(),
    theme: 'dark',              // dark | light | system
    motion: PC.prefersReducedMotion() ? 'reduced' : 'full',
    banglaNumerals: false,
    appName: 'PointCalc 2.0',
    defaultTemplate: 'glass-night',
    defaultBanner: 'champion',
    exportScale: 2,
    jpgQuality: 0.92,
    headingFont: 'display',
    includeBranding: true,
    defaultOrg: null,
    lastView: 'workspace'
  };

  var listeners = {};
  var saveTimer = null;
  var saveState = 'saved';

  var state = {
    prefs: Object.assign({}, DEFAULT_PREFS),
    projects: [],
    activeId: null,
    project: null,
    result: null,
    ready: false
  };

  /* ------------------------------- events --------------------------------- */
  function on(event, fn) {
    (listeners[event] = listeners[event] || []).push(fn);
    return function () { off(event, fn); };
  }
  function off(event, fn) {
    var arr = listeners[event];
    if (!arr) return;
    var i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  }
  function emit(event, payload) {
    (listeners[event] || []).slice().forEach(function (fn) {
      try { fn(payload); } catch (e) { console.error('[PointCalc] listener error', e); }
    });
  }

  /* ------------------------------ preferences ------------------------------ */
  function loadPrefs() {
    var saved = PC.storage.get(PREF_KEY, null);
    if (saved && typeof saved === 'object') {
      Object.keys(DEFAULT_PREFS).forEach(function (key) {
        if (saved[key] !== undefined) state.prefs[key] = saved[key];
      });
    }
    state.prefs.theme = ['dark', 'light', 'system'].indexOf(state.prefs.theme) >= 0 ? state.prefs.theme : 'dark';
    state.prefs.motion = state.prefs.motion === 'reduced' ? 'reduced' : 'full';
    state.prefs.exportScale = PC.clamp(Number(state.prefs.exportScale) || 2, 1, 4);
    state.prefs.lang = state.prefs.lang === 'bn' ? 'bn' : 'en';
  }

  function savePrefs() {
    PC.storage.set(PREF_KEY, state.prefs);
    emit('prefs', state.prefs);
  }

  function setPref(key, value) {
    state.prefs[key] = value;
    savePrefs();
    return value;
  }

  /* ------------------------------- templates ------------------------------- */
  function getUnlocks() {
    var raw = PC.storage.get(UNLOCK_KEY, {});
    var now = Date.now();
    var out = {};
    Object.keys(raw || {}).forEach(function (id) {
      if (raw[id] && raw[id] > now) out[id] = raw[id];
    });
    return out;
  }

  function unlockTemplate(templateId, ttlMs) {
    var unlocks = getUnlocks();
    unlocks[templateId] = Date.now() + (ttlMs || 24 * 60 * 60 * 1000);
    PC.storage.set(UNLOCK_KEY, unlocks);
    emit('unlocks', unlocks);
    return unlocks[templateId];
  }

  function getEntitlement() {
    var ent = PC.storage.get(ENTITLEMENT_KEY, null);
    if (!ent || !ent.token) return null;
    if (ent.expiresAt && new Date(ent.expiresAt).getTime() < Date.now()) return null;
    return ent;
  }

  function setEntitlement(entitlement) {
    if (!entitlement) PC.storage.remove(ENTITLEMENT_KEY);
    else PC.storage.set(ENTITLEMENT_KEY, entitlement);
    emit('entitlement', entitlement);
  }

  function hasPremium() {
    return !!getEntitlement();
  }

  function templateAccess(template) {
    if (!template || !template.premium) return { access: 'free' };
    if (hasPremium()) return { access: 'premium' };
    var unlocks = getUnlocks();
    if (unlocks[template.id]) return { access: 'temporary', expires: unlocks[template.id] };
    return { access: 'locked' };
  }

  /* -------------------------------- projects ------------------------------- */
  function normalizeDesign(design, matchCount) {
    design = design || {};
    var defaults = {
      templateId: 'glass-night',
      headerStyle: 'gradient',
      rowStyle: 'zebra',
      badgeStyle: 'medal',
      font: 'auto',
      accent: '#2f7cff',
      accent2: '#8b5cf6',
      background: 'night',
      title: '',
      subtitle: '',
      footer: '',
      showLogos: true,
      showWatermark: true,
      watermarkPos: 'bottom-right',
      size: 'landscape',
      rows: 'all',
      columns: null,
      selectedTeams: [],
      selectedMatch: null,
      type: 'overall'
    };
    var out = Object.assign({}, defaults, design);
    if (!Array.isArray(out.columns) || !out.columns.length) out.columns = defaultColumns(matchCount);
    return out;
  }

  function defaultColumns(matchCount) {
    var cols = [
      { key: 'rank', label: '', visible: true, width: 54 },
      { key: 'team', label: t('common.team'), visible: true, width: 0 }
    ];
    var count = Math.min(Math.max(1, matchCount || 1), 5);
    for (var i = 0; i < count; i++) {
      cols.push({ key: 'match:' + i, label: 'M' + (i + 1), visible: true, width: 62 });
    }
    cols.push(
      { key: 'kills', label: t('common.kills'), visible: true, width: 64 },
      { key: 'placement', label: t('standings.placement'), visible: false, width: 78 },
      { key: 'bonus', label: t('standings.bonus'), visible: false, width: 64 },
      { key: 'penalty', label: t('standings.penalty'), visible: false, width: 68 },
      { key: 'total', label: t('common.points'), visible: true, width: 76 }
    );
    return cols;
  }

  function normalizeOrg(org) {
    var base = {
      name: '', logo: '', organizer: '', producer: '',
      tournamentName: '', subtitle: '',
      social: { facebook: '', youtube: '', instagram: '', tiktok: '', discord: '', website: '' },
      contact: { email: '', phone: '' },
      primary: '#2f7cff', secondary: '#8b5cf6',
      watermarkText: '', watermarkImage: ''
    };
    org = org || {};
    var out = Object.assign({}, base, org);
    out.social = Object.assign({}, base.social, org.social || {});
    out.contact = Object.assign({}, base.contact, org.contact || {});
    ['name', 'logo', 'organizer', 'producer', 'tournamentName', 'subtitle', 'primary', 'secondary', 'watermarkText', 'watermarkImage']
      .forEach(function (k) { out[k] = typeof out[k] === 'string' ? out[k].slice(0, 400000) : ''; });
    return out;
  }

  function normalizeProject(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var project = {
      id: typeof raw.id === 'string' && raw.id ? raw.id : PC.uid('proj'),
      schema: 2,
      name: PC.cleanText(raw.name || t('workspace.new'), 120) || t('workspace.new'),
      type: raw.type === 'custom' ? 'custom' : 'battle-royale',
      title: PC.cleanText(raw.title || '', 160),
      subtitle: PC.cleanText(raw.subtitle || '', 160),
      season: PC.cleanText(raw.season || '', 60),
      edition: PC.cleanText(raw.edition || '', 60),
      matchCount: PC.clamp(PC.toInt(raw.matchCount, 0), 0, 60),
      teamCount: PC.clamp(PC.toInt(raw.teamCount, 0), 0, 200),
      createdAt: raw.createdAt || PC.now(),
      updatedAt: raw.updatedAt || PC.now(),
      org: normalizeOrg(raw.org),
      scoring: PC.scoring.normalizeConfig(raw.scoring),
      teams: [],
      matches: [],
      design: null,
      presets: Array.isArray(raw.presets) ? raw.presets.slice(0, 40) : [],
      designs: Array.isArray(raw.designs) ? raw.designs.slice(0, 40) : [],
      meta: raw.meta && typeof raw.meta === 'object' ? raw.meta : {}
    };

    var seenTeamIds = {};
    (Array.isArray(raw.teams) ? raw.teams : []).slice(0, 200).forEach(function (team) {
      if (!team || typeof team !== 'object') return;
      var name = PC.cleanText(team.name, 80);
      if (!name) return;
      var id = typeof team.id === 'string' && team.id && !seenTeamIds[team.id] ? team.id : PC.uid('team');
      seenTeamIds[id] = true;
      project.teams.push({
        id: id,
        name: name,
        aliases: (Array.isArray(team.aliases) ? team.aliases : []).filter(function (a) {
          return typeof a === 'string' && a.trim();
        }).map(function (a) { return PC.cleanText(a, 80); }).slice(0, 12),
        logo: typeof team.logo === 'string' ? team.logo.slice(0, 400000) : '',
        group: PC.cleanText(team.group || '', 40)
      });
    });

    var teamIds = {};
    project.teams.forEach(function (team) { teamIds[team.id] = true; });

    (Array.isArray(raw.matches) ? raw.matches : []).slice(0, 60).forEach(function (match, index) {
      if (!match || typeof match !== 'object') return;
      var id = typeof match.id === 'string' && match.id ? match.id : PC.uid('match');
      var results = [];
      var seen = {};
      (Array.isArray(match.results) ? match.results : []).slice(0, 200).forEach(function (entry) {
        if (!entry || !entry.teamId || !teamIds[entry.teamId]) return;
        if (seen[entry.teamId]) return;
        seen[entry.teamId] = true;
        results.push({
          teamId: entry.teamId,
          position: PC.clamp(PC.toInt(entry.position, 0), 0, 200),
          kills: PC.clamp(PC.toInt(entry.kills, 0), 0, 9999),
          bonus: PC.clamp(PC.toInt(entry.bonus, 0), 0, 9999),
          penalty: PC.clamp(PC.toInt(entry.penalty, 0), 0, 9999)
        });
      });
      project.matches.push({
        id: id,
        name: PC.cleanText(match.name || ('Match ' + (index + 1)), 80),
        notes: typeof match.notes === 'string' ? match.notes.slice(0, 2000) : '',
        status: match.status === 'completed' ? 'completed' : 'pending',
        results: results
      });
    });

    project.design = normalizeDesign(raw.design, project.matches.length || 3);
    project.designs = project.designs.map(function (d) {
      if (!d || typeof d !== 'object' || !d.doc) return null;
      return { id: d.id || PC.uid('design'), name: PC.cleanText(d.name || 'Design', 60), createdAt: d.createdAt || PC.now(), doc: d.doc };
    }).filter(Boolean);
    project.presets = project.presets.filter(function (p) {
      return p && typeof p === 'object' && p.name && p.scoring;
    }).map(function (p) {
      return { id: p.id || PC.uid('preset'), name: PC.cleanText(p.name, 60), scoring: PC.scoring.normalizeConfig(p.scoring) };
    });
    return project;
  }

  function touch(project) {
    if (project) project.updatedAt = PC.now();
  }

  function setSaveState(next) {
    saveState = next;
    emit('save-state', next);
  }

  function scheduleSave() {
    setSaveState('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { persist(true); }, 400);
  }

  function persist(updateList) {
    if (!state.project) { setSaveState('saved'); return Promise.resolve(); }
    touch(state.project);
    var snapshot = state.project;
    return PC.db.saveProject(snapshot).then(function () {
      setSaveState('saved');
      if (updateList !== false) refreshProjectList();
      PC.storage.set(LAST_PROJECT_KEY, snapshot.id);
      emit('saved', snapshot.id);
    }).catch(function (err) {
      console.error('[PointCalc] save failed', err);
      setSaveState('error');
      PC.ui.toast(err && /quota/i.test(err.message) ? t('toast.quota') : t('toast.saveFailed'), 'error', 5000);
    });
  }

  function refreshProjectList() {
    return PC.db.listProjects().then(function (list) {
      state.projects = list;
      emit('projects', list);
      return list;
    });
  }

  function recompute() {
    if (!state.project) { state.result = null; return null; }
    state.result = PC.scoring.computeProject(state.project);
    emit('computed', state.result);
    return state.result;
  }

  /**
   * Apply a mutation to the active project.
   * opts.render  – re-render the current view (default true)
   * opts.save    – persist (default true)
   */
  function update(mutator, opts) {
    opts = opts || {};
    if (!state.project) return;
    mutator(state.project);
    if (opts.recompute !== false) recompute();
    if (opts.save !== false) scheduleSave();
    if (opts.render !== false) emit('change', { project: state.project, result: state.result });
    else emit('change-silent', { project: state.project, result: state.result });
  }

  /* --------------------------------- CRUD --------------------------------- */
  function createProject(data) {
    data = data || {};
    var project = normalizeProject({
      name: data.name || t('workspace.new'),
      title: data.title || data.name || '',
      subtitle: data.subtitle || '',
      season: data.season || '',
      edition: data.edition || '',
      type: data.type || 'battle-royale',
      matchCount: data.matchCount || 0,
      teamCount: data.teamCount || 0,
      org: Object.assign({}, (state.prefs.defaultOrg || {}), data.org || {}),
      teams: [],
      matches: [],
      scoring: PC.scoring.defaultConfig()
    });
    project.design = normalizeDesign({ templateId: state.prefs.defaultTemplate }, 3);
    return PC.db.saveProject(project).then(function () {
      return refreshProjectList().then(function () {
        return loadProject(project.id);
      });
    }).then(function () { return project; });
  }

  function loadProject(id) {
    return PC.db.loadProject(id).then(function (raw) {
      if (!raw) throw new Error('project-not-found');
      state.project = normalizeProject(raw);
      state.activeId = state.project.id;
      PC.storage.set(LAST_PROJECT_KEY, state.project.id);
      recompute();
      emit('project', state.project);
      emit('change', { project: state.project, result: state.result });
      return state.project;
    });
  }

  function deleteProject(id) {
    return PC.db.deleteProject(id).then(function () {
      if (state.activeId === id) {
        state.project = null;
        state.activeId = null;
        state.result = null;
        PC.storage.remove(LAST_PROJECT_KEY);
      }
      return refreshProjectList();
    });
  }

  function duplicateProject(id) {
    return PC.db.loadProject(id).then(function (raw) {
      var copy = normalizeProject(raw);
      copy.id = PC.uid('proj');
      copy.name = (copy.name + ' ' + t('common.copy')).slice(0, 120);
      copy.createdAt = PC.now();
      copy.updatedAt = PC.now();
      return PC.db.saveProject(copy).then(function () {
        return refreshProjectList().then(function () { return copy; });
      });
    });
  }

  function exportProjectObject(id) {
    var p = id && state.project && state.project.id !== id
      ? PC.db.loadProject(id)
      : Promise.resolve(state.project);
    return Promise.resolve(p).then(function (project) {
      if (!project) throw new Error('no-project');
      return {
        format: 'pointcalc2-backup',
        version: 2,
        exportedAt: PC.now(),
        project: project
      };
    });
  }

  function importProjectObject(payload) {
    if (!payload || typeof payload !== 'object') return Promise.reject(new Error('invalid'));
    var raw = payload.project || payload;
    if (!raw || !Array.isArray(raw.teams) || !Array.isArray(raw.matches)) return Promise.reject(new Error('invalid'));
    var clean = PC.sanitizeObject(raw);
    var project = normalizeProject(clean);
    if (!project) return Promise.reject(new Error('invalid'));
    project.id = PC.uid('proj'); // always import as a new project
    project.createdAt = PC.now();
    project.updatedAt = PC.now();
    if (payload.format && payload.format !== 'pointcalc2-backup' && payload.format !== 'pointcalc2-project') {
      return Promise.reject(new Error('invalid'));
    }
    return PC.db.saveProject(project).then(function () {
      return refreshProjectList().then(function () { return project; });
    });
  }

  /* ------------------------------ sample data ----------------------------- */
  function sampleProject() {
    var names = ['NIGHTFALL', 'DARK X', 'REX ESPORTS', 'SHADOW JOD', 'RION GAMING', 'BLAZE X', 'TITAN CORE', 'FROST BYTE'];
    var teams = names.map(function (name, i) { return { id: 'team_s' + i, name: name, aliases: [], logo: '', group: i < 4 ? 'A' : 'B' }; });
    var config = PC.scoring.defaultConfig();
    var matches = [1, 2, 3].map(function (n) {
      var order = n === 1 ? [0, 1, 2, 3, 4, 5, 6, 7]
        : n === 2 ? [3, 2, 0, 5, 1, 6, 7, 4]
        : [2, 0, 3, 1, 6, 4, 5, 7];
      var kills = n === 1 ? [14, 11, 9, 8, 7, 6, 4, 3]
        : n === 2 ? [12, 10, 8, 9, 6, 5, 3, 2]
        : [16, 13, 10, 7, 8, 4, 2, 5];
      return {
        id: 'match_s' + n,
        name: 'Match 0' + n,
        notes: '',
        status: 'completed',
        results: order.map(function (teamIndex, posIndex) {
          return {
            teamId: teams[teamIndex].id,
            position: posIndex + 1,
            kills: kills[posIndex],
            bonus: posIndex === 0 ? 2 : 0,
            penalty: 0
          };
        })
      };
    });
    return normalizeProject({
      name: 'Demo: Weekend Showdown',
      title: 'WEEKEND SHOWDOWN',
      subtitle: 'Season 4 · Grand Final',
      season: 'S4',
      edition: 'Grand Final',
      type: 'battle-royale',
      matchCount: 3,
      teamCount: 8,
      org: {
        name: 'NOVA ESPORTS',
        organizer: 'Nova Esports',
        producer: 'PointCalc Studio',
        tournamentName: 'WEEKEND SHOWDOWN',
        subtitle: 'Season 4 · Grand Final',
        social: { facebook: 'https://facebook.com/', youtube: '', instagram: '', tiktok: '', discord: '', website: '' },
        contact: { email: 'events@example.com', phone: '' },
        primary: '#2f7cff',
        secondary: '#8b5cf6',
        watermarkText: 'NOVA ESPORTS'
      },
      scoring: config,
      teams: teams,
      matches: matches,
      design: normalizeDesign({ templateId: 'glass-night', title: 'WEEKEND SHOWDOWN', subtitle: 'Season 4 · Grand Final' }, 3)
    });
  }

  function loadSample() {
    var sample = sampleProject();
    sample.id = PC.uid('proj');
    return PC.db.saveProject(sample).then(function () {
      return refreshProjectList().then(function () { return loadProject(sample.id); });
    });
  }

  /* --------------------------------- init --------------------------------- */
  function init() {
    loadPrefs();
    PC.i18n.setLang(state.prefs.lang, { silent: true });
    PC.i18n.setBanglaNumerals(state.prefs.banglaNumerals);
    return PC.db.init().then(function () {
      return refreshProjectList();
    }).then(function () {
      var last = PC.storage.get(LAST_PROJECT_KEY, null);
      var target = state.projects.some(function (p) { return p.id === last; })
        ? last
        : (state.projects[0] ? state.projects[0].id : null);
      state.ready = true;
      if (target) return loadProject(target).catch(function () { return null; });
      return null;
    }).then(function () {
      emit('ready', state);
      return state;
    });
  }

  /* ------------------------------- public API ----------------------------- */
  PC.store = {
    state: state,
    init: init,
    on: on,
    off: off,
    emit: emit,
    get prefs() { return state.prefs; },
    get project() { return state.project; },
    get result() { return state.result; },
    get projects() { return state.projects; },
    get saveState() { return saveState; },
    setPref: setPref,
    savePrefs: savePrefs,
    saveNow: function () { clearTimeout(saveTimer); return persist(true); },
    update: update,
    recompute: recompute,
    createProject: createProject,
    loadProject: loadProject,
    deleteProject: deleteProject,
    duplicateProject: duplicateProject,
    exportProjectObject: exportProjectObject,
    importProjectObject: importProjectObject,
    normalizeProject: normalizeProject,
    refreshProjectList: refreshProjectList,
    loadSample: loadSample,
    sampleProject: sampleProject,
    defaultColumns: defaultColumns,
    normalizeDesign: normalizeDesign,
    getUnlocks: getUnlocks,
    unlockTemplate: unlockTemplate,
    getEntitlement: getEntitlement,
    setEntitlement: setEntitlement,
    hasPremium: hasPremium,
    templateAccess: templateAccess,
    DEFAULT_PREFS: DEFAULT_PREFS
  };
})(typeof window !== 'undefined' ? window : globalThis);
