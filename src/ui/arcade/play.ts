import type { Scene } from "./scenes";

const strips = import.meta.glob<string>("./strips/*.png", { eager: true, query: "?url", import: "default" });
const frameMs = 1000 / 15;

// Only paint when the browser is presenting a frame. A busy tab can skip
// frames without accumulating a backlog of draws or slowing down the UI.
export function play(canvas: HTMLCanvasElement, scene: Scene) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (document.hidden || reduced.matches) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let image: HTMLImageElement | undefined = new Image();
  let request = 0;
  const requestedAt = performance.now();
  function stop() {
    if (!image) return;
    window.cancelAnimationFrame(request);
    image = undefined;
    canvas.hidden = true;
    document.removeEventListener("visibilitychange", stop);
    reduced.removeEventListener("change", stop);
  }
  document.addEventListener("visibilitychange", stop);
  reduced.addEventListener("change", stop);
  image.src = strips[`./strips/${scene}.png`];
  // Decode before starting the clock so the first frame doesn't stall a draw.
  void image.decode().then(() => {
    if (!image) return;
    const { width, height } = canvas;
    const count = image.naturalHeight / height;
    const duration = count * frameMs;
    // Drop a stale response if loading took longer than the clip itself.
    if (performance.now() - requestedAt >= duration) return stop();
    let start: number | undefined;
    let painted = -1;
    const draw = (now: number) => {
      if (!image) return;
      start ??= now;
      const frame = Math.floor((now - start + 0.5) / frameMs);
      if (frame >= count) return stop();
      if (frame !== painted) {
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(image, 0, frame * height, width, height, 0, 0, width, height);
        if (painted === -1) {
          canvas.dataset.scene = scene;
          canvas.hidden = false;
        }
        painted = frame;
      }
      request = window.requestAnimationFrame(draw);
    };
    request = window.requestAnimationFrame(draw);
  }, stop);
  return stop;
}
