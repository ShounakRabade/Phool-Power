import type { CSSProperties, ReactNode } from "react";
import { tints, type Look, type Tint } from "@/lib/flora";

// Every flower is drawn once, in this sprite, using four custom properties for its colour:
//   --d deep   --b body   --l light   --g glint
// A bouquet of thirty stems is then thirty <use> elements, cheap enough for an old phone.

const point = (l: number, w: number, b = 4) => `M0 ${-b}C${w} ${-b - l * 0.18} ${w} ${-l * 0.72} 0 ${-l}C${-w} ${-l * 0.72} ${-w} ${-b - l * 0.18} 0 ${-b}Z`;
const round = (l: number, w: number, b = 4) => `M0 ${-b}C${w * 0.8} ${-b - 2} ${w * 1.12} ${-l * 0.62} ${w * 0.72} ${-l * 0.88}Q${w * 0.4} ${-l * 1.03} 0 ${-l}Q${-w * 0.4} ${-l * 1.03} ${-w * 0.72} ${-l * 0.88}C${-w * 1.12} ${-l * 0.62} ${-w * 0.8} ${-b - 2} 0 ${-b}Z`;
const frill = (l: number, w: number) => `M0 0L${-w} ${-l * 0.72}l${w * 0.24} ${-l * 0.1}l${w * 0.12} ${-l * 0.12}l${w * 0.3} ${l * 0.06}l${w * 0.16} ${-l * 0.13}l${w * 0.3} ${l * 0.1}l${w * 0.24} ${-l * 0.08}l${w * 0.18} ${l * 0.13}l${w * 0.26} ${l * 0.02}L${w} ${-l * 0.7}Z`;
const ring = (n: number, d: string, fill: string, turn = 0, extra: Partial<{ stroke: string; strokeWidth: number; opacity: number }> = {}) =>
  Array.from({ length: n }, (_, i) => <path key={`${turn}-${d.length}-${i}`} d={d} fill={fill} transform={`rotate(${turn + (i * 360) / n})`} {...extra} />);
const edge = { stroke: "var(--d)", strokeWidth: 0.7, strokeOpacity: 0.55 };
const golden = (n: number, r: number) => Array.from({ length: n }, (_, i) => { const a = i * 2.39996, q = r * Math.sqrt((i + 0.5) / n); return [q * Math.cos(a), q * Math.sin(a)] as const; });

const roseLayer = (n: number, l: number, w: number, turn: number, fill: string, lip: string) =>
  Array.from({ length: n }, (_, i) => (
    <g key={`${turn}${i}`} transform={`rotate(${turn + (i * 360) / n})`}>
      <path d={round(l, w, 0)} fill={fill} {...edge} />
      <path d={`M${-w * 0.74} ${-l * 0.86}Q${-w * 0.4} ${-l * 1.03} 0 ${-l}Q${w * 0.4} ${-l * 1.03} ${w * 0.74} ${-l * 0.86}Q${w * 0.35} ${-l * 0.9} 0 ${-l * 0.87}Q${-w * 0.35} ${-l * 0.9} ${-w * 0.74} ${-l * 0.86}Z`} fill={lip} />
    </g>
  ));

const drawings: Record<Look, ReactNode> = {
  rose: (
    <>
      {roseLayer(5, 47, 27, 0, "var(--b)", "var(--l)")}
      {roseLayer(5, 38, 23, 36, "var(--b)", "var(--g)")}
      {roseLayer(4, 28, 18, 10, "var(--b)", "var(--l)")}
      <circle r="17" fill="var(--d)" opacity="0.55" />
      <path d="M-15 3C-16 -9 -4 -17 6 -13C16 -9 17 5 8 11C0 16 -12 13 -15 3Z" fill="var(--b)" />
      <path d="M-15 3C-16 -9 -4 -17 6 -13C1 -12 -9 -8 -10 1C-10 7 -5 11 0 13C-8 13 -14 9 -15 3Z" fill="var(--l)" />
      <path d="M-7 3C-8 -4 -1 -9 5 -6C10 -3 10 5 4 7C-1 9 -6 8 -7 3Z" fill="var(--d)" />
      <path d="M-4 2C-4 -3 1 -5 4 -3C7 0 5 5 1 5C-2 5 -4 4 -4 2Z" fill="var(--b)" />
    </>
  ),
  lily: (
    <>
      {[60, 180, 300, 0, 120, 240].map((a, i) => (
        <g key={a} transform={`rotate(${a})`}>
          <path d={i < 3 ? point(47, 17, 0) : point(50, 21, 0)} fill={i < 3 ? "var(--b)" : "var(--l)"} {...edge} />
          <path d={point(43, 5, 2)} fill={i < 3 ? "var(--l)" : "var(--g)"} />
          {[[-4, -15], [4, -18], [-3, -23], [3.5, -26], [-5, -21]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1" fill="var(--d)" />)}
        </g>
      ))}
      <circle r="6" fill="#b9c77a" />
      {ring(6, "M0 0C2 -8 1 -14 0 -20", "none", 30, { stroke: "#dfe3a8", strokeWidth: 1.5 })}
      {Array.from({ length: 6 }, (_, i) => <ellipse key={i} cx="0" cy="-21" rx="1.9" ry="4.4" transform={`rotate(${30 + i * 60}) rotate(70 0 -21)`} fill="#8a3b12" />)}
    </>
  ),
  sunflower: (
    <>
      {ring(17, point(49, 9, 14), "var(--d)", 10)}
      {ring(17, point(48, 8.5, 14), "var(--b)", 0, edge)}
      {ring(17, point(43, 3, 18), "var(--l)", 0)}
      <circle r="21" fill="#3b2012" />
      <circle r="21" fill="none" stroke="#6a3b17" strokeWidth="3" strokeDasharray="2.2 2" />
      {golden(46, 17).map(([x, y], i) => <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={i < 14 ? 1.1 : 1.35} fill={i < 14 ? "#7c8a35" : "#8a5423"} />)}
    </>
  ),
  gerbera: (
    <>
      {ring(20, round(49, 6.6, 8), "var(--d)", 9)}
      {ring(20, round(48, 6.4, 8), "var(--b)", 0, edge)}
      {ring(20, "M0 -14L0 -40", "none", 0, { stroke: "var(--l)", strokeWidth: 1.4 })}
      {ring(16, round(27, 4.6, 6), "var(--l)", 6, edge)}
      <circle r="12" fill="#3a2418" />
      <circle r="12" fill="none" stroke="var(--g)" strokeWidth="2.4" strokeDasharray="1.3 1.9" />
      <circle r="6.5" fill="#a3a24a" />
    </>
  ),
  carnation: (
    <>
      {ring(8, frill(49, 21), "var(--d)", 0)}
      {ring(8, frill(45, 20), "var(--b)", 22, edge)}
      {ring(7, frill(35, 17), "var(--l)", 5, edge)}
      {ring(6, frill(26, 14), "var(--b)", 30, edge)}
      {ring(5, frill(17, 11), "var(--g)", 10, edge)}
      {ring(4, frill(9, 7), "var(--b)", 40, edge)}
    </>
  ),
  chrysanthemum: (
    <>
      {ring(22, round(49, 5.2, 10), "var(--d)", 0)}
      {ring(20, round(43, 5.4, 8), "var(--b)", 9, edge)}
      {ring(17, round(34, 5.2, 6), "var(--l)", 3, edge)}
      {ring(13, round(25, 4.8, 4), "var(--b)", 12, edge)}
      {ring(9, round(16, 4.2, 2), "var(--g)", 0, edge)}
      <circle r="5" fill="var(--d)" />
    </>
  ),
  marigold: (
    <>
      {ring(12, frill(49, 14), "var(--d)", 0)}
      {ring(12, frill(44, 14), "var(--b)", 15, edge)}
      {ring(10, frill(36, 13), "var(--l)", 4, edge)}
      {ring(9, frill(28, 11), "var(--b)", 20, edge)}
      {ring(7, frill(20, 9), "var(--l)", 8, edge)}
      {ring(5, frill(12, 7), "var(--d)", 0)}
    </>
  ),
  orchid: (
    <>
      {[0, 128, 232].map((a) => <path key={a} transform={`rotate(${a})`} d={round(47, 14, 0)} fill="var(--b)" {...edge} />)}
      {[72, -72].map((a) => <g key={a} transform={`rotate(${a})`}><path d={round(47, 27, 0)} fill="var(--l)" {...edge} />{[-10, -3.5, 3.5, 10].map((x) => <path key={x} d={`M0 -4Q${x * 0.6} -20 ${x} -34`} stroke="var(--b)" strokeWidth="1.3" fill="none" />)}</g>)}
      <path d="M-11 2C-15 14 -8 25 0 27C8 25 15 14 11 2C6 -3 -6 -3 -11 2Z" fill="var(--d)" />
      <path d="M-5 4C-6 12 -3 18 0 20C3 18 6 12 5 4Z" fill="#f3c33c" />
      <circle cy="-2" r="4.5" fill="var(--g)" />
    </>
  ),
  tulip: (
    <>
      <path d="M0 34C-30 32 -36 4 -26 -36C-16 -30 -10 -22 -7 -14C-5 -26 -2 -36 0 -42C2 -36 5 -26 7 -14C10 -22 16 -30 26 -36C36 4 30 32 0 34Z" fill="var(--d)" />
      <path d="M0 34C-32 32 -38 2 -26 -36C-10 -22 0 4 0 34Z" fill="var(--b)" />
      <path d="M0 34C32 32 38 2 26 -36C10 -22 0 4 0 34Z" fill="var(--b)" />
      <path d="M0 35C-19 26 -19 -10 0 -34C19 -10 19 26 0 35Z" fill="var(--l)" {...edge} />
      <path d="M0 28C-7 18 -7 -6 0 -22C3 -6 3 18 0 28Z" fill="var(--g)" opacity="0.8" />
    </>
  ),
  hydrangea: (
    <>
      <circle r="42" fill="var(--d)" />
      {golden(30, 41).reverse().map(([x, y], i) => (
        <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${i * 37})`}>
          {ring(4, round(11.5, 5.6, 0), i % 3 ? "var(--b)" : "var(--l)", 0, edge)}<circle r="1.7" fill="var(--g)" />
        </g>
      ))}
    </>
  ),
  tuberose: (
    <>
      <path d="M0 48Q3 0 0 -44" stroke="#6f8f4e" strokeWidth="3" fill="none" />
      {[[-11, 26, 1], [11, 19, 1], [-10, 7, 0.92], [10, 0, 0.88], [-8, -11, 0.78], [8, -18, 0.7], [0, -29, 0.6], [2, -41, 0.42]].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s}) rotate(${x * 3})`}>{ring(6, point(16, 6.5, 0), i % 2 ? "var(--l)" : "var(--b)", 0, edge)}<circle r="2.4" fill="#f1dd8a" /></g>
      ))}
    </>
  ),
  daisy: (
    <>
      {ring(15, round(48, 7, 8), "var(--b)", 12)}
      {ring(15, round(48, 7, 8), "var(--l)", 0, edge)}
      <circle r="13" fill="#e9a71c" /><circle r="13" fill="none" stroke="#b87408" strokeWidth="2" strokeDasharray="1.5 1.8" /><circle r="6" fill="#f6c94c" />
    </>
  ),
  babys_breath: (
    <>
      {[[-30, -20], [-16, -36], [2, -42], [20, -34], [33, -16], [-22, -4], [-6, -20], [12, -18], [24, 0], [0, 2], [-36, 2], [38, 4]].map(([x, y], i) => (
        <g key={i}><path d={`M0 44Q${x * 0.2} ${y * 0.3 + 14} ${x} ${y}`} stroke="#7f9a68" strokeWidth="0.9" fill="none" />
          <g transform={`translate(${x} ${y})`}>{ring(5, round(7.5, 3.6, 0), i % 2 ? "var(--g)" : "var(--l)", i * 20)}<circle r="1.5" fill="var(--d)" /></g></g>
      ))}
    </>
  ),
  leaves: (
    <>
      <path d="M0 48Q-3 0 0 -46" stroke="var(--d)" strokeWidth="2" fill="none" />
      {[34, 18, 2, -14, -28].flatMap((y, i) => [-1, 1].map((s) => <path key={`${y}${s}`} transform={`translate(0 ${y}) rotate(${s * (58 - i * 5)}) scale(${1 - i * 0.12})`} d={point(33, 9.5, 0)} fill={s > 0 ? "var(--b)" : "var(--l)"} {...edge} />))}
      <path transform="translate(0 -30)" d={point(19, 6.5, 0)} fill="var(--g)" {...edge} />
    </>
  ),
  bloom: (
    <>
      {ring(6, round(48, 19, 0), "var(--b)", 0, edge)}
      {ring(6, round(33, 11, 0), "var(--l)", 30, edge)}
      <circle r="9" fill="#e9a71c" /><circle r="4" fill="#b87408" />
    </>
  ),
  paper: (
    <>
      <path d="M-34 -36L20 -44L38 30L-22 44Z" fill="var(--b)" /><path d="M-34 -36L20 -44L4 4Z" fill="var(--l)" /><path d="M20 -44L38 30L4 4Z" fill="var(--d)" opacity="0.65" /><path d="M-22 44L4 4L38 30Z" fill="var(--g)" opacity="0.75" />
    </>
  ),
  ribbon: (
    <>
      <path d="M-4 6L-24 44L-12 40L-6 46L4 8Z" fill="var(--d)" /><path d="M4 6L24 44L12 40L6 46L-4 8Z" fill="var(--b)" />
      <path d="M0 0C-14 -28 -44 -30 -44 -8C-44 14 -16 14 0 0Z" fill="var(--b)" /><path d="M0 0C-14 -16 -32 -20 -34 -8C-34 4 -14 8 0 0Z" fill="var(--d)" />
      <path d="M0 0C14 -28 44 -30 44 -8C44 14 16 14 0 0Z" fill="var(--l)" /><path d="M0 0C14 -16 32 -20 34 -8C34 4 14 8 0 0Z" fill="var(--b)" />
      <rect x="-8" y="-9" width="16" height="17" rx="5" fill="var(--g)" />
    </>
  ),
  film: (
    <>
      <path d="M-30 -40L30 -44L40 38L-38 42Z" fill="#dfeaf0" opacity="0.85" /><path d="M-22 -34L-6 -36L-16 36L-30 36Z" fill="#fff" opacity="0.9" /><path d="M10 -38L16 -38L18 32L8 34Z" fill="#fff" opacity="0.7" /><path d="M-30 -40L30 -44L40 38L-38 42Z" fill="none" stroke="#9db4c0" strokeWidth="1.4" />
    </>
  ),
  foam: (
    <><path d="M-42 -8L6 -26L42 -10L-6 12Z" fill="#7fae7c" /><path d="M-42 -8L-6 12V40L-42 18Z" fill="#4f8152" /><path d="M42 -10L-6 12V40L42 16Z" fill="#649667" /></>
  ),
  card: (
    <><rect x="-38" y="-26" width="76" height="54" rx="4" fill="var(--g)" stroke="var(--d)" strokeWidth="1.2" /><path d="M-38 -24L0 8L38 -24" fill="none" stroke="var(--d)" strokeWidth="1.6" /><circle cy="8" r="7" fill="var(--b)" /></>
  ),
  box: (
    <><path d="M-38 -14H38V38H-38Z" fill="var(--b)" /><path d="M-43 -26H43V-10H-43Z" fill="var(--l)" /><path d="M-7 -26H7V38H-7Z" fill="var(--d)" /></>
  ),
};

/** Mounted once per page. Everything else refers to it. */
export function FloraSprite() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <defs>{(Object.keys(drawings) as Look[]).map((k) => <g key={k} id={`f-${k}`}>{drawings[k]}</g>)}</defs>
    </svg>
  );
}
export const tintVars = (t: Tint) => { const [d, b, l, g] = tints[t].tones; return { "--d": d, "--b": b, "--l": l, "--g": g } as CSSProperties; };

/** The same flower inside a larger drawing. */
export const Bloom = ({ look, tint }: { look: Look; tint: Tint }) => <g style={tintVars(tint)}><use href={`#f-${look}`} /></g>;

export function Head({ look, tint, droop, className, style }: { look: Look; tint: Tint; droop?: boolean; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="-52 -52 104 104" className={className} style={{ ...tintVars(tint), ...(droop ? { filter: "saturate(.45) brightness(.86)" } : {}), ...style }} aria-hidden="true">
      <use href={`#f-${look}`} />
    </svg>
  );
}
