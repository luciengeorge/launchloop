import { describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import { BLOG_POSTS } from "@/lib/blog";
import { GUIDES, guide, guidePath } from "@/lib/guides";
import { llmsText } from "@/lib/llms";
import { cardPages, guidePage, indexablePages } from "@/lib/pages";
import { SITE } from "@/lib/site";

vi.mock("@/lib/newsletter-flag-server", () => ({ isNewsletterCalendarOn: async () => false }));

const BASE = "https://launchloop.test";
const DASHES = /[\u2013\u2014]/;

describe("guide registry", () => {
  it.each(GUIDES.map((g) => [g.slug, g] as const))("%s has metadata inside the SEO limits", (_slug, g) => {
    const title = `${g.metaTitle} · ${SITE.name}`;
    expect(title.length, title).toBeGreaterThanOrEqual(50);
    expect(title.length, title).toBeLessThanOrEqual(59);
    expect(g.description.length, g.description).toBeGreaterThanOrEqual(138);
    expect(g.description.length, g.description).toBeLessThanOrEqual(158);
    expect(`${g.title} ${g.metaTitle} ${g.description}`).not.toMatch(DASHES);
    expect(g.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("gives every guide a first-publication date that never comes after its last update", () => {
    // From the commit that first added each guide's page (git log --diff-filter=A).
    const firstPublished: Record<string, string> = {
      "product-hunt-launch-checklist": "2026-10-15",
      "how-to-launch-a-vibe-coded-app": "2026-10-15",
      "show-hn-launch-checklist": "2026-10-18",
      "how-to-write-a-product-hunt-tagline": "2026-10-18",
      "how-to-promote-on-reddit": "2026-10-19",
      "how-to-write-a-show-hn-post": "2026-10-20",
    };
    for (const g of GUIDES) {
      expect(g.published, g.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(g.published <= g.updated, g.slug).toBe(true);
      if (firstPublished[g.slug]) expect(g.published, g.slug).toBe(firstPublished[g.slug]);
    }
    expect(guide("product-hunt-launch-checklist")).toMatchObject({ published: "2026-10-15", updated: "2026-12-09" });
  });

  it("has unique slugs, meta titles and descriptions, including against blog posts", () => {
    const all = [...GUIDES, ...BLOG_POSTS];
    for (const key of ["slug", "metaTitle", "description"] as const) expect(new Set(all.map((g) => g[key])).size, key).toBe(all.length);
  });
});

describe("Show HN post guide", () => {
  const g = guide("how-to-write-a-show-hn-post");

  it("is registered with the writing-focused title and keyword", () => {
    expect(g).toBeDefined();
    expect(g.title).toBe("How to write a Show HN post");
    expect(`${g.metaTitle} · ${SITE.name}`).toBe("Show HN post: title format, text and replies · LaunchLoop");
    expect(g.description).toMatch(/^What a Show HN is and how to write one /);
  });

  it("gets an article page with its own share image and card", () => {
    const page = guidePage(g);
    expect(page).toMatchObject({ path: "/how-to-write-a-show-hn-post", type: "article", updated: "2026-12-14" });
    expect(page.image.url).toBe("/og/how-to-write-a-show-hn-post");
    expect(cardPages()).toContainEqual({ slug: "how-to-write-a-show-hn-post", card: { eyebrow: "Guide", headline: "How to write a Show HN post" } });
  });

  it("is in the sitemap and llms.txt, alongside the Show HN checklist", async () => {
    expect(indexablePages().filter((p) => p.path === guidePath(g))).toHaveLength(1);
    const entries = await sitemap();
    expect(entries.find((e) => e.url.endsWith("/how-to-write-a-show-hn-post"))?.lastModified).toBe("2026-12-14");
    expect(entries.find((e) => e.url.endsWith("/show-hn-launch-checklist"))?.lastModified).toBe("2026-10-20");
    for (const promo of [true, false]) {
      const text = llmsText(BASE, false, promo);
      expect(text).toContain(`[How to write a Show HN post](${BASE}/how-to-write-a-show-hn-post)`);
      expect(text).toContain(`${BASE}/show-hn-launch-checklist`);
    }
  });
});
