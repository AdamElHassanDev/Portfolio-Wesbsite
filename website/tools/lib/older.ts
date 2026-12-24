// Phones are used for years after their last update: an iPhone 7 ends with Safari 15, an iPhone X with Safari 16.
// They show the still pages, and here the styles are written so that they understand them.
import type { AstroIntegration, AstroUserConfig } from 'astro';

type Css = NonNullable<NonNullable<AstroUserConfig['vite']>['css']>;
type Plugins = NonNullable<Exclude<NonNullable<Css['postcss']>, string>['plugins']>;
type Plugin = Exclude<Extract<Plugins[number], { postcssPlugin: string }>, (...all: never[]) => unknown>;
type Root = Parameters<NonNullable<Plugin['Once']>>[0];
type Rule = Parameters<Parameters<Root['walkRules']>[0]>[0];

/** Without this list the build only writes for the browsers of the last years. */
const OLDEST = ['chrome90', 'edge90', 'firefox90', 'safari15', 'ios15'];

const NEWER = [
  // The heights of a window whose bars slide away. "100vh" comes near to "100svh".
  { unit: /(?<=\d)[sld]vh\b/g, known: '(height: 1svh)', within: /^supports \(height/, older: 'vh' },
  // Parts of a container. There is nothing like it, so the line before stands: "font-size: 12vw; font-size: 14cqi".
  { unit: /(?<=\d)cq[whib]\b/g, known: '(inline-size: 1cqi)', within: /^(container |supports \(inline-size)/ },
];

/** Whether a rule stands in a part of the styles that other browsers never read. */
function isWithin(rule: Rule, part: RegExp) {
  for (let outer: Rule['parent'] | undefined = rule.parent; outer; outer = outer.parent as Rule['parent'])
    if ('params' in outer && part.test(`${outer.name} ${outer.params}`)) return true;
  return false;
}

/**
 * Moves values with newer units into a rule of their own, for the browsers that know them. Two lines in one rule would
 * not do: a browser takes every value with a variable in it, and finds out too late that it cannot use it.
 */
const newerUnits: Plugin = {
  postcssPlugin: 'newer-units',
  Once(root, { AtRule }) {
    for (const { unit, known, within, older } of NEWER)
      root.walkRules((rule) => {
        if (isWithin(rule, within)) return;
        const twin = rule.clone({ nodes: [] });
        rule.each((node) => {
          if (node.type !== 'decl' || !node.value.match(unit)) return;
          twin.append(node.clone());
          if (older) node.value = node.value.replace(unit, older);
          else node.remove();
        });
        if (twin.nodes.length) rule.after(new AtRule({ name: 'supports', params: known, nodes: [twin] }));
        if (!rule.nodes.length) rule.remove();
      });
  },
};

export const olderBrowsers = (): AstroIntegration => ({
  name: 'older-browsers',
  hooks: {
    'astro:config:setup': ({ updateConfig }) => {
      updateConfig({ vite: { build: { cssTarget: OLDEST }, css: { postcss: { plugins: [newerUnits] } } } });
    },
  },
});
