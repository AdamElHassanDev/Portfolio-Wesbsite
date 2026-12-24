// The choice between the theme of the device, light and dark. boot.js repeats it before the first paint.
const root = document.documentElement;
const menu = document.querySelector<HTMLDetailsElement>('[data-themes]');
/** The bar of the browser continues the bar of the page. The page itself knows its colour for both themes. */
const bars = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((meta) => ({
  meta,
  own: meta.content,
}));
const buttons = [...(menu?.querySelectorAll<HTMLButtonElement>('[data-choice]') ?? [])];

function show() {
  const chosen = root.dataset.theme ?? 'system';
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.choice === chosen));
  const band = getComputedStyle(root).getPropertyValue('--band').trim();
  for (const { meta, own } of bars) meta.content = root.dataset.theme ? band : own;
}

function wear(theme: string) {
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
  show();
}

function choose(theme: string) {
  wear(theme);
  try {
    if (theme === 'system') localStorage.removeItem('theme');
    else localStorage.setItem('theme', theme);
  } catch {
    // Without storage the choice lasts until the next page.
  }
}

function close(focus = false) {
  if (!menu?.open) return;
  menu.open = false;
  if (focus) menu.querySelector('summary')?.focus({ preventScroll: true });
}

for (const button of buttons)
  button.addEventListener('click', () => {
    choose(button.dataset.choice ?? 'system');
    close(true);
  });
document.addEventListener('click', (event) => {
  if (!menu?.contains(event.target as Node)) close();
});
// Whoever walks on with the keyboard has not chosen anything. The open choice would hide a part of the page.
menu?.addEventListener('focusout', ({ relatedTarget }) => {
  if (relatedTarget && !menu.contains(relatedTarget as Node)) close();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close(true);
});
// "Back" shows a page as it was left, so it knows nothing of a choice on the page after it.
window.addEventListener('pageshow', ({ persisted }) => {
  if (!persisted) return;
  try {
    wear(localStorage.getItem('theme') ?? 'system');
  } catch {
    // Without storage every page has its own choice.
  }
});
show();
