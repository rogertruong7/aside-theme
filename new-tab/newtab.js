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

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = query.value.trim();
  if (!text) return;
  if (form.dataset.mode === 'ask') {
    // Aside's own new tab, in Ask mode with your text filled in: press Return there to send.
    openInAside(`${ASIDE}newtab.html?mode=ask&q=${encodeURIComponent(text)}`);
    return;
  }
  const url = asUrl(text);
  if (url) location.href = url;
  else chrome.search.query({ text, disposition: 'CURRENT_TAB' });
});
