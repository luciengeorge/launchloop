import { BLOG_POSTS, blogUpdated, postPath, type BlogPost } from "@/lib/blog";
import { GUIDES, guidePath, LAUNCH_CALENDAR, type Guide } from "@/lib/guides";
import { issuePath, NEWSLETTER_ISSUES, NEWSLETTER_PATH, type NewsletterIssue } from "@/lib/newsletter-issues";
import type { ShareCard } from "@/lib/og-card";
import { SITE } from "@/lib/site";
import { TOOLS, type Tool } from "@/lib/tools";

/**
 * An indexable public page. The sitemap, page metadata, share images and the hub pages all read from this shape,
 * so a page added here (or to GUIDES / TOOLS) is wired up everywhere at once.
 */
export type SitePage = {
  path: string;
  /** Meta title. The root template appends " · LaunchLoop" unless absoluteTitle is set, so aim for 37 to 46 characters here (50 to 59 in all). No kit price (see SITE). */
  title: string;
  absoluteTitle?: boolean;
  /** Meta description, 138 to 158 characters. No kit price (see SITE). */
  description: string;
  /** Last significant change to the page's main content (YYYY-MM-DD). Drives the sitemap lastmod: bump it when the copy changes. */
  updated: string;
  type: "website" | "article";
  /** 1200×630 share image. */
  image: { url: string; alt: string };
  /** Text for the generated share image served at /og/<slug>. */
  card?: ShareCard;
};

type CorePage = Omit<SitePage, "type" | "image"> & { card: ShareCard };

const core = (page: CorePage): SitePage => ({ ...page, type: "website", image: { url: `/og${page.path}`, alt: `${page.card.headline} · ${SITE.name}` } });

export const PAGES = {
  home: {
    path: "/",
    title: `${SITE.name} (Launch Loop): GitHub repo to launch kit`,
    absoluteTitle: true,
    description:
      "Paste a GitHub repo or live URL and LaunchLoop (Launch Loop) drafts landing page copy, Product Hunt post, X thread, LinkedIn post and images. Free preview.",
    updated: "2026-12-09",
    type: "website",
    image: { url: "/opengraph-image", alt: `${SITE.name}: ${SITE.tagline}` },
  },
  pricing: core({
    path: "/pricing",
    title: "Pricing: free preview and a one-off launch kit",
    description:
      "Try LaunchLoop free, then pay once for a full launch kit: landing copy, Product Hunt post, X thread, LinkedIn post and images. Ship Loop has a free waitlist.",
    updated: "2026-10-19",
    card: { eyebrow: "Pricing", headline: "Try it free. Pay once to launch." },
  }),
  shipLoop: core({
    path: "/ship-loop",
    title: "Ship Loop: draft posts for every release",
    description:
      "Coming soon: Ship Loop drafts an X post, LinkedIn post, changelog blurb and image for every release. Join the free waitlist, we'll email you when it launches.",
    updated: "2026-10-19",
    card: { eyebrow: "Ship Loop · Coming soon", headline: "Draft posts and an image for every release" },
  }),
  faq: core({
    path: "/faq",
    title: "FAQ: launch kits, character limits and refunds",
    description: "How LaunchLoop reads your repo, where its launch advice comes from, what you get in the Launch Kit, the limits it enforces, refunds and Ship Loop.",
    updated: "2026-12-09",
    card: { eyebrow: "FAQ", headline: "Launch kits, character limits and refunds" },
  }),
  guides: core({
    path: "/guides",
    title: "Launch guides for indie makers and vibe coders",
    description:
      "Free guides for launching an app built with Cursor, Lovable, Bolt or v0: Product Hunt and Show HN prep, Reddit rules, launch copy and the SEO basics.",
    updated: "2026-10-20",
    card: { eyebrow: "Guides", headline: "Launch guides for indie makers" },
  }),
  blog: core({
    path: "/blog",
    title: "Blog: sourced launch how-tos for indie makers",
    description:
      "Launch how-tos for indie makers, built on each platform's own rules and guidance, with every rule quoted and linked to its source, so you can check it.",
    updated: blogUpdated(),
    card: { eyebrow: "Blog", headline: "Launch how-tos from each platform's own pages" },
  }),
  tools: core({
    path: "/tools",
    title: "Free launch tools for makers and indie hackers",
    description:
      "Free launch tools with no sign-up: check your Product Hunt tagline and Show HN title against each site's rules, and preview your link's share card.",
    updated: "2026-10-27",
    card: { eyebrow: "Free tools", headline: "Free launch tools, no sign-up" },
  }),
  privacy: core({
    path: "/privacy",
    title: "Privacy policy: what we collect and why",
    description:
      "What data LaunchLoop collects when you preview or buy a launch kit, why we need it, who we share it with, how long we keep it and how to use your rights.",
    updated: "2026-10-27",
    card: { eyebrow: "Privacy", headline: "What we collect and why" },
  }),
  productHuntLaunchKit: core({
    path: "/product-hunt-launch-kit",
    title: "Product Hunt launch kit generator from your GitHub repo",
    absoluteTitle: true,
    description:
      "Paste a GitHub repo or live URL and LaunchLoop drafts your Product Hunt name, tagline, description, topics and maker comment. See each field's limit.",
    updated: "2026-12-09",
    card: { eyebrow: "Product Hunt launch kit", headline: "Tagline, description and maker comment from your repo" },
  }),
  freeDirectories: core({
    path: "/free-startup-directories",
    title: "Free startup directories to launch on, 2026",
    description: "A free top-20 of startup directories you can submit to in 2026, with queues, badge rules and the date we last checked. No invented traffic figures.",
    updated: "2026-12-04",
    card: { eyebrow: "Free list", headline: "Free startup directories: 20 places to launch in 2026" },
  }),
  terms: core({
    path: "/terms",
    title: "Terms of service: previews, kits and refunds",
    description:
      "The terms for using LaunchLoop: the free preview and its limits, buying a Launch Kit, refunds within 14 days, and the free Ship Loop waitlist.",
    updated: "2026-10-19",
    card: { eyebrow: "Terms", headline: "Previews, kits and refunds" },
  }),
} satisfies Record<string, SitePage>;

export function guidePage(g: Guide): SitePage {
  const path = guidePath(g);
  return {
    path,
    title: g.metaTitle,
    description: g.description,
    updated: g.updated,
    type: "article",
    image: { url: `/og${path}`, alt: `${g.title} · ${SITE.name}` },
    card: { eyebrow: "Guide", headline: g.title },
  };
}

/** Posts live under /blog/<slug>, but their share image is /og/<slug> like every other card. */
export function postPage(p: BlogPost): SitePage {
  return {
    path: postPath(p),
    title: p.metaTitle,
    description: p.description,
    updated: p.updated,
    type: "article",
    image: { url: `/og/${p.slug}`, alt: `${p.title} · ${SITE.name}` },
    card: { eyebrow: "Blog", headline: p.title },
  };
}

export function toolPage(t: Tool): SitePage {
  return { path: t.path, title: t.metaTitle, description: t.description, updated: t.updated, type: "website", image: { url: `${t.path}/opengraph-image`, alt: t.imageAlt } };
}

export const NEWSLETTER_PAGE: SitePage = core({
  path: NEWSLETTER_PATH,
  title: "Weekly launch teardowns: sample issues",
  description:
    "One launch teardown a week, by email: a real launch, what worked, what didn't and what you can copy. Read a sample issue before you sign up.",
  updated: "2026-11-06",
  card: { eyebrow: "Newsletter", headline: "Weekly launch teardowns" },
});

/** An issue's share image is /og/newsletter-<n>: the card route takes one path segment. */
export function issuePage(issue: NewsletterIssue): SitePage {
  return {
    path: issuePath(issue),
    title: issue.metaTitle,
    description: issue.metaDescription ?? issue.preview,
    updated: issue.updated,
    type: "article",
    image: { url: `/og/newsletter-${issue.number}`, alt: `${issue.subject} · ${SITE.name}` },
    card: { eyebrow: `Newsletter · Issue ${issue.number}`, headline: issue.subject },
  };
}

/**
 * The pages newsletter-calendar-reward publishes: the calendar and the newsletter archive. The routes always exist (a
 * welcome email already sent still links the calendar after a kill), but they're noindex and out of the sitemap while
 * the flag is off.
 */
export function calendarRewardPages(): SitePage[] {
  return [guidePage(LAUNCH_CALENDAR), NEWSLETTER_PAGE, ...NEWSLETTER_ISSUES.map(issuePage)];
}

/**
 * Every page that belongs in the sitemap. Redirect aliases, noindex pages and robots-disallowed paths must never be added.
 * `calendarReward` is isNewsletterCalendarOn(): off leaves out calendarRewardPages(), which are noindex then.
 */
export function indexablePages({ calendarReward = false }: { calendarReward?: boolean } = {}): SitePage[] {
  return [...Object.values(PAGES), ...TOOLS.map(toolPage), ...GUIDES.map(guidePage), ...BLOG_POSTS.map(postPage), ...(calendarReward ? calendarRewardPages() : [])];
}

/** Pages with a generated share image, keyed by the single path segment of their /og/<slug> image URL. Flag or not, so a share card never 404s. */
export function cardPages(): { slug: string; card: ShareCard }[] {
  return indexablePages({ calendarReward: true }).flatMap((p) => (p.card ? [{ slug: p.image.url.replace(/^\/og\//, ""), card: p.card }] : []));
}
