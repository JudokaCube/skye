/* Skye — the original dashboard, with a source-verified command reference. */
'use strict';
document.addEventListener('DOMContentLoaded', function () {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const code = value => `<code>${escape(value)}</code>`;
  const commands = window.SKYE_DOCS?.commands || [];
  const list = document.getElementById('commandsList');
  const search = document.getElementById('commandsSearch');
  const category = document.getElementById('commandsCategory');
  const count = document.getElementById('commandsCount');
  const sort = document.getElementById('commandsSort');
  const compareNames = (a, b) => a.name.localeCompare(b.name, 'en', {numeric: true});
  const requiredArguments = command => command.parameters.filter(parameter => parameter.required).length;
  function parameterMarkup(parameter) {
    const limits = [];
    if ('default' in parameter) limits.push(`Default: ${code(parameter.default)}`);
    if (parameter.minimum !== null || parameter.maximum !== null) limits.push(`Range: ${escape(parameter.minimum ?? 'no minimum')}–${escape(parameter.maximum ?? 'no maximum')}`);
    if (parameter.choices.length) limits.push(`Choices: ${parameter.choices.map(code).join(', ')}`);
    return `<li>${code(parameter.name)} <span class="docs-param-type">${escape(parameter.type)} · ${parameter.required ? 'required' : 'optional'}</span><p>${escape(parameter.description)}${limits.length ? '<br>' + limits.join(' · ') : ''}</p></li>`;
  }

  const searchableText = new Map(commands.map(command => [command, [command.name, '.' + command.name, command.slash, command.category, command.description, command.access,
    ...command.aliases, ...(command.searchAliases || []), ...command.features, ...command.notes,
    ...command.parentAliases.flatMap(parent => parent.aliases)].join(' ').toLowerCase()]));
  const cardCache = new Map();
  let searchTimer;
  let lastResults;
  function render() {
    clearTimeout(searchTimer);
    if (!list || !search) return;
    const query = search.value.trim().toLowerCase();
    const selected = category.value;
    const terms = query.split(/\s+/).filter(Boolean);
    const exactPath = commands.find(command => command.slash.toLowerCase() === query || ('.' + command.name).toLowerCase() === query);
    const results = commands.filter(command => {
      const searchable = searchableText.get(command);
      return (!selected || command.category === selected) && (exactPath ? command === exactPath : terms.every(term => searchable.includes(term)));
    });
    results.sort((a, b) => {
      switch (sort.value) {
        case 'name-desc': return compareNames(b, a);
        case 'category': return a.category.localeCompare(b.category, 'en') || compareNames(a, b);
        case 'access': return Number(b.access === 'Everyone') - Number(a.access === 'Everyone') || a.access.localeCompare(b.access, 'en') || compareNames(a, b);
        case 'arguments': return requiredArguments(a) - requiredArguments(b) || compareNames(a, b);
        default: return compareNames(a, b);
      }
    });
    count.textContent = `${results.length} / ${commands.length}`;
    const signature = results.map(command => command.name).join('|');
    if (signature === lastResults) return;
    lastResults = signature;
    const cards = results.map(command => {
      if (!cardCache.has(command)) {
        const template = document.createElement('template');
        template.innerHTML = `
      <article class="dragon-card" data-command="${escape(command.name)}">
        <div class="dragon-card-head"><h3 class="dragon-card-name">${escape('.' + command.name)}</h3><span class="dragon-card-class">${escape(command.category)}</span></div>
        <p class="dragon-card-behaviour">${escape(command.description)}</p>
        <div class="dragon-card-stats"><span><b>Slash:</b> ${code(command.slash)}</span><span><b>Access:</b> ${escape(command.access)}</span></div>
        <details class="docs-command-details">
          <summary>Usage, aliases &amp; examples</summary>
          <div class="docs-command-body">
            <p><b>Prefix syntax</b><br>${code(command.prefix)}</p>
            <p><b>Slash syntax</b><br>${code(command.slash + command.parameters.map(p => ' ' + p.name + ':' + (p.required ? '<value>' : '[value]')).join(''))}</p>
            <p><b>Aliases:</b> ${command.aliases.length ? command.aliases.map(code).join(', ') : 'None'}</p>
            <p><b>Where:</b> ${command.serverOnly ? 'Servers only.' : 'Server or DM where the selected action is supported.'}</p>
            ${command.parentAliases.length ? `<p><b>Parent aliases:</b> ${command.parentAliases.map(p => `${code(p.name)} → ${p.aliases.map(code).join(', ')}`).join('; ')}. Use these in the same position as the parent name.</p>` : ''}
            <p><b>Module:</b> ${command.features.length ? command.features.map(code).join(', ') + ' must be enabled.' : 'No separate module gate listed; configuration and action-specific checks still apply.'}</p>
            <p><b>Bot permissions:</b> ${escape(command.botPermissions.join(', ') || 'Base channel access and permissions needed for the requested action.')} Channel overrides, hierarchy and Discord capabilities also apply.</p>
            <p><b>Cooldown:</b> ${escape(command.cooldown)}${command.concurrency ? '<br><b>Concurrency:</b> ' + escape(command.concurrency) : ''}. Additional shared safety limits may apply.</p>
            ${command.parameters.length ? '<h4>Arguments</h4><ul class="docs-parameters">' + command.parameters.map(parameterMarkup).join('') + '</ul>' : '<p>This command takes no arguments.</p>'}
            <div class="docs-example"><p><b>Example</b><br>${code(command.example)}</p><button class="docs-small-button" type="button" data-copy="${escape(command.example)}" aria-label="Copy example for ${escape(command.name)}">Copy</button></div>
            ${command.notes.length ? '<h4>Details &amp; limits</h4><ul class="docs-notes">' + command.notes.map(note => '<li>' + escape(note) + '</li>').join('') + '</ul>' : ''}
            <a class="docs-command-link" href="#command=${encodeURIComponent(command.name)}">Link to this command ↗</a>
          </div>
        </details>
      </article>`;
        cardCache.set(command, template.content.firstElementChild);
      }
      return cardCache.get(command);
    });
    if (!cards.length) {
      const empty = document.createElement('p');
      empty.className = 'book-list-empty';
      empty.textContent = 'No commands match. Try a shorter search or clear the category filter.';
      cards.push(empty);
    }
    list.replaceChildren(...cards);
    list.scrollTop = 0;
  }

  if (list && search && category) {
    [...new Set(commands.map(c => c.category))].sort().forEach(value => {
      const option = document.createElement('option');
      option.value = option.textContent = value;
      category.append(option);
    });
    render();
    search.addEventListener('input', event => {
      clearTimeout(searchTimer);
      if (!event.isComposing) searchTimer = setTimeout(render, 100);
    });
    search.addEventListener('compositionend', render);
    category.addEventListener('change', render);
    sort.addEventListener('change', render);
    document.getElementById('commandsClear').addEventListener('click', () => {
      search.value = ''; category.value = ''; render(); search.focus();
    });
    list.addEventListener('click', async event => {
      const button = event.target.closest('[data-copy]');
      if (!button) return;
      try {
        await navigator.clipboard.writeText(button.dataset.copy);
        button.textContent = 'Copied';
      } catch (_) {
        button.textContent = 'Select text';
        const range = document.createRange();
        range.selectNodeContents(button.previousElementSibling.querySelector('code'));
        const selection = window.getSelection();
        selection.removeAllRanges(); selection.addRange(range);
      }
      setTimeout(() => { if (button.isConnected) button.textContent = 'Copy'; }, 1800);
    });
  }

  function route() {
    const hash = location.hash;
    if (!list) {
      if (location.pathname.endsWith('policies.html')) {
        if (hash === '#terms') location.hash = 'termsContent';
        if (hash === '#privacy') location.hash = 'privacyContent';
      } else if (hash === '#commands' || hash === '#guide' || hash.startsWith('#command=')) location.replace('docs.html' + hash);
      else if (hash === '#terms' || hash === '#privacy') location.replace('policies.html' + hash);
      return;
    }
    if (!hash.startsWith('#command=')) return;
    let name;
    try { name = decodeURIComponent(hash.slice(9)); } catch (_) { return; }
    search.value = '.' + name; category.value = ''; render();
    const card = [...list.querySelectorAll('[data-command]')].find(card => card.dataset.command === name);
    if (card) { card.querySelector('details').open = true; card.scrollIntoView({block: 'start'}); card.querySelector('summary').focus(); }
  }
  window.addEventListener('hashchange', route);
  route();

});
