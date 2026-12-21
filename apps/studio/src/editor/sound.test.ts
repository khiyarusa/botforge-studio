import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  delete (window as unknown as { AudioContext?: unknown }).AudioContext;
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("gentle block sounds", () => {
  it("is silent and creates no audio context when disabled (default)", async () => {
    const { playGentleSound } = await import("./sound");
    const ctor = vi.fn();
    (window as unknown as { AudioContext: unknown }).AudioContext = ctor;
    expect(playGentleSound("connect", false)).toBe(false);
    expect(ctor).not.toHaveBeenCalled();
  });

  it("returns false when the browser blocks audio", async () => {
    const { playGentleSound } = await import("./sound");
    (window as unknown as { AudioContext: unknown }).AudioContext = class {
      constructor() {
        throw new Error("audio blocked");
      }
    };
    expect(playGentleSound("drop", true)).toBe(false);
  });

  it("plays short soft tones when enabled", async () => {
    const { playGentleSound } = await import("./sound");
    const oscillatorStart = vi.fn();
    const oscillatorStop = vi.fn();
    const createOscillator = vi.fn(() => ({
      type: "sine",
      frequency: { setValueAtTime: vi.fn() },
      connect: vi.fn(),
      start: oscillatorStart,
      stop: oscillatorStop,
    }));
    const createGain = vi.fn(() => ({
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    }));
    (window as unknown as { AudioContext: unknown }).AudioContext = class {
      currentTime = 1;
      destination = {};
      createOscillator = createOscillator;
      createGain = createGain;
    };
    expect(playGentleSound("celebrate", true)).toBe(true);
    expect(createOscillator).toHaveBeenCalledTimes(2);
    expect(oscillatorStop).toHaveBeenCalledTimes(2);
  });
});
