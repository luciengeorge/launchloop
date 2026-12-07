import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/newsletter-flag-server", () => ({ isNewsletterCalendarOn: async () => true }));

const { default: nextConfig } = await import("../../next.config");
const { default: sitemap } = await import("@/app/sitemap");
const { cardPages, indexablePages } = await import("@/lib/pages");

describe("the discontinued Directory Launch Pack", () => {
  it("/directory-pack and /directory-pack/ redirect permanently to /free-startup-directories; buyers' access links don't", async () => {
    const redirects = (await nextConfig.redirects?.()) ?? [];
    const pack = redirects.filter((r) => r.source.startsWith("/directory-pack"));
    expect(pack).toEqual([
      { source: "/directory-pack", destination: "/free-startup-directories", permanent: true },
      { source: "/directory-pack/", destination: "/free-startup-directories", permanent: true },
    ]);
  });

  it("its old /og/directory-pack share card redirects permanently to the free list's card", async () => {
    const redirects = (await nextConfig.redirects?.()) ?? [];
    expect(redirects.filter((r) => r.source.startsWith("/og/"))).toEqual([
      { source: "/og/directory-pack", destination: "/og/free-startup-directories", permanent: true },
    ]);
    expect(cardPages().map((c) => c.slug)).toContain("free-startup-directories");
  });

  it.each([false, true])("is not an indexable page or share card (calendar reward %s)", (calendarReward) => {
    expect(indexablePages({ calendarReward }).map((p) => p.path)).not.toContain("/directory-pack");
    expect(cardPages().map((c) => c.slug)).not.toContain("directory-pack");
  });

  it("is not in the sitemap", async () => {
    const urls = (await sitemap()).map((entry) => new URL(entry.url).pathname);
    expect(urls).toContain("/free-startup-directories");
    expect(urls.filter((u) => u.startsWith("/directory-pack"))).toEqual([]);
  });
});
