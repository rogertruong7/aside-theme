// Wallpaper settings, shared by the new tab panel and the options page.
const imageInput = document.getElementById('image');
const colourInput = document.getElementById('colour');
const logoInput = document.getElementById('show-logo');
const bookmarksInput = document.getElementById('show-bookmarks');
const removeButton = document.getElementById('remove-image');
const preview = document.getElementById('preview');

function loadSettings(onChange) {
  const read = () => chrome.storage.local.get(['image', 'colour', 'hideLogo', 'hideBookmarks']).then((s) => {
    if (s.colour) colourInput.value = s.colour;
    logoInput.checked = !s.hideLogo;
    bookmarksInput.checked = !s.hideBookmarks;
    removeButton.hidden = !s.image;
    preview.style.setProperty('--bg', s.colour || '#1f2a37');
    preview.style.backgroundImage = s.image ? `url("${s.image}")` : 'none';
    onChange?.(s);
  });
  read();
  chrome.storage.onChanged.addListener(read);
}

imageInput.addEventListener('change', () => {
  const file = imageInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => chrome.storage.local.set({ image: reader.result });
  reader.readAsDataURL(file);
});

document.getElementById('choose-photo').addEventListener('click', () => imageInput.click());

removeButton.addEventListener('click', () => {
  imageInput.value = '';
  chrome.storage.local.remove('image');
});

colourInput.addEventListener('input', () => {
  chrome.storage.local.set({ colour: colourInput.value });
});

logoInput.addEventListener('change', () => {
  chrome.storage.local.set({ hideLogo: !logoInput.checked });
});

bookmarksInput.addEventListener('change', () => {
  chrome.storage.local.set({ hideBookmarks: !bookmarksInput.checked });
});
