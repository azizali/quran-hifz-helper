import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Newer Node defines its own localStorage, which hides jsdom's and is
// undefined unless Node is given a file for it. Hooks such as useLocalStorage
// need one, so tests get an in-memory Storage in that case.
if (typeof globalThis.localStorage?.clear !== "function") {
  const store = new Map<string, string>();
  const memoryStorage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key) => store.get(key) ?? null,
    key: (index) => [...store.keys()][index] ?? null,
    removeItem: (key) => void store.delete(key),
    setItem: (key, value) => void store.set(key, String(value)),
  };
  Object.defineProperty(globalThis, "localStorage", { value: memoryStorage, configurable: true });
}

// A hook left mounted would go on answering storage events in the next test.
afterEach(cleanup);
