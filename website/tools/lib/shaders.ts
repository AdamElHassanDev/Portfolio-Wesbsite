// The programs for the graphics card are texts inside the scripts, so their comments and indents would travel to every visitor.
import type { AstroIntegration } from 'astro';

/** A script full of such texts without both. A comment looks the same in the two languages, and ends where a text ends. */
export const packShaders = (code: string) => code.replace(/[ \t]*\/\/[^\n`]*/g, '').replace(/\n\s+/g, '\n');

const pack = {
  name: 'pack-shaders',
  enforce: 'pre' as const,
  transform: (code: string, id: string) => (/\/render\/shaders\/\w+\.ts$/.test(id) ? packShaders(code) : undefined),
};

export const smallShaders = (): AstroIntegration => ({
  name: 'small-shaders',
  hooks: {
    'astro:config:setup': ({ command, updateConfig }) => {
      if (command === 'build') updateConfig({ vite: { plugins: [pack] } });
    },
  },
});
