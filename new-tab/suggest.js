// Search autofill, like the address bar: completes sites you've visited inline and
// lists matching history and Google suggestions under the box. Search mode only.
const suggestForm = document.getElementById('search');
const suggestList = document.getElementById('suggestions');
let typed = '';
let items = [];
let active = -1;
let lastRequest = 0;

const hostOf = (url) => {
  try { return new URL(url).host.replace(/^www\./, ''); } catch { return ''; }
};

async function historyMatches(text) {
  const results = await chrome.history.search({ text, startTime: 0, maxResults: 50 });
  return results
    .filter((r) => r.url.startsWith('http'))
    .sort((a, b) => (b.typedCount * 4 + b.visitCount) - (a.typedCount * 4 + a.visitCount));
}

async function googleSuggestions(text) {
  try {
    const res = await fetch(`https://www.google.com/complete/search?client=chrome&q=${encodeURIComponent(text)}`);
    const [, suggestions = [], , , extra = {}] = await res.json();
    const types = extra['google:suggesttype'] || [];
    return suggestions.filter((_, i) => types[i] !== 'NAVIGATION').slice(0, 5);
  } catch {
    return [];
  }
}

// Complete the typed text to a site you've visited, with the added part selected,
// so typing on replaces it and Return goes to the site.
function autocomplete(history, inputType) {
  if (inputType?.startsWith('delete') || /\s/.test(typed)) return;
  const lower = typed.toLowerCase();
  for (const item of history) {
    const host = hostOf(item.url);
    if (host.startsWith(lower) && host.length > typed.length) {
      query.value = typed + host.slice(typed.length);
      query.setSelectionRange(typed.length, query.value.length);
      return;
    }
  }
}

function render() {
  suggestList.replaceChildren();
  items.forEach((item, i) => {
    const li = document.createElement('li');
    li.id = `suggestion-${i}`;
    li.role = 'option';
    li.setAttribute('aria-selected', String(i === active));
    const icon = document.createElement('img');
    icon.alt = '';
    icon.width = icon.height = 16;
    icon.src = item.url
      ? `/_favicon/?pageUrl=${encodeURIComponent(item.url)}&size=16`
      : 'icons/search.svg';
    const text = document.createElement('span');
    text.className = 'suggestion-text';
    text.textContent = item.text;
    li.append(icon, text);
    if (item.detail) {
      const detail = document.createElement('span');
      detail.className = 'suggestion-detail';
      detail.textContent = item.detail;
      li.append(detail);
    }
    li.addEventListener('mousedown', (event) => event.preventDefault());
    li.addEventListener('click', () => go(item));
    suggestList.append(li);
  });
  const open = items.length > 0;
  suggestList.hidden = !open;
  suggestForm.classList.toggle('suggesting', open);
  query.setAttribute('aria-expanded', String(open));
  if (active >= 0) query.setAttribute('aria-activedescendant', `suggestion-${active}`);
  else query.removeAttribute('aria-activedescendant');
}

function close() {
  items = [];
  active = -1;
  render();
}

function go(item) {
  if (item.url) location.href = item.url;
  else chrome.search.query({ text: item.text, disposition: 'CURRENT_TAB' });
}

query.addEventListener('input', async (event) => {
  typed = query.value;
  active = -1;
  const text = typed.trim();
  if (suggestForm.dataset.mode !== 'search' || !text) return close();
  const request = ++lastRequest;
  const [history, searches] = await Promise.all([historyMatches(text), googleSuggestions(text)]);
  if (request !== lastRequest) return;
  autocomplete(history, event.inputType);
  const seen = new Set();
  const sites = history
    .filter((h) => !seen.has(h.url) && seen.add(h.url))
    .slice(0, 3)
    .map((h) => ({ text: h.title || hostOf(h.url), detail: hostOf(h.url), url: h.url }));
  items = [...searches.map((s) => ({ text: s })), ...sites].slice(0, 8);
  render();
});

query.addEventListener('keydown', (event) => {
  if (event.key === 'Tab') return close(); // switching to Ask
  if (suggestList.hidden) return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    active = (active + step + items.length + 1) % (items.length + 1) - 1;
    query.value = active >= 0 ? (items[active].url || items[active].text) : typed;
    render();
  } else if (event.key === 'Escape') {
    query.value = typed;
    close();
  } else if (event.key === 'Enter' && active >= 0) {
    event.preventDefault();
    go(items[active]);
  }
});

query.addEventListener('blur', close);
suggestForm.addEventListener('submit', close);
for (const button of suggestForm.querySelectorAll('.mode button')) button.addEventListener('click', close);
