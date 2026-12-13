// ROLE: synthesized sound — sword clinks, bow twangs, the tide's wash
// and the Drowned Bell's toll, all from WebAudio oscillators. No files,
// no network; M mutes.

let ctx = null;
let muted = false;
export const toggleMute = () => (muted = !muted);

function tone(freq, dur, type = 'sine', gain = .12, slideTo = null) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  } catch (e) { /* sound is decoration; never break the game */ }
}

export const sfx = {
  move: () => tone(320, .09, 'triangle', .06, 420),
  select: () => tone(660, .07, 'triangle', .07),
  sword: () => { tone(1400, .12, 'square', .05, 700); tone(220, .15, 'triangle', .1, 140); },
  bow: () => tone(900, .14, 'sawtooth', .05, 300),
  magic: () => tone(520, .3, 'sine', .1, 1040),
  heal: () => { tone(660, .2, 'sine', .08); setTimeout(() => tone(880, .25, 'sine', .08), 110); },
  hurt: () => tone(180, .18, 'square', .08, 90),
  tide: () => tone(140, .7, 'sine', .1, 70),
  bell: () => { tone(98, 1.4, 'sine', .18); tone(147, 1.1, 'sine', .1); tone(196, .8, 'sine', .06); },
  victory: () => [523, 659, 784, 1046].forEach((f, i) =>
    setTimeout(() => tone(f, .35, 'triangle', .1), i * 140)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) =>
    setTimeout(() => tone(f, .4, 'triangle', .1), i * 180)),
};
