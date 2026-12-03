import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

function read(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

const source = read("dist/data/turnout/latest.json");
const states = new Set(source.elections.flatMap(e => Object.keys(e.byFips).map(fips => fips.slice(0, 2))));
const slices = readdirSync("dist/data/turnout/states");
assert.equal(slices.length, states.size + 1);
for (const file of slices) {
  const state = file.split("-")[0];
  assert.ok(state === "empty" || states.delete(state));
  const elections = source.elections.map(e => ({
    ...e, byFips: Object.fromEntries(Object.entries(e.byFips).filter(([fips]) => fips.startsWith(state))),
  }));
  assert.deepEqual(read(`dist/data/turnout/states/${file}`), { ...source, elections });
}
assert.equal(states.size, 0);
console.log(`Verified ${slices.length} turnout files against the national source.`);
