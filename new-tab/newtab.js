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

document.getElementById('search').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = query.value.trim();
  if (!text) return;
  const url = asUrl(text);
  if (url) location.href = url;
  else chrome.search.query({ text, disposition: 'CURRENT_TAB' });
});
