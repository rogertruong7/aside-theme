// Chats sidebar, laid out like Aside's own: search, New chat, Projects, Settings, chats.
// The native helper lists the chats and opens Aside's pages (see native-host/).
const ASIDE = 'chrome-extension://fjdhphbdlfjogobdofoaagnlnkoibdge/';
const HOST = 'com.rogertruong.aside_chats';
const INSTALL = navigator.userAgent.includes('Windows')
  ? 'powershell -ExecutionPolicy Bypass -File native-host\\install.ps1'
  : 'sh native-host/install.sh';

const chats = document.getElementById('chats');
const chatsToggle = document.getElementById('chats-toggle');
const chatList = document.getElementById('chat-list');
const chatFilter = document.getElementById('chat-filter');
let account = '0';
let allChats = [];

function setChatsOpen(open) {
  chats.hidden = !open;
  chatsToggle.setAttribute('aria-expanded', String(open));
  if (open) loadChats();
}

chrome.storage.local.get('chatsOpen').then(({ chatsOpen }) => setChatsOpen(Boolean(chatsOpen)));
chatsToggle.addEventListener('click', () => {
  const open = chats.hidden;
  chrome.storage.local.set({ chatsOpen: open });
  setChatsOpen(open);
});

// Aside blocks extensions from opening its pages, but lets macOS hand it a link, so
// the helper asks macOS to. The page opens in a new tab; this one closes unless you
// ⌘-clicked.
function openInAside(url, event) {
  const keep = Boolean(event && (event.metaKey || event.ctrlKey || event.button === 1));
  chrome.runtime.sendNativeMessage(HOST, { open: url }, (reply) => {
    if (chrome.runtime.lastError || !reply?.ok) {
      showNote(`Couldn't open Aside. Run ${INSTALL} from this extension's repo.`);
      return;
    }
    if (!keep) chrome.tabs.getCurrent((tab) => tab && chrome.tabs.remove(tab.id));
  });
}
const openPage = (path, event) => openInAside(`${ASIDE}main.html#/u/${account}${path}`, event);

for (const button of chats.querySelectorAll('.chat-nav button')) {
  button.addEventListener('click', (event) => openPage(button.dataset.path, event));
}

function renderChats() {
  const filter = chatFilter.value.trim().toLowerCase();
  const list = filter ? allChats.filter((c) => c.title.toLowerCase().includes(filter)) : allChats;
  chatList.replaceChildren();
  for (const chat of list) {
    const path = `/tasks/${encodeURIComponent(chat.id)}/`;
    const link = document.createElement('a');
    link.className = 'chat';
    link.href = `${ASIDE}main.html#/u/${account}${path}`;
    link.title = chat.title;
    const title = document.createElement('span');
    title.textContent = chat.title || 'New chat';
    link.append(title);
    if (chat.unread) {
      const dot = document.createElement('span');
      dot.className = 'unread';
      dot.setAttribute('aria-label', 'Unread');
      link.append(dot);
    }
    const open = (event) => {
      event.preventDefault();
      openPage(path, event);
    };
    link.addEventListener('click', open);
    link.addEventListener('auxclick', open);
    chatList.append(link);
  }
  if (!list.length) showNote(filter ? 'No matching chats.' : 'No chats yet.');
}

function showNote(text) {
  const note = document.createElement('p');
  note.className = 'chat-note';
  note.textContent = text;
  chatList.replaceChildren(note);
}

chatFilter.addEventListener('input', renderChats);

function loadChats() {
  chrome.runtime.sendNativeMessage(HOST, { limit: 100 }, (reply) => {
    if (chrome.runtime.lastError || !reply) {
      showNote(`To list your chats, run ${INSTALL} from this extension's repo, then reopen the tab.`);
      return;
    }
    if (reply.error) return showNote(`Couldn't read your chats: ${reply.error}`);
    account = reply.account;
    allChats = reply.chats;
    renderChats();
  });
}

// Chats change while you're away; refresh when the tab comes back.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !chats.hidden) loadChats();
});
