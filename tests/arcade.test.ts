import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { create_empty_player } from "../src/logic/common";
import { arcadeEnabled, balanceScene, crownForTeam, recordScene, saveArcade, type Scene } from "../src/ui/arcade/scenes";
import { play } from "../src/ui/arcade/play";
import { memoryStorage } from "./state";
import { setStorage, store } from "../src/logic/state";

it("keeps the UI switch separate from saved match, roster and settings data", () => {
  const saved = { owcgb_lobby: "[]", owcgb_settings: "{}", owcgb_offrole_matches: "[]" };
  const storage = memoryStorage(saved);
  const original = store();
  setStorage(storage);
  try {
    expect(arcadeEnabled()).toBe(true);
    saveArcade(false);
    expect(arcadeEnabled()).toBe(false);
    expect(storage.dump()).toEqual({ ...saved, owcgb_arcade: "off" });
  } finally {
    saveArcade(true);
    setStorage(original);
  }
});

describe("arcade scene selection", () => {
  it("uses a 1% banana draw, with priority for a perfect match", () => {
    expect(balanceScene(false, 0.0099)).toBe("banana");
    expect(balanceScene(false, 0.01)).toBe("shot");
    expect(balanceScene(true, 0)).toBe("perfect");
    expect(recordScene(true, "crown-red", [], 0.99)).toBe("hug");
  });

  it("rotates weapon types, including on perfect balances", () => {
    const rolls = [0.1, 0.5, 0.9];
    const variants = rolls.map(r => balanceScene(false, r));
    const golden = rolls.map(r => balanceScene(true, r));
    expect(variants).toEqual(["shot", "beam", "rocket"]);
    expect(golden).toEqual(["perfect", "perfect-beam", "perfect-rocket"]);
    for (const [i, shot] of variants.entries()) {
      for (const roll of rolls) {
        expect(balanceScene(true, roll, shot)).not.toBe(golden[i]);
        expect(balanceScene(false, roll, golden[i])).not.toBe(shot);
      }
    }
  });

  it("shows all eight regular sketches before starting a new set", () => {
    const seen: Scene[] = [];
    for (let i=0; i<8; i++) seen.push(recordScene(false, undefined, seen, 0.5));
    expect(new Set(seen).size).toBe(8);
    expect(recordScene(false, undefined, seen, 0.5)).not.toBe(seen.at(-1));
    expect(recordScene(true, undefined, ["hug"], 0.5)).not.toBe("hug");
  });

  it("varies skits and awards the crown only to Anak's current team", () => {
    const blue = { tank: [{ ...create_empty_player(), display_name: "Anakin" }] };
    const red = { support: [{ ...create_empty_player(), display_name: " ANAK " }] };
    expect(crownForTeam(blue, {})).toBeUndefined();
    expect(crownForTeam(blue, red)).toBe("crown-red");
    expect(crownForTeam(red, blue)).toBe("crown-blue");
    const rolls = Array.from({ length: 60 }, (_, i) => i / 60);
    const normal = new Set(rolls.map(r => recordScene(false, undefined, [], r)));
    expect(normal).toEqual(new Set(["flowers", "gift", "battery", "bump", "miss", "hammer", "pop", "truce"]));
    for (const previous of normal) {
      expect(rolls.map(r => recordScene(false, "crown-red", [previous], r))).not.toContain(previous);
    }
    expect(recordScene(false, "crown-blue", [], 0.99)).toBe("crown-blue");
  });
});

describe("sprite playback", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function setup() {
    vi.useFakeTimers();
    const motion = Object.assign(new EventTarget(), { matches: false });
    const page = Object.assign(new EventTarget(), { hidden: false });
    const frames = new Map<number, FrameRequestCallback>();
    let serial = 0;
    function tick(time: number) {
      const current = [...frames.values()];
      frames.clear();
      current.forEach(fn => fn(time));
    }
    vi.stubGlobal("document", page);
    vi.stubGlobal("window", {
      requestAnimationFrame: (fn: FrameRequestCallback) => { frames.set(++serial, fn); return serial; },
      cancelAnimationFrame: (id: number) => frames.delete(id),
      matchMedia: () => motion,
    });
    const images: { naturalHeight: number; src: string }[] = [];
    const decode = vi.fn(() => Promise.resolve());
    vi.stubGlobal("Image", class {
      src = "";
      naturalHeight = 72 * 15;
      decode = decode;
      constructor() { images.push(this); }
    });
    const ctx = { clearRect: vi.fn(), drawImage: vi.fn() };
    const canvas = { width: 128, height: 72, hidden: true, dataset: {}, getContext: () => ctx } as unknown as HTMLCanvasElement;
    return { canvas, images, ctx, motion, page, decode, frames, tick };
  }

  it("only paints changed frames, skips missed frames and stops completely", async () => {
    const { images, canvas, ctx, tick, frames } = setup();
    play(canvas, "shot");
    expect(images).toHaveLength(1);
    expect(images[0].src).toBeTruthy();
    await Promise.resolve();
    expect(canvas.hidden).toBe(true);
    for (const ms of [0, 16, 33, 50, 66.67, 83, 600, 615]) tick(ms);
    expect(canvas.hidden).toBe(false);
    expect(ctx.drawImage.mock.calls.map(args => args[2])).toEqual([0, 72, 9 * 72]);
    tick(1000);
    expect(canvas.hidden).toBe(true);
    expect(frames.size).toBe(0);
  });

  it("ships 15 fps strips with time to see the action", () => {
    const { images, canvas } = setup();
    const files = import.meta.glob("../src/ui/arcade/strips/*.png");
    const shots = ["shot", "perfect", "beam", "rocket", "perfect-beam", "perfect-rocket", "banana"] as const;
    const skits = ["flowers", "gift", "battery", "bump", "miss", "hammer", "pop", "truce", "hug", "crown-blue", "crown-red"] as const;
    expect(Object.keys(files)).toHaveLength(shots.length + skits.length + 1);
    for (const scene of [...shots, ...skits, "undo"] as const) {
      play(canvas, scene)?.();
      expect(images.at(-1)?.src).toBeTruthy();
      const png = readFileSync(new URL(`../src/ui/arcade/strips/${scene}.png`, import.meta.url));
      expect(png.readUInt32BE(16)).toBe(canvas.width);
      const frameCount = png.readUInt32BE(20) / canvas.height;
      expect(Number.isInteger(frameCount)).toBe(true);
      const [min, max] = scene === "undo" ? [1,2] : shots.some(s => s === scene) ? [2.8,3.4] : [5,6];
      expect(frameCount / 15).toBeGreaterThanOrEqual(min);
      expect(frameCount / 15).toBeLessThanOrEqual(max);
    }
  });

  it("ignores failed, stale and superseded images without hiding the next scene", async () => {
    const { canvas, ctx, decode, tick, frames } = setup();
    decode.mockRejectedValueOnce(new Error("broken strip"));
    play(canvas, "shot");
    await Promise.resolve();
    play(canvas, "miss");
    vi.advanceTimersByTime(1100);
    await Promise.resolve();
    expect(canvas.hidden).toBe(true);
    expect(frames.size).toBe(0);
    const cancel = play(canvas, "undo");
    cancel?.();
    const stop = play(canvas, "banana");
    await Promise.resolve();
    cancel?.();
    tick(1200);
    expect(ctx.drawImage).toHaveBeenCalledTimes(1);
    expect(canvas.hidden).toBe(false);
    stop?.();
    expect(frames.size).toBe(0);
  });

  it("skips inactive or reduced-motion playback and cancels in-flight scenes", async () => {
    const { images, canvas, page, motion, frames, tick } = setup();
    page.hidden = true;
    play(canvas, "shot");
    page.hidden = false;
    motion.matches = true;
    play(canvas, "pop");
    expect(images).toHaveLength(0);
    motion.matches = false;
    for (const [target, event] of [[page, "visibilitychange"], [motion, "change"]] as const) {
      play(canvas, "hammer");
      await Promise.resolve();
      tick(0);
      expect(canvas.hidden).toBe(false);
      target.dispatchEvent(new Event(event));
      expect(frames.size).toBe(0);
      expect(canvas.hidden).toBe(true);
    }
  });
});
