(function () {
  const CONFIG = window.SITE_CONFIG;
  const TEXT = window.ADMIN_TEXT;
  const KEY_STORE = 'adminKey';
  const TAB_STORE = 'adminTab';
  const SENT_STORE = 'adminSent';
  const REQUEST_TIMEOUT = 90000;
  const ROLES = [['Leader', 'roleLeader'], ['Co-Leader', 'roleCoLeader'], ['Elder', 'roleElder'], ['Elite', 'roleElite']];
  const FLOWER_LIMIT = 30;
  const TABS = [
    ['inbox', 'tabInbox'],
    ['paste', 'tabPaste'],
    ['import', 'tabImport'],
    ['flowers', 'tabFlowers'],
    ['news', 'tabNews'],
    ['members', 'tabMembers']
  ];
  const MEMBER_FILTERS = {
    comp: [['all', 'filterEveryone'], ['todo', 'filterTodo'], ['score', 'filterScore'], ['quests', 'filterQuests']],
    roster: [['active', 'filterActive'], ['all', 'filterAll']],
    history: [['all', 'filterEveryone'], ['short', 'filterShort']]
  };
  const HISTORY_WEEKS = 6;
  const SEARCH_DELAY = 200;
  const COMP_END_DAYS = 5;
  const MEMBER_VIEWS = [['comp', 'viewComp'], ['roster', 'viewRoster'], ['history', 'viewHistory']];
  const VISITORS_SHOWN = 5;
  const FULL_QUESTS = (window.SITE_CONFIG && SITE_CONFIG.competitionQuests) || 24;
  const MIN_POINTS = (window.SITE_CONFIG && SITE_CONFIG.competitionPoints) || 1200;
  const SAVED_FIELD = { score: { this: 'score', last: 'lastScore' }, quests: { this: 'quests', last: 'lastQuests' } };

  const state = {
    key: '',
    data: null,
    tab: readStore(TAB_STORE) || 'inbox',
    busy: false,
    loadFailed: false,
    notice: '',
    importText: '',
    importResult: '',
    importNeed: null,
    importNames: [],
    draft: emptyDraft(),
    result: { rank: '', score: '', date: '' },
    guildDraft: null,
    memberQuery: '',
    flowerQuery: '',
    newMember: '',
    leadOpen: false,
    newLead: { name: '', role: '' },
    alsoDrafts: {},
    gemPicks: new Set(),
    activePicks: new Map(),
    scorePicks: new Map(),
    lastOpen: new Set(),
    accessOpen: false,
    passwordDraft: null,
    addOpen: false,
    fixOpen: false,
    fixName: '',
    fixTo: '',
    memberView: 'comp',
    compSort: 'name',
    memberFilter: { comp: 'all', roster: 'active', history: 'all' },
    sentPicks: new Map()
  };

  const main = document.getElementById('main');

  function t(key, vars) {
    let text = TEXT[key] || key;
    Object.keys(vars || {}).forEach(name => {
      text = text.split('{' + name + '}').join(vars[name]);
    });
    return text;
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }

  function readStore(key) {
    try {
      return localStorage.getItem(key) || '';
    } catch (error) {
      return '';
    }
  }

  function writeStore(key, value) {
    try {
      if (value) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
    } catch (error) {
      return;
    }
  }

  function emptyDraft() {
    return { ref: '', en: '', tr: '', id: '', pinned: false, until: '' };
  }

  function takeKey() {
    const match = location.hash.match(/(?:^#|&)k=([^&]+)/);
    let key = '';
    if (match) {
      try {
        key = decodeURIComponent(match[1]);
      } catch (error) {
        key = '';
      }
      history.replaceState(null, '', location.pathname + location.search);
      if (key) writeStore(KEY_STORE, key);
    }
    return key || readStore(KEY_STORE);
  }

  function formatDate(iso) {
    if (!iso) return '';
    const date = new Date(iso.length === 10 ? iso + 'T12:00:00Z' : iso);
    if (isNaN(date)) return '';
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }

  function errorText(error) {
    return {
      busy: t('busy'),
      sameName: t('fixSame'),
      memberScore: t('scoreInvalidAny'),
      memberQuests: t('questsInvalidAny'),
      setup: t('needSetup'),
      password: t('passwordInvalid'),
      bad: t('outdated'),
      gone: t('gone'),
      empty: t('importEmpty'),
      tooLong: state.tab === 'members' ? t('failed') : t('importTooLong'),
      name: t('nameInvalid'),
      exists: t('nameExists'),
      rank: t('resultInvalid'),
      score: t('resultInvalid'),
      date: t('resultSunday'),
      guildRank: t('guildRankInvalid'),
      guildLevel: t('guildLevelInvalid')
    }[error] || t('failed');
  }

  function request(op, extra) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
    return fetch(CONFIG.dataUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ action: 'admin', key: state.key, op }, extra || {})),
      signal: controller.signal,
      cache: 'no-store'
    })
      .then(response => {
        if (!response.ok) throw new Error('status');
        return response.text();
      })
      .then(text => {
        const value = JSON.parse(text);
        if (!value || value.service !== 'petty-poison' || typeof value.ok !== 'boolean') throw new Error('shape');
        return value;
      })
      .finally(() => clearTimeout(timer));
  }

  function readSentPicks() {
    try {
      const list = JSON.parse(readStore(SENT_STORE) || '[]');
      return new Map(Array.isArray(list) ? list.filter(item => Array.isArray(item) && typeof item[0] === 'string').map(item => [item[0], item[1] === true]) : []);
    } catch (error) {
      return new Map();
    }
  }

  function saveSentPicks() {
    writeStore(SENT_STORE, state.sentPicks.size ? JSON.stringify(Array.from(state.sentPicks)) : '');
  }

  function isSent(item) {
    return state.sentPicks.has(item.command) ? state.sentPicks.get(item.command) : item.sent;
  }

  function run(op, extra, after) {
    if (state.busy) return Promise.resolve();
    state.busy = true;
    state.notice = t('working');
    render();
    const flushed = Array.from(state.sentPicks, ([command, sent]) => ({ command, sent }));
    if (flushed.length) extra = Object.assign({}, extra, { sent: flushed });
    return request(op, extra)
      .then(result => {
        state.busy = false;
        if (!result.ok && result.error === 'key') {
          writeStore(KEY_STORE, '');
          state.key = '';
          state.data = null;
          renderLocked(t('badLink'));
          return;
        }
        if (!result.ok && result.error === 'gone') {
          state.notice = t('gone');
          return run('state');
        }
        if (!result.ok) {
          state.notice = errorText(result.error);
          if (!state.data) state.loadFailed = true;
          render();
          return;
        }
        state.data = result.state;
        state.loadFailed = false;
        flushed.forEach(item => {
          if (state.sentPicks.get(item.command) === item.sent) state.sentPicks.delete(item.command);
        });
        saveSentPicks();
        state.notice = result.message || '';
        if (after) after(result);
        render();
      })
      .catch(() => {
        state.busy = false;
        if (!state.data) state.loadFailed = true;
        state.notice = state.data ? t('failed') : '';
        render();
      });
  }

  function renderLocked(message) {
    main.innerHTML = `
      <section class="card">
        <h1>${esc(t('title'))}</h1>
        <p>${esc(message)}</p>
      </section>`;
  }

  function counts() {
    const data = state.data;
    return {
      inbox: data.inbox.length,
      paste: data.toPaste.filter(item => !item.sent).length
    };
  }

  function tabBar() {
    const count = counts();
    return `
      <div class="tabs admin-tabs" role="tablist" aria-label="${esc(t('tabsLabel'))}">
        ${TABS.map(([id, key]) => {
          const n = count[id] ? ` <span class="tab-count">${count[id]}</span>` : '';
          const selected = state.tab === id;
          return `<button type="button" role="tab" id="tab-${id}" aria-controls="panel" aria-selected="${selected}" tabindex="${selected ? 0 : -1}" data-tab="${id}">${esc(t(key))}${n}</button>`;
        }).join('')}
      </div>`;
  }

  function inboxPanel() {
    const items = state.data.inbox;
    if (!items.length) return `<p class="muted">${esc(t('inboxEmpty'))}</p>`;
    return `
      <p class="muted small">${esc(t('inboxIntro'))}</p>
      ${items.map(item => `
        <article class="card admin-item">
          <div class="admin-item-head">
            <h2 translate="no">${esc(item.florist)}</h2>
            <span class="muted small">${esc(formatDate(item.date))}</span>
          </div>
          ${item.flowers.length ? `<ul class="admin-list">${item.flowers.map(flower => `
            <li><span translate="no">${esc(flower.name)}</span> <span class="muted">${flower.bonus ? `🎀+${esc(flower.bonus)}` : esc(t('noBonus'))}</span></li>`).join('')}
          </ul>` : ''}
          ${item.minimum !== '' ? `<p>${esc(t('minimumLine', { n: item.minimum }))}</p>` : ''}
          ${item.favorites.length ? `<p>${esc(t('favoritesLine', { list: item.favorites.join(', ') }))}</p>` : ''}
          ${item.approved ? `<p class="muted small">${esc(t('approvedNote'))}</p>` : ''}
          <div class="admin-actions">
            <button type="button" class="button-primary" data-approve="${esc(item.id)}">${esc(t('approve'))}</button>
            <button type="button" class="button-secondary" data-reject="${esc(item.id)}" data-name="${esc(item.florist)}">${esc(t('reject'))}</button>
          </div>
        </article>`).join('')}`;
  }

  function pastePanel() {
    const items = state.data.toPaste;
    if (!items.length) return `<p class="muted">${esc(t('pasteEmpty'))}</p>`;
    const sentCount = items.filter(isSent).length;
    return `
      <p class="muted small">${esc(t('pasteIntro'))}</p>
      ${items.map((item, i) => `
        <article class="card admin-item${isSent(item) ? ' is-sent' : ''}">
          <code class="command" id="command-${i}" translate="no">${esc(item.command)}</code>
          <div class="admin-actions">
            <button type="button" class="button-secondary" data-copy="${i}">${esc(t('copy'))}</button>
            <label class="check-row"><input type="checkbox" id="sent-${i}" data-sent="${i}"${isSent(item) ? ' checked' : ''}> ${esc(t('sentLabel'))}</label>
          </div>
        </article>`).join('')}
      ${sentCount ? `
        <button type="button" class="button-primary" id="clear-sent">${esc(t('clearSentCount', { n: sentCount }))}</button>
        <p class="muted small">${esc(t('clearSentHelp'))}</p>` : ''}`;
  }

  function importPanel() {
    return `
      <form class="site-form" id="import-form" novalidate>
        <label class="field-label" for="import-text">${esc(t('importLabel'))}</label>
        <textarea id="import-text" rows="10" spellcheck="false" autocomplete="off">${esc(state.importText)}</textarea>
        <p class="muted small">${esc(t('importHelp'))}</p>
        <button type="submit" class="button-primary">${esc(t('importButton'))}</button>
      </form>
      ${state.importNeed ? namesCard() : ''}
      ${state.importResult ? `
        <section class="card admin-result" aria-labelledby="import-result-title">
          <h2 id="import-result-title">${esc(t('importResult'))}</h2>
          <p class="pre">${esc(state.importResult)}</p>
        </section>` : ''}`;
  }

  function namesCard() {
    const members = state.data.members.map(member => member.name).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
    return `
      <form class="site-form card admin-result" id="names-form" novalidate aria-labelledby="names-title">
        <h2 id="names-title">${esc(t('namesTitle'))}</h2>
        <p class="muted small">${esc(t('namesIntro'))}</p>
        ${state.importNeed.map((list, i) => `
          <label class="field-label" for="import-name-${i}">${esc(list.first ? t(list.total === 1 ? 'namesListOne' : 'namesList', { n: list.total, first: list.first }) : t('namesListEmpty', { n: list.total }))}</label>
          <select id="import-name-${i}" data-import-name="${i}">
            <option value="">${esc(t('namesChoose'))}</option>
            ${members.map(name => `<option value="${esc(name)}"${state.importNames[i] === name ? ' selected' : ''}>${esc(name)}</option>`).join('')}
          </select>`).join('')}
        <p class="muted small">${esc(t('namesMissing'))}</p>
        <button type="submit" class="button-primary">${esc(t('namesButton'))}</button>
      </form>`;
  }

  function lastSunday() {
    const day = new Date();
    day.setDate(day.getDate() - day.getDay());
    return [day.getFullYear(), String(day.getMonth() + 1).padStart(2, '0'), String(day.getDate()).padStart(2, '0')].join('-');
  }

  function isSunday(text) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text || '');
    return Boolean(match) && new Date(Date.UTC(+match[1], +match[2] - 1, +match[3])).getUTCDay() === 0;
  }

  function guildCard() {
    const saved = state.data.guild || { rank: '', level: 0 };
    const draft = state.guildDraft || { rank: saved.rank || '', level: saved.level ? String(saved.level) : '' };
    return `
      <form class="site-form card" id="guild-form" novalidate>
        <h2>${esc(t('guildTitle'))}</h2>
        <p class="muted small">${esc(t('guildIntro'))}</p>
        <div class="result-fields">
          <div>
            <label class="field-label" for="guild-rank">${esc(t('guildRankLabel'))}</label>
            <input type="text" id="guild-rank" data-guild="rank" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(draft.rank)}">
          </div>
          <div>
            <label class="field-label" for="guild-level">${esc(t('guildLevelLabel'))}</label>
            <input type="number" id="guild-level" data-guild="level" inputmode="numeric" min="1" max="999" step="1" value="${esc(draft.level)}">
          </div>
        </div>
        <button type="submit" class="button-primary">${esc(t('guildSave'))}</button>
      </form>`;
  }

  function resultCard() {
    const draft = state.result;
    const results = state.data.results || [];
    const shown = n => new Intl.NumberFormat('en-GB').format(n);
    return `
      <form class="site-form card" id="result-form" novalidate>
        <h2>${esc(t('resultTitle'))}</h2>
        <p class="muted small">${esc(t('resultIntro'))}</p>
        <div class="result-fields">
          <div>
            <label class="field-label" for="result-rank">${esc(t('resultRank'))}</label>
            <input type="number" id="result-rank" data-result="rank" inputmode="numeric" min="1" max="9999" step="1" value="${esc(draft.rank)}">
          </div>
          <div>
            <label class="field-label" for="result-score">${esc(t('resultScore'))}</label>
            <input type="number" id="result-score" data-result="score" inputmode="numeric" min="0" step="1" value="${esc(draft.score)}">
          </div>
        </div>
        <label class="field-label" for="result-date">${esc(t('resultDate'))}</label>
        <input type="date" id="result-date" data-result="date" min="2024-01-07" step="7" max="${esc(lastSunday())}" value="${esc(draft.date || lastSunday())}" aria-describedby="result-date-help">
        <p class="muted small" id="result-date-help">${esc(t('resultDateHelp'))}</p>
        <button type="submit" class="button-primary">${esc(t('resultSave'))}</button>
        ${results.length ? `
          <h3>${esc(t('resultRecent'))}</h3>
          <ul class="member-list">${results.map((item, i) => `
            <li class="member-row">
              <div>
                <strong>${esc(t('resultLine', { rank: item.rank, score: shown(item.score) }))}</strong>
                <p class="muted small">${esc(formatDate(item.date))}${i === 0 ? ` · ${esc(t('resultOnHome'))}` : ''}</p>
              </div>
              <button type="button" class="link-button" data-result-delete="${esc(item.date)}">${esc(t('delete'))}</button>
            </li>`).join('')}
          </ul>` : ''}
      </form>`;
  }

  function newsPanel() {
    const draft = state.draft;
    const list = state.data.announcements;
    return `
      ${guildCard()}
      ${resultCard()}
      <form class="site-form card" id="news-form" novalidate>
        <h2>${esc(t(draft.ref ? 'newsEdit' : 'newsNew'))}</h2>
        <label class="field-label" for="news-en">${esc(t('newsEnglish'))}</label>
        <textarea id="news-en" rows="3" data-draft="en">${esc(draft.en)}</textarea>
        <label class="field-label" for="news-tr">${esc(t('newsTurkish'))}</label>
        <textarea id="news-tr" rows="3" data-draft="tr" lang="tr">${esc(draft.tr)}</textarea>
        <label class="field-label" for="news-id">${esc(t('newsIndonesian'))}</label>
        <textarea id="news-id" rows="3" data-draft="id" lang="id">${esc(draft.id)}</textarea>
        <p class="muted small">${esc(t('newsAutoHelp'))}</p>
        <label class="check-row field-label"><input type="checkbox" id="news-pinned"${draft.pinned ? ' checked' : ''}> ${esc(t('newsPinned'))}</label>
        <label class="field-label" for="news-until">${esc(t('newsUntil'))}</label>
        <input type="date" id="news-until" value="${esc(draft.until)}" aria-describedby="news-until-help">
        <p class="muted small" id="news-until-help">${esc(t('newsUntilHelp'))}</p>
        <button type="submit" class="button-primary">${esc(t(draft.ref ? 'newsSave' : 'newsPost'))}</button>
        ${draft.ref ? `<button type="button" class="button-secondary wide" id="news-cancel">${esc(t('newsCancel'))}</button>` : ''}
      </form>
      <h2>${esc(t('newsList'))}</h2>
      ${list.length ? list.map(item => `
        <article class="card admin-item">
          <div class="admin-item-head">
            <span class="muted small">${esc(formatDate(item.date))}</span>
            <span class="admin-tags">
              ${item.pinned ? `<span class="chip chip-neutral">📌 ${esc(t('pinnedTag'))}</span>` : ''}
              ${item.until ? `<span class="muted small">${esc(t('untilTag', { date: formatDate(item.until) }))}</span>` : ''}
            </span>
          </div>
          <p class="pre">${esc(item.en)}</p>
          <div class="admin-actions">
            <button type="button" class="button-secondary" data-edit="${esc(item.ref)}">${esc(t('edit'))}</button>
            <button type="button" class="button-secondary" data-delete="${esc(item.ref)}">${esc(t('delete'))}</button>
          </div>
        </article>`).join('') : `<p class="muted">${esc(t('newsNone'))}</p>`}`;
  }

  function fold(value) {
    return String(value).toLocaleLowerCase('en').normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  }

  function resultChip(flower) {
    const kind = { Keep: 'chip-keep', Reroll: 'chip-reroll' }[flower.result] || 'chip-neutral';
    const label = TEXT['result_' + flower.result] ? t('result_' + flower.result) : flower.result;
    return label ? `<span class="chip ${kind}">${esc(label)}</span>` : '';
  }

  function flowerRows() {
    const q = fold(state.flowerQuery.trim());
    const all = state.data.flowers;
    let list = q ? all.filter(flower => fold(flower.name).includes(q)) : all.filter(flower => flower.override);
    list = list.slice().sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
    const extra = list.length > FLOWER_LIMIT ? list.length - FLOWER_LIMIT : 0;
    list = list.slice(0, FLOWER_LIMIT);
    if (!list.length) return `<p class="muted">${esc(t(q ? 'flowersNoMatch' : 'flowersNoOverrides'))}</p>`;
    return `
      ${q ? '' : `<h2>${esc(t('flowersOverridden'))}</h2>`}
      <ul class="member-list">${list.map(flower => {
        const id = 'flower-' + encodeURIComponent(flower.name).replace(/[^a-zA-Z0-9]/g, '_');
        const reason = flower.override ? t('flowersSetHere') : flower.reason;
        const details = [flower.points !== '' ? t('pointsShort', { n: flower.points }) : '', reason, flower.willing ? t('willingLine', { list: flower.willing }) : ''].filter(Boolean);
        return `
        <li class="member-row flower-row">
          <div>
            <strong translate="no">${esc(flower.name)}</strong> ${resultChip(flower)}
            <p class="muted small">${esc(details.join(' · '))}</p>
          </div>
          <div class="override-field">
            <label class="field-label small" for="${id}">${esc(t('overrideLabel'))}</label>
            <select id="${id}" data-override="${esc(flower.name)}">
              ${[['', 'overrideNormal'], ['Keep', 'overrideKeep'], ['Reroll', 'overrideReroll']].map(([value, key]) =>
                `<option value="${value}"${flower.override === value ? ' selected' : ''}>${esc(t(key))}</option>`).join('')}
            </select>
          </div>
        </li>`;
      }).join('')}</ul>
      ${extra ? `<p class="muted small">${esc(t('flowersMore', { n: extra }))}</p>` : ''}`;
  }

  function flowersPanel() {
    return `
      <p class="muted small">${esc(t('flowersIntro'))}</p>
      <label class="field-label" for="flower-search">${esc(t('flowersSearch'))}</label>
      <input type="search" id="flower-search" autocomplete="off" spellcheck="false" value="${esc(state.flowerQuery)}">
      <div id="flower-rows">${flowerRows()}</div>`;
  }

  function filteredMembers() {
    const q = fold(state.memberQuery.trim());
    const comp = state.memberView !== 'roster';
    const tests = {
      all: member => !comp || member.active,
      active: member => member.active,
      score: member => member.active && (member.done || state.gemPicks.has(member.name)) && (member.score === '' || state.scorePicks.has(scoreKey('score', 'this', member.name))),
      quests: member => member.active && [member.quests, member.lastQuests].some(n => n !== '' && n !== undefined && n < FULL_QUESTS),
      todo: member => member.active && !member.done,
      short: member => member.active && isShort(member, historyWeeks())
    };
    const test = tests[state.memberFilter[state.memberView]] || tests.all;
    return state.data.members
      .filter(member => (!q || fold(member.name).includes(q)) && test(member))
      .sort(comp && state.compSort === 'score' ? byScore : byName);
  }

  function byName(a, b) {
    return a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
  }

  function byScore(a, b) {
    const value = member => (member.score === '' || member.score === undefined ? -1 : member.score);
    return value(b) - value(a) || byName(a, b);
  }

  function memberCount() {
    const n = filteredMembers().length;
    return n === 1 ? t('membersCountOne') : t('membersCount', { n });
  }

  function refreshMembers() {
    document.getElementById('member-rows').innerHTML = memberRows();
    document.getElementById('member-count').textContent = memberCount();
    bindMemberToggles();
  }

  function memberRows() {
    const members = filteredMembers();
    if (state.memberView === 'history') return members.length ? historyTable(members, historyWeeks()) : `<p class="muted">${esc(t('membersNoMatch'))}</p>`;
    const roster = state.memberView === 'roster';
    if (!members.length) return `<p class="muted">${esc(t(roster && state.memberFilter.roster === 'all' ? 'membersNoMatch' : roster ? 'membersNoMatchFilter' : 'membersNoMatch'))}</p>`;
    const head = `
      <div class="member-head" aria-hidden="true">
        <span>${esc(t('colFlorist'))}</span>
        <span class="member-cols member-cols-one"><span>${esc(t(roster ? 'colActive' : 'colGem'))}</span></span>
      </div>`;
    return `${head}<ul class="member-list">${members.map(member => roster ? rosterRow(member) : compRow(member)).join('')}</ul>`;
  }

  function liveComp() {
    const config = window.SITE_CONFIG || {};
    const now = new Date();
    const start = new Date(now);
    start.setUTCHours(config.competitionStartHour || 0, 0, 0, 0);
    if (start > now) start.setUTCDate(start.getUTCDate() - 1);
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() - (config.competitionStartDay || 0) + 7) % 7));
    const closed = now.getTime() > start.getTime() + (config.competitionLengthHours || 0) * 36e5;
    const from = closed ? start.getTime() + 7 * 864e5 : start.getTime();
    return { end: new Date(from + COMP_END_DAYS * 864e5).toISOString().slice(0, 10), label: closed ? 'historyNext' : 'historyNow' };
  }

  function historyWeeks() {
    const ends = new Set([liveComp().end]);
    state.data.members.forEach(member => (member.history || []).forEach(item => ends.add(item.end)));
    return Array.from(ends).sort().reverse().slice(0, HISTORY_WEEKS);
  }

  function isShort(member, weeks) {
    return (member.history || []).some(item => weeks.includes(item.end) && ((item.quests !== '' && item.quests < FULL_QUESTS) || (item.score !== '' && item.score < MIN_POINTS)));
  }

  function historyTable(members, weeks) {
    if (!weeks.length) return `<p class="muted">${esc(t('historyNone'))}</p>`;
    const shown = n => new Intl.NumberFormat('en-GB').format(n);
    const live = liveComp();
    const cells = (member, end) => {
      const item = (member.history || []).find(entry => entry.end === end);
      const low = item && item.score !== '' && item.score < MIN_POINTS;
      const score = !item || item.score === '' ? '<span class="history-empty">–</span>'
        : low ? `<span class="history-short">${esc(shown(item.score))}<span class="sr-only"> ${esc(t('historyShortLabel', { n: shown(MIN_POINTS) }))}</span></span>`
        : esc(shown(item.score));
      if (!item || item.quests === '') return `<td class="history-pts">${score}</td><td class="history-q muted">–</td>`;
      const short = item.quests < FULL_QUESTS;
      return `<td class="history-pts">${score}</td><td class="history-q">${short ? `<span class="history-short">${esc(String(item.quests))}<span class="sr-only"> ${esc(t('historyShortLabel', { n: FULL_QUESTS }))}</span></span>` : esc(String(item.quests))}</td>`;
    };
    const dateHead = end => `<th scope="colgroup" colspan="2" class="history-date">${esc(formatDate(end))}${end === live.end ? `<span class="history-now">${esc(t(live.label))}</span>` : ''}</th>`;
    const subHead = () => `<th scope="col" class="history-pts">${esc(t('historyPts'))}</th><th scope="col" class="history-q">${esc(t('historyQuests'))}</th>`;
    return `
      <div class="history-wrap" tabindex="0" role="region" aria-label="${esc(t('historyCaption'))}">
        <table class="history-table">
          <caption class="sr-only">${esc(t('historyCaption'))}</caption>
          ${weeks.map(() => '<colgroup span="2"></colgroup>').join('')}
          <thead>
            <tr><th scope="col" rowspan="2" class="history-name">${esc(t('colFlorist'))}</th>${weeks.map(dateHead).join('')}</tr>
            <tr>${weeks.map(subHead).join('')}</tr>
          </thead>
          <tbody>${members.map(member => `<tr><th scope="row" class="history-name" translate="no">${esc(member.name)}</th>${weeks.map(end => cells(member, end)).join('')}</tr>`).join('')}</tbody>
        </table>
      </div>`;
  }

  function rosterRow(member) {
    const details = [
      member.minimum !== '' ? t('minimumShort', { n: member.minimum }) : t('noMinimum'),
      member.lastSynced ? t('synced', { date: formatDate(member.lastSynced) }) : t('neverSynced')
    ];
    if (state.data.hasVisits) details.push(member.lastVisit ? t('seen', { date: formatDate(member.lastVisit) }) : t('neverSeen'));
    const id = 'member-' + encodeURIComponent(member.name).replace(/[^a-zA-Z0-9]/g, '_');
    const active = state.activePicks.has(member.name) ? state.activePicks.get(member.name) : member.active;
    return `
      <li class="member-row${member.active ? '' : ' is-inactive'}${isChanged(member.name) ? ' is-changed' : ''}" data-row="${esc(member.name)}">
        <div>
          <strong translate="no">${esc(member.name)}</strong>${member.active ? '' : ` <span class="chip chip-neutral">${esc(t('inactiveTag'))}</span>`}
          <p class="muted small">${esc(details.join(' · '))}</p>
        </div>
        <div class="member-cols member-cols-one">
          <span class="member-active"><input type="checkbox" id="${id}" data-active="${esc(member.name)}"${active ? ' checked' : ''}><label class="sr-only" for="${id}">${esc(t('activeFor', { name: member.name }))}</label></span>
        </div>
      </li>`;
  }

  function compRow(member) {
    const details = member.pendingGem ? [t('gemPending')] : [];
    return `
      <li class="member-row${isChanged(member.name) ? ' is-changed' : ''}" data-row="${esc(member.name)}">
        <div>
          <strong translate="no">${esc(member.name)}</strong>
          ${details.length ? `<p class="muted small">${esc(details.join(' · '))}</p>` : ''}
        </div>
        <div class="member-cols member-cols-one">
          <span class="member-gem">${
            member.pendingGem ? `<button type="button" class="link-button" data-ungem="${esc(member.name)}" aria-label="${esc(t('undoGemLabel', { name: member.name }))}">${esc(t('undoGem'))}</button>`
            : !member.done ? gemButton(member.name)
            : `<span class="muted small">${esc(t('gemDone'))}</span>`
          }</span>
        </div>
        ${state.data.hasScores ? scoreFields(member) : ''}
      </li>`;
  }

  function scoreKey(field, week, name) {
    return field + '\n' + week + '\n' + name;
  }

  function savedValue(member, field, week) {
    const saved = member ? member[SAVED_FIELD[field][week]] : '';
    return saved === '' || saved === undefined ? '' : String(saved);
  }

  function scoreValue(member, field, week) {
    const key = scoreKey(field, week, member.name);
    return state.scorePicks.has(key) ? state.scorePicks.get(key) : savedValue(member, field, week);
  }

  function scoreInput(member, field, week) {
    const id = `${field}-${week}-${slug(member.name)}`;
    const quests = field === 'quests';
    const label = quests ? 'questsLabel' : 'scoreThisLabel';
    return `
      <span class="score-field">
        <label class="small" for="${id}">${esc(t(label))}</label>
        <input type="text" id="${id}" class="score-input${quests ? ' quests-input' : ''}" inputmode="numeric" pattern="[0-9]*" maxlength="${quests ? 2 : 8}" autocomplete="off" data-score="${week}" data-field="${field}" data-name="${esc(member.name)}" value="${esc(scoreValue(member, field, week))}">
        ${quests ? '' : `<button type="button" class="button-secondary zero-button" data-quick="0" data-week="${week}" data-field="${field}" data-name="${esc(member.name)}" aria-label="${esc(t('zeroLabel', { name: member.name }))}">0</button>`}
      </span>`;
  }

  function weekFields(member, week) {
    const heading = week === 'last' ? `<span class="score-week-label small" id="week-last-${slug(member.name)}">${esc(t('scoreLastLabel'))}</span>` : '';
    const group = week === 'last' ? ` role="group" aria-labelledby="week-last-${slug(member.name)}"` : '';
    return `<span class="score-week"${group}>${heading}${scoreInput(member, 'score', week)}${scoreInput(member, 'quests', week)}</span>`;
  }

  function scoreFields(member) {
    const shown = n => new Intl.NumberFormat('en-GB').format(n);
    const lastOpen = state.lastOpen.has(member.name) || ['score', 'quests'].some(field => state.scorePicks.has(scoreKey(field, 'last', member.name)));
    const hasLast = member.lastScore !== '' || (member.lastQuests !== '' && member.lastQuests !== undefined);
    const summary = [];
    if (member.lastScore !== '') summary.push(shown(member.lastScore));
    if (member.lastQuests !== '' && member.lastQuests !== undefined) summary.push(t('questsCount', { n: member.lastQuests }));
    const last = lastOpen ? weekFields(member, 'last')
      : `<span class="score-last small muted">${summary.length ? esc(t('lastComp', { n: summary.join(' · ') })) + ' · ' : ''}<button type="button" class="link-button" data-addlast="${esc(member.name)}">${esc(t(hasLast ? 'editLast' : 'addLast'))}</button></span>`;
    return `<div class="member-score">${weekFields(member, 'this')}${last}</div>`;
  }

  function pickedNames() {
    return new Set(Array.from(state.scorePicks.keys(), key => key.split('\n').slice(1).join('\n')));
  }

  function isChanged(name) {
    return state.activePicks.has(name) || state.gemPicks.has(name) ||
      ['score', 'quests'].some(field => ['this', 'last'].some(week => state.scorePicks.has(scoreKey(field, week, name))));
  }

  function setScorePick(field, week, name, value) {
    const member = state.data.members.find(item => item.name === name);
    if (!member) return;
    const clean = value.trim();
    if (clean === savedValue(member, field, week)) state.scorePicks.delete(scoreKey(field, week, name));
    else state.scorePicks.set(scoreKey(field, week, name), clean);
  }

  function gemButton(name) {
    const picked = state.gemPicks.has(name);
    return `<button type="button" class="button-secondary gem-button${picked ? ' is-picked' : ''}" data-gem="${esc(name)}" aria-pressed="${picked}" aria-label="${esc(t('gemLabel', { name }))}">${esc(t(picked ? 'gemPicked' : 'gemButton'))}</button>`;
  }

  function prunePicks() {
    if (!state.data) return;
    const commands = new Map(state.data.toPaste.map(item => [item.command, item.sent]));
    state.sentPicks.forEach((value, command) => {
      if (!commands.has(command) || commands.get(command) === value) state.sentPicks.delete(command);
    });
    const members = new Map(state.data.members.map(member => [member.name, member]));
    state.gemPicks.forEach(name => {
      const member = members.get(name);
      if (!member || !member.active || member.done) state.gemPicks.delete(name);
    });
    state.activePicks.forEach((value, name) => {
      const member = members.get(name);
      if (!member || member.active === value) state.activePicks.delete(name);
    });
    state.scorePicks.forEach((value, key) => {
      const [field, week, name] = key.split('\n');
      const member = members.get(name);
      if (!member || value === savedValue(member, field, week)) state.scorePicks.delete(key);
    });
  }

  function pickCount() {
    return state.gemPicks.size + state.activePicks.size + state.scorePicks.size;
  }

  function saveBar() {
    const count = pickCount();
    if (!count) return '';
    const parts = [];
    if (state.gemPicks.size) parts.push(t('barGem', { n: state.gemPicks.size }));
    const results = pickedNames().size;
    if (results) parts.push(results === 1 ? t('barScoreOne') : t('barScores', { n: results }));
    if (state.activePicks.size) parts.push(state.activePicks.size === 1 ? t('barActiveOne') : t('barActive', { n: state.activePicks.size }));
    return `
      <div class="save-bar" role="region" aria-label="${esc(t('barLabel'))}">
        <span class="save-bar-text">${esc(parts.join(' · '))}</span>
        <button type="button" class="link-button" id="picks-clear">${esc(t('barClear'))}</button>
        <button type="button" class="button-primary" id="picks-save">${esc(t('barSave'))}</button>
      </div>`;
  }

  function refreshBar() {
    const holder = document.getElementById('save-bar');
    if (!holder) return;
    holder.innerHTML = saveBar();
    bindBar();
  }

  function bindBar() {
    const clear = document.getElementById('picks-clear');
    const save = document.getElementById('picks-save');
    if (state.busy) {
      if (clear) clear.disabled = true;
      if (save) save.disabled = true;
    }
    if (clear) clear.addEventListener('click', () => {
      state.gemPicks.clear();
      state.activePicks.clear();
      state.scorePicks.clear();
      state.lastOpen.clear();
      document.getElementById('member-rows').innerHTML = memberRows();
      bindMemberToggles();
      refreshBar();
    });
    if (save) save.addEventListener('click', () => {
      const gem = Array.from(state.gemPicks);
      const active = Array.from(state.activePicks, ([name, value]) => ({ name, active: value }));
      const merged = new Map();
      state.scorePicks.forEach((value, key) => {
        const [field, week, name] = key.split('\n');
        const id = week + '\n' + name;
        if (!merged.has(id)) merged.set(id, { name, week });
        merged.get(id)[field] = value;
      });
      const scores = Array.from(merged.values());
      const bad = scores.find(item => item.score !== undefined && item.score !== '' && !/^\d{1,8}$/.test(item.score));
      const badQuests = scores.find(item => item.quests !== undefined && item.quests !== '' && !/^\d{1,2}$/.test(item.quests));
      if (bad || badQuests) {
        state.notice = bad ? t('scoreInvalid', { name: bad.name }) : t('questsInvalid', { name: badQuests.name });
        render();
        return;
      }
      run('saveMembers', { gem, active, scores }, () => {
        state.gemPicks.clear();
        state.activePicks.clear();
        state.scorePicks.clear();
        state.lastOpen.clear();
      });
    });
  }

  function roleOptions(selected, blankKey) {
    return `<option value="">${esc(t(blankKey))}</option>` + ROLES.map(([value, key]) =>
      `<option value="${value}"${selected === value ? ' selected' : ''}>${esc(t(key))}</option>`).join('');
  }

  function slug(name) {
    return encodeURIComponent(name).replace(/[^a-zA-Z0-9]/g, '_');
  }

  function leadershipCard() {
    const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
    const members = state.data.members;
    const leaders = members.filter(member => member.role);
    const groups = ROLES.map(([value, key]) => {
      const people = leaders.filter(member => member.role === value).sort(byName);
      if (!people.length) return '';
      return `
        <h3>${esc(t(key))}</h3>
        <ul class="member-list">${people.map(member => {
          const id = slug(member.name);
          const draft = state.alsoDrafts[member.name] !== undefined ? state.alsoDrafts[member.name] : member.also;
          return `
          <li class="lead-row">
            <div class="lead-head">
              <strong translate="no">${esc(member.name)}</strong>
              <label class="sr-only" for="role-${id}">${esc(t('roleFor', { name: member.name }))}</label>
              <select id="role-${id}" data-role="${esc(member.name)}">${roleOptions(member.role, 'roleRemove')}</select>
            </div>
            <label class="field-label small" for="also-${id}">${esc(t('alsoLabel'))}</label>
            <div class="lead-also">
              <input type="text" id="also-${id}" data-also="${esc(member.name)}" maxlength="100" autocomplete="off" spellcheck="false" value="${esc(draft)}">
              <button type="button" class="button-secondary" data-also-save="${esc(member.name)}">${esc(t('alsoSave'))}</button>
            </div>
          </li>`;
        }).join('')}</ul>`;
    }).join('');
    const others = members.filter(member => !member.role).sort(byName);
    return `
      <details class="card florist-group lead-card" id="lead-card"${state.leadOpen ? ' open' : ''}>
        <summary><h2>${esc(t('leadTitle'))} <span class="muted small">(${leaders.length})</span></h2></summary>
        <p class="muted small">${esc(t('leadIntro'))}</p>
        ${groups || `<p class="muted">${esc(t('leadNone'))}</p>`}
        <form class="site-form lead-add" id="lead-form" novalidate>
          <h3>${esc(t('leadAdd'))}</h3>
          <label class="field-label" for="lead-name">${esc(t('leadWho'))}</label>
          <select id="lead-name"><option value="">${esc(t('namesChoose'))}</option>${others.map(member =>
            `<option value="${esc(member.name)}"${state.newLead.name === member.name ? ' selected' : ''}>${esc(member.name)}</option>`).join('')}</select>
          <label class="field-label" for="lead-role">${esc(t('leadRole'))}</label>
          <select id="lead-role">${roleOptions(state.newLead.role, 'roleChoose')}</select>
          <button type="submit" class="button-primary">${esc(t('leadAddButton'))}</button>
        </form>
      </details>`;
  }

  function fixCard() {
    const names = state.data.members.map(member => member.name).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
    return `
      <details class="card florist-group lead-card" id="fix-card"${state.fixOpen ? ' open' : ''}>
        <summary><h2>${esc(t('fixTitle'))}</h2></summary>
        <p class="muted small">${esc(t('fixIntro'))}</p>
        <label class="field-label" for="fix-name">${esc(t('fixWho'))}</label>
        <select id="fix-name">
          <option value="">${esc(t('namesChoose'))}</option>
          ${names.map(name => `<option value="${esc(name)}"${name === state.fixName ? ' selected' : ''}>${esc(name)}</option>`).join('')}
        </select>
        <form class="site-form" id="rename-form" novalidate>
          <label class="field-label" for="fix-to">${esc(t('fixNewName'))}</label>
          <div class="lead-also">
            <input type="text" id="fix-to" maxlength="40" autocomplete="off" spellcheck="false" value="${esc(state.fixTo)}">
            <button type="submit" class="button-secondary">${esc(t('fixRename'))}</button>
          </div>
        </form>
        <div class="fix-remove">
          <button type="button" class="button-secondary button-danger" id="fix-remove">${esc(t('fixRemove'))}</button>
          <p class="muted small">${esc(t('fixRemoveHelp'))}</p>
        </div>
      </details>`;
  }

  function visitorList(visitors) {
    const row = item => `<li><span translate="no">${esc(item.name)}</span><span class="muted">${esc(t('visitDays', { n: item.visits, date: formatDate(item.last) }))}</span></li>`;
    const first = visitors.slice(0, VISITORS_SHOWN);
    const rest = visitors.slice(VISITORS_SHOWN);
    return `<ul class="result-list">${first.map(row).join('')}</ul>${rest.length ? `
      <details class="more-visitors">
        <summary class="small">${esc(t('visitorsMore', { n: rest.length }))}</summary>
        <ul class="result-list">${rest.map(row).join('')}</ul>
      </details>` : ''}`;
  }

  function accessCard() {
    const visitors = state.data.visitors || [];
    const password = state.passwordDraft !== null ? state.passwordDraft : state.data.sitePassword || '';
    return `
      <details class="card florist-group lead-card" id="access-card"${state.accessOpen ? ' open' : ''}>
        <summary><h2>${esc(t('accessTitle'))} <span class="muted small">(${visitors.length})</span></h2></summary>
        <form class="site-form" id="password-form" novalidate>
          <label class="field-label" for="site-password">${esc(t('passwordLabel'))}</label>
          <div class="lead-also">
            <input type="text" id="site-password" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(password)}">
            <button type="submit" class="button-secondary">${esc(t('passwordSave'))}</button>
          </div>
          <p class="muted small">${esc(t(state.data.sitePassword ? 'passwordOn' : 'passwordOff'))}</p>
        </form>
        <h3>${esc(t('visitorsTitle'))}</h3>
        ${!state.data.hasVisits ? `<p class="muted small">${esc(t('needSetup'))}</p>`
          : visitors.length ? visitorList(visitors)
          : `<p class="muted small">${esc(t('visitorsNone'))}</p>`}
      </details>`;
  }

  function membersPanel() {
    const view = state.memberView;
    return `
      <div class="view-switch" role="group" aria-label="${esc(t('viewLabel'))}">
        ${MEMBER_VIEWS.map(([id, key]) => `<button type="button" data-view="${id}" aria-pressed="${view === id}">${esc(t(key))}</button>`).join('')}
      </div>
      ${view === 'roster' ? rosterCards() : `<p class="muted small">${esc(t(view === 'history' ? 'historyIntro' : 'compIntro'))}</p>`}
      <label class="field-label" for="member-search">${esc(t('membersSearch'))}</label>
      <input type="search" id="member-search" autocomplete="off" spellcheck="false" value="${esc(state.memberQuery)}">
      <div class="filter-row" role="group" aria-label="${esc(t('filterLabel'))}">
        ${MEMBER_FILTERS[view].map(([id, key]) => `<button type="button" class="filter-chip" data-filter="${id}" aria-pressed="${state.memberFilter[view] === id}">${esc(t(key))}</button>`).join('')}
      </div>
      ${view === 'comp' ? `<div class="filter-row sort-row" role="group" aria-label="${esc(t('sortLabel'))}"><span class="small muted">${esc(t('sortLabel'))}</span>${[['name', 'sortName'], ['score', 'sortScore']].map(([id, key]) => `<button type="button" class="filter-chip" data-sort="${id}" aria-pressed="${state.compSort === id}">${esc(t(key))}</button>`).join('')}</div>` : ''}
      <p class="muted small" id="member-count">${esc(memberCount())}</p>
      <div id="member-rows">${memberRows()}</div>
      <div id="save-bar">${saveBar()}</div>`;
  }

  function rosterCards() {
    return `
      ${leadershipCard()}
      ${accessCard()}
      <details class="card florist-group lead-card" id="add-card"${state.addOpen ? ' open' : ''}>
        <summary><h2>${esc(t('membersAdd'))}</h2></summary>
        <form class="site-form" id="member-form" novalidate>
          <label class="field-label" for="member-name">${esc(t('membersName'))}</label>
          <input type="text" id="member-name" maxlength="40" autocomplete="off" spellcheck="false" value="${esc(state.newMember)}">
          <button type="submit" class="button-primary">${esc(t('membersAddButton'))}</button>
        </form>
      </details>
      ${fixCard()}`;
  }

  function panel() {
    return {
      inbox: inboxPanel,
      paste: pastePanel,
      import: importPanel,
      flowers: flowersPanel,
      news: newsPanel,
      members: membersPanel
    }[state.tab]();
  }

  function render() {
    if (!state.key) {
      renderLocked(t('needLink'));
      return;
    }
    if (!state.data) {
      main.innerHTML = state.loadFailed
        ? `<section class="card"><p>${esc(state.notice && state.notice !== t('working') ? state.notice : t('loadFailed'))}</p><button type="button" class="button-primary" id="retry">${esc(t('tryAgain'))}</button></section>`
        : `<p class="muted" role="status">${esc(t('loading'))}</p>`;
      const retry = document.getElementById('retry');
      if (retry) retry.addEventListener('click', () => run('state'));
      return;
    }
    prunePicks();
    const focused = document.activeElement && document.activeElement.id;
    main.innerHTML = `
      <div class="admin-top">
        <h1>${esc(t('title'))}</h1>
        <button type="button" class="button-secondary" id="refresh"${state.busy ? ' disabled' : ''}>${esc(t('refresh'))}</button>
      </div>
      ${tabBar()}
      <p class="notice admin-notice pre" role="status" aria-live="polite">${esc(state.notice)}</p>
      <div id="panel" role="tabpanel" aria-labelledby="tab-${state.tab}" class="${state.busy ? 'is-busy' : ''}">${panel()}</div>
      <p class="admin-footer"><button type="button" class="link-button" id="forget">${esc(t('forget'))}</button></p>`;
    main.querySelectorAll('#panel button').forEach(button => {
      if (state.busy && !button.dataset.copy) button.disabled = true;
    });
    bind();
    if (focused) {
      const again = document.getElementById(focused);
      if (again) again.focus();
    }
  }

  function selectTab(id) {
    state.tab = id;
    state.notice = '';
    writeStore(TAB_STORE, id);
    render();
    const tab = document.getElementById('tab-' + id);
    if (tab) tab.focus();
  }

  function copyCommand(button) {
    const text = state.data.toPaste[Number(button.dataset.copy)].command;
    const done = () => {
      button.textContent = t('copied');
      setTimeout(() => { button.textContent = t('copy'); }, 1500);
    };
    const fallback = () => {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.className = 'hp';
      document.body.appendChild(area);
      area.select();
      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch (error) {
        copied = false;
      }
      area.remove();
      if (copied) done();
      else {
        state.notice = t('copyFailed');
        render();
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }

  function bind() {
    const tabs = Array.from(main.querySelectorAll('[data-tab]'));
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => selectTab(tab.dataset.tab));
      tab.addEventListener('keydown', event => {
        const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (!move) return;
        event.preventDefault();
        selectTab(tabs[(i + move + tabs.length) % tabs.length].dataset.tab);
      });
    });
    document.getElementById('refresh').addEventListener('click', () => run('state'));
    document.getElementById('forget').addEventListener('click', () => {
      if (!window.confirm(t('forgetConfirm'))) return;
      writeStore(KEY_STORE, '');
      writeStore(TAB_STORE, '');
      state.key = '';
      state.data = null;
      renderLocked(t('forgotten'));
    });

    main.querySelectorAll('[data-approve]').forEach(button => {
      button.addEventListener('click', () => run('approve', { id: button.dataset.approve }));
    });
    main.querySelectorAll('[data-reject]').forEach(button => {
      button.addEventListener('click', () => {
        if (window.confirm(t('rejectConfirm', { name: button.dataset.name }))) run('reject', { id: button.dataset.reject });
      });
    });

    main.querySelectorAll('[data-copy]').forEach(button => {
      button.addEventListener('click', () => copyCommand(button));
    });
    main.querySelectorAll('[data-sent]').forEach(box => {
      box.addEventListener('change', () => {
        const item = state.data.toPaste[Number(box.dataset.sent)];
        if (box.checked === item.sent) state.sentPicks.delete(item.command);
        else state.sentPicks.set(item.command, box.checked);
        saveSentPicks();
        render();
      });
    });
    const clearSent = document.getElementById('clear-sent');
    if (clearSent) clearSent.addEventListener('click', () => run('clearSent'));

    const importForm = document.getElementById('import-form');
    if (importForm) {
      const area = document.getElementById('import-text');
      area.addEventListener('input', () => {
        state.importText = area.value;
        if (state.importNeed) {
          state.importNeed = null;
          state.importNames = [];
          const card = document.getElementById('names-form');
          if (card) card.remove();
        }
      });
      importForm.addEventListener('submit', event => {
        event.preventDefault();
        if (!state.importText.trim()) {
          state.notice = t('importEmpty');
          render();
          return;
        }
        state.importResult = '';
        state.importNeed = null;
        state.importNames = [];
        run('import', { text: state.importText }, afterImport);
      });
    }
    const namesForm = document.getElementById('names-form');
    if (namesForm) {
      namesForm.querySelectorAll('[data-import-name]').forEach(select => {
        select.addEventListener('change', () => { state.importNames[Number(select.dataset.importName)] = select.value; });
      });
      namesForm.addEventListener('submit', event => {
        event.preventDefault();
        const names = state.importNeed.map((list, i) => state.importNames[i] || '');
        const empty = names.findIndex(name => !name);
        if (empty !== -1) {
          state.notice = t('namesPick');
          render();
          document.getElementById('import-name-' + empty).focus();
          return;
        }
        if (new Set(names).size !== names.length) {
          state.notice = t('namesTwice');
          render();
          return;
        }
        run('import', { text: state.importText, names }, afterImport);
      });
    }

    const guildForm = document.getElementById('guild-form');
    if (guildForm) {
      guildForm.querySelectorAll('[data-guild]').forEach(field => {
        field.addEventListener('input', () => {
          const saved = state.data.guild || { rank: '', level: 0 };
          state.guildDraft = state.guildDraft || { rank: saved.rank || '', level: saved.level ? String(saved.level) : '' };
          state.guildDraft[field.dataset.guild] = field.value;
        });
      });
      guildForm.addEventListener('submit', event => {
        event.preventDefault();
        const saved = state.data.guild || { rank: '', level: 0 };
        const draft = state.guildDraft || { rank: saved.rank || '', level: saved.level ? String(saved.level) : '' };
        run('saveGuild', { rank: draft.rank.trim(), level: draft.level }, () => { state.guildDraft = null; });
      });
    }

    const resultForm = document.getElementById('result-form');
    if (resultForm) {
      resultForm.querySelectorAll('[data-result]').forEach(field => {
        field.addEventListener('input', () => { state.result[field.dataset.result] = field.value; });
      });
      resultForm.addEventListener('submit', event => {
        event.preventDefault();
        const draft = Object.assign({}, state.result, { date: state.result.date || lastSunday() });
        const rank = Number(draft.rank);
        const score = Number(draft.score);
        if (!Number.isInteger(rank) || rank < 1 || !Number.isInteger(score) || score < 0 || String(draft.score).trim() === '') {
          state.notice = t('resultInvalid');
          render();
          return;
        }
        if (!isSunday(draft.date)) {
          state.notice = t('resultSunday');
          render();
          return;
        }
        run('saveResult', { rank, score, date: draft.date }, () => { state.result = { rank: '', score: '', date: '' }; });
      });
      resultForm.querySelectorAll('[data-result-delete]').forEach(button => {
        button.addEventListener('click', () => {
          if (window.confirm(t('resultDeleteConfirm'))) run('deleteResult', { date: button.dataset.resultDelete });
        });
      });
    }

    const newsForm = document.getElementById('news-form');
    if (newsForm) {
      newsForm.querySelectorAll('[data-draft]').forEach(field => {
        field.addEventListener('input', () => { state.draft[field.dataset.draft] = field.value; });
      });
      document.getElementById('news-pinned').addEventListener('change', event => { state.draft.pinned = event.target.checked; });
      document.getElementById('news-until').addEventListener('change', event => { state.draft.until = event.target.value; });
      newsForm.addEventListener('submit', event => {
        event.preventDefault();
        const draft = state.draft;
        if (!draft.en.trim()) {
          state.notice = t('newsEmptyEnglish');
          render();
          document.getElementById('news-en').focus();
          return;
        }
        run('saveAnnouncement', { ref: draft.ref, item: { en: draft.en, tr: draft.tr, id: draft.id, pinned: draft.pinned, until: draft.until } }, () => {
          state.draft = emptyDraft();
        });
      });
      const cancel = document.getElementById('news-cancel');
      if (cancel) cancel.addEventListener('click', () => {
        state.draft = emptyDraft();
        state.notice = '';
        render();
      });
    }
    main.querySelectorAll('[data-edit]').forEach(button => {
      button.addEventListener('click', () => {
        const item = state.data.announcements.find(entry => entry.ref === button.dataset.edit);
        if (!item) return;
        state.draft = { ref: item.ref, en: item.en, tr: item.tr, id: item.id, pinned: item.pinned, until: item.until };
        state.notice = '';
        render();
        document.getElementById('news-en').focus();
      });
    });
    main.querySelectorAll('[data-delete]').forEach(button => {
      button.addEventListener('click', () => {
        if (!window.confirm(t('deleteConfirm'))) return;
        const ref = button.dataset.delete;
        run('deleteAnnouncement', { ref }, () => {
          if (state.draft.ref === ref) state.draft = emptyDraft();
        });
      });
    });

    const flowerSearch = document.getElementById('flower-search');
    if (flowerSearch) {
      flowerSearch.addEventListener('input', () => {
        state.flowerQuery = flowerSearch.value;
        document.getElementById('flower-rows').innerHTML = flowerRows();
        bindOverrides();
      });
      bindOverrides();
    }

    const accessCardEl = document.getElementById('access-card');
    if (accessCardEl) {
      accessCardEl.addEventListener('toggle', () => { state.accessOpen = accessCardEl.open; });
      const passwordInput = document.getElementById('site-password');
      passwordInput.addEventListener('input', () => { state.passwordDraft = passwordInput.value; });
      document.getElementById('password-form').addEventListener('submit', event => {
        event.preventDefault();
        const value = passwordInput.value.trim();
        if (!value && !window.confirm(t('passwordRemoveConfirm'))) return;
        run('savePassword', { password: value }, () => { state.passwordDraft = null; });
      });
    }

    const leadCard = document.getElementById('lead-card');
    if (leadCard) {
      leadCard.addEventListener('toggle', () => { state.leadOpen = leadCard.open; });
      leadCard.querySelectorAll('[data-role]').forEach(select => {
        select.addEventListener('change', () => {
          const name = select.dataset.role;
          if (!select.value && !window.confirm(t('roleRemoveConfirm', { name }))) {
            render();
            return;
          }
          run('setRole', { name, role: select.value }, () => { delete state.alsoDrafts[name]; });
        });
      });
      leadCard.querySelectorAll('[data-also]').forEach(input => {
        input.addEventListener('input', () => { state.alsoDrafts[input.dataset.also] = input.value; });
      });
      leadCard.querySelectorAll('[data-also-save]').forEach(button => {
        button.addEventListener('click', () => {
          const name = button.dataset.alsoSave;
          const member = state.data.members.find(item => item.name === name);
          const value = state.alsoDrafts[name] !== undefined ? state.alsoDrafts[name] : (member ? member.also : '');
          run('setAlso', { name, also: value }, () => { delete state.alsoDrafts[name]; });
        });
      });
      const leadName = document.getElementById('lead-name');
      const leadRole = document.getElementById('lead-role');
      leadName.addEventListener('change', () => { state.newLead.name = leadName.value; });
      leadRole.addEventListener('change', () => { state.newLead.role = leadRole.value; });
      document.getElementById('lead-form').addEventListener('submit', event => {
        event.preventDefault();
        if (!state.newLead.name || !state.newLead.role) {
          state.notice = t('leadPick');
          render();
          return;
        }
        run('setRole', { name: state.newLead.name, role: state.newLead.role }, () => { state.newLead = { name: '', role: '' }; });
      });
    }

    const search = document.getElementById('member-search');
    if (search) {
      let searchTimer = 0;
      search.addEventListener('input', () => {
        state.memberQuery = search.value;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(refreshMembers, SEARCH_DELAY);
      });
      main.querySelectorAll('[data-filter]').forEach(button => {
        button.addEventListener('click', () => {
          state.memberFilter[state.memberView] = button.dataset.filter;
          main.querySelectorAll('[data-filter]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
          refreshMembers();
        });
      });
      main.querySelectorAll('[data-sort]').forEach(button => {
        button.addEventListener('click', () => {
          state.compSort = button.dataset.sort;
          main.querySelectorAll('[data-sort]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
          refreshMembers();
        });
      });
      main.querySelectorAll('[data-view]').forEach(button => {
        button.addEventListener('click', () => {
          if (state.memberView === button.dataset.view) return;
          state.memberView = button.dataset.view;
          render();
          const current = main.querySelector(`[data-view="${state.memberView}"]`);
          if (current) current.focus();
        });
      });
      bindMemberToggles();
      bindBar();
    }

    const memberForm = document.getElementById('member-form');
    if (memberForm) {
      const name = document.getElementById('member-name');
      name.addEventListener('input', () => { state.newMember = name.value; });
      memberForm.addEventListener('submit', event => {
        event.preventDefault();
        const value = state.newMember.trim();
        if (!value || value.length > 40) {
          state.notice = t('nameInvalid');
          render();
          return;
        }
        run('addMember', { name: value }, () => { state.newMember = ''; });
      });
      const addCard = document.getElementById('add-card');
      addCard.addEventListener('toggle', () => { state.addOpen = addCard.open; });
      const fixCardEl = document.getElementById('fix-card');
      fixCardEl.addEventListener('toggle', () => { state.fixOpen = fixCardEl.open; });
      const fixName = document.getElementById('fix-name');
      const fixTo = document.getElementById('fix-to');
      fixName.addEventListener('change', () => { state.fixName = fixName.value; });
      fixTo.addEventListener('input', () => { state.fixTo = fixTo.value; });
      const needName = () => {
        if (state.fixName) return true;
        state.notice = t('fixPickFirst');
        render();
        return false;
      };
      document.getElementById('rename-form').addEventListener('submit', event => {
        event.preventDefault();
        if (!needName()) return;
        const to = fixTo.value.trim();
        if (!to) {
          state.notice = t('nameInvalid');
          render();
          return;
        }
        if (!window.confirm(t('fixRenameConfirm', { from: state.fixName, to }))) return;
        run('renameMember', { from: state.fixName, to }, () => { state.fixName = ''; state.fixTo = ''; });
      });
      document.getElementById('fix-remove').addEventListener('click', () => {
        if (!needName()) return;
        if (!window.confirm(t('fixRemoveConfirm', { name: state.fixName }))) return;
        run('removeMember', { name: state.fixName }, () => { state.fixName = ''; state.fixTo = ''; });
      });
    }
  }

  function afterImport(result) {
    state.notice = '';
    if (result.needNames && result.needNames.length) {
      state.importNeed = result.needNames;
      state.importNames = [];
      state.importResult = '';
      return;
    }
    state.importNeed = null;
    state.importNames = [];
    state.importResult = result.message;
    if (result.clear) state.importText = '';
  }

  function bindOverrides() {
    main.querySelectorAll('[data-override]').forEach(select => {
      if (state.busy) select.disabled = true;
      select.addEventListener('change', () => run('setOverride', { name: select.dataset.override, value: select.value }));
    });
  }

  function syncRow(name) {
    const item = Array.from(main.querySelectorAll('[data-row]')).find(row => row.dataset.row === name);
    if (item) {
      item.classList.toggle('is-changed', isChanged(name));
      const button = item.querySelector('[data-gem]');
      if (button) {
        const picked = state.gemPicks.has(name);
        button.classList.toggle('is-picked', picked);
        button.setAttribute('aria-pressed', String(picked));
        button.textContent = t(picked ? 'gemPicked' : 'gemButton');
      }
    }
    refreshBar();
  }

  function bindMemberToggles() {
    main.querySelectorAll('[data-active]').forEach(box => {
      if (state.busy) box.disabled = true;
      box.addEventListener('change', () => {
        const name = box.dataset.active;
        const member = state.data.members.find(item => item.name === name);
        if (member && member.active === box.checked) state.activePicks.delete(name);
        else state.activePicks.set(name, box.checked);
        if (!box.checked) state.gemPicks.delete(name);
        syncRow(name);
      });
    });
    main.querySelectorAll('[data-gem]').forEach(button => {
      if (state.busy) button.disabled = true;
      button.addEventListener('click', () => {
        const name = button.dataset.gem;
        if (state.activePicks.get(name) === false) return;
        if (state.gemPicks.has(name)) state.gemPicks.delete(name);
        else state.gemPicks.add(name);
        syncRow(name);
      });
    });
    main.querySelectorAll('[data-ungem]').forEach(button => {
      if (state.busy) button.disabled = true;
      button.addEventListener('click', () => run('undoGem', { name: button.dataset.ungem }));
    });
    main.querySelectorAll('[data-score]').forEach(input => {
      if (state.busy) input.disabled = true;
      input.addEventListener('input', () => {
        setScorePick(input.dataset.field, input.dataset.score, input.dataset.name, input.value);
        syncRow(input.dataset.name);
      });
    });
    main.querySelectorAll('[data-quick]').forEach(button => {
      if (state.busy) button.disabled = true;
      button.addEventListener('click', () => {
        const input = button.parentElement.querySelector('[data-score]');
        input.value = button.dataset.quick;
        setScorePick(button.dataset.field, button.dataset.week, button.dataset.name, button.dataset.quick);
        syncRow(button.dataset.name);
      });
    });
    main.querySelectorAll('[data-addlast]').forEach(button => {
      if (state.busy) button.disabled = true;
      button.addEventListener('click', () => {
        const name = button.dataset.addlast;
        state.lastOpen.add(name);
        const box = button.closest('.member-score');
        const member = state.data.members.find(item => item.name === name);
        box.outerHTML = scoreFields(member);
        bindMemberToggles();
        const input = document.getElementById(`score-last-${slug(name)}`);
        if (input) input.focus();
      });
    });
  }

  document.title = `${t('title')} · Petty Poison`;
  document.getElementById('view-site').textContent = t('viewSite');
  document.getElementById('help-link').textContent = t('helpLink');
  state.key = takeKey();
  state.sentPicks = readSentPicks();
  if (!TABS.some(([id]) => id === state.tab)) state.tab = 'inbox';
  render();
  if (state.key) run('state');

  window.addEventListener('hashchange', () => {
    if (!/(?:^#|&)k=/.test(location.hash)) return;
    state.key = takeKey();
    state.data = null;
    state.notice = '';
    render();
    if (state.key) run('state');
  });
})();
