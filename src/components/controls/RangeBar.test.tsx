import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RangeBar, type MemorizationSummaryProps, type PlayerMode } from "./RangeBar";

const memorization: MemorizationSummaryProps = {
  counts: { memorized: 2, revise: 1, fresh: 3, mistakes: 0 },
  anyRevealed: false,
  onToggleRevealAll: vi.fn(), toReviseCount: 0, onOpenRevise: vi.fn(),
};

const renderBar = (mode: PlayerMode) =>
  render(
    <RangeBar
      ayatRange={[1, 6]}
      numberOfAyats={6}
      onRangeChange={vi.fn()}
      isBookmarked={false}
      onToggleBookmark={vi.fn()}
      bookmarkCount={0}
      onOpenBookmarks={vi.fn()}
      mode={mode}
      onModeChange={vi.fn()}
      memorization={memorization}
    />
  );

describe("RangeBar memorization summary", () => {
  it("is left out in Read mode, where its counts and Show all do nothing", () => {
    renderBar("read");
    expect(screen.queryByRole("button", { name: /show all/i })).toBeNull();
  });

  it("is shown in Memorize mode", () => {
    renderBar("memorize");
    expect(screen.getByRole("button", { name: /show all/i })).toBeTruthy();
  });
});
