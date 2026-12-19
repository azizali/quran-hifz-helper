import { describe, expect, it } from "vitest";
import qaris, { sortQaris, togglePinned, type QariKey } from "./qari";

const key = (id: string) => id as QariKey;
const ids = (pinned: string[]) => sortQaris(pinned.map(key)).map((q) => q.id as string);

describe("sortQaris", () => {
  it("lists every reciter by name when none is pinned", () => {
    const names = sortQaris([]).map((q) => q.name);
    expect(names).toHaveLength(Object.keys(qaris).length);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "en")));
    expect(names[0]).toBe("Abdul Basit (Murattal)");
  });

  it("puts pinned reciters first, by name, then the rest by name", () => {
    const sorted = ids(["sudais", "mishary"]);
    expect(sorted.slice(0, 3)).toEqual(["sudais", "mishary", "abdulbasit"]);
    expect(sorted).toHaveLength(Object.keys(qaris).length);
  });

  it("ignores a pinned reciter that no longer exists", () => {
    expect(ids(["gone"])).toEqual(ids([]));
  });
});

describe("togglePinned", () => {
  it("pins a reciter and unpins it again", () => {
    const pinned = togglePinned([], key("husary"));
    expect(pinned).toEqual(["husary"]);
    expect(togglePinned(pinned, key("husary"))).toEqual([]);
  });
});
