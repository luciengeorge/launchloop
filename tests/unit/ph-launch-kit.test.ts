import { describe, expect, it } from "vitest";
import { LIMITS } from "@/lib/limits";
import { llmsText } from "@/lib/llms";
import { indexablePages, PAGES } from "@/lib/pages";
import { LAUNCHLOOP_ROW, PH_KIT_H1, PH_COMPETITORS, PH_FIELD_ROWS, PH_KIT_CHECKED, PH_KIT_FAQ, PH_KIT_SOURCES, PH_LIMITS } from "@/lib/ph-launch-kit";
import { HOME_FAQ, FAQ } from "@/lib/site";

const page = PAGES.productHuntLaunchKit;

describe("/product-hunt-launch-kit page registry entry", () => {
  it("uses the agreed title as the H1, a meta title in the site's 50 to 59 character band, and a description in its band", () => {
    expect(page.path).toBe("/product-hunt-launch-kit");
    expect(PH_KIT_H1).toBe("Product Hunt launch kit generator: tagline, description and maker comment from your repo");
    expect(page.title).toBe("Product Hunt launch kit generator from your GitHub repo");
    expect(page.absoluteTitle).toBe(true);
    expect(page.title.length).toBeGreaterThanOrEqual(50);
    expect(page.title.length).toBeLessThanOrEqual(59);
    expect(page.description.length).toBeGreaterThanOrEqual(138);
    expect(page.description.length).toBeLessThanOrEqual(158);
    expect(page.image.url).toBe("/og/product-hunt-launch-kit");
  });

  it("is in the sitemap pages and in llms.txt", () => {
    expect(indexablePages().some((p) => p.path === page.path)).toBe(true);
    expect(llmsText("https://launchloop.dev", false, false)).toContain("(https://launchloop.dev/product-hunt-launch-kit)");
  });
});

describe("Product Hunt field table", () => {
  it("states the limits Product Hunt's help article gave on the check date", () => {
    expect(PH_KIT_CHECKED).toBe("2026-12-09");
    expect(PH_KIT_SOURCES.phBuildPage).toBe("https://help.producthunt.com/en/articles/17834537-4-build-your-product-page");
    expect(PH_LIMITS).toEqual({ name: 40, tagline: 60, description: 500, launchTags: 3, firstComment: 5000, promoOffer: 25, promoCode: 15 });
  });

  it("the kit caps the page states are the kit's real limits (hard-coded, so a change to LIMITS fails here)", () => {
    expect(LIMITS.phName).toBe(40);
    expect(LIMITS.phTagline).toBe(60);
    expect(LIMITS.phDescription).toBe(260);
    expect(LIMITS.phMakerComment).toBe(1000);
  });

  it("every kit output row states those caps in words", () => {
    const row = (field: string) => PH_FIELD_ROWS.find((r) => r.field === field)?.kitOutput ?? "";
    expect(row("Name")).toContain("trimmed to 40 characters");
    expect(row("Tagline")).toContain("60 characters or fewer");
    expect(row("Description")).toContain("260 characters or fewer");
    expect(row("Launch tags")).toContain("Up to 3 suggested topics");
    expect(row("First comment (maker comment)")).toContain("1,000 characters or fewer");
  });

  it("covers every field the kit writes", () => {
    const fields = PH_FIELD_ROWS.map((r) => r.field);
    expect(fields).toEqual(expect.arrayContaining(["Name", "Tagline", "Description", "Launch tags", "Gallery images", "First comment (maker comment)"]));
  });
});

describe("page copy", () => {
  const strings = [
    PH_KIT_H1,
    page.title,
    page.description,
    ...PH_FIELD_ROWS.flatMap((r) => [r.field, r.phRule, r.kitOutput]),
    ...PH_COMPETITORS.flatMap((c) => [c.name, c.what, c.startsFrom, c.price]),
    ...Object.values(LAUNCHLOOP_ROW),
    ...PH_KIT_FAQ.flatMap((f) => [f.q, f.a]),
  ];

  it("has no dashes used as punctuation", () => {
    for (const s of strings) expect(s, s).not.toMatch(/[\u2012\u2013\u2014\u2015]/);
  });

  it("gives every competitor at least one source on its own domain", () => {
    expect(PH_COMPETITORS.map((c) => c.name)).toEqual(["StartKitz", "PH LaunchKit", "Postjet"]);
    const hosts: Record<string, string> = { StartKitz: "startkitz.com", "PH LaunchKit": "phlaunchkit.com", Postjet: "postjet.io" };
    for (const c of PH_COMPETITORS) {
      expect(c.sources.length).toBeGreaterThan(0);
      for (const s of c.sources) expect(new URL(s.href).hostname).toBe(hosts[c.name]);
    }
  });

  it("FAQ answers carry no kit price, so the JSON-LD needs no promo handling", () => {
    for (const f of PH_KIT_FAQ) expect(`${f.q} ${f.a}`).not.toMatch(/£\d|\{kitPrice\}/);
  });
});

describe("home FAQ source", () => {
  it("HOME_FAQ is the first five FAQ entries, which the home page renders and marks up", () => {
    expect(HOME_FAQ).toHaveLength(5);
    expect(HOME_FAQ).toEqual(FAQ.slice(0, 5));
  });
});
