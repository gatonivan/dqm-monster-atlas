import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import {
  pairMatches,
  concretePairs,
  canMake,
  offspringFor,
  pairOutcomes,
  emptySave,
  validateSave,
  searchMonsters,
} from "../src/engine.js";
const db = JSON.parse(
  readFileSync(new URL("../public/database.json", import.meta.url)),
);
const ms = db.monsters,
  byId = Object.fromEntries(ms.map((m) => [m.id, m]));

test("monster search handles names, talents, accents and padded numbers", () => {
  assert.equal(searchMonsters(ms, "  SLIME  ")[0].id, "slime");
  assert.equal(searchMonsters(ms, "#003")[0].id, "shell-slime");
  assert.equal(searchMonsters(ms, "003").length, 1);
  assert.ok(searchMonsters(ms, "Slimer").some((m) => m.id === "slime"));
  assert.ok(
    searchMonsters(ms, "hell nino").some((m) => m.name === "Hell Niño"),
  );
  assert.equal(searchMonsters(ms, "   ").length, ms.length);
  assert.equal(searchMonsters(ms, "no-such-monster-xyz").length, 0);
});

test("dataset integrity, all foreign keys and local image assets", () => {
  assert.equal(ms.length, 526);
  assert.equal(new Set(ms.map((m) => m.id)).size, 526);
  assert.equal(
    ms.reduce((n, m) => n + m.recipes.length, 0),
    714,
  );
  for (const m of ms) {
    assert.ok(
      existsSync(new URL("../public" + m.image, import.meta.url)),
      m.image,
    );
    for (const l of m.locations)
      if (l.map)
        assert.ok(existsSync(new URL("../public" + l.map, import.meta.url)));
    for (const r of m.recipes)
      for (const id of r.grandparents ||
        r.parents.filter((p) => p.kind === "monster").map((p) => p.value))
        assert.ok(byId[id], id);
  }
});
test("specific pairing is order independent", () => {
  const r = byId["goonache-goodie"].recipes.find((r) => r.type === "specific");
  const [a, b] = r.parents.map((p) => byId[p.value]);
  assert.equal(pairMatches(a, b, r), true);
  assert.equal(pairMatches(b, a, r), true);
  assert.equal(pairMatches(byId.slime, b, r), false);
});
test("family rule: only one parent needs the required rank", () => {
  const r = byId["shell-slime"].recipes[0];
  const beast = ms.find((m) => m.family === "Beast" && m.rank === "A");
  assert.equal(pairMatches(byId.slime, beast, r), true);
  const highSlime = ms.find((m) => m.family === "Slime" && m.rank === "A");
  assert.equal(pairMatches(highSlime, beast, r), false);
});
test("both-ranks exception is preserved for Feralball", () => {
  const r = byId.feralball.recipes.find((r) => r.bothRanks);
  assert.ok(r);
  const nature = ms.find((m) => m.family === "Nature" && m.rank === "G");
  const beast = ms.find((m) => m.family === "Beast" && m.rank === "A");
  assert.equal(pairMatches(nature, beast, r), false);
  assert.equal(
    pairMatches(
      nature,
      ms.find((m) => m.family === "Beast" && m.rank === "G"),
      r,
    ),
    true,
  );
});
test("duplicate parents need two owned copies, pairs deduplicate", () => {
  const r = {
    type: "specific",
    parents: [
      { kind: "monster", value: "slime" },
      { kind: "monster", value: "slime" },
    ],
  };
  assert.equal(concretePairs(r, ms, { slime: 1 }).length, 0);
  assert.equal(concretePairs(r, ms, { slime: 2 }).length, 1);
  const s = {
    type: "family",
    parents: [
      { kind: "family", value: "Slime" },
      { kind: "family", value: "Slime" },
    ],
  };
  const sample = [byId.slime, byId["shell-slime"]];
  assert.equal(concretePairs(s, sample).length, 3);
});
test("grandparent inventory is not mistaken for verified parent lineage", () => {
  const m = ms.find(
    (m) =>
      m.recipes.length > 0 && m.recipes.every((r) => r.type === "grandparent"),
  );
  const owned = Object.fromEntries(
    m.recipes[0].grandparents.map((id) => [id, 10]),
  );
  assert.equal(canMake(m, ms, owned), false);
  const routes = offspringFor(byId[m.recipes[0].grandparents[0]], ms);
  assert.ok(routes.some((r) => r.result.id === m.id && r.grandparent));
});
test("reverse family routes include valid other-rank partners", () => {
  const routes = offspringFor(byId.slime, ms);
  const shell = routes.find((r) => r.result.id === "shell-slime");
  assert.ok(shell.partners.some((m) => m.family === "Beast" && m.rank === "A"));
  for (const r of routes.filter((r) => !r.grandparent))
    for (const partner of r.partners)
      assert.ok(pairMatches(byId.slime, partner, r.recipe));
});
test("pair calculator includes species inheritance and recipe outcomes", () => {
  const a = byId["fromage-fray"],
    b = byId["shell-slime"];
  const ids = pairOutcomes(a, b, ms).map((m) => m.id);
  assert.ok(ids.includes(a.id));
  assert.ok(ids.includes(b.id));
  assert.ok(ids.includes("goonache-goodie"));
  const same = pairOutcomes(byId.slime, byId.slime, ms).filter(
    (m) => m.id === "slime",
  );
  assert.equal(same.length, 1);
});
test("backup validation rejects invalid ids, values and map pins", () => {
  const ids = new Set(Object.keys(byId)),
    good = emptySave();
  good.owned.slime = 2;
  good.discovered.slime = true;
  good.pins["slime|terrestria"] = [{ x: 50, y: 20, label: "Here" }];
  assert.deepEqual(validateSave(good, ids), good);
  assert.throws(() => validateSave({ ...good, version: 2 }, ids));
  assert.throws(() => validateSave({ ...good, owned: { slime: -1 } }, ids));
  assert.throws(() => validateSave({ ...good, owned: { unknown: 1 } }, ids));
  assert.throws(() => validateSave({ ...good, owned: { slime: 1.5 } }, ids));
  assert.throws(() =>
    validateSave(
      { ...good, pins: { "slime|terrestria": [{ x: 101, y: 1, label: "x" }] } },
      ids,
    ),
  );
});
