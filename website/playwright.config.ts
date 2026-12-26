import { defineConfig } from '@playwright/test';

/** Lets Chrome draw the 3D scene without a window. */
const GRAPHICS = process.platform === 'linux' ? ['--use-angle=vulkan', '--enable-features=Vulkan'] : [];
/** Whether Chrome lets sounds begin without a press depends on its past. Here it always does: see sound.spec.ts. */
const SOUNDS = '--autoplay-policy=no-user-gesture-required';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: 4,
  // A busy computer needs its time. What a visitor waits for has limits of its own in slow.spec.ts.
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    channel: 'chrome',
    screenshot: 'only-on-failure',
    launchOptions: {
      args: ['--ignore-gpu-blocklist', '--disable-gpu-watchdog', SOUNDS, ...GRAPHICS],
      // Laptops have scrollbars that take room away. Playwright would hide them.
      ignoreDefaultArgs: ['--hide-scrollbars'],
    },
  },
  webServer: {
    command: `node tools/preview.ts --port 0 --folder ${process.env.SITE ?? 'dist'}`,
    // The number of the free port lands in process.env.SITE_PORT.
    wait: { stdout: /http:\/\/127\.0\.0\.1:(?<site_port>\d+)/ },
  },
});
