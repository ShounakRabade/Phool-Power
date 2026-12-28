// What each stock item looks like. Partners can choose; until they do, the name decides.
export const looks = {
  rose: "Rose", lily: "Lily", sunflower: "Sunflower", gerbera: "Gerbera", carnation: "Carnation", orchid: "Orchid", chrysanthemum: "Chrysanthemum", marigold: "Marigold", tulip: "Tulip",
  hydrangea: "Hydrangea", tuberose: "Tuberose", daisy: "Daisy", babys_breath: "Baby's breath", leaves: "Leaves", bloom: "Other flower",
  paper: "Paper", ribbon: "Ribbon", film: "Cellophane", foam: "Foam", card: "Card", box: "Box or other",
} as const;
export type Look = keyof typeof looks;
const materials: Look[] = ["paper", "ribbon", "film", "foam", "card", "box"];
export const looksFor = (kind: "flower" | "material") => (Object.keys(looks) as Look[]).filter((l) => materials.includes(l) === (kind === "material"));

// tones run deep, body, light, glint
export const tints = {
  red: { label: "Red", tones: ["#7a0b1f", "#c01c34", "#dc4155", "#f27d88"] },
  rani: { label: "Rani pink", tones: ["#8b0f50", "#cf2675", "#e95a9b", "#f9a6ca"] },
  pink: { label: "Pink", tones: ["#b8476f", "#ec86a6", "#f7aec3", "#fdd8e2"] },
  peach: { label: "Peach", tones: ["#bd5b3a", "#f29a76", "#f9b99b", "#fddccb"] },
  orange: { label: "Orange", tones: ["#b24705", "#ec7815", "#f99b3d", "#ffc684"] },
  yellow: { label: "Yellow", tones: ["#c78503", "#f3b91b", "#ffd451", "#ffeaa0"] },
  cream: { label: "Cream", tones: ["#b79a63", "#ecdcae", "#f6ecce", "#fffaec"] },
  white: { label: "White", tones: ["#a9a8a0", "#e9e7df", "#f8f7f2", "#ffffff"] },
  purple: { label: "Purple", tones: ["#4f2a77", "#8455b8", "#a77dd6", "#d2b9ef"] },
  blue: { label: "Blue", tones: ["#2b4b8f", "#5679c9", "#83a2e2", "#c0d1f6"] },
  green: { label: "Green", tones: ["#2f5532", "#4d7f4a", "#74a469", "#a8cc97"] },
  kraft: { label: "Kraft brown", tones: ["#7d5631", "#b98a58", "#cda375", "#e2c39d"] },
  black: { label: "Black", tones: ["#141014", "#2f2830", "#4b424c", "#776c78"] },
  gold: { label: "Gold", tones: ["#8a6414", "#c79a35", "#dfbb62", "#f4e0a4"] },
} as const satisfies Record<string, { label: string; tones: readonly [string, string, string, string] }>;
export type Tint = keyof typeof tints;

const lookWords: [RegExp, Look][] = [
  [/baby|gyps/, "babys_breath"], [/tuberose|rajnigandha|nishigandh/, "tuberose"], [/sunflower|suryaful/, "sunflower"], [/rose|gulab/, "rose"], [/lil(y|ies)|lilium/, "lily"], [/gerbera|jarbera/, "gerbera"],
  [/carnation/, "carnation"], [/orchid/, "orchid"], [/marigold|genda|zendu/, "marigold"], [/chrysanth|shevanti|mum\b/, "chrysanthemum"], [/tulip/, "tulip"], [/hydrangea/, "hydrangea"], [/daisy|aster/, "daisy"],
  [/leaf|leaves|fern|eucalyptus|palm|green|filler|grass|ruscus/, "leaves"], [/paper|wrap|sheet|jute|net|tissue/, "paper"], [/ribbon|lace|twine|thread/, "ribbon"], [/cello|film|plastic|opp/, "film"], [/foam|oasis/, "foam"], [/card|tag/, "card"],
];
const tintWords: [RegExp, Tint][] = [
  [/rani|magenta|hot pink|fuchsia/, "rani"], [/red|maroon|laal/, "red"], [/pink|gulabi/, "pink"], [/peach|salmon/, "peach"], [/orange|kesari/, "orange"], [/yellow|pivla|peela/, "yellow"], [/cream|ivory|beige/, "cream"], [/white|pandhra|safed/, "white"],
  [/purple|violet|lavender|lilac/, "purple"], [/blue/, "blue"], [/green/, "green"], [/kraft|brown|jute/, "kraft"], [/black/, "black"], [/gold/, "gold"],
];
const usual: Record<Look, Tint> = {
  rose: "red", lily: "pink", sunflower: "yellow", gerbera: "orange", carnation: "pink", orchid: "purple", chrysanthemum: "yellow", marigold: "orange", tulip: "rani", hydrangea: "blue", tuberose: "white", daisy: "white", babys_breath: "white", leaves: "green", bloom: "rani",
  paper: "kraft", ribbon: "rani", film: "white", foam: "green", card: "cream", box: "kraft",
};
type Named = { name: string; category?: string | null; kind?: string | null; look?: string | null; tint?: string | null };
export function appearance(i: Named): { look: Look; tint: Tint } {
  const text = i.name.toLowerCase(), more = `${text} ${(i.category ?? "").toLowerCase()}`;
  const flower = i.kind !== "material";
  const allowed = looksFor(flower ? "flower" : "material");
  const guess = (s: string) => lookWords.find(([r, l]) => r.test(s) && allowed.includes(l))?.[1];
  const look = (i.look && i.look in looks ? (i.look as Look) : guess(text) ?? guess(more)) ?? (flower ? "bloom" : "box");
  const tint = i.tint && i.tint in tints ? (i.tint as Tint) : tintWords.find(([r]) => r.test(text.replace(/rose/g, "")))?.[1] ?? usual[look];
  return { look, tint };
}

export type Stem = Named & { item_id: string; quantity: number };
/** The order stems are drawn in: mixed, so one kind of flower never clumps on one side. */
export function sequence(stems: Pick<Stem, "item_id" | "quantity">[], most = 60): string[] {
  const counts = stems.map((s) => ({ id: s.item_id, n: Math.min(most, Math.ceil(s.quantity)) })).filter((s) => s.n > 0);
  const total = counts.reduce((a, b) => a + b.n, 0);
  return counts.flatMap((c) => Array.from({ length: c.n }, (_, i) => ({ id: c.id, at: (i + 0.5) / c.n + (((i * 7 + c.id.charCodeAt(0) * 3 + c.id.charCodeAt(c.id.length - 1)) % 11) - 5) * 0.035 }))).sort((a, b) => a.at - b.at).slice(0, Math.min(total, most)).map((x) => x.id);
}

type Aged = { kind: string; batches: { left: number; days: number | null }[] };
/** Most of what is left has a day or less in it, so it is drawn faded. */
export function tired(i: Aged): boolean {
  if (i.kind !== "flower") return false;
  const all = i.batches.reduce((s, b) => s + b.left, 0), old = i.batches.filter((b) => b.days !== null && b.days <= 0).reduce((s, b) => s + b.left, 0);
  return all > 0 && old / all > 0.5;
}
