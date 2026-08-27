import { describe, expect, it } from "vitest";
import { analyzeName, normalizeName } from "./name-analysis";

const canonical = "Prasanna Karthik Vivekanandan";
const evidence = { expandedEvidence: ["PRASANNA KARTHIK VIVEKANANDAN"] };

describe("deterministic name analysis", () => {
  it("recognizes an exact match", () => expect(analyzeName(canonical, canonical).relationship).toBe("exact_match"));
  it("normalizes case without treating it as a different identity", () => expect(analyzeName(canonical.toUpperCase(), canonical).relationship).toBe("exact_match"));
  it("recognizes token-order differences", () => expect(analyzeName("Karthik Prasanna Vivekanandan", canonical).relationship).toBe("token_order_difference"));
  it("supports an initial only with expanded evidence", () => expect(analyzeName("PRASANNA KARTHIK V", canonical, evidence).relationship).toBe("supported_abbreviation"));
  it("does not expand an unsupported initial", () => {
    const result = analyzeName("PRASANNA KARTHIK V", canonical);
    expect(result.relationship).toBe("partial_representation");
    expect(result.missingEvidence).toHaveLength(1);
  });
  it("flags ambiguous initials for review", () => {
    const result = analyzeName("P KARTHIK", canonical, evidence);
    expect(result.confidenceBand).toBe("requires_review");
    expect(result.automaticDecisionAllowed).toBe(false);
    expect(result.observations.join(" ")).toContain("ambiguous initial");
  });
  it("detects missing name tokens", () => expect(analyzeName("KARTHIK V", canonical, evidence).observations.join(" ")).toContain("not present"));
  it("handles punctuation variations", () => expect(analyzeName("Prasanna, Karthik. Vivekanandan", canonical).relationship).toBe("exact_match"));
  it("uses Unicode normalization", () => expect(normalizeName("ＰＲＡＳＡＮＮＡ　ＫＡＲＴＨＩＫ")).toBe("PRASANNA KARTHIK"));
  it("never permits an automatic decision", () => expect(analyzeName(canonical, canonical).automaticDecisionAllowed).toBe(false));
});
