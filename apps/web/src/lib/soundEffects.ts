/**
 * Elegant & Premium Procedural Sound Effects Engine for Voice Channels.
 * Uses Web Audio API sine/triangle oscillators with exponential gain curves
 * for instant, zero-latency, warm, low-distortion acoustic feedback.
 */

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * 1. VC Connect Sound: Warm ascending harmonic chime (C5 -> E5 -> G5)
 */
export function playVcConnectSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const gainNode = ctx.createGain();
    gainNode.connect(ctx.destination);

    // Master volume envelope
    gainNode.gain.setValueAtTime(0.001, now);
    gainNode.gain.exponentialRampToValueAtTime(0.12, now + 0.04);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    // Chime Note 1: 523.25 Hz (C5)
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, now);
    osc1.frequency.exponentialRampToValueAtTime(659.25, now + 0.08); // E5
    osc1.frequency.exponentialRampToValueAtTime(783.99, now + 0.18); // G5
    osc1.connect(gainNode);
    osc1.start(now);
    osc1.stop(now + 0.38);

    // Subtle sub-harmonic warmth
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(261.63, now); // C4
    osc2.frequency.exponentialRampToValueAtTime(392.0, now + 0.18); // G4
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.04, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    osc2.connect(subGain);
    subGain.connect(ctx.destination);
    osc2.start(now);
    osc2.stop(now + 0.35);
  } catch {
    // Ignore audio playback failure if user has not interacted yet
  }
}

/**
 * 2. VC Disconnect Sound: Gentle descending acoustic drop (G4 -> D4 -> C4)
 */
export function playVcDisconnectSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const gainNode = ctx.createGain();
    gainNode.connect(ctx.destination);

    gainNode.gain.setValueAtTime(0.001, now);
    gainNode.gain.exponentialRampToValueAtTime(0.1, now + 0.03);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(392.0, now); // G4
    osc.frequency.exponentialRampToValueAtTime(293.66, now + 0.09); // D4
    osc.frequency.exponentialRampToValueAtTime(261.63, now + 0.22); // C4
    osc.connect(gainNode);
    osc.start(now);
    osc.stop(now + 0.28);
  } catch {
    // Ignore
  }
}

/**
 * 3. Mic Unmute Sound: Bright, crisp affirmative tone (A5 -> C6)
 */
export function playMicUnmuteSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.connect(ctx.destination);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880.0, now); // A5
    osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.06); // C6
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.14);
  } catch {
    // Ignore
  }
}

/**
 * 4. Mic Mute Sound: Subtle, dampened privacy click (E5 -> B4)
 */
export function playMicMuteSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.connect(ctx.destination);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(659.25, now); // E5
    osc.frequency.exponentialRampToValueAtTime(493.88, now + 0.05); // B4
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.12);
  } catch {
    // Ignore
  }
}
