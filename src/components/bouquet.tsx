import clsx from "clsx";
import { tintVars } from "@/components/flora";
import { appearance, sequence, type Look, type Stem, type Tint } from "@/lib/flora";

type Drawn = { key: string; look: Look; tint: Tint };
const wide: Look[] = ["babys_breath", "leaves", "tuberose"];

/**
 * A bouquet drawn from what is really in it. `order` keeps stems where the florist put them while building;
 * without it the stems are mixed evenly. Heads glide to their new place as the bunch grows.
 */
export function Bouquet({ stems, order, className, live, most = 34 }: { stems: Stem[]; order?: string[]; className?: string; live?: boolean; most?: number }) {
  const by = new Map(stems.map((s) => [s.item_id, { ...appearance(s), kind: s.kind }]));
  const seen: Record<string, number> = {};
  const all: Drawn[] = (order ?? sequence(stems)).flatMap((id) => { const s = by.get(id); if (!s || s.kind === "material") return []; seen[id] = (seen[id] ?? 0) + 1; return [{ key: `${id}:${seen[id]}`, look: s.look, tint: s.tint }]; });
  const heads = all.filter((s) => !wide.includes(s.look)).slice(0, most), airy = all.filter((s) => wide.includes(s.look)).slice(0, 14);
  const material = (look: Look) => { const m = [...by.values()].find((x) => x.look === look); return m?.tint; };
  const paper = material("paper"), ribbon = material("ribbon"), film = material("film");
  const n = heads.length;
  const size = Math.min(66, 84 / Math.pow(Math.max(n, 1), 0.4));
  const spread = n === 1 ? 0 : Math.min(98, 24 + 19 * Math.sqrt(n));
  const cy = 128;
  const spots = heads.map((h, i) => {
    const a = i * 2.39996 + 0.6, r = n === 1 ? 0 : spread * Math.sqrt((i + 0.35) / n);
    return { ...h, x: 150 + r * Math.cos(a), y: cy + r * Math.sin(a) * 0.84, r, turn: ((i * 47) % 50) - 25 };
  });
  const outer = airy.map((h, i) => {
    const t = airy.length === 1 ? 0.5 : i / (airy.length - 1), a = Math.PI * (1.12 - 1.24 * t) , r = (n ? spread + 26 : 58);
    return { ...h, x: 150 + r * Math.cos(a) * 1.02, y: cy + 8 - r * Math.sin(a) * 0.98, turn: 90 - (a * 180) / Math.PI };
  });
  const big = n ? 46 : 52;
  if (!all.length && !paper) return null;
  return (
    <svg viewBox="-12 -16 324 390" className={clsx("block overflow-visible", className)} aria-hidden="true">
      {paper && (
        <g style={tintVars(paper)}>
          <path d="M150 300L22 112L62 62L104 84L150 30L198 82L240 60L278 114Z" fill="var(--d)" />
          <path d="M150 300L22 112L62 62L112 150Z" fill="var(--b)" /><path d="M150 300L278 114L240 60L188 150Z" fill="var(--b)" /><path d="M150 30L104 84L150 200L198 82Z" fill="var(--l)" opacity="0.7" />
        </g>
      )}
      <g fill="none" stroke="#5e8a4c" strokeWidth="4.5" strokeLinecap="round">
        {[...outer, ...spots].map((s) => <path key={s.key} d={`M${s.x.toFixed(1)} ${s.y.toFixed(1)}Q${((s.x + 150) / 2 + (s.x - 150) * 0.16).toFixed(1)} 215 150 268L${(150 - (s.x - 150) * 0.3).toFixed(1)} 356`} />)}
      </g>
      {outer.map((s) => <g key={s.key} className={live ? "glide" : undefined} style={{ ...tintVars(s.tint), transform: `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) rotate(${s.turn.toFixed(0)}deg) scale(${(big / 50).toFixed(3)})` }}><g className={live ? "sprout" : undefined}><use href={`#f-${s.look}`} /></g></g>)}
      {[...spots].sort((a, b) => b.r - a.r).map((s) => (
        <g key={s.key} className={live ? "glide" : undefined} style={{ ...tintVars(s.tint), transform: `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) rotate(${s.turn}deg) scale(${(size / 50).toFixed(3)})` }}>
          <g className={live ? "sprout" : undefined}><circle r="47" cx="2" cy="4" fill="#1a0710" opacity="0.22" /><use href={`#f-${s.look}`} /></g>
        </g>
      ))}
      {paper ? (
        <g style={tintVars(paper)} className={live ? "sprout" : undefined}>
          <path d="M22 112C50 178 96 214 176 226L166 268L176 352L128 352L134 268Z" fill="var(--l)" />
          <path d="M278 114C252 182 206 222 122 236L134 268L124 354L178 350L166 268Z" fill="var(--b)" />
          <path d="M278 114C252 182 206 222 122 236L126 244C204 232 254 190 278 114Z" fill="var(--g)" />
          <path d="M166 268L178 350L156 352L152 270Z" fill="var(--d)" opacity="0.45" />
        </g>
      ) : null}
      {film && <path d="M24 104C60 50 240 50 276 106L168 268L178 350H124L134 268Z" fill="#eef6fa" opacity="0.2" stroke="#fff" strokeOpacity="0.5" />}
      {ribbon ? <g style={{ ...tintVars(ribbon), transform: "translate(150px, 268px) scale(.72)" }}><g className={live ? "sprout" : undefined}><use href="#f-ribbon" /></g></g>
        : <rect x="134" y="262" width="32" height="9" rx="3" fill="#d9c7a3" />}
    </svg>
  );
}
