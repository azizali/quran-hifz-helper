import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { closeTopSheet } from "../ui/openSheets";
import TourCard from "./TourCard";
import { TOUR_STEPS } from "./tourSteps";
import { useTour } from "./useTour";

/** The app in small: a button the tour points at, and the way to take it again. */
const App = () => {
  const tour = useTour();
  return (
    <>
      <button type="button" data-tour="text" onClick={tour.start}>
        Take the tour
      </button>
      {tour.step && <TourCard step={tour.step} onNext={tour.next} onBack={tour.back} onSkip={tour.skip} />}
    </>
  );
};

beforeEach(() => localStorage.clear());

const title = () => screen.queryByRole("dialog")?.querySelector("h2")?.textContent;
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const saved = () => JSON.parse(localStorage.getItem("tour") ?? "null");
const first = TOUR_STEPS[0].title;
const last = TOUR_STEPS[TOUR_STEPS.length - 1].title;

it("greets a new reader, goes through every step and does not come back", () => {
  const app = render(<App />);
  expect(title()).toBe(first);
  press("Show me around");
  for (const step of TOUR_STEPS.slice(1, -1)) {
    expect(title()).toBe(step.title);
    press("Next");
  }
  expect(title()).toBe(last);
  press("Done");
  expect(title()).toBeUndefined();
  app.unmount();
  render(<App />);
  expect(title()).toBeUndefined();
});

it("leaves someone who already uses the app alone", () => {
  localStorage.setItem("surahNumber", "2");
  render(<App />);
  expect(title()).toBeUndefined();
});

it("says where to find the tour when it is skipped, by the button, Escape or Android's back", () => {
  render(<App />);
  press("Skip");
  expect(title()).toBe(last);
  expect(saved()).toBe("pending");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(title()).toBeUndefined();
  expect(saved()).toBe("done");

  press("Take the tour");
  act(() => void closeTopSheet());
  expect(title()).toBe(last);
});

it("comes back when the app was closed before its end", () => {
  const app = render(<App />);
  press("Show me around");
  localStorage.setItem("surahNumber", "2");
  app.unmount();
  render(<App />);
  expect(title()).toBe(first);
});

it("can be taken again, without the steps whose buttons are not on the screen", () => {
  localStorage.setItem("tour", '"done"');
  render(<App />);
  press("Take the tour");
  expect(title()).toBe(first);
  press("Show me around");
  expect(title()).toBe("Make it comfortable");
  press("Back");
  expect(title()).toBe(first);
});

it("puts the focus in the card and gives it back at the end", () => {
  localStorage.setItem("tour", '"done"');
  render(<App />);
  const button = screen.getByRole("button", { name: "Take the tour" });
  button.focus();
  press("Take the tour");
  expect(document.activeElement).toBe(screen.getByRole("dialog"));
  press("Skip");
  press("Done");
  expect(document.activeElement).toBe(button);
});
