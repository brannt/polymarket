import { describe, it, expect } from "vitest";
import {
  formatPrice,
  formatSpread,
  formatLiquidity,
  formatVolume,
  formatTimeToExpiry,
  formatDate,
  formatRelativeTime,
  formatExpiryDate,
  formatCurrency,
} from "../../../src/shared/lib/formatters";

describe("formatPrice", () => {
  it("formats a number to two decimals", () => {
    expect(formatPrice(0.85)).toBe("0.85");
    expect(formatPrice(0.9)).toBe("0.90");
    expect(formatPrice(1)).toBe("1.00");
  });

  it("returns dash for null/undefined", () => {
    expect(formatPrice(null)).toBe("\u2014");
    expect(formatPrice(undefined)).toBe("\u2014");
  });
});

describe("formatSpread", () => {
  it("formats as cents with \u00A2 suffix", () => {
    expect(formatSpread(0.03)).toBe("3.0\u00A2");
    expect(formatSpread(0.1)).toBe("10.0\u00A2");
  });

  it("returns dash for null", () => {
    expect(formatSpread(null)).toBe("\u2014");
  });
});

describe("formatLiquidity", () => {
  it("formats millions with M suffix", () => {
    expect(formatLiquidity(1_500_000)).toBe("$1.5M");
    expect(formatLiquidity(2_000_000)).toBe("$2.0M");
  });

  it("formats thousands with K suffix", () => {
    expect(formatLiquidity(50_000)).toBe("$50K");
    expect(formatLiquidity(1_000)).toBe("$1K");
  });

  it("formats small values without suffix", () => {
    expect(formatLiquidity(500)).toBe("$500");
  });

  it("returns dash for null", () => {
    expect(formatLiquidity(null)).toBe("\u2014");
  });
});

describe("formatVolume", () => {
  it("delegates to formatLiquidity", () => {
    expect(formatVolume(2_000_000)).toBe("$2.0M");
    expect(formatVolume(null)).toBe("\u2014");
  });
});

describe("formatTimeToExpiry", () => {
  it("formats hours under 24 as hours", () => {
    expect(formatTimeToExpiry(5)).toBe("5h");
    expect(formatTimeToExpiry(23)).toBe("23h");
  });

  it("formats sub-hour as <1h", () => {
    expect(formatTimeToExpiry(0)).toBe("<1h");
  });

  it("formats days and hours", () => {
    expect(formatTimeToExpiry(49)).toBe("2d 1h");
  });

  it("formats full days without remainder", () => {
    expect(formatTimeToExpiry(48)).toBe("2d");
  });

  it("formats months for large values", () => {
    expect(formatTimeToExpiry(800)).toBe("1mo");
    expect(formatTimeToExpiry(2000)).toBe("2mo");
  });

  it("returns dash for null", () => {
    expect(formatTimeToExpiry(null)).toBe("\u2014");
  });
});

describe("formatDate", () => {
  it("formats ISO string to readable date", () => {
    const result = formatDate("2025-06-15T14:30:00Z");
    expect(result).toContain("Jun");
    expect(result).toContain("15");
  });

  it("returns dash for null/undefined/invalid", () => {
    expect(formatDate(null)).toBe("\u2014");
    expect(formatDate(undefined)).toBe("\u2014");
    expect(formatDate("not-a-date")).toBe("\u2014");
  });
});

describe("formatRelativeTime", () => {
  it("returns dash for null", () => {
    expect(formatRelativeTime(null)).toBe("\u2014");
  });

  it("returns 'just now' for very recent times", () => {
    const now = new Date().toISOString();
    expect(formatRelativeTime(now)).toBe("just now");
  });

  it("returns dash for invalid date", () => {
    expect(formatRelativeTime("invalid")).toBe("\u2014");
  });
});

describe("formatExpiryDate", () => {
  it("formats to month day year", () => {
    const result = formatExpiryDate("2025-12-31T00:00:00Z");
    expect(result).toContain("Dec");
    expect(result).toContain("31");
    expect(result).toContain("2025");
  });


  it("formats future dates correctly (regression: formatRelativeTime showed 'just now')", () => {
    // Use mid-day to avoid timezone boundary issues
    const futureDate = "2027-06-15T12:00:00Z";
    const result = formatExpiryDate(futureDate);
    expect(result).toContain("Jun");
    expect(result).toContain("15");
    expect(result).toContain("2027");
    // Verify formatRelativeTime would be WRONG for this use case
    expect(formatRelativeTime(futureDate)).toBe("just now");
  });

  it("returns dash for null", () => {
    expect(formatExpiryDate(null)).toBe("\u2014");
  });
});

describe("formatCurrency", () => {
  it("formats to USD", () => {
    expect(formatCurrency(1234.56)).toBe("$1,234.56");
  });

  it("returns n/a for null", () => {
    expect(formatCurrency(null)).toBe("n/a");
  });
});
