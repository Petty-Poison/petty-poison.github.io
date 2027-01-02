(function () {
  const CONFIG = window.SITE_CONFIG;
  const TEXT = window.ADMIN_TEXT;
  const STORE = CONFIG.storePrefix || '';
  const TABS = [['comp', 'tabComp'], ['members', 'tabMembers'], ['flowers', 'tabFlowers'], ['guild', 'tabGuild'], ['changes', 'tabChanges']];
  const ROLES = ['leader', 'co_leader', 'elder', 'elite'];
  const RARITIES = ['UR', 'SSR', 'SR', 'R', 'N'];
  const FLOWER_LIMIT = 30;
  const TIMEOUT = 30000;

  const main = document.getElementById('main');
  const state = {
    key: '', lang: 'en', data: null, busy: false, notice: '', tab: 'comp', compFilter: 'all', compQuery: '', memberFilter: 'active', memberQuery: '',
    flowerQuery: '', editMember: 0, editFlower: 0, open: {}, picks: new Map()
  };

  // ---------- small helpers ----------

  function readStore(key) {
    try { return localStorage.getItem(STORE + key) || ''; } catch (error) { return ''; }
  }

  function writeStore(key, value) {
    try {
      if (value) localStorage.setItem(STORE + key, value);
      else localStorage.removeItem(STORE + key);
    } catch (error) {}
  }

  function t(key, vars) {
    const text = TEXT[state.lang][key] || TEXT.en[key] || key;
    return text.replace(/\{(\w+)\}/g, (all, name) => (vars && name in vars ? String(vars[name]) : all));
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }

  function fold(value) {
    return String(value).toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'");
  }

  const locale = () => CONFIG.locales[state.lang] || 'en-GB';
  const number = value => new Intl.NumberFormat(locale()).format(value);

  function day(value) {
    const date = new Date(value.length === 10 ? value + 'T12:00:00Z' : value);
    return new Intl.DateTimeFormat(locale(), value.length === 10 ? { day: 'numeric', month: 'short', timeZone: 'UTC' } : { day: 'numeric', month: 'short' }).format(date);
  }

  function moment(value) {
    return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
  }

  function pickLang() {
    const saved = readStore('lang');
    if (TEXT[saved]) return saved;
    return (navigator.languages || [navigator.language || '']).map(code => String(code).slice(0, 2).toLowerCase()).find(code => TEXT[code]) || 'en';
  }

  // The key arrives after # in the link, so it is never sent to the web host. It is then kept on this device.
  function takeKey() {
    const match = location.hash.match(/(?:^#|&)k=([^&]+)/);
    if (!match) return readStore('adminKey');
    history.replaceState(null, '', location.pathname + location.search);
    let key = '';
    try { key = decodeURIComponent(match[1]); } catch (error) {}
    if (key) writeStore('adminKey', key);
    return key || readStore('adminKey');
  }

  function signedIn() {
    try { return JSON.parse(readStore('siteAccess')).name || ''; } catch (error) { return ''; }
  }

  // ---------- talking to the database ----------

  function request(op, args) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT);
    return fetch(CONFIG.dataUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'admin', key: state.key, who: signedIn(), op, args: args || {} }),
      signal: controller.signal,
      cache: 'no-store'
    })
      .then(response => response.json())
      .then(value => {
        if (!value || value.service !== 'petty-poison' || typeof value.ok !== 'boolean') throw new Error('shape');
        return value;
      })
      .finally(() => clearTimeout(timer));
  }

  function setBusy(busy) {
    state.busy = busy;
    main.querySelectorAll('button').forEach(button => { button.disabled = busy; });
  }

  function say(text) {
    state.notice = text;
    const notice = document.getElementById('notice');
    if (notice) notice.textContent = text;
  }

  // While saving, and after an error, the page stays as it is, so nothing anyone typed is lost.
  function run(op, args, after) {
    if (state.busy) return;
    setBusy(true);
    say(op === 'state' ? t('loading') : t('working'));
    request(op, args)
      .then(result => {
        setBusy(false);
        if (result.error === 'key') {
          writeStore('adminKey', '');
          state.key = '';
          state.data = null;
          renderMessage(t('badLink'));
          return;
        }
        if (result.ok || result.error === 'gone') {
          if (result.ok && after) after();
          if (!result.ok) state.editMember = state.editFlower = 0;
          state.data = result.state;
          state.notice = result.ok ? (op === 'state' ? '' : t('saved')) : t('err_gone');
          render();
          return;
        }
        if (!state.data) throw new Error('failed');
        say(TEXT.en['err_' + result.error] ? t('err_' + result.error) : t('err_failed'));
      })
      .catch(() => {
        setBusy(false);
        if (state.data) say(t('err_failed'));
        else renderMessage(t('loadFailed'), true);
      });
  }

  // ---------- comp ----------

  const WEEKS = ['this', 'last'];
  const pickKey = (id, week, field) => `${id}|${week}|${field}`;

  function savedValue(member, week, field) {
    const entry = member[week];
    const value = entry ? entry[field] : null;
    return field === 'done' || field === 'hero' ? Boolean(value) : value === null ? '' : String(value);
  }

  function shownValue(member, week, field) {
    const key = pickKey(member.id, week, field);
    return state.picks.has(key) ? state.picks.get(key) : savedValue(member, week, field);
  }

  function setPick(id, week, field, value) {
    const member = state.data.members.find(item => item.id === id);
    if (!member) return;
    if (value === savedValue(member, week, field)) state.picks.delete(pickKey(id, week, field));
    else state.picks.set(pickKey(id, week, field), value);
    refreshBar();
  }

  function toggle(member, week, field) {
    const on = shownValue(member, week, field);
    return `<button type="button" class="filter-chip" data-toggle="${field}" data-week="${week}" data-id="${member.id}" id="${field}-${week}-${member.id}" aria-pressed="${on}" aria-label="${esc(t(field + 'For', { name: member.name }))}">${on ? '✓ ' : ''}${esc(t(field))}</button>`;
  }

  function numberField(member, week, field) {
    const id = `${field}-${week}-${member.id}`;
    return `<span class="score-field"><label class="small" for="${id}" aria-label="${esc(t(field + 'For', { name: member.name }))}">${esc(t(field))}</label>
      <input type="text" id="${id}" class="score-input${field === 'quests' ? ' quests-input' : ''}" inputmode="numeric" maxlength="${field === 'quests' ? 2 : 8}" autocomplete="off" data-field="${field}" data-week="${week}" data-id="${member.id}" value="${esc(shownValue(member, week, field))}"></span>`;
  }

  function compRow(member) {
    const last = member.last;
    const openLast = state.open['last' + member.id] || [...state.picks.keys()].some(key => key.startsWith(`${member.id}|last|`));
    const summary = last ? [last.done ? '✓ ' + t('done') : '', last.score === null ? '' : t('pts', { n: number(last.score) })].filter(Boolean).join(' · ') : '';
    return `
      <li class="member-row comp-row" data-row="${member.id}">
        <div><strong translate="no">${esc(member.name)}</strong>${member.this && member.this.done && member.this.by === 'self' ? `<p class="muted small">${esc(t('selfDone'))}</p>` : ''}</div>
        <div class="comp-toggles">${toggle(member, 'this', 'done')}${toggle(member, 'this', 'hero')}</div>
        <div class="member-score">${numberField(member, 'this', 'score')}${numberField(member, 'this', 'quests')}</div>
        <details class="comp-last"${openLast ? ' open' : ''} data-open="last${member.id}">
          <summary class="small muted">${esc(t('lastComp', { date: day(state.data.comp.lastEnd) }))}${summary ? ': ' + esc(summary) : ''}</summary>
          <div class="comp-toggles">${toggle(member, 'last', 'done')}${toggle(member, 'last', 'hero')}</div>
          <div class="member-score">${numberField(member, 'last', 'score')}${numberField(member, 'last', 'quests')}</div>
        </details>
      </li>`;
  }

  function filterRow(name, options) {
    return `<div class="filter-row" role="group" aria-label="${esc(t('show'))}">${options.map(([id, key]) =>
      `<button type="button" class="filter-chip" id="${name}-${id}" data-filter="${name}" data-value="${id}" aria-pressed="${state[name] === id}">${esc(t(key))}</button>`).join('')}</div>`;
  }

  // Filters use the saved values, so a row doesn't disappear while someone is still typing in it.
  function compRows() {
    const q = fold(state.compQuery.trim());
    const list = state.data.members.filter(member => member.active && (!q || fold(member.name).includes(q)) && (
      state.compFilter === 'all' ||
      (state.compFilter === 'notDone' && !savedValue(member, 'this', 'done')) ||
      (state.compFilter === 'needScore' && savedValue(member, 'this', 'score') === '')));
    return list.length ? `<ul class="member-list">${list.map(compRow).join('')}</ul>` : `<p class="muted">${esc(t('noMatch'))}</p>`;
  }

  function compPanel() {
    const active = state.data.members.filter(member => member.active);
    const comp = state.data.comp;
    return `
      <h2>${esc(t(comp.ended ? 'compOver' : 'compNow', { date: day(comp.thisEnd) }))}</h2>
      <p class="muted small">${esc(t('compHelp'))}</p>
      <p><strong>${esc(t('countDone', { n: active.filter(member => member.this && member.this.done).length, total: active.length }))}</strong></p>
      <label class="field-label" for="comp-query">${esc(t('search'))}</label>
      <input type="search" id="comp-query" data-query="compQuery" autocomplete="off" spellcheck="false" value="${esc(state.compQuery)}">
      ${filterRow('compFilter', [['all', 'all'], ['notDone', 'notDone'], ['needScore', 'needScore']])}
      <div id="rows">${compRows()}</div>
      <div id="save-bar">${saveBar()}</div>`;
  }

  function saveBar() {
    const people = new Set([...state.picks.keys()].map(key => key.split('|')[0])).size;
    if (!people) return '';
    return `<div class="save-bar"><span class="save-bar-text">${esc(t('unsaved', { n: people }))}</span>
      <button type="button" class="link-button" id="picks-clear">${esc(t('clear'))}</button>
      <button type="button" class="button-primary" id="picks-save">${esc(t('save'))}</button></div>`;
  }

  function refreshBar() {
    const bar = document.getElementById('save-bar');
    if (bar) bar.innerHTML = saveBar();
  }

  function savePicks() {
    const entries = new Map();
    state.picks.forEach((value, key) => {
      const [id, week, field] = key.split('|');
      const group = `${id}|${week}`;
      if (!entries.has(group)) entries.set(group, { id: Number(id), comp: state.data.comp[week] });
      entries.get(group)[field] = typeof value === 'string' ? value.trim() : value;
    });
    run('saveComp', { entries: [...entries.values()] }, () => state.picks.clear());
  }

  // Someone else may have saved the same thing, or the member may be gone. A new comp clears everything.
  function prunePicks() {
    const comp = state.data.comp.this;
    if (state.compShown && state.compShown !== comp) state.picks.clear();
    state.compShown = comp;
    state.picks.forEach((value, key) => {
      const [id, week, field] = key.split('|');
      const member = state.data.members.find(item => item.id === Number(id));
      if (!member || savedValue(member, week, field) === value) state.picks.delete(key);
    });
  }

  // ---------- members ----------

  function memberForm(member) {
    return `
      <form class="site-form edit-form" data-form="member" data-id="${member.id}" novalidate>
        <label class="field-label" for="m-name">${esc(t('memberName'))}</label>
        <input type="text" id="m-name" name="name" maxlength="40" autocomplete="off" spellcheck="false" value="${esc(member.name)}">
        <label class="check-row field-label"><input type="checkbox" name="active"${member.active ? ' checked' : ''}> ${esc(t('activeLabel'))}</label>
        <label class="field-label" for="m-role">${esc(t('role'))}</label>
        <select id="m-role" name="role"><option value="">${esc(t('noRole'))}</option>${ROLES.map(role => `<option value="${role}"${member.role === role ? ' selected' : ''}>${esc(t('role_' + role))}</option>`).join('')}</select>
        <label class="field-label" for="m-also">${esc(t('also'))}</label>
        <input type="text" id="m-also" name="also" maxlength="100" autocomplete="off" spellcheck="false" value="${esc(member.also)}">
        <button type="submit" class="button-primary">${esc(t('save'))}</button>
        <div class="admin-actions">
          <button type="button" class="button-secondary" data-cancel>${esc(t('cancel'))}</button>
          <button type="button" class="button-secondary button-danger" data-remove="${member.id}">${esc(t('remove'))}</button>
        </div>
      </form>`;
  }

  function memberRow(member) {
    const details = [
      member.role ? t('role_' + member.role) : '', t('flowersN', { n: member.flowers }),
      member.minimum === null ? t('noMinimum') : t('minimumN', { n: member.minimum }),
      member.discord ? t('onDiscord') : '', member.seen ? t('seen', { date: day(member.seen) }) : t('neverSeen')
    ].filter(Boolean).join(' · ');
    const editing = state.editMember === member.id;
    return `
      <li class="member-row${member.active ? '' : ' is-inactive'}">
        <div><strong translate="no">${esc(member.name)}</strong>${member.active ? '' : ` <span class="chip chip-neutral">${esc(t('inactive'))}</span>`}
          <p class="muted small">${esc(details)}</p></div>
        ${editing ? memberForm(member) : `<button type="button" class="button-secondary" data-edit-member="${member.id}" id="edit-m-${member.id}" aria-label="${esc(t('edit'))}: ${esc(member.name)}">${esc(t('edit'))}</button>`}
      </li>`;
  }

  function memberRows() {
    const q = fold(state.memberQuery.trim());
    const list = state.data.members.filter(member => (!q || fold(member.name + ' ' + member.also).includes(q)) &&
      (state.memberFilter === 'all' || member.active === (state.memberFilter === 'active')));
    return list.length ? `<ul class="member-list">${list.map(memberRow).join('')}</ul>` : `<p class="muted">${esc(t('noMatch'))}</p>`;
  }

  function membersPanel() {
    return `
      <details class="card florist-group lead-card" data-open="addMember"${state.open.addMember ? ' open' : ''}>
        <summary><h2>${esc(t('addMember'))}</h2></summary>
        <form class="site-form" data-form="addMember" novalidate>
          <label class="field-label" for="new-member">${esc(t('memberName'))}</label>
          <input type="text" id="new-member" name="name" maxlength="40" autocomplete="off" spellcheck="false">
          <button type="submit" class="button-primary">${esc(t('add'))}</button>
        </form>
      </details>
      <label class="field-label" for="member-query">${esc(t('search'))}</label>
      <input type="search" id="member-query" data-query="memberQuery" autocomplete="off" spellcheck="false" value="${esc(state.memberQuery)}">
      ${filterRow('memberFilter', [['active', 'active'], ['inactive', 'inactive'], ['all', 'all']])}
      <div id="rows">${memberRows()}</div>`;
  }

  // ---------- flowers ----------

  function flowerForm(flower) {
    const id = flower ? 'f' : 'n';
    const value = flower || { name: '', rarity: '', points: '', source: '', nameTr: '', nameId: '' };
    const field = (name, key, extra) => `
      <label class="field-label" for="${id}-${name}">${esc(t(key))}</label>
      <input type="text" id="${id}-${name}" name="${name}" maxlength="60" autocomplete="off" spellcheck="false" value="${esc(value[name] === null ? '' : value[name])}"${extra || ''}>`;
    return `
      <form class="site-form edit-form" data-form="flower" data-id="${flower ? flower.id : ''}" novalidate>
        ${field('name', 'flowerName')}
        ${field('points', 'points', ' inputmode="numeric"')}
        <label class="field-label" for="${id}-rarity">${esc(t('rarity'))}</label>
        <select id="${id}-rarity" name="rarity"><option value="">–</option>${RARITIES.map(item => `<option${value.rarity === item ? ' selected' : ''}>${item}</option>`).join('')}</select>
        ${field('source', 'source')}
        ${field('nameTr', 'nameTr', ' lang="tr"')}
        ${field('nameId', 'nameId', ' lang="id"')}
        <button type="submit" class="button-primary">${esc(t(flower ? 'save' : 'add'))}</button>
        ${flower ? `<button type="button" class="button-secondary wide" data-cancel>${esc(t('cancel'))}</button>` : ''}
      </form>`;
  }

  function flowerRow(flower) {
    const details = [flower.rarity, t('pts', { n: flower.points === null ? 0 : flower.points }), t('why_' + flower.reason)].filter(Boolean).join(' · ');
    return `
      <li class="member-row flower-row">
        <div><strong translate="no">${esc(flower.name)}</strong> <span class="chip ${flower.keep ? 'chip-keep' : 'chip-reroll'}">${esc(t(flower.keep ? 'keep' : 'reroll'))}</span>
          <p class="muted small">${esc(details)}</p></div>
        ${state.editFlower === flower.id ? flowerForm(flower) : `
        <div class="flower-tools">
          <label class="sr-only" for="o-${flower.id}">${esc(t('override'))}: ${esc(flower.name)}</label>
          <select id="o-${flower.id}" data-override="${flower.id}">${[['', 'normal'], ['keep', 'alwaysKeep'], ['reroll', 'alwaysReroll']].map(([value, key]) =>
            `<option value="${value}"${flower.override === value ? ' selected' : ''}>${esc(t(key))}</option>`).join('')}</select>
          <button type="button" class="button-secondary" data-edit-flower="${flower.id}" id="edit-f-${flower.id}" aria-label="${esc(t('editFlower', { name: flower.name }))}">${esc(t('edit'))}</button>
        </div>`}
      </li>`;
  }

  function flowerRows() {
    const q = fold(state.flowerQuery.trim());
    const list = state.data.flowers.filter(flower => (q
      ? [flower.name, flower.nameTr, flower.nameId].some(name => fold(name).includes(q))
      : flower.override || flower.id === state.editFlower));
    const extra = list.length - FLOWER_LIMIT;
    return `
      ${q ? '' : `<h2>${esc(t('marked'))}</h2>`}
      ${list.length ? `<ul class="member-list">${list.slice(0, FLOWER_LIMIT).map(flowerRow).join('')}</ul>` : `<p class="muted">${esc(t(q ? 'noFlower' : 'noneMarked'))}</p>`}
      ${extra > 0 ? `<p class="muted small">${esc(t('more', { n: extra }))}</p>` : ''}`;
  }

  function flowersPanel() {
    return `
      <details class="card florist-group lead-card" data-open="addFlower"${state.open.addFlower ? ' open' : ''}>
        <summary><h2>${esc(t('addFlower'))}</h2></summary>${flowerForm(null)}
      </details>
      <p class="muted small">${esc(t('flowersHelp'))}</p>
      <label class="field-label" for="flower-query">${esc(t('searchFlowers'))}</label>
      <input type="search" id="flower-query" data-query="flowerQuery" autocomplete="off" spellcheck="false" value="${esc(state.flowerQuery)}">
      <div id="rows">${flowerRows()}</div>`;
  }

  // ---------- guild ----------

  function guildPanel() {
    const { settings, results, comp } = state.data;
    const date = comp.ended ? comp.thisEnd : comp.lastEnd;
    return `
      <form class="site-form card" data-form="result" novalidate>
        <h2>${esc(t('result'))}</h2>
        <p class="muted small">${esc(t('resultHelp'))}</p>
        <div class="result-fields">
          <div><label class="field-label" for="r-rank">${esc(t('rank'))}</label><input type="text" id="r-rank" name="rank" inputmode="numeric" maxlength="4" autocomplete="off"></div>
          <div><label class="field-label" for="r-score">${esc(t('guildScore'))}</label><input type="text" id="r-score" name="score" inputmode="numeric" maxlength="15" autocomplete="off"></div>
        </div>
        <label class="field-label" for="r-date">${esc(t('ended'))}</label>
        <input type="date" id="r-date" name="date" min="2024-01-07" step="7" value="${esc(date)}">
        <button type="submit" class="button-primary">${esc(t('save'))}</button>
        ${results.length ? `<h3>${esc(t('recent'))}</h3><ul class="member-list">${results.map(item => `
          <li class="member-row"><div><strong>${esc(t('resultLine', { rank: item.rank, score: number(item.score) }))}</strong><p class="muted small">${esc(day(item.date))}</p></div>
            <button type="button" class="link-button" data-delete-result="${esc(item.date)}" aria-label="${esc(t('delete'))}: ${esc(day(item.date))}">${esc(t('delete'))}</button></li>`).join('')}</ul>` : ''}
      </form>
      <form class="site-form card" data-form="guild" novalidate>
        <h2>${esc(t('guildInfo'))}</h2>
        <p class="muted small">${esc(t('guildHelp'))}</p>
        <div class="result-fields">
          <div><label class="field-label" for="g-rank">${esc(t('guildRank'))}</label><input type="text" id="g-rank" name="rank" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(settings.guild_rank || '')}"></div>
          <div><label class="field-label" for="g-level">${esc(t('guildLevel'))}</label><input type="text" id="g-level" name="level" inputmode="numeric" maxlength="3" autocomplete="off" value="${esc(settings.guild_level || '')}"></div>
        </div>
        <button type="submit" class="button-primary">${esc(t('save'))}</button>
      </form>
      <form class="site-form card" data-form="password" novalidate>
        <h2>${esc(t('password'))}</h2>
        <p class="muted small" id="pw-help">${esc(t('passwordHelp'))}</p>
        <label class="sr-only" for="pw">${esc(t('password'))}</label>
        <input type="text" id="pw" name="password" maxlength="40" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="pw-help" value="${esc(settings.site_password || '')}">
        <button type="submit" class="button-primary">${esc(t('save'))}</button>
      </form>`;
  }

  // ---------- changes ----------

  const orNone = value => (value === null || value === undefined || value === '' ? t('none') : value);
  const yesNo = value => t(value ? 'yes' : 'no');

  function compDifference(was, now) {
    const old = was || {};
    const fresh = now || {};
    return ['done', 'hero', 'score', 'quests'].filter(field => (old[field] || null) !== (fresh[field] || null) || (old[field] === 0) !== (fresh[field] === 0)).map(field => {
      const show = value => (field === 'done' || field === 'hero' ? yesNo(value) : value === null || value === undefined ? t('none') : number(value));
      return `${t(field)} ${show(old[field])} → ${show(fresh[field])}`;
    }).join(', ');
  }

  function describe(change) {
    const d = change.details;
    const vars = { florist: orNone(change.florist), flower: orNone(change.flower) };
    const overrideName = value => t(value === 'keep' ? 'alwaysKeep' : value === 'reroll' ? 'alwaysReroll' : 'normal');
    const roleName = value => (value && value.role ? t('role_' + value.role) : t('noRole')) + (value && value.also ? ` (${value.also})` : '');
    const resultText = value => (value ? t('resultLine', { rank: value.rank, score: number(value.score) }) : t('none'));
    const guildText = value => [value.rank, value.level].map(orNone).join(' / ');
    switch (change.action) {
      case 'add_flower': case 'remove_flower': return t('log_' + change.action, { ...vars, bonus: d.bonus });
      case 'set_bonus': return t('log_set_bonus', { ...vars, bonus: d.bonus, was: 'was' in d ? d.was : '?' });
      case 'set_favorite': return t(d.favorite ? 'log_fav_on' : 'log_fav_off', vars);
      case 'set_minimum': return t('log_set_minimum', { ...vars, was: 'was' in d ? orNone(d.was) : '?', now: orNone(d.minimum) });
      case 'done': case 'undo_done': case 'set_score': case 'comp_entry':
        if (!('now' in d)) return `${vars.florist}: ${change.action === 'set_score' ? `${t('score')} ${number(d.score)}` : `${t('done')} → ${yesNo(change.action === 'done')}`}`;
        return t('log_comp', { ...vars, date: day(new Date(new Date(d.comp).getTime() + 5 * 864e5).toISOString().slice(0, 10)), list: compDifference(d.was, d.now) });
      case 'link': case 'admin_link': return t('log_link', vars);
      case 'unlink': case 'admin_unlink': return t('log_unlink', vars);
      case 'rename_member': return t('log_rename_member', { was: d.was, now: d.now });
      case 'set_active': return t('log_set_active', { ...vars, was: yesNo(d.was), now: yesNo(d.now) });
      case 'set_role': return t('log_set_role', { ...vars, was: roleName(d.was), now: roleName(d.now) });
      case 'set_override': return t('log_set_override', { ...vars, was: overrideName(d.was), now: overrideName(d.now) });
      case 'save_result': return t('log_save_result', { date: day(d.date), was: resultText(d.was), now: resultText(d.now) });
      case 'save_guild': return t('log_save_guild', { was: guildText(d.was), now: guildText(d.now) });
      case 'undo': {
        const name = [change.florist, change.flower].filter(Boolean).join(', ');
        return name ? t('log_undoName', { name }) : t('log_undo');
      }
      case 'add_member': case 'remove_member': case 'new_flower': case 'edit_flower': case 'save_password': return t('log_' + change.action, vars);
      default: return t('log_other');
    }
  }

  function changesPanel() {
    const list = state.data.changes;
    return `
      <p class="muted small">${esc(t('changesHelp'))}</p>
      ${list.length ? `<ul class="member-list">${list.map(change => {
        const what = describe(change);
        return `<li class="member-row"><div><span>${esc(what)}</span><p class="muted small">${esc(change.by || t('someone'))} (${esc(t('via_' + change.via))}) · ${esc(moment(change.at))}</p></div>
          ${change.undo ? `<button type="button" class="button-secondary" data-undo="${change.id}" aria-label="${esc(t('undoFor', { what }))}">${esc(t('undo'))}</button>` : change.details.undone ? `<span class="muted small">${esc(t('undone'))}</span>` : ''}</li>`;
      }).join('')}</ul>` : `<p class="muted">${esc(t('noChanges'))}</p>`}`;
  }

  // ---------- page ----------

  const PANELS = { comp: compPanel, members: membersPanel, flowers: flowersPanel, guild: guildPanel, changes: changesPanel };
  const ROWS = { comp: compRows, members: memberRows, flowers: flowerRows };

  function renderHeader() {
    const light = window.siteTheme.current() === 'light';
    document.documentElement.lang = state.lang;
    document.title = `${t('title')} · Petty Poison`;
    document.getElementById('site-header').innerHTML = `
      ${CONFIG.testSite ? '<p class="sample-note">TEST SITE · Big PP database</p>' : ''}
      <div class="brand-row">
        <a class="brand" href="index.html" translate="no">Petty Poison</a>
        <div class="header-tools">
          <div class="lang-compact" role="group" aria-label="${esc(t('langLabel'))}">${CONFIG.languages.map(([code, label]) =>
            `<button type="button" data-lang="${code}" lang="${code}" id="lang-${code}" aria-label="${esc(label)}" title="${esc(label)}" aria-pressed="${code === state.lang}">${code.toUpperCase()}</button>`).join('')}</div>
          <button type="button" class="theme-toggle" id="theme-toggle" aria-label="${esc(t(light ? 'toDark' : 'toLight'))}">${light ? '☾' : '☀'}</button>
        </div>
      </div>
      <p class="admin-links"><a class="admin-view-site" href="index.html">← ${esc(t('viewSite'))}</a></p>`;
  }

  function renderMessage(text, retry) {
    state.message = [text, retry];
    main.innerHTML = `<section class="card"><h1>${esc(t('title'))}</h1><p role="status">${esc(text)}</p>
      ${retry ? `<button type="button" class="button-primary" id="refresh">${esc(t('tryAgain'))}</button>` : ''}</section>`;
  }

  function render() {
    renderHeader();
    if (!state.key) return renderMessage(t('needLink'));
    if (!state.data) return renderMessage(t('loading'));
    prunePicks();
    const focused = document.activeElement && document.activeElement.id;
    main.innerHTML = `
      <div class="admin-top"><h1>${esc(t('title'))}</h1><button type="button" class="button-secondary" id="refresh">${esc(t('refresh'))}</button></div>
      <div class="tabs admin-tabs" role="tablist" aria-label="${esc(t('tabsLabel'))}">${TABS.map(([id, key]) =>
        `<button type="button" role="tab" id="tab-${id}" data-tab="${id}" aria-controls="panel" aria-selected="${state.tab === id}" tabindex="${state.tab === id ? 0 : -1}">${esc(t(key))}</button>`).join('')}</div>
      <p class="notice admin-notice" id="notice" role="status" aria-live="polite">${esc(state.notice)}</p>
      <div id="panel" role="tabpanel" aria-labelledby="tab-${state.tab}">${PANELS[state.tab]()}</div>
      <p class="admin-footer"><button type="button" class="link-button" id="forget">${esc(t('forget'))}</button></p>`;
    const again = focused && document.getElementById(focused);
    if (again) again.focus({ preventScroll: true });
  }

  function refreshRows() {
    const rows = document.getElementById('rows');
    if (rows && ROWS[state.tab]) rows.innerHTML = ROWS[state.tab]();
  }

  function selectTab(id) {
    state.tab = id;
    state.notice = '';
    state.editMember = state.editFlower = 0;
    writeStore('adminTab', id);
    render();
    document.getElementById('tab-' + id).focus();
  }

  function values(form) {
    const result = {};
    form.querySelectorAll('[name]').forEach(input => { result[input.name] = input.type === 'checkbox' ? input.checked : input.value.trim(); });
    return result;
  }

  const SUBMIT = {
    addMember: (form, args) => run('addMember', args, () => { state.memberQuery = args.name; state.memberFilter = 'active'; state.open.addMember = false; }),
    member: (form, args) => run('saveMember', { ...args, id: Number(form.dataset.id) }, () => { state.editMember = 0; }),
    flower: (form, args) => run('saveFlower', { ...args, id: form.dataset.id ? Number(form.dataset.id) : null }, () => {
      state.editFlower = 0;
      if (!form.dataset.id) { state.flowerQuery = args.name; state.open.addFlower = false; }
    }),
    result: (form, args) => run('saveResult', { ...args, rank: args.rank.replace(/[#\s]/g, ''), score: args.score.replace(/[.,\s]/g, '') }),
    guild: (form, args) => run('saveGuild', args),
    password: (form, args) => {
      if (args.password !== state.data.settings.site_password && confirm(t('passwordConfirm'))) run('savePassword', args);
    }
  };

  main.addEventListener('submit', event => {
    event.preventDefault();
    const form = event.target;
    if (SUBMIT[form.dataset.form]) SUBMIT[form.dataset.form](form, values(form));
  });

  main.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || state.busy) return;
    const d = button.dataset;
    if (button.id === 'refresh') run('state');
    else if (d.tab) selectTab(d.tab);
    else if (d.filter) {
      state[d.filter] = d.value;
      button.parentNode.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      refreshRows();
    } else if (d.toggle) {
      const on = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(on));
      button.textContent = (on ? '✓ ' : '') + t(d.toggle);
      setPick(Number(d.id), d.week, d.toggle, on);
    } else if (button.id === 'picks-clear') {
      state.picks.clear();
      refreshRows();
      refreshBar();
    } else if (button.id === 'picks-save') savePicks();
    else if (d.editMember || d.editFlower) {
      state.editMember = Number(d.editMember) || 0;
      state.editFlower = Number(d.editFlower) || 0;
      refreshRows();
      const first = main.querySelector('#rows .edit-form input');
      if (first) first.focus();
    } else if ('cancel' in d) {
      const back = state.editMember ? 'edit-m-' + state.editMember : 'edit-f-' + state.editFlower;
      state.editMember = state.editFlower = 0;
      refreshRows();
      const edit = document.getElementById(back);
      if (edit) edit.focus();
    } else if (d.remove) {
      const member = state.data.members.find(item => item.id === Number(d.remove));
      if (confirm(t('removeConfirm', { name: member.name }))) run('removeMember', { id: member.id }, () => { state.editMember = 0; });
    } else if (d.deleteResult) {
      if (confirm(t('resultDelete', { date: day(d.deleteResult) }))) run('deleteResult', { date: d.deleteResult });
    } else if (d.undo) run('undo', { id: Number(d.undo) });
    else if (button.id === 'forget' && confirm(t('forgetConfirm'))) {
      writeStore('adminKey', '');
      state.key = '';
      state.data = null;
      renderMessage(t('forgotten'));
    }
  });

  main.addEventListener('input', event => {
    const input = event.target;
    if (input.dataset.query) {
      state[input.dataset.query] = input.value;
      state.editMember = state.editFlower = 0;
      refreshRows();
    } else if (input.dataset.field) setPick(Number(input.dataset.id), input.dataset.week, input.dataset.field, input.value.trim());
  });

  main.addEventListener('change', event => {
    const select = event.target;
    if (select.dataset.override) run('setOverride', { id: Number(select.dataset.override), override: select.value });
  });

  main.addEventListener('toggle', event => {
    if (event.target.dataset.open) state.open[event.target.dataset.open] = event.target.open;
  }, true);

  main.addEventListener('keydown', event => {
    if (event.target.getAttribute('role') !== 'tab' || (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') || state.busy) return;
    const index = TABS.findIndex(([id]) => id === state.tab);
    selectTab(TABS[(index + (event.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length][0]);
  });

  document.getElementById('site-header').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || state.busy) return;
    const id = button.id;
    if (button.dataset.lang) {
      state.lang = button.dataset.lang;
      writeStore('lang', state.lang);
      state.notice = '';
      render();
    } else {
      window.siteTheme.toggle();
      renderHeader();
    }
    document.getElementById(id).focus();
  });

  window.addEventListener('beforeunload', event => {
    if (state.picks.size) event.preventDefault();
  });

  // Opening the admin link in a tab that already shows this page only changes the part after #.
  window.addEventListener('hashchange', () => {
    if (!/(?:^#|&)k=/.test(location.hash)) return;
    state.key = takeKey();
    state.data = null;
    start();
  });

  function start() {
    render();
    if (state.key) run('state');
  }

  state.lang = pickLang();
  const savedTab = readStore('adminTab');
  if (PANELS[savedTab]) state.tab = savedTab;
  state.key = takeKey();
  window.siteTheme.onSystemChange(renderHeader);
  start();
})();
