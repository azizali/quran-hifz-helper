import { act, renderHook } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { useSurahVisit } from "./useSurahVisit";

/** The hook beside a surah and range start kept as the player keeps them. */
const setup = () =>
  renderHook(() => {
    const [{ surah, start }, setPlace] = useState({ surah: 67, start: 1 });
    return { ...useSurahVisit(surah, start), setPlace };
  });

describe("useSurahVisit", () => {
  it("takes the pages to a surah that was opened, and starts afresh", () => {
    const { result } = setup();
    const { id } = result.current;
    act(() => result.current.setPlace({ surah: 36, start: 20 }));
    expect(result.current.destination).toEqual({ surah: 36, ayah: 20 });
    expect(result.current.id).not.toBe(id);
  });

  it("leaves the pages and what is shown on them alone when the reader read on into it", () => {
    const { result } = setup();
    const { id, destination } = result.current;
    act(() => {
      result.current.readOnTo(68);
      result.current.setPlace({ surah: 68, start: 1 });
    });
    expect(result.current.id).toBe(id);
    expect(result.current.destination).toBe(destination);

    // Opening the surah they came from is a new visit all the same.
    act(() => result.current.setPlace({ surah: 67, start: 1 }));
    expect(result.current.id).not.toBe(id);
    expect(result.current.destination).not.toBe(destination);
  });

  it("goes to an ayah of the surah read on into, and keeps what is shown", () => {
    const { result } = setup();
    const { id } = result.current;
    act(() => {
      result.current.readOnTo(68);
      result.current.setPlace({ surah: 68, start: 1 });
    });
    act(() => result.current.goTo(9));
    expect(result.current.destination).toEqual({ surah: 68, ayah: 9 });
    expect(result.current.id).toBe(id);
  });

  it("asks again when the same surah is opened again", () => {
    const { result } = setup();
    const { destination } = result.current;
    act(() => result.current.open({ surah: 67, ayah: 1 }));
    expect(result.current.destination).toEqual(destination);
    expect(result.current.destination).not.toBe(destination);
  });
});
