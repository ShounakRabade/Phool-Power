"use client";
// Petals and sounds. Everything is made on the phone itself: no files to load, nothing to wait for,
// and none of it can slow down or stop a sale. The choices are kept on this phone.

export type Moment = "tap" | "saved" | "sold" | "open" | "close" | "break" | "no";
export type FeelSettings = { sound: boolean; petals: boolean };
const KEY = "pp-feel", all: FeelSettings = { sound: true, petals: true };
export function feelSettings(): FeelSettings { try { return { ...all, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return all; } }
export function setFeel(change: Partial<FeelSettings>) { try { localStorage.setItem(KEY, JSON.stringify({ ...feelSettings(), ...change })); } catch { /* it just is not remembered */ } window.dispatchEvent(new Event("pp-feel")); }

// ---------------------------------------------------------------- sound
let ctx: AudioContext | null = null, out: GainNode | null = null;
function audio() {
  if (!ctx) { const Make = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!Make) return null; ctx = new Make(); out = ctx.createGain(); out.gain.value = 0.55; out.connect(ctx.destination); }
  if (ctx.state !== "running") void ctx.resume().catch(() => {});
  return ctx;
}
function note(a: AudioContext, hz: number, at: number, long: number, loud: number, type: OscillatorType = "sine", to = hz) {
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(hz, t); if (to !== hz) o.frequency.exponentialRampToValueAtTime(to, t + long);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
  o.connect(g).connect(out!); o.start(t); o.stop(t + long + 0.02);
}
/** The rattle of a rolling shutter: soft noise, chopped by its slats. */
function roll(a: AudioContext, up: boolean) {
  const long = 0.75, b = a.createBuffer(1, a.sampleRate * long, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) { const t = i / a.sampleRate, slat = Math.pow(1 - ((t * (up ? 20 + t * 14 : 30 - t * 14)) % 1), 5); d[i] = (Math.random() * 2 - 1) * slat * (1 - t / long) ** 0.6; }
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = b; f.type = "bandpass"; f.frequency.setValueAtTime(up ? 700 : 1500, a.currentTime); f.frequency.linearRampToValueAtTime(up ? 1500 : 600, a.currentTime + long); f.Q.value = 0.8; g.gain.value = 0.32;
  s.connect(f).connect(g).connect(out!); s.start();
}
let step = 0;
function sound(m: Moment) {
  const a = audio();
  if (!a) return;
  if (m === "tap") { const hz = [587, 659, 784, 659][step++ % 4]; note(a, hz, 0, 0.07, 0.1, "triangle", hz * 0.8); }
  else if (m === "saved") { note(a, 784, 0, 0.22, 0.12); note(a, 1175, 0.08, 0.4, 0.12); }
  else if (m === "sold") [784, 988, 1175, 1568].forEach((hz, i) => note(a, hz, i * 0.065, 0.42, 0.11));
  else if (m === "break") { note(a, 2093, 0, 0.35, 0.07); note(a, 3136, 0.012, 0.28, 0.04); note(a, 1976, 0.16, 0.4, 0.05); }
  else if (m === "no") note(a, 196, 0, 0.16, 0.16, "triangle", 150);
  else { roll(a, m === "open"); (m === "open" ? [523, 659, 784, 1047] : [784, 659, 523]).forEach((hz, i) => note(a, hz, 0.55 + i * 0.1, 0.7, 0.09)); }
}

// ---------------------------------------------------------------- petals
const colours = ["#c2175c", "#e0447f", "#f38bb0", "#f9c3d6", "#f2a516", "#ffcf5c"];
let layer: HTMLElement | null = null, flying = 0;
const any = (a: number, b: number) => a + Math.random() * (b - a);
function petal(x: number, y: number, frames: Keyframe[], ms: number, delay = 0, size = any(9, 15)) {
  if (flying > 70) return;
  if (!layer?.isConnected) { layer = document.createElement("div"); layer.setAttribute("aria-hidden", "true"); layer.className = "petals"; document.body.append(layer); }
  const p = document.createElement("i");
  p.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size * 0.82}px;background:${colours[Math.floor(Math.random() * colours.length)]}`;
  layer.append(p); flying++;
  const run = p.animate(frames, { duration: ms, delay, easing: "cubic-bezier(.2,.7,.4,1)", fill: "both" });
  run.onfinish = run.oncancel = () => { p.remove(); flying--; };
}
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A few petals jump out from under the finger. */
export function burst(x: number, y: number, n = 5) {
  if (calm() || !feelSettings().petals) return;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + any(-1.5, 1.5), far = any(28, 62), dx = Math.cos(a) * far, dy = Math.sin(a) * far, turn = any(-220, 220);
    petal(x, y, [{ transform: "scale(.3)", opacity: 1 }, { transform: `translate(${dx}px,${dy}px) rotate(${turn}deg) scale(1)`, opacity: 1, offset: 0.45 }, { transform: `translate(${dx * 1.35}px,${dy + any(45, 85)}px) rotate(${turn * 1.7}deg) scale(.8)`, opacity: 0 }], any(620, 900));
  }
}
/** A breeze carries petals across the whole screen. For the moments that matter: opening, a sale, going home. */
export function breeze(n = 24) {
  if (calm() || !feelSettings().petals) return;
  const w = innerWidth, h = innerHeight;
  for (let i = 0; i < n; i++) {
    const y = any(h * 0.05, h * 0.75), up = any(-50, 30), end = any(h * 0.1, h * 0.35), turn = any(240, 620);
    petal(any(-60, -10), y, [{ transform: "none", opacity: 0 }, { opacity: 1, offset: 0.12 }, { transform: `translate(${w * 0.35}px,${up}px) rotate(${turn * 0.4}deg)`, offset: 0.4 }, { transform: `translate(${w * 0.7}px,${end * 0.4}px) rotate(${turn * 0.7}deg) rotateY(160deg)`, opacity: 1, offset: 0.72 }, { transform: `translate(${w + 90}px,${end}px) rotate(${turn}deg)`, opacity: 0 }], any(1500, 2600), i * 28, any(11, 20));
  }
}

export function feel(m: Moment, at?: { x: number; y: number }) {
  try {
    if (feelSettings().sound) sound(m);
    if (m === "open" || m === "close") breeze(m === "open" ? 30 : 18);
    else if (m === "sold") breeze(14);
    else if (at && m !== "no") burst(at.x, at.y, m === "tap" ? 5 : 9);
  } catch { /* decoration must never get in the way */ }
}
