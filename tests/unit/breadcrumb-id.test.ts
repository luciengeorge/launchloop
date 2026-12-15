import { describe, expect, it } from "vitest";
import { expectedBreadcrumbId } from "../e2e/breadcrumb-id";

const baseURL = "http://127.0.0.1:3417";

describe("expectedBreadcrumbId (the @id rule in seo.spec's breadcrumb test)", () => {
  it("is the canonical + #breadcrumb when the page has a self canonical", () => {
    expect(expectedBreadcrumbId({ path: "/newsletter/1", baseURL, canonical: "http://127.0.0.1:3417/newsletter/1", robots: "index, follow" })).toBe(
      "http://127.0.0.1:3417/newsletter/1#breadcrumb",
    );
    expect(expectedBreadcrumbId({ path: "/faq", baseURL: `${baseURL}/`, canonical: `${baseURL}/faq`, robots: null })).toBe(`${baseURL}/faq#breadcrumb`);
  });

  it("rejects a canonical that isn't the page's own URL", () => {
    expect(() => expectedBreadcrumbId({ path: "/pricing", baseURL, canonical: `${baseURL}/`, robots: "index, follow" })).toThrow(/is not its own URL/);
    expect(() => expectedBreadcrumbId({ path: "/pricing", baseURL, canonical: "https://launchloop.dev/pricing", robots: null })).toThrow(/is not its own URL/);
  });

  it("without a canonical, a noindex page gets its absolute URL (baseURL + path) + #breadcrumb", () => {
    expect(expectedBreadcrumbId({ path: "/newsletter", baseURL, canonical: null, robots: "noindex, follow" })).toBe(`${baseURL}/newsletter#breadcrumb`);
    expect(expectedBreadcrumbId({ path: "/newsletter/1", baseURL, canonical: null, robots: "NOINDEX" })).toBe(`${baseURL}/newsletter/1#breadcrumb`);
  });

  it("without a canonical, an indexable page or one with no robots tag fails", () => {
    expect(() => expectedBreadcrumbId({ path: "/newsletter", baseURL, canonical: null, robots: "index, follow" })).toThrow(/must be noindex/);
    expect(() => expectedBreadcrumbId({ path: "/newsletter", baseURL, canonical: null, robots: null })).toThrow(/must be noindex/);
    expect(() => expectedBreadcrumbId({ path: "/newsletter", baseURL, canonical: null, robots: "noindexed-ish" })).toThrow(/must be noindex/);
  });
});
