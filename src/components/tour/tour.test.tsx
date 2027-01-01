import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { closeTopSheet } from "../ui/openSheets";
import TourCard from "./TourCard";
import { TOUR_STEPS } from "./tourSteps";
import { useTour } from "./useTour";

/** The app in small: a few of the buttons the tour points at, and the way to take it again. */
const App = () => {
  const tour = useTour({ onQuiet: () => {} });
  return (
    <div id="root">
      <button type="button" data-tour="text" onClick={tour.start}>
        Take the tour
      </button>
      <button type="button" data-tour="bookmark">
        Bookmark
      </button>
      {tour.step && (
        <TourCard step={tour.step} onNext={tour.next} onBack={tour.back} onSkipPart={tour.skipPart} onLeave={tour.leave} />
      )}
    </div>
  );
};

beforeEach(() => localStorage.clear());

const title = () => screen.queryByRole("dialog")?.querySelector("h2")?.textContent;
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const saved = () => JSON.parse(localStorage.getItem("tour") ?? "null");
const first = TOUR_STEPS[0].title;
const last = TOUR_STEPS[TOUR_STEPS.length - 1].title;

it("greets a new reader, goes to its end and does not come back", () => {
  const app = render(<App />);
  expect(title()).toBe(first);
  press("Let’s start");
  for (let i = 0; i < TOUR_STEPS.length && title() !== last; i++) press("Next");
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

it("says where to find the tour when it is left, by the button, Escape or Android's back", () => {
  render(<App />);
  press("Not now");
  expect(title()).toBe(last);
  expect(saved()).toBe("pending");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(title()).toBeUndefined();
  expect(saved()).toBe("done");

  press("Take the tour");
  press("Let’s start");
  press("Leave the tour");
  expect(title()).toBe(last);
  press("Done");

  press("Take the tour");
  act(() => void closeTopSheet());
  expect(title()).toBe(last);
});

it("comes back when the app was closed before its end", () => {
  const app = render(<App />);
  press("Let’s start");
  localStorage.setItem("surahNumber", "2");
  app.unmount();
  render(<App />);
  expect(title()).toBe(first);
});

it("leaves out the steps whose buttons are not on the screen, and skips by part", () => {
  render(<App />);
  press("Let’s start");
  expect(title()).toBe("Make the page yours");
  press("Skip part");
  expect(title()).toBe("Keep your place");
  press("Back");
  expect(title()).toBe("Make the page yours");
  press("Back");
  expect(title()).toBe(first);
});

it("goes on by itself once the reader has done what it asks", async () => {
  render(<App />);
  press("Let’s start");
  const sheet = document.createElement("div");
  sheet.dataset.sheet = "text";
  document.body.append(sheet);
  await waitFor(() => expect(title()).toBe("Keep your place"));
  sheet.remove();
});

it("lets the app be used only where a step asks for it", () => {
  render(<App />);
  const app = document.getElementById("root")!;
  expect(app.hasAttribute("inert")).toBe(true);
  press("Let’s start");
  expect(app.hasAttribute("inert")).toBe(false);
  press("Next");
  expect(title()).toBe("Keep your place");
  expect(app.hasAttribute("inert")).toBe(true);
});

it("puts the focus in the card and gives it back at the end", () => {
  localStorage.setItem("tour", '"done"');
  render(<App />);
  const button = screen.getByRole("button", { name: "Take the tour" });
  button.focus();
  press("Take the tour");
  expect(document.activeElement).toBe(screen.getByRole("dialog"));
  press("Not now");
  press("Done");
  expect(document.activeElement).toBe(button);
});
