import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { reloadUnlessInUse } from "./reloadUnlessInUse";

it("loads the new version on a page nobody has touched", () => {
  const reload = vi.fn();
  reloadUnlessInUse(reload)();
  expect(reload).toHaveBeenCalledTimes(1);
});

it.each(["pointerdown", "keydown", "wheel"])("leaves a page in use alone (%s)", (use) => {
  const reload = vi.fn();
  const onNewVersion = reloadUnlessInUse(reload);
  fireEvent(window, new Event(use));
  onNewVersion();
  expect(reload).not.toHaveBeenCalled();
});
