import { describe, expect, it } from "bun:test";
import { formatDuration } from "./audioDuration";

describe("formatDuration", () => {
  it("formats seconds as m:ss or h:mm:ss", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(4.2)).toBe("0:04");
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(599.6)).toBe("10:00");
    expect(formatDuration(3661)).toBe("1:01:01");
  });

  it("returns em-dash for invalid or missing durations", () => {
    expect(formatDuration(undefined)).toBe("—");
    expect(formatDuration(null)).toBe("—");
    expect(formatDuration(Number.NaN)).toBe("—");
    expect(formatDuration(Number.POSITIVE_INFINITY)).toBe("—");
    expect(formatDuration(-1)).toBe("—");
  });
});
