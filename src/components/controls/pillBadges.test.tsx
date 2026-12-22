import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { REPEAT_FOREVER } from "../hooks/quranPlayer/repeatSettings";
import { SpeedPill } from "./PlaybackSpeedControl";
import { RepeatPill } from "./RepeatControl";

describe("the corner counts on the icon buttons beside Play", () => {
  it("shows a speed other than 1×, and nothing at 1×", () => {
    const { rerender } = render(<SpeedPill playbackRate={1.2} onClick={vi.fn()} />);
    expect(screen.getByText("1.2×")).toBeTruthy();
    rerender(<SpeedPill playbackRate={1} onClick={vi.fn()} />);
    expect(screen.queryByText(/×$/)).toBeNull();
  });

  it("shows the repeats, and nothing when playing once", () => {
    const { rerender } = render(<RepeatPill repeat={{ each: 3, whole: REPEAT_FOREVER }} onClick={vi.fn()} />);
    expect(screen.getByText("3×·∞")).toBeTruthy();
    rerender(<RepeatPill repeat={{ each: 1, whole: 1 }} onClick={vi.fn()} />);
    expect(screen.queryByText(/×|∞/)).toBeNull();
  });
});
