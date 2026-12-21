export type GentleSound = "connect" | "drop" | "celebrate";

type AudioContextLike = {
  currentTime: number;
  destination: unknown;
  createOscillator: () => {
    type: OscillatorType;
    frequency: { setValueAtTime: (value: number, time: number) => void };
    connect: (target: unknown) => void;
    start: (time: number) => void;
    stop: (time: number) => void;
  };
  createGain: () => {
    gain: {
      setValueAtTime: (value: number, time: number) => void;
      exponentialRampToValueAtTime: (value: number, time: number) => void;
    };
    connect: (target: unknown) => void;
  };
  close?: () => void;
};

let context: AudioContextLike | null = null;

/** Plays a very short gentle tone only when the user enabled sounds. Never throws. */
export function playGentleSound(kind: GentleSound, enabled: boolean): boolean {
  if (!enabled || typeof window === "undefined") {
    return false;
  }
  try {
    const Ctor =
      (
        window as unknown as {
          AudioContext?: new () => AudioContextLike;
          webkitAudioContext?: new () => AudioContextLike;
        }
      ).AudioContext ??
      (window as unknown as { webkitAudioContext?: new () => AudioContextLike }).webkitAudioContext;
    if (!Ctor) {
      return false;
    }
    context = context ?? new Ctor();
    const now = context.currentTime;
    const notes: Record<GentleSound, [number, number]> = {
      connect: [523.25, 659.25],
      drop: [392, 440],
      celebrate: [523.25, 783.99],
    };
    const [first, second] = notes[kind];
    for (const [index, frequency] of [first, second].entries()) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, now + index * 0.07);
      gain.gain.setValueAtTime(0.0001, now + index * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.045, now + index * 0.07 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.07 + 0.13);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now + index * 0.07);
      oscillator.stop(now + index * 0.07 + 0.14);
    }
    return true;
  } catch {
    return false;
  }
}
