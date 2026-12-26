// Vitality & Co.

// Paste your real links between the quotes. Each one updates every page.
// Web address: "https://..."   Email: "mailto:name@example.com"
const LINKS = {
  join:    "",  // Join Vitality (onboarding form)
  speak:   "",  // Apply to Speak (form or email)
  cohort:  "",  // View Cohort Details
  book:    "",  // Read Free Book
  reading: "",  // Browse Reading List
  concern: ""   // Report a Concern (private form or email)
};

const toast = document.createElement('div');
toast.className = 'toast';
toast.setAttribute('role', 'status');
document.body.appendChild(toast);
let timer;

function fillLinks() {
  document.querySelectorAll('[data-link]').forEach(a => {
    const url = LINKS[a.dataset.link];
    if (!url) return;
    a.href = url;
    if (url.startsWith('http')) { a.target = '_blank'; a.rel = 'noopener'; }
  });
}
fillLinks();

// Buttons with no link yet, and the resource filters
document.addEventListener('click', e => {
  const link = e.target.closest('[data-link]');
  if (link && !LINKS[link.dataset.link]) {
    e.preventDefault();
    toast.textContent = 'This link is coming soon.';
    toast.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('show'), 2500);
    return;
  }
  const button = e.target.closest('[data-filter]');
  if (!button) return;
  const key = button.dataset.filter;
  let shown = 0;
  document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', b === button));
  document.querySelectorAll('[data-cat]').forEach(card => {
    card.hidden = key !== 'all' && !card.dataset.cat.split(' ').includes(key);
    if (!card.hidden) shown++;
  });
  document.querySelector('.empty').hidden = shown > 0;
});

// Pill navigation: arrow opens, ✕ / Esc / click outside closes
const pill = document.querySelector('.pill');
const toggle = pill.querySelector('.pill-toggle');
function setMenu(open) {
  pill.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', open);
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}
toggle.addEventListener('click', () => setMenu(!pill.classList.contains('open')));
document.addEventListener('click', e => { if (!pill.contains(e.target)) setMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && pill.classList.contains('open')) { setMenu(false); toggle.focus(); }
});
addEventListener('pageshow', () => setMenu(false));

// All pages live in index.html. The address (#about, #resources ...) picks which one shows,
// so the flames and menu never reload. Back, Forward and shared links still work.
const views = [...document.querySelectorAll('[data-view]')];
const viewFor = hash => views.find(v => v.dataset.view === hash.slice(1)) || views[0];
let timerView;

function show(view) {
  views.forEach(v => { v.hidden = v !== view; });
  const home = view === views[0];
  document.querySelector('[data-sheet="home"]').media = home ? 'all' : 'not all';
  document.querySelector('[data-sheet="page"]').media = home ? 'not all' : 'all';
  const tmp = document.createElement('textarea');
  tmp.innerHTML = view.dataset.title;
  document.title = tmp.value;
  document.querySelectorAll('.pill-menu a').forEach(a =>
    a.hash === '#' + view.dataset.view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  scrollTo(0, 0);
  dispatchEvent(new Event('view:change'));
}

history.scrollRestoration = 'manual';
show(viewFor(location.hash));
addEventListener('hashchange', () => {
  const view = viewFor(location.hash);
  clearTimeout(timerView);
  setMenu(false);
  document.documentElement.classList.add('swapped');
  document.body.classList.add('leaving');
  timerView = setTimeout(() => {
    show(view);
    view.tabIndex = -1;
    view.focus({ preventScroll: true });
    view.getBoundingClientRect();                    // lets the fade-in run
    document.body.classList.remove('leaving');
  }, 180);
});
