type TurnoutEntry = {
  registeredVoters: number;
  ballotsCast: number;
};

type TurnoutElection = {
  id: string;
  year: number;
  electionLabel: string;
  electionType: string;
  updatedAt: string;
  source?: {
    name?: string;
    url?: string;
  };
  byFips: Record<string, TurnoutEntry>;
};

type TurnoutDataset = {
  schemaVersion: number;
  generatedAt: string;
  elections: TurnoutElection[];
};

const turnoutUrl = "/data/turnout/latest.json";
const turnoutCacheKey = "pia-counties.turnout.latest";
const stateUrls = import.meta.env.TURNOUT_STATE_URLS as Record<string, string>;
const requests = new Map<string, Promise<TurnoutDataset>>();

function isValidEntry(entry: unknown): entry is TurnoutEntry {
  if (!entry || typeof entry !== "object") return false;
  const candidate = entry as Partial<TurnoutEntry>;
  return (
    typeof candidate.registeredVoters === "number" &&
    Number.isFinite(candidate.registeredVoters) &&
    candidate.registeredVoters > 0 &&
    typeof candidate.ballotsCast === "number" &&
    Number.isFinite(candidate.ballotsCast) &&
    candidate.ballotsCast >= 0
  );
}

function isValidElection(election: unknown): election is TurnoutElection {
  if (!election || typeof election !== "object") return false;
  const candidate = election as Partial<TurnoutElection>;
  if (
    typeof candidate.id !== "string" ||
    typeof candidate.year !== "number" ||
    typeof candidate.electionLabel !== "string" ||
    typeof candidate.electionType !== "string" ||
    typeof candidate.updatedAt !== "string" ||
    !candidate.byFips ||
    typeof candidate.byFips !== "object"
  ) {
    return false;
  }

  for (const value of Object.values(candidate.byFips)) {
    if (!isValidEntry(value)) return false;
  }

  return true;
}

function isValidDataset(dataset: unknown): dataset is TurnoutDataset {
  if (!dataset || typeof dataset !== "object") return false;
  const candidate = dataset as Partial<TurnoutDataset>;
  if (typeof candidate.schemaVersion !== "number" || typeof candidate.generatedAt !== "string" || !Array.isArray(candidate.elections)) {
    return false;
  }

  for (const election of candidate.elections) {
    if (!isValidElection(election)) return false;
  }

  return true;
}

function readCachedDataset(key: string): TurnoutDataset | null {
  try {
    const raw = window.localStorage.getItem(key);
    const dataset: unknown = raw && JSON.parse(raw);
    return isValidDataset(dataset) ? dataset : null;
  } catch {
    return null;
  }
}

function fetchDataset(url: string, key: string): Promise<TurnoutDataset> {
  const previous = requests.get(url);
  if (previous) return previous;
  const pending = fetch(url, { cache: url === turnoutUrl ? "no-cache" : "default" })
    .then(async response => {
      if (!response.ok) throw new Error(`Turnout fetch failed: ${response.status}`);
      const dataset: unknown = await response.json();
      if (!isValidDataset(dataset)) throw new Error("Turnout payload schema mismatch.");
      try {
        window.localStorage.setItem(key, JSON.stringify(dataset));
      } catch {
        // Storage can be disabled or full; the downloaded data is still usable.
      }
      return dataset;
    })
    .catch(error => {
      requests.delete(url);
      throw error;
    });
  requests.set(url, pending);
  return pending;
}

export async function loadTurnoutDataset(state?: string): Promise<TurnoutDataset> {
  const key = `${turnoutCacheKey}.${state && stateUrls[state] ? state : "empty"}`;
  const useSlice = state && turnoutUrl === "/data/turnout/latest.json";
  if (useSlice) {
    try {
      return await fetchDataset(stateUrls[state] ?? stateUrls.empty, key);
    } catch {
      // Older bundles can outlive their versioned assets during a release.
    }
  }
  try {
    return await fetchDataset(turnoutUrl, turnoutCacheKey);
  } catch (error) {
    const cached = (useSlice && readCachedDataset(key)) || readCachedDataset(turnoutCacheKey);
    if (cached) return cached;
    throw error;
  }
}

export type CountyTurnoutSummary = {
  electionId: string;
  year: number;
  registeredVoters: number;
  ballotsCast: number;
  turnoutPct: number;
  electionLabel: string;
  updatedAt: string;
  electionType: string;
  sourceName?: string;
};

export async function getCountyTurnoutHistoryByFips(fips: string): Promise<CountyTurnoutSummary[]> {
  const dataset = await loadTurnoutDataset(fips.slice(0, 2));
  const results: CountyTurnoutSummary[] = [];

  for (const election of dataset.elections) {
    const entry = election.byFips[fips];
    if (!entry || entry.registeredVoters <= 0) continue;
    results.push({
      electionId: election.id,
      year: election.year,
      registeredVoters: entry.registeredVoters,
      ballotsCast: entry.ballotsCast,
      turnoutPct: Math.min(100, (entry.ballotsCast / entry.registeredVoters) * 100),
      electionLabel: election.electionLabel,
      updatedAt: election.updatedAt,
      electionType: election.electionType,
      sourceName: election.source?.name,
    });
  }

  return results.sort((a, b) => b.year - a.year);
}
