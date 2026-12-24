// What GitHub says about this project. The project is public, so nobody has to log in to ask.
export const PROJECT = 'AdamElHassanDev/Portfolio-Wesbsite';

interface Run {
  /** Empty until the build is over. */
  conclusion: string | null;
  details_url: string;
}

/** How the newest build of the site went. Cloudflare reports each one to GitHub, a moment after it was pushed. */
export async function newestBuild(): Promise<Run | undefined> {
  const address = `https://api.github.com/repos/${PROJECT}/commits/main/check-runs?check_name=Cloudflare%20Pages`;
  const answer = await fetch(address, { signal: AbortSignal.timeout(20_000) });
  if (!answer.ok) throw new Error(`${answer.status} ${address}`);
  return ((await answer.json()) as { check_runs: Run[] }).check_runs[0];
}
