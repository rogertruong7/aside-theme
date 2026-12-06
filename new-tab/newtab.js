const body = document.body;
const panel = document.getElementById('panel');
const query = document.getElementById('q');

loadSettings(({ image, colour, hideLogo, hideBookmarks }) => {
  document.getElementById('bookmarks').hidden = Boolean(hideBookmarks);
  document.getElementById('logo').hidden = Boolean(hideLogo);
  body.style.setProperty('--bg', colour || '#1f2a37');
  body.style.backgroundImage = image ? `url("${image}")` : 'none';
});

document.getElementById('customise').addEventListener('click', () => panel.showModal());

// Typed a URL? Go there. Anything else goes to the default search engine.
function asUrl(text) {
  if (/\s/.test(text)) return null;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) return text;
  if (/^(localhost|[\w-]+(\.[\w-]+)+)(:\d+)?(\/.*)?$/i.test(text)) return `https://${text}`;
  return null;
}

// Search / Ask, like Aside's new tab. Tab switches while typing.
const form = document.getElementById('search');
const modeButtons = form.querySelectorAll('.mode button');
const placeholders = { search: 'Search or type a URL', ask: 'Give Aside a task or ask anything' };

function setMode(mode) {
  form.dataset.mode = mode;
  for (const button of modeButtons) button.setAttribute('aria-checked', String(button.dataset.mode === mode));
  query.placeholder = placeholders[mode];
  query.setAttribute('aria-label', mode === 'ask' ? 'Ask Aside' : 'Search');
  chrome.storage.local.set({ mode });
}

chrome.storage.local.get('mode').then(({ mode }) => setMode(mode === 'ask' ? 'ask' : 'search'));
for (const button of modeButtons) {
  button.addEventListener('click', () => {
    setMode(button.dataset.mode);
    query.focus();
  });
}
query.addEventListener('keydown', (event) => {
  if (event.key !== 'Tab' || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) return;
  event.preventDefault();
  setMode(form.dataset.mode === 'ask' ? 'search' : 'ask');
});

// Ask starts the chat through the Aside CLI (via the helper), which opens it in Aside
// as soon as it exists. Without the CLI, fall back to Aside's own new tab with the text
// filled in.
let asking = false;
function ask(text) {
  const target = askTarget(text);
  if (target.open) return openInAside(target.open);
  asking = true;
  query.readOnly = true;
  form.classList.add('busy');
  query.value = 'Asking…';
  chrome.runtime.sendNativeMessage(HOST, { ask: text, model: target.model, effort: target.effort }, (reply) => {
    if (!chrome.runtime.lastError && reply?.ok) {
      chrome.tabs.getCurrent((tab) => tab && chrome.tabs.remove(tab.id));
      return;
    }
    asking = false;
    query.readOnly = false;
    form.classList.remove('busy');
    query.value = text;
    openInAside(`${ASIDE}newtab.html?mode=ask&q=${encodeURIComponent(text)}`);
  });
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (asking) return;
  const text = query.value.trim();
  if (!text) return;
  if (form.dataset.mode === 'ask') {
    ask(text);
    return;
  }
  const url = asUrl(text);
  if (url) location.href = url;
  else chrome.search.query({ text, disposition: 'CURRENT_TAB' });
});
