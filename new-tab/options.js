const preview = document.getElementById('preview');

loadSettings(({ image, colour }) => {
  preview.style.setProperty('--bg', colour || '#1f2a37');
  preview.style.backgroundImage = image ? `url("${image}")` : 'none';
});
