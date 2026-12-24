// How long the graphics card works on a picture, by its own clock. The clock of the page says less: there a picture also
// waits for everything else the device is doing. Not every browser shows the clock of the card.

export class Stopwatch {
  /** Milliseconds for what was measured last. Infinity as long as nobody knows. */
  taken = Infinity;
  private readonly gl: WebGL2RenderingContext;
  private readonly clock: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private query: WebGLQuery | null = null;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.clock = gl.getExtension('EXT_disjoint_timer_query_webgl2') as typeof this.clock;
  }

  /** Measures what `draw` asks for, unless the answer of the time before is still on its way. */
  measure(draw: () => void) {
    this.look();
    const { gl, clock } = this;
    if (!clock || this.query) return draw();
    this.query = gl.createQuery();
    gl.beginQuery(clock.TIME_ELAPSED_EXT, this.query);
    draw();
    gl.endQuery(clock.TIME_ELAPSED_EXT);
  }

  /** Takes the answer if it has come. */
  look() {
    const { gl, clock, query } = this;
    if (!clock || !query || !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
    // The card may have changed its speed on the way. Then the number means nothing.
    if (!gl.getParameter(clock.GPU_DISJOINT_EXT))
      this.taken = (gl.getQueryParameter(query, gl.QUERY_RESULT) as number) / 1e6;
    gl.deleteQuery(query);
    this.query = null;
  }
}
