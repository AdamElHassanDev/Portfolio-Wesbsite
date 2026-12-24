// Opens the installed Chrome with the graphics card switched on, for tools that draw or calculate the scene.
import { chromium, type Page } from '@playwright/test';

const FLAGS = [
  '--ignore-gpu-blocklist',
  '--use-angle=vulkan',
  '--enable-features=Vulkan',
  '--disable-gpu-watchdog',
  '--hide-scrollbars',
];

export async function openPage(
  url: string,
  size: { width: number; height: number },
  scale = 1,
): Promise<{ page: Page; close: () => Promise<void> }> {
  const browser = await chromium.launch({ channel: 'chrome', args: FLAGS });
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: scale });
  page.on('console', (message) => console.log(message.text()));
  page.on('pageerror', (error) => console.error(error.stack ?? error.message));
  await page.goto(url);
  return { page, close: () => browser.close() };
}
