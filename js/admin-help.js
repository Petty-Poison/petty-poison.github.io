(function () {
  const HELP = window.ADMIN_HELP;
  const main = document.getElementById('main');

  function esc(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function rich(text) {
    return esc(text)
      .replace(/`([^`]+)`/g, '<code translate="no">$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  }

  function stepItem(step) {
    const [main, more] = Array.isArray(step) ? step : [step];
    return `<li>${rich(main)}${more ? `<span class="help-more">${rich(more)}</span>` : ''}</li>`;
  }

  function section(item) {
    const steps = item.steps && item.steps.length
      ? `<ol class="help-steps">${item.steps.map(stepItem).join('')}</ol>`
      : '';
    const notes = item.notes && item.notes.length
      ? `<ul class="help-notes">${item.notes.map(note => `<li>${rich(note)}</li>`).join('')}</ul>`
      : '';
    return `
      <details class="card florist-group help-section" id="${esc(item.id)}"${item.open ? ' open' : ''}>
        <summary><h2>${esc(item.title)}</h2></summary>
        ${item.intro ? `<p>${rich(item.intro)}</p>` : ''}
        ${steps}
        ${notes}
      </details>`;
  }

  document.getElementById('help-back').textContent = HELP.back;
  main.innerHTML = `
    <h1>${esc(HELP.title)}</h1>
    <p>${rich(HELP.intro)}</p>
    <nav class="help-contents" aria-label="${esc(HELP.contents)}">
      ${HELP.sections.map(item => `<a href="#${esc(item.id)}">${esc(item.title)}</a>`).join('')}
    </nav>
    ${HELP.sections.map(section).join('')}`;

  function openFromHash() {
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (target && target.tagName === 'DETAILS') {
      target.open = true;
      target.scrollIntoView();
    }
  }
  window.addEventListener('hashchange', openFromHash);
  openFromHash();
})();
