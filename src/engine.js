// Rank semantics follow MetalKid's Monsterpedia: with family rules, only one
// parent needs the indicated rank unless AreBothRankSpecific is set.
export const RANKS = ["G", "F", "E", "D", "C", "B", "A", "S", "X"];
export const FAMILIES = [
  "Slime",
  "Dragon",
  "Nature",
  "Beast",
  "Material",
  "Demon",
  "Undead",
  "???",
];
const normalizeSearch = (value) =>
  String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
export function searchMonsters(monsters, query) {
  const term = normalizeSearch(query);
  if (!term) return monsters;
  if (/^#?\d+$/.test(term))
    return monsters.filter((m) => m.number === Number(term.replace("#", "")));
  const score = (m) =>
    normalizeSearch(m.name) === term
      ? 0
      : normalizeSearch(m.name).startsWith(term)
        ? 1
        : 2;
  return monsters
    .filter((m) =>
      normalizeSearch(m.name + " " + m.talents.join(" ")).includes(term),
    )
    .sort((a, b) => score(a) - score(b) || a.number - b.number);
}
export function slotMatches(monster, slot, checkRank = false) {
  if (!monster || !slot) return false;
  return slot.kind === "monster"
    ? monster.id === slot.value
    : monster.family === slot.value &&
        (!checkRank || !slot.rank || monster.rank === slot.rank);
}
function orderedMatch(a, b, recipe) {
  const [p, q] = recipe.parents;
  if (!slotMatches(a, p) || !slotMatches(b, q)) return false;
  const ranked = [
    [a, p],
    [b, q],
  ].filter(([, s]) => s.kind === "family" && s.rank);
  return (
    ranked.length === 0 ||
    (recipe.bothRanks
      ? ranked.every(([m, s]) => m.rank === s.rank)
      : ranked.some(([m, s]) => m.rank === s.rank))
  );
}
export function pairMatches(a, b, recipe) {
  return (
    recipe.type !== "grandparent" &&
    (orderedMatch(a, b, recipe) || orderedMatch(b, a, recipe))
  );
}
export function concretePairs(recipe, monsters, owned = null) {
  if (recipe.type === "grandparent") return [];
  const [p, q] = recipe.parents;
  const left = monsters.filter(
    (m) => slotMatches(m, p) && (!owned || owned[m.id] > 0),
  );
  const right = monsters.filter(
    (m) => slotMatches(m, q) && (!owned || owned[m.id] > 0),
  );
  const seen = new Set(),
    pairs = [];
  for (const a of left)
    for (const b of right) {
      if (owned && a.id === b.id && owned[a.id] < 2) continue;
      if (!orderedMatch(a, b, recipe)) continue;
      const key = [a.id, b.id].sort().join("|");
      if (!seen.has(key)) {
        seen.add(key);
        pairs.push([a, b]);
      }
    }
  return pairs;
}
export function canMake(monster, monsters, owned) {
  // Owning four grandparents does not prove the two parents' actual lineage.
  return monster.recipes.some(
    (r) =>
      r.type !== "grandparent" && concretePairs(r, monsters, owned).length > 0,
  );
}
export function offspringFor(monster, monsters) {
  const routes = [];
  for (const result of monsters)
    for (const recipe of result.recipes) {
      if (recipe.type === "grandparent") {
        if (recipe.grandparents.includes(monster.id))
          routes.push({ result, recipe, partners: [], grandparent: true });
      } else if (recipe.parents.some((p) => slotMatches(monster, p))) {
        const partners = monsters.filter((other) =>
          pairMatches(monster, other, recipe),
        );
        if (partners.length)
          routes.push({ result, recipe, partners, grandparent: false });
      }
    }
  return routes;
}
export function pairOutcomes(a, b, monsters) {
  // Ordinary synthesis can retain either parent's species. Lineage-only results
  // require pedigree and therefore cannot be inferred from two species IDs.
  const resultIds = new Set([a.id, b.id]);
  for (const result of monsters)
    if (result.recipes.some((r) => pairMatches(a, b, r)))
      resultIds.add(result.id);
  return monsters.filter((m) => resultIds.has(m.id));
}
export const emptySave = () => ({
  version: 1,
  owned: {},
  discovered: {},
  wishlist: {},
  pins: {},
});
export function validateSave(value, ids) {
  if (!value || value.version !== 1)
    throw new Error(
      "Unsupported backup format. Choose a Monster Atlas backup.",
    );
  const out = emptySave();
  for (const key of ["owned", "discovered", "wishlist"]) {
    if (
      !value[key] ||
      typeof value[key] !== "object" ||
      Array.isArray(value[key])
    )
      throw new Error("Invalid " + key + " data.");
    for (const [id, v] of Object.entries(value[key])) {
      if (!ids.has(id)) throw new Error("Unknown monster: " + id);
      if (
        key === "owned"
          ? !Number.isInteger(v) || v < 0 || v > 999
          : typeof v !== "boolean"
      )
        throw new Error("Invalid value for " + id);
      out[key][id] = v;
    }
  }
  if (
    value.pins &&
    (typeof value.pins !== "object" || Array.isArray(value.pins))
  )
    throw new Error("Invalid map pins.");
  for (const [key, pins] of Object.entries(value.pins || {})) {
    if (
      !/^[a-z0-9-]+\|[a-z0-9-]+$/.test(key) ||
      !Array.isArray(pins) ||
      pins.length > 100
    )
      throw new Error("Invalid map pins.");
    out.pins[key] = pins.map((p) => {
      if (
        !Number.isFinite(p.x) ||
        !Number.isFinite(p.y) ||
        p.x < 0 ||
        p.x > 100 ||
        p.y < 0 ||
        p.y > 100 ||
        typeof p.label !== "string" ||
        p.label.length > 150
      )
        throw new Error("Invalid pin coordinates or label.");
      return { x: p.x, y: p.y, label: p.label };
    });
  }
  return out;
}
