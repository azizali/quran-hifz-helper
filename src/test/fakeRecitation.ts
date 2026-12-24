import { vi } from "vitest";

/**
 * Stands in for the <audio>, which jsdom can't play. Its time follows the fake
 * clock, and like a real one it reports it only about four times a second.
 */
export class FakeRecitation extends EventTarget {
  paused = true;
  ended = false;
  playbackRate = 1;
  src = "";
  defaultPlaybackRate = 1;
  setAttribute = vi.fn();
  removeAttribute = vi.fn();
  private at = 0;
  private since = 0;
  private reports?: ReturnType<typeof setInterval>;
  private finish?: ReturnType<typeof setTimeout>;

  constructor(public duration = 0) {
    super();
  }

  get currentTime() {
    if (this.paused) return this.at;
    return Math.min(this.at + ((Date.now() - this.since) / 1000) * this.playbackRate, this.duration);
  }

  set currentTime(time: number) {
    this.at = time;
    this.since = Date.now();
    this.ended = false;
    if (!this.paused) this.scheduleEnd();
  }

  play = vi.fn(async () => {
    if (this.ended) this.at = 0;
    this.ended = false;
    this.since = Date.now();
    this.paused = false;
    this.reports ??= setInterval(() => this.dispatchEvent(new Event("timeupdate")), 250);
    this.scheduleEnd();
    this.dispatchEvent(new Event("play"));
  });

  load() {
    this.at = 0;
    this.ended = false;
  }

  pause() {
    this.at = this.currentTime;
    this.paused = true;
    clearInterval(this.reports);
    this.reports = undefined;
    clearTimeout(this.finish);
    this.dispatchEvent(new Event("pause"));
  }

  private scheduleEnd() {
    clearTimeout(this.finish);
    this.finish = setTimeout(() => {
      this.ended = true;
      this.pause();
      this.dispatchEvent(new Event("ended"));
    }, ((this.duration - this.at) / this.playbackRate) * 1000);
  }
}
