import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";

type Election = { byFips: Record<string, unknown> };
type Turnout = { elections: Election[] };

function turnoutSlices(): Record<string, Turnout> {
  const dataset: Turnout = JSON.parse(readFileSync("public/data/turnout/latest.json", "utf8"));
  const empty = () => ({
    ...dataset,
    elections: dataset.elections.map(election => ({ ...election, byFips: {} as Record<string, unknown> })),
  });
  const states: Record<string, Turnout> = { empty: empty() };
  dataset.elections.forEach((election, index) => {
    for (const [fips, entry] of Object.entries(election.byFips)) {
      if (!/^\d{5}$/.test(fips)) throw new Error(`Invalid turnout county FIPS: ${fips}`);
      const state = states[fips.slice(0, 2)] ??= empty();
      state.elections[index].byFips[fips] = entry;
    }
  });
  return states;
}

export function stateAssets(): Plugin {
  const files = new Map<string, string>();
  function urls(group: string, slices: Record<string, unknown>) {
    const entries = Object.entries(slices).map(([state, slice]) => {
      const body = JSON.stringify(slice);
      const hash = createHash("sha256").update(body).digest("hex").slice(0, 16);
      const url = `/data/${group}/${state}-${hash}.json`;
      files.set(url, body);
      return [state, url];
    });
    return JSON.stringify(Object.fromEntries(entries));
  }
  return {
    name: "state-assets",
    config: () => ({
      define: {
        "import.meta.env.TURNOUT_STATE_URLS": urls("turnout/states", turnoutSlices()),
      },
    }),
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const body = files.get(req.url?.split("?")[0] ?? "");
        if (body === undefined) return next();
        res.setHeader("Content-Type", "application/json");
        res.end(body);
      });
    },
    generateBundle() {
      for (const [url, source] of files) {
        this.emitFile({ type: "asset", fileName: url.slice(1), source });
      }
    },
  };
}
