// Draws the bookmarks bar at the top of the new tab. Aside hides its own bar on
// new tab pages that come from an extension, so the page shows it itself.
const bar = document.getElementById('bookmarks');
const favicon = (url) => chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`);
const FOLDER_ICON = '<svg class="folder" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 4.5a1 1 0 0 1 1-1h3.6l1.4 1.5h6a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z"/></svg>';

function link(node) {
  const a = document.createElement('a');
  a.className = 'bm';
  a.href = node.url;
  a.title = node.title || node.url;
  const img = document.createElement('img');
  img.src = favicon(node.url);
  img.alt = '';
  img.width = img.height = 16;
  a.append(img);
  if (node.title) a.append(document.createTextNode(node.title));
  return a;
}

function folder(node, index) {
  const id = `folder-${index}`;
  const button = document.createElement('button');
  button.className = 'bm';
  button.type = 'button';
  button.setAttribute('popovertarget', id);
  button.style.anchorName = `--${id}`;
  button.innerHTML = FOLDER_ICON;
  button.append(document.createTextNode(node.title));

  const menu = document.createElement('div');
  menu.className = 'bm-menu';
  menu.id = id;
  menu.popover = 'auto';
  menu.style.positionAnchor = `--${id}`;
  for (const child of node.children || []) {
    if (child.url) menu.append(link(child));
  }
  if (!menu.children.length) menu.textContent = 'Empty';
  return [button, menu];
}

async function drawBookmarks() {
  const [tree] = await chrome.bookmarks.getSubTree('1');
  bar.replaceChildren();
  (tree.children || []).forEach((node, i) => {
    if (node.url) bar.append(link(node));
    else bar.append(...folder(node, i));
  });
}

drawBookmarks();
for (const event of ['onCreated', 'onRemoved', 'onChanged', 'onMoved']) {
  chrome.bookmarks[event].addListener(drawBookmarks);
}
