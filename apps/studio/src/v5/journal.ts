export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface JournalRecovery {
  raw: string;
  recovered: boolean;
  source: "main" | "journal";
}

export function journalKeys(projectId: string): { main: string; journal: string } {
  return {
    main: `botforge.project.v1.${projectId}`,
    journal: `botforge.project-journal.v1.${projectId}`,
  };
}

/**
 * Saves with a write-ahead journal. If a crash happens between any two writes,
 * the next load still sees either the old complete save or the new complete
 * save, never a half-written document. `crashAt` lets tests kill at each step.
 */
export function writeJournaled(
  store: KeyValueStore,
  projectId: string,
  payload: string,
  crashAt?: number,
): boolean {
  const { main, journal } = journalKeys(projectId);
  let op = 0;
  const guard = () => {
    op += 1;
    if (crashAt !== undefined && op > crashAt) throw new Error("simulated-kill");
  };
  try {
    guard();
    store.setItem(journal, payload);
    guard();
    store.setItem(main, payload);
    guard();
    store.removeItem(journal);
    return true;
  } catch {
    return false;
  }
}

export function readJournaled(store: KeyValueStore, projectId: string): JournalRecovery | null {
  const { main, journal } = journalKeys(projectId);
  const journalRaw = store.getItem(journal);
  if (journalRaw !== null) {
    try {
      JSON.parse(journalRaw);
      store.setItem(main, journalRaw);
      store.removeItem(journal);
      return { raw: journalRaw, recovered: true, source: "journal" };
    } catch {
      store.removeItem(journal);
    }
  }
  const mainRaw = store.getItem(main);
  if (mainRaw === null) return null;
  try {
    JSON.parse(mainRaw);
    return { raw: mainRaw, recovered: false, source: "main" };
  } catch {
    return null;
  }
}

export function memoryStore(
  initial: Record<string, string> = {},
): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key]! : null),
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      delete data[key];
    },
  };
}

export function randomKillPoints(seed: number, count = 8, maxOps = 4): number[] {
  let state = seed >>> 0;
  const points: number[] = [];
  for (let index = 0; index < count; index += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    points.push(state % (maxOps + 1));
  }
  return points;
}
