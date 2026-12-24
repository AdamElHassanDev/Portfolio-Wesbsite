// Reads a colour out of tokens.css for the few places that cannot use CSS: the bar of the browser and the manifest.

/** `css` is the text of tokens.css. The light theme comes first in it, the dark one stands behind data-theme='dark'. */
export function colour(css: string, name: string, theme: 'light' | 'dark') {
  const block = theme === 'light' ? css : (css.split(/\[data-theme=['"]dark['"]\]\s*\{/)[1] ?? '');
  const value = new RegExp(`--${name}:\\s*(#[0-9a-f]+)\\s*;`, 'i').exec(block)?.[1];
  if (!value) throw new Error(`tokens.css has no colour --${name} for the ${theme} theme`);
  return value;
}
