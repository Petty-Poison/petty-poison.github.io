(function () {
  const CONFIG = window.SITE_CONFIG;
  const TEXT = window.SITE_TEXT;
  const USE_SAMPLE = new URLSearchParams(location.search).has('sample') || !CONFIG.dataUrl;
  const DATA_KEY = 'siteData';
  const DATA_TIME_KEY = 'siteDataTime';
  const FRESH_MS = 2 * 60 * 1000;
  const STORE = CONFIG.storePrefix || '';
  const ACCESS_KEY = 'siteAccess';
  const VISIT_KEY = 'visitLogged';
  const LOCKED = Boolean(CONFIG.siteLock) && !USE_SAMPLE;
  const DATA_PAGES = ['flower', 'board', 'florists', 'guild', 'update'];
  const FETCH_PAGES = DATA_PAGES.concat('home', 'requirements');
  let DATA = null;
  let dataProblem = '';
  const LANGS = CONFIG.languages.map(item => item[0]);
  const PAGE = document.body.dataset.page;
  const lock = { busy: false, error: '', value: '', name: '', names: null, namesLoading: false, namesFailed: false };
  const state = { lang: 'en', query: '', floristQuery: '', boardQuery: '', tab: 'keep', openGroups: { available: true }, closedRarity: {}, openAll: {} };

  const NAV = [
    ['index.html', 'home', 'navHome', '⌂'],
    ['board.html', 'board', 'navBoard', '♛'],
    ['florists.html', 'florists', 'navFlorists', '✿'],
    ['guild.html', 'guild', 'navGuild', '✦'],
    ['update.html', 'update', 'navUpdate', '✎']
  ];
  const FLASK = `<svg class="crest" viewBox="0 0 120 130" aria-hidden="true" focusable="false">
    <circle cx="44" cy="12" r="5" fill="#C99BE6"/>
    <circle cx="72" cy="13" r="10" fill="#C99BE6"/><circle cx="72" cy="13" r="4.5" fill="#E4C9F3"/>
    <circle cx="86" cy="30" r="4" fill="#C99BE6"/>
    <circle cx="54" cy="32" r="9" fill="#C99BE6"/><circle cx="51" cy="30" r="3.5" fill="#E4C9F3"/>
    <path d="M46 40h28a6 6 0 0 1 0 12h-1v14c17 5 27 19 27 34 0 19-17 30-40 30s-40-11-40-30c0-15 10-29 27-34V52h-1a6 6 0 0 1 0-12z" fill="#B07CD6"/>
    <rect x="49" y="43" width="22" height="5" rx="2.5" fill="#F3E6FA"/>
    <path d="M53 54h14v15c15 4 25 16 25 30 0 16-14 25-32 25s-32-9-32-25c0-14 10-26 25-30z" fill="#D2ABEC"/>
    <path d="M60 80c-13 0-21 8-21 18 0 6 3 10 8 12v8h26v-8c5-2 8-6 8-12 0-10-8-18-21-18z" fill="#FFFFFF"/>
    <circle cx="51" cy="97" r="6" fill="#9DB3C6"/><circle cx="69" cy="97" r="6" fill="#9DB3C6"/>
    <path d="M60 104l3 5h-6z" fill="#9DB3C6"/>
    <rect x="54" y="113" width="4" height="7" rx="1" fill="#9DB3C6"/><rect x="62" y="113" width="4" height="7" rx="1" fill="#9DB3C6"/>
  </svg>`;
  const NAV_GROUP = { flower: 'home', requirements: 'home' };
  const RESULTS = {
    keep: ['chip-keep', 'resKeep'],
    reroll: ['chip-reroll', 'resReroll'],
    chat: ['chip-neutral', 'resChat']
  };

  function readSaved(key) {
    try { return localStorage.getItem(STORE + key); } catch (error) { return null; }
  }

  function save(key, value) {
    try { localStorage.setItem(STORE + key, value); } catch (error) {}
  }

  function readAccess() {
    try {
      const value = JSON.parse(readSaved(ACCESS_KEY));
      if (value && typeof value.p === 'string') return { p: value.p, name: typeof value.name === 'string' ? value.name : '' };
    } catch (error) {}
    return { p: '', name: '' };
  }

  const access = readAccess();

  function saveAccess() {
    save(ACCESS_KEY, JSON.stringify(access));
  }

  function forget(key) {
    try { localStorage.removeItem(STORE + key); } catch (error) {}
  }

  function today() {
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
  }

  function activeNames() {
    return DATA ? DATA.florists.filter(item => item.status !== 'inactive').map(item => item.name).sort(byName) : [];
  }

  function lockStep() {
    if (!LOCKED) return false;
    if (!access.p || !access.name) return true;
    return Boolean(DATA) && !activeNames().includes(access.name);
  }

  function dataUrl(extra) {
    const params = new URLSearchParams(extra || {});
    if (LOCKED && access.p) params.set('p', access.p);
    const query = params.toString();
    return query ? CONFIG.dataUrl + (CONFIG.dataUrl.includes('?') ? '&' : '?') + query : CONFIG.dataUrl;
  }

  function lockOut() {
    access.p = '';
    saveAccess();
    forget(DATA_KEY);
    DATA = null;
    lock.error = t('lockChanged');
    render();
  }

  function pickLang() {
    const fromLink = new URLSearchParams(location.search).get('lang');
    if (LANGS.includes(fromLink)) {
      save('lang', fromLink);
      return fromLink;
    }
    const saved = readSaved('lang');
    if (LANGS.includes(saved)) return saved;
    const browser = (navigator.languages || [navigator.language || ''])
      .map(code => String(code).slice(0, 2).toLowerCase())
      .find(code => LANGS.includes(code));
    return browser || 'en';
  }

  function t(key, vars) {
    const own = TEXT[state.lang] && TEXT[state.lang][key];
    let text = own != null ? own : (TEXT.en[key] != null ? TEXT.en[key] : key);
    if (vars) text = text.replace(/\{(\w+)\}/g, (match, name) => (vars[name] != null ? vars[name] : match));
    return text;
  }

  function esc(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function rich(text, href) {
    return esc(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\[\[(.+?)\]\]/g, (match, label) => href ? `<a href="${esc(href)}"><strong>${label}</strong></a>` : `<strong>${label}</strong>`);
  }

  function keep(name) {
    return `<span translate="no">${esc(name)}</span>`;
  }

  function number(value) {
    return new Intl.NumberFormat(CONFIG.locales[state.lang]).format(value);
  }

  function formatDate(iso) {
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso);
    return new Intl.DateTimeFormat(CONFIG.locales[state.lang], {
      day: 'numeric', month: 'long', year: 'numeric', timeZone: dateOnly ? 'UTC' : undefined
    }).format(new Date(iso));
  }

  function shortDate(iso) {
    return new Intl.DateTimeFormat(CONFIG.locales[state.lang], { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(iso));
  }

  function formatDateTime(iso) {
    return new Intl.DateTimeFormat(CONFIG.locales[state.lang], {
      day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short'
    }).format(new Date(iso));
  }

  function fold(value) {
    return String(value || '')
      .replace(/[İIı]/g, 'i')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[’‘]/g, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  function localName(flower) {
    return (state.lang !== 'en' && flower[state.lang]) || flower.name;
  }

  function flowerLink(flower) {
    return `flower.html?name=${encodeURIComponent(flower.name)}`;
  }

  function chip(result) {
    const [cls, key] = RESULTS[result] || RESULTS.chat;
    return `<span class="chip ${cls}">${esc(t(key))}</span>`;
  }

  function byName(a, b) {
    return a.localeCompare(b, CONFIG.locales[state.lang], { sensitivity: 'base' });
  }

  function sortedBy(items, getName) {
    return items.slice().sort((a, b) => byName(getName(a), getName(b)));
  }

  function favoriteMark() {
    return `<span class="fav-mark" title="${esc(t('favorite'))}"><span aria-hidden="true">🥰</span><span class="sr-only">${esc(t('favorite'))}</span></span>`;
  }

  function favoriteKey() {
    return `<span class="muted fav-key" aria-hidden="true">🥰 = ${esc(t('favorite'))}</span>`;
  }

  function nameList(names) {
    return names.slice().sort(byName).map(keep).join(', ');
  }

  function ownersHtml(flower) {
    if (flower.result !== 'keep' || !(flower.canTake || []).length) return '';
    return `${esc(t('reasonKeep'))} ${nameList((flower.canTake || []).map(owner => owner.name))}`;
  }

  function rarityRank(rarity) {
    const index = CONFIG.rarityOrder.indexOf(rarity || '');
    return index === -1 ? CONFIG.rarityOrder.length : index;
  }

  function byBoardOrder(a, b) {
    return rarityRank(a.rarity) - rarityRank(b.rarity) ||
      b.points - a.points ||
      a.name.localeCompare(b.name);
  }

  function sampleNote() {
    return `<p class="sample-note">${esc(t('sampleNote'))}</p>`;
  }

  function updatedLine() {
    const parts = [t('dataUpdated', { date: formatDate(DATA.updated) })];
    if (DATA.statusUpdated) parts.push(t('statusUpdated', { date: formatDateTime(DATA.statusUpdated) }));
    return `<p class="muted small">${parts.map(esc).join('<br>')}</p>`;
  }

  function findFlowers(query) {
    const q = fold(query);
    if (q.length < 2) return [];
    const scored = [];
    DATA.flowers.forEach(flower => {
      const names = [flower.name, flower.tr, flower.id].filter(Boolean).map(fold);
      let score = 0;
      if (names.some(name => name === q)) score = 3;
      else if (names.some(name => name.startsWith(q))) score = 2;
      else if (names.some(name => name.includes(q))) score = 1;
      if (score) scored.push([score, flower]);
    });
    return scored
      .sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name))
      .map(item => item[1]);
  }

  function announcementText(item) {
    return item[state.lang] || item.en;
  }

  function autoNote(item) {
    return state.lang !== 'en' && item[state.lang] && (item.auto || []).includes(state.lang)
      ? ` · <span class="auto-note">${esc(t('autoTranslated'))}</span>` : '';
  }

  function isPinnedNow(item) {
    return item.pinned && (!item.until || new Date(item.until) > new Date());
  }

  function resultCard(flower) {
    const secondary = localName(flower) !== flower.name ? `${keep(flower.name)} · ` : '';
    const meta = `${secondary}${esc(t('pts', { n: flower.points }))}${flower.rarity ? ` · ${esc(flower.rarity)}` : ''}`;
    const link = flower.canTake ? `<a href="${flowerLink(flower)}">${esc(t('seeOwners'))}</a>` : '';
    return `
      <article class="card result result-${esc(flower.result)}">
        <div class="result-head">
          <h2 translate="no">${esc(localName(flower))}</h2>
          ${chip(flower.result)}
        </div>
        <p class="muted small">${meta}</p>
        ${ownersHtml(flower) ? `<p>${ownersHtml(flower)}</p>` : ''}
        ${link}
      </article>`;
  }

  function renderSearchResults() {
    const box = document.getElementById('search-results');
    if (!box) return;
    const q = state.query.trim();
    if (fold(q).length < 2) {
      box.innerHTML = q ? `<p class="muted">${esc(t('searchHint'))}</p>` : '';
      return;
    }
    if (!DATA) {
      box.innerHTML = dataProblem ? problemCard() : `<p class="muted" role="status">${esc(t('dataLoading'))}</p>`;
      bindRetry();
      return;
    }
    const matches = findFlowers(q);
    if (!matches.length) {
      box.innerHTML = `<p class="card">${esc(t('noMatch'))}</p>`;
      return;
    }
    const shown = matches.slice(0, 5).map(resultCard).join('');
    const more = matches.length > 5 ? `<p class="muted small">${esc(t('moreMatches'))}</p>` : '';
    box.innerHTML = shown + more;
  }

  function competitionInfo(now) {
    const day = 864e5;
    const start = new Date(now);
    start.setUTCHours(CONFIG.competitionStartHour, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() - CONFIG.competitionStartDay + 7) % 7));
    if (start > now) start.setUTCDate(start.getUTCDate() - 7);
    const end = new Date(start.getTime() + CONFIG.competitionLengthHours * 36e5);
    const running = now < end;
    const target = running ? end : new Date(start.getTime() + 7 * day);
    const hours = Math.floor((target - now) / 36e5);
    let left;
    const p = running ? 'left' : 'in';
    if (hours < 1) left = t(p + 'Hour');
    else if (hours < 24) left = t(hours === 1 ? p + 'HourOne' : p + 'Hours', { n: hours });
    else {
      const days = Math.floor(hours / 24);
      left = t(days === 1 ? p + 'DayOne' : p + 'Days', { n: days });
    }
    const locale = CONFIG.locales[state.lang] || 'en-GB';
    const dayName = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(target);
    const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' }).format(target);
    return { running, when: t(running ? 'compEnds' : 'compStarts', { day: dayName, time }), left };
  }

  function lastResultCard() {
    const results = DATA && Array.isArray(DATA.results) ? DATA.results : [];
    const result = results[0];
    if (!result) return '';
    return `
      <a class="card last-result" href="guild.html#results">
        <span aria-hidden="true">🏆</span>
        <span class="last-result-text">${esc(t('lastComp'))}: <strong>${esc(t('lastRank', { n: result.rank }))}</strong> · ${esc(t('pts', { n: number(result.score) }))}</span>
        <span class="last-result-go" aria-hidden="true">→</span>
      </a>`;
  }

  function guildStats() {
    const guild = DATA && DATA.guild;
    if (!guild) return '';
    const parts = [];
    if (guild.rank) parts.push(t('guildRank', { rank: guild.rank }));
    if (guild.level) parts.push(t('guildLevel', { n: guild.level }));
    return parts.length ? `<p class="guild-stats">${parts.map(esc).join(' · ')}</p>` : '';
  }

  function compCard() {
    const info = competitionInfo(new Date());
    const pinned = (DATA ? DATA.announcements : [])
      .filter(isPinnedNow)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    const note = pinned ? `
        <details class="comp-pinned">
          <summary><span aria-hidden="true">📌</span> <span class="pinned-text">${esc(announcementText(pinned))}</span></summary>
          <p class="muted small">${esc(formatDate(pinned.date))}${autoNote(pinned)} · <a href="guild.html">${esc(t('annTitle'))} →</a></p>
        </details>` : '';
    const goals = [
      [t('goalComp', { points: number(CONFIG.competitionPoints), quests: CONFIG.competitionQuests })],
      [t('goalReroll', { n: CONFIG.rerollBelow }), 'board.html#reroll'],
      [t('goalAfter')]
    ];
    return `
      <section class="card comp-card" aria-label="${esc(t('boardTitle'))}">
        <p class="comp-when"><strong>${esc(info.when)}</strong> <span class="pill">${esc(info.left)}</span></p>
        <ul class="goals">${goals.map(([goal, href]) => `<li><span aria-hidden="true">✿</span><span>${rich(goal, href)}</span></li>`).join('')}</ul>
        <a class="comp-more small" href="requirements.html">${esc(t('allRequirements'))}</a>${note}
      </section>`;
  }

  function toolGrid() {
    const tools = [
      ['board.html', '♛', 'navBoard', 'guideQuests'],
      ['florists.html', '✿', 'navFlorists', 'guideFlorists'],
      ['update.html', '✎', 'updateFlowers', 'guideUpdate'],
      ['guild.html', '✦', 'navGuild', 'guideGuild']
    ];
    return `<nav class="tool-grid" aria-label="${esc(t('toolsLabel'))}">${tools.map(([href, icon, key, about]) => `
      <a class="card tool" href="${href}"><span class="tool-icon" aria-hidden="true">${icon}</span><span class="tool-text"><span>${esc(t(key))}</span><span class="tool-about">${esc(t(about))}</span></span></a>`).join('')}
    </nav>`;
  }

  function renderHome(main) {
    document.getElementById('hero-stats').innerHTML = guildStats();
    main.innerHTML = `
      ${lastResultCard()}
      ${compCard()}
      <div class="search-block">
        <label class="field-label" for="flower-search">${esc(t('homeTitle'))}</label>
        <input type="search" id="flower-search" autocomplete="off" spellcheck="false" placeholder="${esc(t('searchPlaceholder'))}">
      </div>
      <div id="search-results" class="search-results" aria-live="polite"></div>
      ${toolGrid()}
      ${DATA ? `<p class="muted small">${esc(t('dataUpdated', { date: formatDate(DATA.updated) }))}</p>` : ''}
      ${whoLine()}`;
    bindSearch();
    bindWho();
  }

  function bindSearch(onChange) {
    const input = document.getElementById('flower-search');
    input.value = state.query;
    input.addEventListener('input', () => {
      state.query = input.value;
      renderSearchResults();
      if (onChange) onChange();
    });
    renderSearchResults();
    if (onChange) onChange();
  }

  function compactSearch() {
    return `
      <div class="search-block search-compact">
        <label class="sr-only" for="flower-search">${esc(t('searchLabel'))}</label>
        <input type="search" id="flower-search" autocomplete="off" spellcheck="false" placeholder="${esc(t('searchPlaceholder'))}">
      </div>
      <div id="search-results" class="search-results" aria-live="polite"></div>`;
  }

  function bindCompactSearch() {
    bindSearch(() => {
      const detail = document.getElementById('flower-detail');
      if (detail) detail.hidden = fold(state.query.trim()).length >= 2;
    });
  }

  function ownerSection(title, items) {
    return `
      <section class="card">
        <h2>${esc(title)}</h2>
        ${items.length ? `<ul class="owner-list">${items.join('')}</ul>` : `<p class="muted">${esc(t('nobody'))}</p>`}
      </section>`;
  }

  function bonusTag(bonus) {
    return bonus ? `<span class="tag bonus" title="${esc(t('bonusTag', { n: bonus }))}">+${bonus}</span> ` : '';
  }

  function canTakeItem(owner) {
    const bonus = bonusTag(owner.bonus);
    const favorite = owner.favorite ? favoriteMark() : '';
    return `<li><span class="owner-name">${keep(owner.name)}${favorite}</span> <span>${bonus}${esc(t('pts', { n: owner.points }))}</span></li>`;
  }

  function renderFlower(main) {
    const wanted = fold(new URLSearchParams(location.search).get('name'));
    const flower = DATA.flowers.find(item => fold(item.name) === wanted);
    if (!flower) {
      main.innerHTML = `${compactSearch()}<div id="flower-detail"><p class="card">${esc(t('flowerNotFound'))}</p></div>`;
      bindCompactSearch();
      return flower;
    }
    const secondary = localName(flower) !== flower.name ? `<p class="muted" translate="no">${esc(flower.name)}</p>` : '';
    const meta = [flower.rarity, t('pts', { n: flower.points }), flower.source].filter(Boolean).map(esc).join(' · ');
    let sections = '';
    if (flower.canTake) {
      sections += ownerSection(t('canTake'), sortedBy(flower.canTake, item => item.name).map(canTakeItem));
      if (flower.canTake.some(owner => owner.favorite)) sections = sections.replace(/<\/section>$/, `<p class="small">${favoriteKey()}</p></section>`);
      if (flower.done.length) {
        sections += ownerSection(t('doneWeek'), sortedBy(flower.done.map(item => (typeof item === 'string' ? item : item.name)), name => name).map(name => `<li>${keep(name)}</li>`));
      }
    }
    const others = flower.others || [];
    if (others.length || !flower.canTake) {
      sections += ownerSection(t(flower.canTake ? 'alsoHave' : 'whoHas'), sortedBy(others, item => item.name)
        .map(item => `<li>${keep(item.name)} ${bonusTag(item.bonus)}</li>`));
      if (flower.canTake) sections = sections.replace(/<\/section>$/, `<p class="muted small">${esc(t('alsoHaveNote'))}</p></section>`);
    }
    if (flower.inactive && flower.inactive.length) {
      sections += ownerSection(t('inactive'), sortedBy(flower.inactive, name => name).map(name => `<li>${keep(name)}</li>`));
    }
    main.innerHTML = `
      ${compactSearch()}
      <div id="flower-detail">
      <div class="result-head page-head">
        <h1 translate="no">${esc(localName(flower))}</h1>
        ${chip(flower.result)}
      </div>
      ${secondary}
      <p class="muted">${meta}</p>
      ${flower.canTake && flower.canTake.length ? `<p class="muted small">${esc(t('upgradedNote'))}</p>` : ''}
      ${sections}
      ${updatedLine()}
      </div>`;
    bindCompactSearch();
    return flower;
  }

  function boardRow(flower) {
    const count = flower.canTake ? flower.canTake.length : 0;
    let sub = '';
    if (state.tab === 'all') {
      const names = [].concat(flower.canTake || [], flower.done || [], flower.others || [])
        .map(item => (typeof item === 'string' ? item : item.name)).sort(byName);
      sub = !names.length ? esc(t('nobody')) : names.length <= 3 ? nameList(names) : esc(t('canTakeCount', { n: names.length }));
    } else if (flower.result === 'keep' && count) sub = count <= 3 ? nameList(flower.canTake.map(owner => owner.name)) : esc(t('canTakeCount', { n: count }));
    return `
      <li>
        <a class="board-link" href="${flowerLink(flower)}">
          <span class="row-main">
            <span class="flower-name" translate="no">${esc(localName(flower))}</span>
            <span class="muted small">${esc(t('pts', { n: flower.points }))}</span>
          </span>
          ${sub ? `<span class="row-sub small">${sub}</span>` : ''}
        </a>
      </li>`;
  }

  function boardGroups(list) {
    const q = fold(state.boardQuery.trim());
    const shown = q ? list.filter(flower => fold(flower.name).includes(q) || fold(localName(flower)).includes(q)) : list;
    if (!shown.length) return `<p class="muted">${esc(t('boardNoMatch'))}</p>`;
    return CONFIG.rarityOrder.map(rarity => {
      const group = shown.filter(flower => (flower.rarity || '') === rarity);
      if (!group.length) return '';
      const open = q || (state.tab === 'all' ? state.openAll[rarity] : !state.closedRarity[rarity]);
      return `
        <details class="card florist-group board-group result-${state.tab}" data-rarity="${esc(rarity)}"${open ? ' open' : ''}>
          <summary><h2>${esc(rarity || t('rarityOther'))} <span class="muted small">(${group.length})</span></h2></summary>
          <ul class="board-list">${group.map(boardRow).join('')}</ul>
        </details>`;
    }).join('');
  }

  function renderBoardPanel() {
    const panel = document.getElementById('board-panel');
    const flowers = DATA.flowers.filter(flower => flower.points >= CONFIG.rerollBelow);
    let list = [];
    let intro = '';
    if (state.tab === 'all') {
      list = DATA.flowers.slice();
      intro = `<p>${esc(t('allIntro', { n: list.length }))}</p>`;
    } else if (state.tab === 'keep') {
      list = flowers.filter(flower => flower.result === 'keep');
      intro = `<p>${esc(t('keepIntro'))}</p>`;
    } else {
      list = flowers.filter(flower => flower.result === 'reroll');
      intro = `
        <div class="card under-line">
          <p><strong>${esc(t('underLine', { n: CONFIG.rerollBelow }))}</strong></p>
          <p>${esc(t('afterLine', { n: CONFIG.rerollBelow }))}</p>
          <p>${esc(t('repeatLine', { n: CONFIG.repeatLimit }))}</p>
        </div>`;
    }
    list.sort(byBoardOrder);
    panel.innerHTML = list.length ? `
      ${intro}
      <label class="field-label" for="board-filter">${esc(t('boardFilter'))}</label>
      <input type="search" id="board-filter" autocomplete="off" spellcheck="false" value="${esc(state.boardQuery)}">
      <div id="board-groups" aria-live="polite">${boardGroups(list)}</div>` : `${intro}<p class="muted">${esc(t('emptyList'))}</p>`;
    const filter = document.getElementById('board-filter');
    if (filter) {
      const groups = document.getElementById('board-groups');
      const bindGroups = () => groups.querySelectorAll('.board-group').forEach(group => {
        group.addEventListener('toggle', () => {
          if (state.boardQuery.trim()) return;
          if (state.tab === 'all') state.openAll[group.dataset.rarity] = group.open;
          else state.closedRarity[group.dataset.rarity] = !group.open;
        });
      });
      filter.addEventListener('input', () => {
        state.boardQuery = filter.value;
        groups.innerHTML = boardGroups(list);
        bindGroups();
      });
      bindGroups();
    }
    document.querySelectorAll('[role="tab"]').forEach(tab => {
      const selected = tab.dataset.tab === state.tab;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
  }

  function renderBoard(main) {
    const fromHash = location.hash.slice(1);
    if (['keep', 'reroll', 'all'].includes(fromHash)) state.tab = fromHash;
    const tabs = [['keep', 'tabKeep'], ['reroll', 'tabReroll'], ['all', 'tabAll']];
    main.innerHTML = `
      <h1>${esc(t('navBoard'))}</h1>
      <div class="tabs" role="tablist" aria-label="${esc(t('navBoard'))}">
        ${tabs.map(([id, key]) => `<button type="button" role="tab" id="tab-${id}" data-tab="${id}" aria-controls="board-panel">${esc(t(key))}</button>`).join('')}
      </div>
      <div id="board-panel" role="tabpanel" tabindex="0"></div>
      ${updatedLine()}`;
    const tabButtons = Array.from(main.querySelectorAll('[role="tab"]'));
    const select = id => {
      state.tab = id;
      history.replaceState(null, '', `#${id}`);
      renderBoardPanel();
      document.getElementById('board-panel').setAttribute('aria-labelledby', `tab-${id}`);
    };
    tabButtons.forEach((button, index) => {
      button.addEventListener('click', () => select(button.dataset.tab));
      button.addEventListener('keydown', event => {
        if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
        const next = tabButtons[(index + (event.key === 'ArrowRight' ? 1 : tabButtons.length - 1)) % tabButtons.length];
        select(next.dataset.tab);
        next.focus();
      });
    });
    select(state.tab);
  }

  function floristOrder(a, b) {
    return byName(a.name, b.name);
  }

  function latestScore(florist) {
    const scores = Array.isArray(florist.scores) ? florist.scores : [];
    if (!scores.length) return null;
    const first = scores[0];
    const age = Date.now() - new Date(first.end + 'T23:59:59Z').getTime();
    return { score: first.score, end: first.end, old: !first.current && age > 9 * 864e5 };
  }

  function scoreBadge(florist) {
    const latest = latestScore(florist);
    if (!latest) return '';
    const label = t('scoreAria', { n: number(latest.score), date: shortDate(latest.end) });
    return `<span class="florist-score" aria-label="${esc(label)}" title="${esc(label)}"><span aria-hidden="true">🏆 ${esc(number(latest.score))}${latest.old ? ` · ${esc(shortDate(latest.end))}` : ''}</span></span>`;
  }

  function compScores(florist) {
    const scores = Array.isArray(florist.scores) ? florist.scores : [];
    if (!scores.length) return '';
    return `
      <details class="past-scores">
        <summary class="small">${esc(t('pastScores', { n: scores.length }))}</summary>
        <ul class="score-list small">
          ${scores.map(item => `<li><span>${esc(t('compOf', { date: shortDate(item.end) }))}</span><strong>${esc(number(item.score))}</strong></li>`).join('')}
        </ul>
      </details>`;
  }

  function floristRow(florist) {
    const minimum = florist.minimum !== '' ? t('minimum', { n: florist.minimum }) : t('noMinimum');
    const top = florist.top.length ? `
      <ol class="top-flowers">
        ${florist.top.map(flower => `
          <li>
            <span><span translate="no">${esc(localName(DATA.flowers.find(item => item.name === flower.name) || flower))}</span>${flower.favorite ? favoriteMark() : ''}</span>
            <span class="muted">${bonusTag(flower.bonus)}${esc(t('pts', { n: flower.points }))}</span>
          </li>`).join('')}
      </ol>` : '';
    return `
      <li>
        <details class="florist-row">
          <summary>
            <span class="florist-name">${keep(florist.name)}</span>
            ${scoreBadge(florist)}
          </summary>
          <div class="florist-detail">
            <p class="small muted">${esc(t('flowerCount', { n: florist.flowerCount }))} · ${esc(minimum)}</p>
            ${compScores(florist)}
            ${florist.top.length ? `<p class="small top-head"><strong>${esc(t('topFlowers'))}</strong>${florist.top.some(flower => flower.favorite) ? favoriteKey() : ''}</p>` : ''}
            ${top}
            ${top ? `<p class="muted small">${esc(t('upgradedNote'))}</p>` : ''}
          </div>
        </details>
      </li>`;
  }

  function renderFloristList() {
    const box = document.getElementById('florist-groups');
    const q = fold(state.floristQuery);
    const matches = DATA.florists.filter(florist => !q || fold(florist.name).includes(q));
    const groups = [
      ['available', 'groupAvailable', ['remaining', 'standard']],
      ['done', 'groupDone', ['gem', 'hero']],
      ['inactive', 'groupInactive', ['inactive']]
    ];
    const html = groups.map(([id, key, statuses]) => {
      const list = matches.filter(florist => statuses.includes(florist.status)).sort(floristOrder);
      if (!list.length) return '';
      const open = q || state.openGroups[id];
      return `
        <details class="card florist-group" data-group="${id}"${open ? ' open' : ''}>
          <summary><h2>${esc(t(key))} <span class="muted small">(${list.length})</span></h2></summary>
          ${list.some(florist => florist.scores && florist.scores.length) ? `<div class="florist-head" aria-hidden="true"><span>${esc(t('listFlorist'))}</span><span>🏆 ${esc(t('listScore'))}</span></div>` : ''}
          <ul class="florist-list">${list.map(floristRow).join('')}</ul>
        </details>`;
    }).join('');
    box.innerHTML = html || `<p class="muted">${esc(t('noFlorists'))}</p>`;
    box.querySelectorAll('.florist-group').forEach(group => {
      group.addEventListener('toggle', () => {
        if (!q) state.openGroups[group.dataset.group] = group.open;
      });
    });
  }

  function renderFlorists(main) {
    main.innerHTML = `
      <h1>${esc(t('floristsTitle'))}</h1>
      <label class="field-label" for="florist-search">${esc(t('floristSearch'))}</label>
      <input type="search" id="florist-search" autocomplete="off" spellcheck="false">
      <div id="florist-groups" aria-live="polite"></div>
      ${updatedLine()}`;
    const input = document.getElementById('florist-search');
    input.value = state.floristQuery;
    input.addEventListener('input', () => {
      state.floristQuery = input.value;
      renderFloristList();
    });
    renderFloristList();
  }

  function renderGuild(main) {
    const items = DATA.announcements.slice().sort((a, b) => b.date.localeCompare(a.date));
    const results = Array.isArray(DATA.results) ? DATA.results : [];
    main.innerHTML = `
      <h1>${esc(t('navGuild'))}</h1>
      ${guildStats()}
      <h2 class="section-title">${esc(t('annTitle'))}</h2>
      ${items.length ? items.map(item => `
        <article class="card">
          <p class="muted small">${esc(formatDate(item.date))}${isPinnedNow(item) ? ` · ${esc(t('pinned'))}` : ''}${autoNote(item)}</p>
          <p>${esc(announcementText(item))}</p>
        </article>`).join('') : `<p class="muted">${esc(t('noNews'))}</p>`}
      ${results.length ? `
      <section class="card" id="results">
        <h2>${esc(t('resultsTitle'))}</h2>
        <ul class="result-list">${results.map(item => `
          <li><span class="muted">${esc(shortDate(item.date))}</span> <span class="past-score"><strong>${esc(t('lastRank', { n: item.rank }))}</strong> · ${esc(t('pts', { n: number(item.score) }))}</span></li>`).join('')}
        </ul>
      </section>` : ''}
      <section class="card" id="leadership">
        <h2>${esc(t('leadershipTitle'))}</h2>
        <p>${esc(t('leadershipIntro'))}</p>
        ${leadershipList()}
      </section>
      <p class="page-foot"><a href="requirements.html">${esc(t('requirementsLink'))}</a></p>`;
  }

  function leadershipList() {
    const groups = DATA && Array.isArray(DATA.leadership) && DATA.leadership.length ? DATA.leadership : CONFIG.leadership;
    return `<dl class="leaders">${groups.map(group => `
        <div class="leader-group">
          <dt>${esc(t('role_' + group.role))}</dt>
          ${sortedBy(group.names.map(entry => typeof entry === 'string' ? { name: entry, also: [] } : entry), person => person.name).map(person => {
            const also = person.also && person.also.length ? ` <span class="muted small">${esc(t('alsoKnown', { names: person.also.join(', ') }))}</span>` : '';
            return `<dd>${keep(person.name)}${also}</dd>`;
          }).join('')}
        </div>`).join('')}</dl>`;
  }

  function renderRequirements(main) {
    const sister = CONFIG.sisterGuild
      ? t('reqSisterNamed', { name: CONFIG.sisterGuild })
      : t('reqSisterUnnamed');
    const list = items => `<ul class="req-list">${items.map(item => `<li>${rich(item)}</li>`).join('')}</ul>`;
    main.innerHTML = `
      <h1>${esc(t('reqTitle'))}</h1>
      <p>${rich(t('reqIntro'))}</p>
      <section class="card">
        <h2>${esc(t('reqGcTitle'))}</h2>
        <p>${rich(t('reqGcIntro'))}</p>
        ${list([t('reqGc1', { points: number(CONFIG.competitionPoints) }), t('reqGc2', { quests: CONFIG.competitionQuests })])}
        <p class="muted">${rich(t('reqGcNote'))}</p>
      </section>
      <section class="card">
        <h2>${esc(t('reqBoardTitle'))}</h2>
        <p>${rich(t('reqBoardIntro'))}</p>
        ${list([t('reqBoard1', { n: CONFIG.rerollBelow }), t('reqBoard2'), t('reqBoard3', { n: CONFIG.repeatLimit })])}
        <p><a href="board.html#reroll">${esc(t('reqRerollLink'))}</a></p>
        <p class="muted">${rich(t('reqBoardNote'))}</p>
      </section>
      <section class="card">
        <h2>${esc(t('reqBreakTitle'))}</h2>
        <p>${rich(t('reqBreak', { sister }))}</p>
      </section>
      <section class="card">
        <h2>${esc(t('reqFlowersTitle'))}</h2>
        ${list([t('reqFlowers1'), t('reqFlowers2')])}
        <p><a href="update.html">${esc(t('updateFlowers'))} →</a></p>
      </section>
      <section class="card">
        <h2>${esc(t('reqHelpTitle'))}</h2>
        <p>${rich(t('reqHelp'))}</p>
      </section>
      <section class="card" id="leadership">
        <h2>${esc(t('leadershipTitle'))}</h2>
        <p>${esc(t('leadershipIntro'))}</p>
        ${leadershipList()}
      </section>`;
  }

  const updateForm = { name: '', details: null, loading: false, failed: false, chosen: [], minimum: '', favorites: null, search: '', sent: false };

  function requestJson(url, options) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CONFIG.dataTimeout);
    return fetch(url, Object.assign({ signal: controller.signal, cache: 'no-store' }, options))
      .then(response => {
        if (!response.ok) throw new Error('status');
        return response.text();
      })
      .then(text => {
        const value = JSON.parse(text);
        if (!value || value.service !== 'petty-poison' || typeof value.ok !== 'boolean') throw new Error('shape');
        if (value.ok === false && value.error === 'locked' && LOCKED) {
          lockOut();
          throw new Error('locked');
        }
        return value;
      })
      .finally(() => clearTimeout(timer));
  }

  function postForm(payload) {
    if (USE_SAMPLE) return Promise.resolve({ ok: true, service: 'petty-poison' });
    return requestJson(CONFIG.dataUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({}, payload, LOCKED ? { p: access.p } : {}))
    });
  }

  function loadFlorist(name) {
    if (USE_SAMPLE) {
      const florist = DATA.florists.find(item => item.name === name);
      return Promise.resolve({
        ok: true,
        florist: {
          name,
          minimum: florist ? florist.minimum : '',
          flowers: (florist ? florist.top : []).map(flower => ({ name: flower.name, points: flower.points - flower.bonus, bonus: flower.bonus, favorite: flower.favorite, pending: false }))
        }
      });
    }
    return requestJson(dataUrl({ florist: name }));
  }

  function nameOptions(selected) {
    const names = DATA.florists.map(item => item.name).sort(byName);
    return `<option value="">${esc(t('chooseName'))}</option>` +
      names.map(name => `<option value="${esc(name)}"${name === selected ? ' selected' : ''}>${esc(name)}</option>`).join('');
  }

  function honeypot() {
    return `<div class="hp" aria-hidden="true"><label for="pp-leave-empty">Leave empty</label><input type="text" id="pp-leave-empty" tabindex="-1" autocomplete="off" data-lpignore="true" data-1p-ignore data-form-type="other"></div>`;
  }

  function sentCard(titleKey, bodyKey) {
    return `<div class="card sent-card" role="status" tabindex="-1" id="sent-card">
        <p><strong>${esc(t(titleKey))}</strong></p>
        <p>${esc(t(bodyKey, { name: CONFIG.contactName }))}</p>
      </div>`;
  }

  function sendError(error) {
    if (error === 'busy') return t('sendBusy');
    if (error === 'florist') return t('sendFlorist');
    return t('sendFailed');
  }

  function ownedFlower(name) {
    const details = updateForm.details;
    return details ? details.flowers.find(flower => fold(flower.name) === fold(name)) : null;
  }

  function flowerPoints(name) {
    const flower = DATA.flowers.find(item => fold(item.name) === fold(name));
    return flower ? flower.points : (ownedFlower(name) || {}).points || 0;
  }

  function currentFavorites() {
    return updateForm.details ? updateForm.details.flowers.filter(flower => flower.favorite).map(flower => flower.name).slice(0, 3) : [];
  }

  function favoriteChoices() {
    const names = (updateForm.details ? updateForm.details.flowers.map(flower => flower.name) : [])
      .concat(updateForm.chosen.map(item => item.name));
    return Array.from(new Set(names)).sort((a, b) => flowerPoints(b) - flowerPoints(a) || a.localeCompare(b));
  }

  function bonusSelect(id, value, label) {
    return `<label class="sr-only" for="${id}">${esc(label)}</label>
      <select id="${id}" class="bonus-select">${[0, 1, 2, 3, 4].map(n => `<option value="${n}"${n === value ? ' selected' : ''}>${esc(n ? t('bonusTag', { n }) : t('noBonus'))}</option>`).join('')}</select>`;
  }

  function renderPickResults() {
    const box = document.getElementById('u-results');
    if (!box) return;
    const q = updateForm.search.trim();
    if (fold(q).length < 2) {
      box.innerHTML = '';
      return;
    }
    const matches = findFlowers(q).slice(0, 8);
    box.innerHTML = matches.length ? matches.map(flower => {
      const owned = ownedFlower(flower.name);
      const added = updateForm.chosen.some(item => fold(item.name) === fold(flower.name));
      const tag = added ? t('added') : owned ? t('haveIt', { n: owned.bonus }) : '';
      return `<li><button type="button" class="pick-button" data-pick="${esc(flower.name)}"${added ? ' disabled' : ''}>
          <span translate="no">${esc(localName(flower))}</span>
          <span class="muted small">${esc(t('pts', { n: flower.points }))}${tag ? ` · ${esc(tag)}` : ''}</span>
        </button></li>`;
    }).join('') : `<li class="muted">${esc(t('noMatchForm'))}</li>`;
    box.querySelectorAll('[data-pick]').forEach(button => {
      button.addEventListener('click', () => {
        const name = button.dataset.pick;
        const owned = ownedFlower(name);
        updateForm.chosen.push({ name, bonus: owned ? owned.bonus : 0 });
        renderChosen();
        renderPickResults();
        renderFavoriteSelects();
      });
    });
  }

  function renderChosen() {
    const box = document.getElementById('u-chosen');
    if (!box) return;
    document.getElementById('u-chosen-count').textContent = `(${updateForm.chosen.length})`;
    box.innerHTML = updateForm.chosen.length ? updateForm.chosen.map((item, i) => {
      const flower = DATA.flowers.find(entry => fold(entry.name) === fold(item.name)) || { name: item.name };
      const owned = ownedFlower(item.name);
      return `<li class="chosen-item">
          <span class="chosen-name"><span translate="no">${esc(localName(flower))}</span>
            <span class="tag">${esc(owned ? t('changeBonus') : t('newFlower'))}</span></span>
          ${bonusSelect(`u-bonus-${i}`, item.bonus, t('bonusFor', { name: item.name }))}
          <button type="button" class="remove-button" data-remove="${i}" aria-label="${esc(t('removeFlower', { name: item.name }))}">✕</button>
        </li>`;
    }).join('') : `<li class="muted">${esc(t('nothingAdded'))}</li>`;
    box.querySelectorAll('.bonus-select').forEach((select, i) => {
      select.addEventListener('change', () => { updateForm.chosen[i].bonus = Number(select.value); });
    });
    box.querySelectorAll('[data-remove]').forEach(button => {
      button.addEventListener('click', () => {
        updateForm.chosen.splice(Number(button.dataset.remove), 1);
        renderChosen();
        renderPickResults();
        renderFavoriteSelects();
        document.getElementById('u-search').focus();
      });
    });
  }

  function renderFavoriteSelects() {
    const box = document.getElementById('u-favorites');
    if (!box) return;
    const picks = updateForm.favorites || currentFavorites();
    const choices = favoriteChoices();
    box.innerHTML = [0, 1, 2].map(i => `
        <label class="field-label" for="u-fav-${i}">${esc(t('favoriteN', { n: i + 1 }))}</label>
        <select id="u-fav-${i}" class="fav-select">
          <option value="">${esc(t('noFavorite'))}</option>
          ${choices.map(name => `<option value="${esc(name)}"${picks[i] === name ? ' selected' : ''}>${esc(localName(DATA.flowers.find(flower => flower.name === name) || { name }))}</option>`).join('')}
        </select>`).join('');
    box.querySelectorAll('.fav-select').forEach(select => {
      select.addEventListener('change', () => {
        updateForm.favorites = Array.from(box.querySelectorAll('.fav-select')).map(item => item.value);
      });
    });
  }

  function minimumOptions(now) {
    const chosen = updateForm.minimum || (now === '' ? 'none' : String(now));
    const choices = CONFIG.minimums.map(String);
    if (now !== '' && !choices.includes(String(now))) choices.unshift(String(now));
    return [['none', t('noMinimum')]].concat(choices.map(value => [value, t('pts', { n: value })]))
      .map(([value, label]) => `<option value="${esc(value)}"${value === chosen ? ' selected' : ''}>${esc(label)}</option>`).join('');
  }

  function renderUpdateBody() {
    const box = document.getElementById('u-body');
    if (!box) return;
    if (!updateForm.name) {
      box.innerHTML = '';
      return;
    }
    if (updateForm.loading) {
      box.innerHTML = `<p class="muted" role="status">${esc(t('loadingFlowers'))}</p>`;
      return;
    }
    if (updateForm.failed || !updateForm.details) {
      box.innerHTML = `<div class="card data-problem" role="alert"><p>${esc(t('flowersFailed'))}</p>
        <button type="button" class="button-primary" id="u-retry">${esc(t('tryAgain'))}</button></div>`;
      document.getElementById('u-retry').addEventListener('click', () => chooseUpdateName(updateForm.name));
      return;
    }
    const details = updateForm.details;
    const minimumNow = details.minimum === '' ? t('minimumNone') : t('minimumNow', { n: details.minimum });
    box.innerHTML = `
      <p class="muted">${esc(t('youHave', { n: details.flowers.length }))}</p>
      <fieldset class="card form-section">
        <legend>${esc(t('addFlowers'))}</legend>
        <p class="muted small">${esc(t('addHelp'))}</p>
        <label class="field-label" for="u-search">${esc(t('searchFlowers'))}</label>
        <input type="search" id="u-search" autocomplete="off" spellcheck="false" placeholder="${esc(t('searchPlaceholder'))}">
        <ul id="u-results" class="pick-list" aria-live="polite"></ul>
        <h2 class="chosen-title">${esc(t('yourChanges'))} <span id="u-chosen-count" class="muted small"></span></h2>
        <ul id="u-chosen" class="chosen-list"></ul>
      </fieldset>
      <fieldset class="card form-section">
        <legend>${esc(t('minimumTitle'))}</legend>
        <label class="field-label" for="u-min">${esc(t('minimumLabel'))}</label>
        <select id="u-min">${minimumOptions(details.minimum)}</select>
        <p class="muted small">${esc(minimumNow)}</p>
      </fieldset>
      <fieldset class="card form-section">
        <legend>${esc(t('favoritesTitle'))}</legend>
        <p class="muted small">${esc(t('favoritesHelp'))}</p>
        <div id="u-favorites"></div>
      </fieldset>
      <button type="submit" class="button-primary" id="u-send">${esc(t('sendUpdate'))}</button>
      <p id="u-status" class="notice" role="status" aria-live="polite"></p>`;
    const search = document.getElementById('u-search');
    search.value = updateForm.search;
    search.addEventListener('input', () => {
      updateForm.search = search.value;
      renderPickResults();
    });
    document.getElementById('u-min').addEventListener('change', event => { updateForm.minimum = event.target.value; });
    renderPickResults();
    renderChosen();
    renderFavoriteSelects();
  }

  function chooseUpdateName(name) {
    updateForm.name = name;
    updateForm.details = null;
    updateForm.failed = false;
    updateForm.chosen = [];
    updateForm.favorites = null;
    updateForm.minimum = '';
    if (!name) {
      renderUpdateBody();
      return;
    }
    save('myName', name);
    updateForm.loading = true;
    renderUpdateBody();
    loadFlorist(name)
      .then(result => {
        if (!result.ok || !result.florist || !Array.isArray(result.florist.flowers)) throw new Error('shape');
        if (updateForm.name !== name) return;
        updateForm.details = result.florist;
      })
      .catch(() => {
        if (updateForm.name === name) updateForm.failed = true;
      })
      .finally(() => {
        if (updateForm.name !== name) return;
        updateForm.loading = false;
        renderUpdateBody();
      });
  }

  function submitUpdate(event) {
    event.preventDefault();
    const status = document.getElementById('u-status');
    const button = document.getElementById('u-send');
    if (!status || !button) return;
    const details = updateForm.details;
    const minimumNow = details.minimum === '' ? 'none' : String(details.minimum);
    const minimum = updateForm.minimum === minimumNow ? '' : updateForm.minimum;
    const picks = (updateForm.favorites || currentFavorites()).filter(Boolean);
    const unique = Array.from(new Set(picks));
    const favoritesChanged = unique.slice().sort().join('|') !== currentFavorites().slice().sort().join('|');
    const changes = updateForm.chosen.filter(item => {
      const owned = ownedFlower(item.name);
      return !owned || owned.bonus !== item.bonus;
    });
    if (!changes.length && minimum === '' && !favoritesChanged) {
      status.textContent = t('nothingToSend');
      return;
    }
    button.disabled = true;
    status.textContent = t('sending');
    postForm({
      action: 'updateFlowers',
      who: access.name,
      florist: updateForm.name,
      flowers: changes.map(item => ({ name: item.name, bonus: item.bonus })),
      minimum,
      favorites: favoritesChanged ? unique : null,
      website: document.getElementById('pp-leave-empty').value
    })
      .then(result => {
        if (!result.ok) {
          status.textContent = sendError(result.error);
          button.disabled = false;
          return;
        }
        updateForm.sent = true;
        updateForm.search = '';
        render();
        const card = document.getElementById('sent-card');
        if (card) card.focus();
        chooseUpdateName(updateForm.name);
        if (!USE_SAMPLE) loadData();
      })
      .catch(() => {
        status.textContent = t('sendFailed');
        button.disabled = false;
      });
  }

  function renderUpdate(main) {
    if (!updateForm.name && !updateForm.loading) {
      const saved = readSaved('myName');
      if (saved && DATA.florists.some(item => item.name === saved)) {
        updateForm.name = saved;
        setTimeout(() => chooseUpdateName(saved), 0);
        updateForm.loading = true;
      }
    }
    main.innerHTML = `
      <h1>${esc(t('updateFlowers'))}</h1>
      <p>${esc(t('updateIntro', { name: CONFIG.contactName }))}</p>
      ${updateForm.sent ? sentCard('updateSentTitle', 'updateSentBody') : ''}
      <form id="update-form" class="site-form" novalidate>
        <label class="field-label" for="u-name">${esc(t('yourName'))}</label>
        <select id="u-name">${nameOptions(updateForm.name)}</select>
        <p class="muted small">${esc(t('lockNotListed', { name: CONFIG.contactName }))}</p>
        <div id="u-body"></div>
        ${honeypot()}
      </form>
      <p class="page-foot"><a href="requirements.html">${esc(t('requirementsLink'))}</a></p>`;
    document.getElementById('u-name').addEventListener('change', event => {
      updateForm.sent = false;
      const card = document.getElementById('sent-card');
      if (card) card.remove();
      chooseUpdateName(event.target.value);
    });
    document.getElementById('update-form').addEventListener('submit', submitUpdate);
    renderUpdateBody();
  }

  const PAGES = {
    home: [renderHome, 'navHome'],
    flower: [renderFlower, null],
    board: [renderBoard, 'navBoard'],
    florists: [renderFlorists, 'floristsTitle'],
    guild: [renderGuild, 'navGuild'],
    requirements: [renderRequirements, 'reqTitle'],
    update: [renderUpdate, 'updateFlowers']
  };

  function isSiteData(value) {
    return Boolean(value) && value.ok === true && value.service === 'petty-poison' &&
      Array.isArray(value.flowers) && Array.isArray(value.florists) && Array.isArray(value.announcements);
  }

  function savedData() {
    try {
      const value = JSON.parse(readSaved(DATA_KEY));
      return isSiteData(value) ? value : null;
    } catch (error) {
      return null;
    }
  }

  function sameData(a, b) {
    const strip = value => JSON.stringify(Object.assign({}, value, { generated: '' }));
    return Boolean(a) && Boolean(b) && strip(a) === strip(b);
  }

  function fetchData(password, who) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CONFIG.dataTimeout);
    const direct = password !== undefined;
    const extra = {};
    if (direct) extra.p = password;
    const name = direct ? who : access.name;
    const logging = LOCKED && Boolean(name) && (direct || readSaved(VISIT_KEY) !== today());
    if (logging) {
      extra.who = name;
      extra.lang = state.lang;
    }
    const url = direct
      ? CONFIG.dataUrl + (CONFIG.dataUrl.includes('?') ? '&' : '?') + new URLSearchParams(extra).toString()
      : dataUrl(extra);
    return fetch(url, { signal: controller.signal, cache: 'no-store' })
      .then(response => {
        if (!response.ok) throw new Error('status');
        return response.text();
      })
      .then(text => {
        const value = JSON.parse(text);
        if (value && value.service === 'petty-poison' && value.error === 'locked') {
          const error = new Error('locked');
          error.names = Array.isArray(value.names) ? value.names.filter(item => typeof item === 'string') : null;
          throw error;
        }
        if (!isSiteData(value)) throw new Error('shape');
        if (logging) save(VISIT_KEY, today());
        return value;
      })
      .finally(() => clearTimeout(timer));
  }

  function loadLockNames() {
    lock.namesLoading = true;
    lock.namesFailed = false;
    fetch(CONFIG.dataUrl, { cache: 'no-store' })
      .then(response => response.text())
      .then(text => {
        const value = JSON.parse(text);
        if (value && value.error === 'locked' && Array.isArray(value.names)) {
          lock.names = value.names.filter(item => typeof item === 'string').sort(byName);
        } else if (isSiteData(value)) {
          lock.names = value.florists.filter(item => item.status !== 'inactive').map(item => item.name).sort(byName);
        } else {
          throw new Error('shape');
        }
      })
      .catch(() => { lock.namesFailed = true; })
      .finally(() => {
        lock.namesLoading = false;
        render();
      });
  }

  function lockNames() {
    return DATA ? activeNames() : lock.names;
  }

  function renderLock(main) {
    document.body.classList.add('is-locked');
    const names = lockNames();
    if (!names && !lock.namesLoading && !lock.namesFailed) loadLockNames();
    if (!lock.value && access.p) lock.value = access.p;
    const chosen = lock.name || access.name || readSaved('myName') || '';
    const nameField = names
      ? `<select id="lock-name">
          <option value="">${esc(t('chooseName'))}</option>
          ${names.map(name => `<option value="${esc(name)}"${name === chosen ? ' selected' : ''}>${esc(name)}</option>`).join('')}
        </select>`
      : lock.namesFailed
        ? `<p class="lock-error" role="alert">${esc(t('dataFailed'))}</p><button type="button" class="button-secondary" id="lock-retry">${esc(t('tryAgain'))}</button>`
        : `<select id="lock-name" disabled><option>${esc(t('dataLoading'))}</option></select>`;
    main.innerHTML = `
      <section class="card lock-card">
        ${FLASK}
        <h1 translate="no">Petty Poison</h1>
        <p class="lock-intro">${esc(t('lockIntro'))}</p>
        <form id="lock-form" class="site-form" novalidate>
          <label class="field-label" for="lock-name">${esc(t('yourName'))}</label>
          ${nameField}
          <p class="muted small">${esc(t('lockNotListed', { name: CONFIG.contactName }))}</p>
          <label class="field-label" for="lock-password">${esc(t('lockPassword'))}</label>
          <input type="text" id="lock-password" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" value="${esc(lock.value)}">
          <button type="submit" class="button-primary"${lock.busy || !names ? ' disabled' : ''}>${esc(t(lock.busy ? 'lockChecking' : 'lockEnter'))}</button>
          <p class="lock-error" id="lock-error" role="alert">${esc(lock.error)}</p>
        </form>
      </section>`;
    const retry = document.getElementById('lock-retry');
    if (retry) retry.addEventListener('click', () => {
      lock.namesFailed = false;
      render();
    });
    const select = document.getElementById('lock-name');
    const input = document.getElementById('lock-password');
    if (select) select.addEventListener('change', () => { lock.name = select.value; });
    input.addEventListener('input', () => { lock.value = input.value; });
    document.getElementById('lock-form').addEventListener('submit', event => {
      event.preventDefault();
      if (lock.busy || !names) return;
      const name = select ? select.value : '';
      const password = input.value.trim();
      lock.name = name;
      lock.value = password;
      lock.error = !names.includes(name) ? t('lockPickName') : !password ? t('lockNeedPassword') : '';
      if (lock.error) {
        render();
        return;
      }
      lock.busy = true;
      render();
      fetchData(password, name)
        .then(fresh => {
          access.p = password;
          access.name = name;
          saveAccess();
          save('myName', name);
          DATA = fresh;
          dataProblem = '';
          save(DATA_KEY, JSON.stringify(fresh));
          save(DATA_TIME_KEY, String(Date.now()));
          lock.value = '';
          lock.name = '';
        })
        .catch(error => {
          const locked = error && error.message === 'locked';
          if (locked && error.names) lock.names = error.names.slice().sort(byName);
          lock.error = t(locked ? 'lockWrong' : 'dataFailed');
        })
        .finally(() => {
          lock.busy = false;
          render();
          const again = document.getElementById('lock-password');
          if (again && lock.error) again.focus();
        });
    });
  }

  function whoLine() {
    if (!LOCKED || !access.name) return '';
    return `<p class="who-line small muted">${esc(t('signedInAs', { name: access.name }))} · <button type="button" class="link-button" id="not-me">${esc(t('notMe'))}</button></p>`;
  }

  function bindWho() {
    const button = document.getElementById('not-me');
    if (button) button.addEventListener('click', () => {
      access.name = '';
      saveAccess();
      forget(VISIT_KEY);
      forget('myName');
      render();
    });
  }

  function problemCard() {
    return `<div class="card data-problem" role="alert">
          <p>${esc(t('dataFailed'))}</p>
          <button type="button" class="button-primary" id="data-retry">${esc(t('tryAgain'))}</button>
        </div>`;
  }

  function bindRetry() {
    const retry = document.getElementById('data-retry');
    if (retry) retry.addEventListener('click', () => {
      dataProblem = '';
      render();
      loadData();
    });
  }

  function renderWaiting(main) {
    main.innerHTML = dataProblem ? problemCard() : `<p class="muted data-loading" role="status">${esc(t('dataLoading'))}</p>`;
    bindRetry();
  }

  function staleNote() {
    return dataProblem && DATA && !DATA.sample
      ? `<p class="sample-note" role="status">${esc(t('dataStale', { date: formatDateTime(DATA.generated) }))}</p>`
      : '';
  }

  function loadData() {
    if (LOCKED && !access.p) return;
    fetchData()
      .then(fresh => {
        dataProblem = '';
        save(DATA_KEY, JSON.stringify(fresh));
        save(DATA_TIME_KEY, String(Date.now()));
        if (sameData(fresh, DATA)) {
          DATA = fresh;
          return;
        }
        DATA = fresh;
        render();
      })
      .catch(error => {
        if (error && error.message === 'locked') {
          lockOut();
          return;
        }
        dataProblem = 'failed';
        render();
      });
  }

  function setLang(lang) {
    state.lang = lang;
    save('lang', lang);
    render();
  }

  function buildHeader() {
    const header = document.getElementById('site-header');
    header.innerHTML = `
      ${CONFIG.testSite ? '<p class="sample-note">TEST SITE · Big PP database</p>' : ''}
      <div class="brand-row">
        ${PAGE === 'home' ? '' : '<a class="brand" href="index.html" translate="no">Petty Poison</a>'}
        <div class="header-tools">
          <div class="lang-compact" role="group" id="lang-switch">
            ${CONFIG.languages.map(([code, label]) => `<button type="button" data-lang="${code}" lang="${code}" aria-label="${esc(label)}" title="${esc(label)}">${code.toUpperCase()}</button>`).join('')}
          </div>
          <button type="button" class="theme-toggle" id="theme-toggle"></button>
        </div>
      </div>
      ${PAGE === 'home' ? `<section class="hero">
        ${FLASK}
        <h1 class="hero-name" translate="no">Petty Poison</h1>
        <p class="hero-orn" aria-hidden="true">.⋆❀°⋆.</p>
        <div id="hero-stats"></div>
      </section>` : ''}`;
    header.querySelectorAll('[data-lang]').forEach(button => {
      button.addEventListener('click', () => setLang(button.dataset.lang));
    });
    document.getElementById('theme-toggle').addEventListener('click', () => {
      window.siteTheme.toggle();
      updateChrome();
    });
    window.siteTheme.onSystemChange(updateChrome);
  }

  function buildNav() {
    const nav = document.getElementById('site-nav');
    const current = NAV_GROUP[PAGE] || PAGE;
    nav.innerHTML = NAV.map(([href, id, key, icon]) =>
      `<a href="${href}" data-nav="${id}"${id === current ? ' aria-current="page"' : ''}><span class="nav-icon" aria-hidden="true">${icon}</span><span data-text="${key}"></span></a>`).join('');
  }

  function updateChrome() {
    const light = window.siteTheme.current() === 'light';
    const toggle = document.getElementById('theme-toggle');
    toggle.textContent = light ? '☾' : '☀';
    toggle.setAttribute('aria-label', light ? t('toDarkLabel') : t('toLightLabel'));
    document.getElementById('lang-switch').setAttribute('aria-label', t('langLabel'));
    document.querySelectorAll('[data-lang]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.lang === state.lang));
    });
    document.getElementById('site-nav').setAttribute('aria-label', t('navLabel'));
    document.querySelectorAll('[data-text]').forEach(el => { el.textContent = t(el.dataset.text); });
  }

  function render() {
    document.documentElement.lang = state.lang;
    const [renderPage, titleKey] = PAGES[PAGE] || PAGES.home;
    const main = document.getElementById('main');
    const focused = document.activeElement && document.activeElement.id ? document.activeElement : null;
    const caret = focused && typeof focused.selectionStart === 'number' ? [focused.selectionStart, focused.selectionEnd] : null;
    if (lockStep()) {
      renderLock(main);
      updateChrome();
      document.title = 'Petty Poison';
      return;
    }
    document.body.classList.remove('is-locked');
    const needsData = DATA_PAGES.includes(PAGE);
    const result = needsData && !DATA ? renderWaiting(main) : renderPage(main);
    if (FETCH_PAGES.includes(PAGE) && DATA) {
      main.insertAdjacentHTML('afterbegin', staleNote());
      if (DATA.sample) main.insertAdjacentHTML('beforeend', sampleNote());
    }
    if (focused && focused !== document.activeElement) {
      const again = document.getElementById(focused.id);
      if (again) {
        again.focus();
        if (caret && typeof again.setSelectionRange === 'function') again.setSelectionRange(caret[0], caret[1]);
      }
    }
    updateChrome();
    const title = titleKey ? t(titleKey) : (result ? localName(result) : t('navHome'));
    document.title = `${title} · Petty Poison`;
  }

  state.query = new URLSearchParams(location.search).get('q') || '';
  state.lang = pickLang();
  buildHeader();
  buildNav();
  if (USE_SAMPLE) {
    DATA = window.SITE_DATA;
    render();
  } else {
    DATA = savedData();
    render();
    const age = Date.now() - (Number(readSaved(DATA_TIME_KEY)) || 0);
    const fresh = DATA && age >= 0 && age < FRESH_MS;
    if (FETCH_PAGES.includes(PAGE) && !fresh) loadData();
  }
})();
