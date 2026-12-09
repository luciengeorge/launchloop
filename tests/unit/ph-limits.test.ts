import { describe, expect, it } from "vitest";
import { contentRubric, enforceContent } from "@/lib/copy";
import type { KitContent } from "@/lib/schema";
import { EXAMPLE_KIT } from "@/lib/example-kit";
import { LIMITS } from "@/lib/limits";
import { PH_FIELD_ROWS, PH_LIMITS } from "@/lib/ph-launch-kit";

// Product Hunt's own limits, from https://help.producthunt.com/en/articles/17834537-4-build-your-product-page (checked 9 Dec 2026).
// Hard-coded on purpose: if either the kit or this record drifts, the test fails.
const PRODUCT_HUNT = { name: 40, tagline: 60, description: 500, topics: 3 } as const;

describe("kit limits vs Product Hunt's own limits", () => {
  it("every kit limit is at or below Product Hunt's", () => {
    expect(LIMITS.phName).toBeLessThanOrEqual(PRODUCT_HUNT.name);
    expect(LIMITS.phTagline).toBeLessThanOrEqual(PRODUCT_HUNT.tagline);
    expect(LIMITS.phDescription).toBeLessThanOrEqual(PRODUCT_HUNT.description);
    expect(LIMITS.phTopics).toBeLessThanOrEqual(PRODUCT_HUNT.topics);
  });

  it("the page's Product Hunt limits match the hard-coded record", () => {
    expect(PH_LIMITS.name).toBe(PRODUCT_HUNT.name);
    expect(PH_LIMITS.tagline).toBe(PRODUCT_HUNT.tagline);
    expect(PH_LIMITS.description).toBe(PRODUCT_HUNT.description);
    expect(PH_LIMITS.launchTags).toBe(PRODUCT_HUNT.topics);
  });
});

describe("the 3-topic cap in copy.ts and the copy that states it", () => {
  const base = EXAMPLE_KIT.content as KitContent;
  const withTopics = (topics: string[]): KitContent => ({ ...base, productHunt: { ...base.productHunt, topics } });
  const five = ["Developer Tools", "Artificial Intelligence", "Productivity", "Design Tools", "Marketing"];

  it("copy.ts caps topics at 3", () => {
    expect(LIMITS.phTopics).toBe(3);
    expect(enforceContent(withTopics(five)).productHunt.topics).toHaveLength(3);
    expect(contentRubric(withTopics(five.slice(0, 4)))).toContain("productHunt.topics has 4 items; use at most 3.");
    expect(contentRubric(withTopics(five.slice(0, 3))).some((p) => p.includes("productHunt.topics"))).toBe(false);
  });

  it("the /product-hunt-launch-kit row says the same cap", () => {
    const row = PH_FIELD_ROWS.find((r) => r.field === "Launch tags")?.kitOutput ?? "";
    expect(row).toContain("Up to 3 suggested topics");
    expect(row).toContain(`Up to ${LIMITS.phTopics} suggested topics`);
  });
});
