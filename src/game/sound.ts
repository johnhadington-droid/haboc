let audioCtx: AudioContext | null = null;
let muted = false;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined' || muted) return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.05, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  } catch {
    // Audio playback blocked or unavailable
  }
}

export function isSoundMuted(): boolean {
  return muted;
}

export function setSoundMuted(next: boolean): void {
  muted = next;
}

export function toggleSoundMuted(): boolean {
  muted = !muted;
  if (!muted) playClick();
  return muted;
}

export function playClick(): void {
  playTone(620, 0.06, 'triangle', 0.04);
}

export function playEquip(): void {
  playTone(520, 0.07, 'sine', 0.045, 0);
  playTone(760, 0.09, 'sine', 0.04, 0.05);
}

export function playCoin(): void {
  playTone(987, 0.08, 'sine', 0.045, 0);
  playTone(1318, 0.14, 'sine', 0.05, 0.07);
}

export function playChat(): void {
  playTone(480, 0.055, 'sine', 0.03);
}

export function playEmote(): void {
  playTone(587, 0.08, 'triangle', 0.04, 0);
  playTone(784, 0.1, 'triangle', 0.04, 0.06);
  playTone(1046, 0.13, 'triangle', 0.035, 0.12);
}
