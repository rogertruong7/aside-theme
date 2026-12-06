// Wallpaper settings, shared by the new tab panel and the options page.
const imageInput = document.getElementById('image');
const colourInput = document.getElementById('colour');
const logoInput = document.getElementById('show-logo');

function loadSettings(onChange) {
  const read = () => chrome.storage.local.get(['image', 'colour', 'hideLogo']).then((s) => {
    if (s.colour) colourInput.value = s.colour;
    logoInput.checked = !s.hideLogo;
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

document.getElementById('remove-image').addEventListener('click', () => {
  imageInput.value = '';
  chrome.storage.local.remove('image');
});

colourInput.addEventListener('input', () => {
  chrome.storage.local.set({ colour: colourInput.value });
});

logoInput.addEventListener('change', () => {
  chrome.storage.local.set({ hideLogo: !logoInput.checked });
});
