// Sound, all synthesized with WebAudio — no audio files, no network. The context is
// created on the first user gesture, so browsers' autoplay rules are respected; every
// call before that is a safe no-op.

export function createAudio() {
  let ctx = null;
  let master = null;
  let thrustNodes = null;
  let lowFuelBeepAt = 0;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  /** A short tone: frequency, duration, waveform, volume, optional glide to a second frequency. */
  function blip(freq, dur, type, vol, glideTo) {
    if (!ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, glideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  return {
    /** Call from any gesture handler; safe to call any time. */
    unlock() {
      ensure();
    },
    /** Continuous engine hum while thrusting; call every frame with thrusting true/false. */
    thrust(on) {
      if (!on) {
        if (thrustNodes) {
          try { thrustNodes.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08); } catch { /* already gone */ }
          const nodes = thrustNodes;
          thrustNodes = null;
          setTimeout(() => { try { nodes.osc.stop(); } catch { /* already stopped */ } }, 400);
        }
        return;
      }
      if (!ensure()) return;
      if (thrustNodes) return;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 52;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const gain = ctx.createGain();
      gain.gain.setTargetAtTime(0.10, ctx.currentTime, 0.1);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start();
      thrustNodes = { osc, gain };
    },
    scanPing() {
      blip(880, 0.18, 'sine', 0.22, 1320);
    },
    /** Discovery chime: a rising arpeggio. */
    discovery() {
      if (!ensure()) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        setTimeout(() => blip(freq, 0.35, 'triangle', 0.22), i * 90);
      });
    },
    collision() {
      blip(140, 0.25, 'sine', 0.4, 45);
    },
    /** Low-fuel alarm beep, at most once every 0.8 s. */
    lowFuel(nowMs) {
      if (nowMs - lowFuelBeepAt < 800) return;
      lowFuelBeepAt = nowMs;
      blip(660, 0.12, 'square', 0.08);
    },
    complete() {
      if (!ensure()) return;
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        setTimeout(() => blip(freq, 0.5, 'triangle', 0.2), i * 120);
      });
    },
  };
}
