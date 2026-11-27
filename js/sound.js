import { isSoundEnabled } from "./board-appearance.js";

let audioCtx = null;

function ensureCtx() {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(ctx, freqStart, freqEnd, duration, type, volume, delay = 0) {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + duration);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playSound(kind = "move") {
  if (!isSoundEnabled()) return;

  try {
    const ctx = ensureCtx();
    if (!ctx) return;

    switch (kind) {
      case "capture":
        tone(ctx, 310, 72, 0.11, "square", 0.16);
        tone(ctx, 540, 125, 0.075, "triangle", 0.22, 0.018);
        break;
      case "check":
        tone(ctx, 580, 290, 0.12, "triangle", 0.24);
        tone(ctx, 880, 620, 0.14, "sine", 0.18, 0.05);
        break;
      case "good":
        tone(ctx, 660, 680, 0.11, "sine", 0.22);
        tone(ctx, 990, 1010, 0.17, "sine", 0.2, 0.085);
        break;
      case "bad":
        tone(ctx, 185, 112, 0.2, "sawtooth", 0.11);
        break;
      case "win":
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          tone(ctx, freq, freq, 0.22, "sine", 0.2, idx * 0.085);
        });
        break;
      case "delete":
        tone(ctx, 270, 135, 0.095, "triangle", 0.22);
        break;
      case "move":
      default:
        tone(ctx, 430, 92, 0.085, "triangle", 0.32);
        break;
    }
  } catch {
    // Ignore Web Audio autoplay/policy errors gracefully.
  }
}
