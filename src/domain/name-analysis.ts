import type { NameAnalysis } from "./types";

const stripPunctuation = (value: string) => value.replace(/[.,/#!$%^&*;:{}=\-_`~()'’]/g, " ");

export function normalizeName(value: string): string {
  return stripPunctuation(value.normalize("NFKC"))
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleUpperCase("en-IN");
}

export function analyzeName(
  source: string,
  canonical: string,
  options: { expandedEvidence?: string[]; transliterations?: Record<string, string>; historical?: boolean; legalChangeEvidence?: boolean } = {}
): NameAnalysis {
  const normalizedSource = normalizeName(source);
  const normalizedCanonical = normalizeName(canonical);
  const sourceTokens = normalizedSource.split(" ").filter(Boolean);
  const canonicalTokens = normalizedCanonical.split(" ").filter(Boolean);
  const observations: string[] = [];
  const missingEvidence: string[] = [];

  if (normalizedSource === normalizedCanonical) {
    observations.push(source === canonical ? "The names match exactly" : "The names match after case, spacing, Unicode and punctuation normalization");
    return result("exact_match", "supported", observations, missingEvidence, normalizedSource, normalizedCanonical);
  }

  const sameTokens = sourceTokens.length === canonicalTokens.length && sourceTokens.every((token) => canonicalTokens.includes(token));
  if (sameTokens) observations.push("The same tokens appear in a different order");

  const evidence = (options.expandedEvidence ?? []).map(normalizeName);
  const initials = sourceTokens.filter((token) => token.length === 1);
  const sparseInitialRepresentation = initials.length > 0 && sourceTokens.length <= 2 && canonicalTokens.length > sourceTokens.length;
  let supportedInitials = 0;
  for (const initial of initials) {
    const candidates = canonicalTokens.filter((token) => token.startsWith(initial));
    if (!sparseInitialRepresentation && candidates.length === 1 && evidence.some((entry) => entry.includes(candidates[0]))) {
      observations.push(`${initial} is supported as an abbreviation of ${candidates[0]} by expanded source evidence`);
      supportedInitials += 1;
    } else {
      observations.push(`${initial} is an ambiguous initial in this partial representation and is not expanded automatically`);
      missingEvidence.push(`Authoritative evidence linking initial ${initial} to the canonical token`);
    }
  }

  const expandedSourceTokens = sourceTokens.flatMap((token) => {
    if (token.length !== 1) return [token];
    const matches = canonicalTokens.filter((candidate) => candidate.startsWith(token));
    return matches.length === 1 && evidence.some((entry) => entry.includes(matches[0])) ? [matches[0]] : [token];
  });
  const matched = expandedSourceTokens.filter((token) => canonicalTokens.includes(token));
  const missing = canonicalTokens.filter((token) => !expandedSourceTokens.includes(token));
  if (missing.length) observations.push(`Canonical token${missing.length > 1 ? "s" : ""} not present: ${missing.join(", ")}`);

  if (options.historical) observations.push("The source is marked as a historical representation");
  if (options.legalChangeEvidence) observations.push("Legal-change evidence is present");
  if (options.transliterations) {
    const mapped = options.transliterations[normalizedSource];
    if (mapped && normalizeName(mapped) === normalizedCanonical) observations.push("An explicit supplied transliteration mapping connects the representations");
  }

  if (initials.length && supportedInitials === initials.length && missing.length === 0) {
    if (!sameTokens && sourceTokens[0] === "V") observations.unshift("Token order differs from the expanded representation");
    return result("supported_abbreviation", "requires_review", observations, missingEvidence, normalizedSource, normalizedCanonical);
  }
  if (sameTokens) return result("token_order_difference", "requires_review", observations, missingEvidence, normalizedSource, normalizedCanonical);
  if (matched.length >= 1) {
    observations.push("This partial representation needs provenance and officer review");
    return result("partial_representation", "requires_review", observations, missingEvidence, normalizedSource, normalizedCanonical);
  }
  return result("unresolved_ambiguity", "unresolved", observations.length ? observations : ["No deterministic relationship was established"], missingEvidence, normalizedSource, normalizedCanonical);
}

function result(
  relationship: string,
  confidenceBand: NameAnalysis["confidenceBand"],
  observations: string[],
  missingEvidence: string[],
  normalizedSource: string,
  normalizedCanonical: string
): NameAnalysis {
  return { relationship, confidenceBand, observations, missingEvidence, automaticDecisionAllowed: false, normalizedSource, normalizedCanonical };
}
