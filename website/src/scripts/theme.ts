// The choice between the theme of the device, light and dark. public/boot.js repeats it before the first paint.
const root = document.documentElement;
const menu = document.querySelector<HTMLDetailsElement>('[data-themes]');
const buttons = [...(menu?.querySelectorAll<HTMLButtonElement>('[data-choice]') ?? [])];

function show() {
  const chosen = root.dataset.theme ?? 'system';
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.choice === chosen));
}

function choose(theme: string) {
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    if (theme === 'system') localStorage.removeItem('theme');
    else localStorage.setItem('theme', theme);
  } catch {
    // Without storage the choice lasts until the next page.
  }
  // The bar of the browser continues the bar of the page.
  const band = getComputedStyle(root).getPropertyValue('--band');
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute('content', band);
  show();
}

function close(focus = false) {
  if (!menu?.open) return;
  menu.open = false;
  if (focus) menu.querySelector('summary')?.focus();
}

for (const button of buttons)
  button.addEventListener('click', () => {
    choose(button.dataset.choice ?? 'system');
    close(true);
  });
document.addEventListener('click', (event) => {
  if (!menu?.contains(event.target as Node)) close();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close(true);
});
show();
