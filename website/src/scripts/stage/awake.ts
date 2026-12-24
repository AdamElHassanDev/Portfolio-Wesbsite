// Keeps the screen of a phone on while the day plays. Nobody touches it then, and many phones go dark after 30 seconds.
export class Awake {
  private lock: WakeLockSentinel | null = null;
  private isWanted = false;
  private isAsking = false;

  constructor(signal: AbortSignal) {
    // Some browsers allow it only after a touch.
    window.addEventListener('pointerup', () => this.isWanted && void this.ask(), { passive: true, signal });
    signal.addEventListener('abort', () => this.want(false));
  }

  /** May be called with every picture. */
  want(isWanted: boolean) {
    if (isWanted === this.isWanted) return;
    this.isWanted = isWanted;
    if (isWanted) void this.ask();
    else void this.lock?.release();
  }

  private async ask() {
    // A second request would bring a second lock, and then nobody could give the first one back.
    if (this.isAsking || this.lock?.released === false) return;
    this.isAsking = true;
    try {
      this.lock = await navigator.wakeLock.request('screen');
      if (!this.isWanted) void this.lock.release();
    } catch {
      // An old browser, or a low battery. Then the screen goes dark as always.
    } finally {
      this.isAsking = false;
    }
  }
}
