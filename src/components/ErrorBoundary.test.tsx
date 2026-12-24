import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import ErrorBoundary from "./ErrorBoundary";

const Broken = (): never => {
  throw new Error("broken");
};

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("shows the app while it works", () => {
  render(<ErrorBoundary>the app</ErrorBoundary>);
  expect(screen.getByText("the app")).toBeTruthy();
});

it("offers a way on when the app fails, and a reset that keeps the reader's work", () => {
  localStorage.setItem("memorization", "{}");
  localStorage.setItem("pageLayout", '"list"');
  const reload = vi.fn();
  render(
    <ErrorBoundary reload={reload}>
      <Broken />
    </ErrorBoundary>
  );
  fireEvent.click(screen.getByRole("button", { name: "Open the app again" }));
  expect(localStorage.getItem("pageLayout")).toBe('"list"');
  fireEvent.click(screen.getByRole("button", { name: /Reset the settings/ }));
  expect(reload).toHaveBeenCalledTimes(2);
  expect(localStorage.getItem("pageLayout")).toBeNull();
  expect(localStorage.getItem("memorization")).toBe("{}");
});
