import { describe, expect, it } from "vitest";
import { PAGES } from "@/lib/pages";
import { FAQ } from "@/lib/site";

// "launch loop" (two words) is the site's largest Search Console query; the homepage names that spelling once in each place.
describe("homepage brand spelling", () => {
  it("title and meta description carry the two-word form, inside the SEO length bands", () => {
    expect(PAGES.home.title).toBe("LaunchLoop (Launch Loop): GitHub repo to launch kit");
    expect(PAGES.home.absoluteTitle).toBe(true);
    expect(PAGES.home.title.length).toBeGreaterThanOrEqual(50);
    expect(PAGES.home.title.length).toBeLessThanOrEqual(59);
    expect(PAGES.home.description).toContain("LaunchLoop (Launch Loop)");
    expect(PAGES.home.description.length).toBeGreaterThanOrEqual(138);
    expect(PAGES.home.description.length).toBeLessThanOrEqual(158);
  });

  it("the What is LaunchLoop? answer opens with the two-word form", () => {
    const item = FAQ.find((f) => f.q === "What is LaunchLoop?");
    expect(item?.a.startsWith("LaunchLoop (sometimes searched as Launch Loop) turns an app you've built")).toBe(true);
  });
});
