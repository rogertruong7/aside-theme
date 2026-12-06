// The row under the box in Ask mode, like Aside's: attach, Project, confirmation,
// model and thinking, mic. Model and thinking go to the Aside CLI with the prompt;
// anything the CLI can't do (attachments, a project, "Ask first") opens Aside's own
// box with your text instead, so you finish there.
const tools = document.getElementById('tools');
const EFFORTS = [
  ['off', 'Off'], ['minimal', 'Minimal'], ['low', 'Low'], ['medium', 'Medium'],
  ['high', 'High'], ['xhigh', 'Extra high'], ['max', 'Max'],
];
const composer = { project: null, confirm: 'skip', model: null, effort: null };
let models = [];
let projects = [];

const modelName = (model) => {
  const id = model.split('/').pop().replace(/^claude-/, '');
  const [family, ...version] = id.split('-');
  return family[0].toUpperCase() + family.slice(1) + (version.length ? ` ${version.join('.')}` : '');
};
const effortName = (effort) => EFFORTS.find(([value]) => value === effort)?.[1] || '';

function anchorMenus() {
  for (const button of tools.querySelectorAll('[popovertarget]')) {
    const name = `--${button.id}`;
    button.style.anchorName = name;
    document.getElementById(button.getAttribute('popovertarget')).style.positionAnchor = name;
  }
}

function option(label, checked, onPick, detail) {
  const button = document.createElement('button');
  button.type = 'button';
  button.role = 'menuitemradio';
  button.setAttribute('aria-checked', String(checked));
  const strong = document.createElement('strong');
  strong.textContent = label;
  button.append(strong);
  if (detail) {
    const small = document.createElement('small');
    small.textContent = detail;
    button.append(small);
  }
  button.addEventListener('click', () => {
    onPick();
    save();
    button.closest('[popover]').hidePopover();
  });
  return button;
}

function render() {
  document.getElementById('project-label').textContent =
    projects.find((p) => p.id === composer.project)?.name || 'Project';
  document.getElementById('confirm-label').textContent =
    composer.confirm === 'ask' ? 'Ask first' : 'Skip confirmation';
  document.getElementById('model-label').textContent = composer.model ? modelName(composer.model) : 'Default model';
  document.getElementById('effort-label').textContent = effortName(composer.effort);

  const projectMenu = document.getElementById('project-menu');
  projectMenu.replaceChildren(option('No project', !composer.project, () => { composer.project = null; }));
  for (const project of projects) {
    projectMenu.append(option(project.name, composer.project === project.id, () => { composer.project = project.id; },
      'Opens in Aside to send'));
  }
  const manage = document.createElement('button');
  manage.type = 'button';
  manage.className = 'menu-link';
  manage.textContent = projects.length ? 'Manage projects' : 'Create a project';
  manage.addEventListener('click', (event) => openPage('/projects', event));
  projectMenu.append(manage);

  for (const button of document.querySelectorAll('#confirm-menu button')) {
    button.setAttribute('aria-checked', String(button.dataset.confirm === composer.confirm));
  }

  const modelOptions = document.getElementById('model-options');
  modelOptions.replaceChildren(option('Default', !composer.model, () => { composer.model = null; }, 'From your Aside settings'));
  for (const { model } of models) {
    modelOptions.append(option(modelName(model), composer.model === model, () => { composer.model = model; }));
  }
  const effortOptions = document.getElementById('effort-options');
  effortOptions.replaceChildren(option('Default', !composer.effort, () => { composer.effort = null; }));
  for (const [value, label] of EFFORTS) {
    effortOptions.append(option(label, composer.effort === value, () => { composer.effort = value; }));
  }
}

function save() {
  chrome.storage.local.set({ composer });
  render();
}

for (const button of document.querySelectorAll('#confirm-menu button')) {
  button.addEventListener('click', () => {
    composer.confirm = button.dataset.confirm;
    save();
    button.closest('[popover]').hidePopover();
  });
}

// Attach: the CLI can't take files, so hand the text to Aside's own box.
document.getElementById('attach').addEventListener('click', () => {
  openInAside(`${ASIDE}newtab.html?mode=ask&q=${encodeURIComponent(query.value.trim())}`);
});

// Whether Ask can send by itself, or has to open in Aside. Used by newtab.js.
function askTarget(text) {
  if (composer.project) return { open: `${ASIDE}main.html#/u/${account}/tasks/new?projectId=${encodeURIComponent(composer.project)}` };
  if (composer.confirm === 'ask') return { open: `${ASIDE}newtab.html?mode=ask&q=${encodeURIComponent(text)}` };
  return { model: composer.model, effort: composer.effort };
}

// Dictation, where the browser has speech recognition.
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (Recognition) {
  const mic = document.getElementById('mic');
  mic.hidden = false;
  let listening = null;
  mic.addEventListener('click', () => {
    if (listening) return listening.stop();
    listening = new Recognition();
    listening.interimResults = false;
    const before = query.value;
    listening.addEventListener('result', (event) => {
      const said = Array.from(event.results, (r) => r[0].transcript).join(' ');
      query.value = before ? `${before} ${said}` : said;
    });
    listening.addEventListener('end', () => {
      listening = null;
      mic.setAttribute('aria-pressed', 'false');
      query.focus();
    });
    mic.setAttribute('aria-pressed', 'true');
    listening.start();
  });
}

// Shown in Ask mode only, like Aside.
tools.hidden = form.dataset.mode !== 'ask';
new MutationObserver(() => { tools.hidden = form.dataset.mode !== 'ask'; })
  .observe(form, { attributes: true, attributeFilter: ['data-mode'] });

chrome.storage.local.get('composer').then((stored) => {
  Object.assign(composer, stored.composer);
  anchorMenus();
  render();
});
chrome.runtime.sendNativeMessage(HOST, { limit: 1 }, (reply) => {
  if (chrome.runtime.lastError || !reply || reply.error) return;
  models = reply.models || [];
  projects = reply.projects || [];
  if (composer.project && !projects.some((p) => p.id === composer.project)) composer.project = null;
  render();
});
