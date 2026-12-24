import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { between } from "../savedData";
import { useStoredValue } from "./useStoredValue";

const schema = between(1, 3);
const read = () => renderHook(() => useStoredValue("size", schema, 2));

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

it("reads what was saved, and saves what is set", () => {
  localStorage.setItem("size", "3");
  const { result } = read();
  expect(result.current[0]).toBe(3);
  act(() => result.current[1](1));
  expect(result.current[0]).toBe(1);
  expect(localStorage.getItem("size")).toBe("1");
});

it.each(["9", "{broken", '"text"'])("starts from the initial value when %s is saved", (saved) => {
  localStorage.setItem("size", saved);
  expect(read().result.current[0]).toBe(2);
});
