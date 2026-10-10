import { describe, expect, it } from "vitest";
import { formatDisplayName } from "@/lib/user";

describe("formatDisplayName", () => {
  it("formats standard first and last name to abbreviated surname", () => {
    expect(formatDisplayName("Franco Sánchez")).toBe("Franco S.");
    expect(formatDisplayName("Juan Pérez")).toBe("Juan P.");
  });

  it("handles multi-word names using first name and final surname initial", () => {
    expect(formatDisplayName("Juan Carlos Batman")).toBe("Juan B.");
    expect(formatDisplayName("María Laura González")).toBe("María G.");
  });

  it("handles single name without crashing or adding dot", () => {
    expect(formatDisplayName("Franco")).toBe("Franco");
    expect(formatDisplayName("Mariana")).toBe("Mariana");
  });

  it("formats email addresses gracefully", () => {
    expect(formatDisplayName(null, "franco.sanchez@gmail.com")).toBe("Franco S.");
    expect(formatDisplayName(null, "franco@gmail.com")).toBe("Franco");
  });

  it("falls back to generic title when empty", () => {
    expect(formatDisplayName(null, null)).toBe("Mi cuenta");
    expect(formatDisplayName("", "")).toBe("Mi cuenta");
  });
});
