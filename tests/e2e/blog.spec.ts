import { expect, type Page, test } from "@playwright/test";
import { BLOG_AUTHOR, BLOG_POSTS, blogPosts, postPath, type BlogPost } from "../../src/lib/blog";
import { GUIDES, guidePath } from "../../src/lib/guides";
import { OG_PREVIEW, TAGLINE_CHECKER } from "../../src/lib/tools";

type JsonLdNode = { "@type": string; [key: string]: unknown };

async function jsonLdNodes(page: Page): Promise<JsonLdNode[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.flatMap((raw) => {
    const data = JSON.parse(raw);
    expect(data["@context"]).toBe("https://schema.org");
    return data["@graph"] ?? [data];
  });
}

function findNode<T>(nodes: JsonLdNode[], type: string): T {
  const node = nodes.find((n) => n["@type"] === type);
  expect(node, type).toBeTruthy();
  return node as unknown as T;
}

const SELF = (path: string) => new RegExp(`^http://127\\.0\\.0\\.1:\\d+${path.replace(/\//g, "\\/")}$`);

/** Per post: links the copy must make, and quotes that must appear verbatim. */
const EXPECT: Record<string, { links: string[]; quotes: string[] }> = {
  "product-hunt-vs-betalist": {
    links: [
      "/#start",
      "/pricing",
      "/tools/product-hunt-tagline-checker",
      "/tools/og-preview",
      "/blog/how-to-launch-on-product-hunt",
      "/blog/how-to-launch-on-betalist",
      "/blog/product-hunt-alternatives",
      "/blog/product-hunt-vs-show-hn",
      "/blog/betalist-vs-uneed",
      "/product-hunt-launch-checklist",
      "/free-startup-directories",
      "https://www.producthunt.com/launch/how-product-hunt-works",
      "https://www.producthunt.com/launch/preparing-for-launch",
      "https://help.producthunt.com/en/articles/17834537-4-build-your-product-page",
      "https://help.producthunt.com/en/collections/19793093-launch-guide",
      "https://help.producthunt.com/en/articles/484932-can-i-submit-an-unreleased-product",
      "https://help.producthunt.com/en/articles/484935-can-i-ask-my-community-friends-family-to-upvote-a-product",
      "https://betalist.com/help",
      "https://betalist.com/criteria",
      "https://betalist.com/agent",
      "https://betalist.com/boost",
      "https://betalist.com/submissions/new",
    ],
    quotes: [
      "Launching costs nothing.",
      "You can submit a product, comment, and reach Product of the Day without spending a cent.",
      "Name (up to 40 characters)",
      "Tagline (up to 60 characters)",
      "Description (up to 500 characters)",
      "You have up to 5,000 characters",
      "Every launch goes live at 12:01 AM Pacific Time on the day you schedule.",
      "When you schedule, pick a date up to 30 days ahead.",
      "We prioritize fully launched products that users can explore and engage with immediately.",
      "Products that only offer an email sign-up are not eligible for the homepage.",
      "Company and brand accounts can't submit launches or comment.",
      "Please don't. People should upvote things they genuinely like or find interesting, not because they were peer pressured to do so.",
      "All submissions are paid. There is no free submission option.",
      "Current plans and prices are shown at the end of the submission form.",
      "If your startup isn't selected, you get a full refund automatically.",
      "$99/week",
      "$199/month",
      "A pre-launch landing page with a waitlist.",
      "We feature around 20 new startups every day.",
      "Each startup gets up to two opportunities to be featured: once pre-launch and once at launch.",
    ],
  },
  "linkedin-product-launch-post": {
    links: [
      "/#start", "/pricing", "/tools/og-preview", "/blog/og-image-size",
      "/blog/chatgpt-vs-product-hunt-launch-kits",
      "https://www.linkedin.com/help/linkedin/answer/a528176",
      "https://www.linkedin.com/help/linkedin/answer/a525301",
      "https://www.linkedin.com/help/linkedin/answer/a521928",
      "https://www.linkedin.com/help/linkedin/answer/a6233775",
    ],
    quotes: ["Posts can contain up to 3,000 characters."],
  },
  "chatgpt-vs-product-hunt-launch-kits": {
    links: [
      "/#start",
      "/pricing",
      "/tools/product-hunt-tagline-checker",
      "/how-to-write-a-product-hunt-tagline",
      "/blog/product-hunt-launch-tools",
      "/blog/launchloop-alternatives",
      "/blog/how-to-launch-on-product-hunt",
      "/product-hunt-launch-checklist",
      "/tools/og-preview",
      "https://github.com/pmndrs/zustand",
      "https://github.com/pmndrs/zustand/tree/9fed2eb2f3af672da9f7bf694b996df3831fc207",
      "https://zustand.docs.pmnd.rs",
      "https://startkitz.com/",
      "https://startkitz.com/product-hunt-launch-kit",
      "https://www.overnightcut.com/tools/launch-copy-writer",
      "https://shipproof.io/tools/launch-copy",
      "https://www.producthunt.com/launch/preparing-for-launch",
      "https://help.producthunt.com/en/articles/17834537-4-build-your-product-page",
      "https://web.archive.org/web/20261020131559/https://help.producthunt.com/en/articles/17350772-launch-guide",
      "https://help.producthunt.com/en/articles/479557-how-to-post-a-product",
      "https://launchloop.dev/blog/product-hunt-launch-tools",
      "https://launchloop.dev/pricing",
    ],
    quotes: [
      "Tagline (up to 60 characters)",
      "Description (up to 500 characters)",
      "260 characters max",
      "within 260 characters",
      "You have up to 5,000 characters",
      "State management in React, minus the boilerplate. 🐻",
      "Simple, fast, and scalable state management for React.",
      "Less boilerplate. More building. Meet Zustand.",
      "Your React app's state, under control.",
      "The bear necessities of state management.",
      "Hook-based React state without providers or boilerplate",
      "Simplify State",
      "Streamline React with Zustand",
      "Zustand: Simplifying React state management with a minimal API.",
      "Zustand manages state in React apps with a small, fast, minimal API",
      "Manages state in React apps with a small, fast, minimal API",
      "Manages state in React apps with a small, fast, minimal API for React developers",
      "Zustand manages state in React apps with a small, fast, minimal API. Built for React developers.",
      "Turn every launch into lasting social proof",
      "Zustand makes state management refreshingly simple.",
    ],
  },
  "product-hunt-launch-tools": {
    links: [
      "/blog/chatgpt-vs-product-hunt-launch-kits",
      "/blog/launchloop-alternatives",
      "/blog/how-to-launch-on-product-hunt",
      "/blog/product-hunt-alternatives",
      "/tools/product-hunt-tagline-checker",
      "/tools/og-preview",
      "/product-hunt-launch-checklist",
      "/how-to-write-a-product-hunt-tagline",
      "/#start",
      "/pricing",
      "https://github.com/emilkowalski/sonner",
      "https://github.com/emilkowalski/sonner/tree/8e4662b39255120b62138312058f5d77c0139a5e",
      "https://web.archive.org/web/20261020131559/https://help.producthunt.com/en/articles/17350772-launch-guide",
      "https://help.producthunt.com/en/articles/479557-how-to-post-a-product",
      "https://www.producthunt.com/launch/preparing-for-launch",
      "https://launchloop.dev/pricing",
      "https://startkitz.com/",
      "https://shipproof.io/tools/launch-copy",
      "https://phlaunchkit.com/tools/product-hunt-tagline-generator",
      "https://chatgpt.com/pricing",
      "https://screenhance.com/product-hunt-gallery-generator",
      "https://mydentify.com/tools/launch-image-listing-asset-pack",
      "https://perspecto.io/product-hunt-mockup-generator",
      "https://www.whixframe.com/tools/product-hunt-gallery-generator",
      "https://getmarketingpack.com/product-hunt-launch-kit",
    ],
    quotes: [
      "tagline caps at 60 characters",
      "260 characters max",
      "within 260 characters",
      "Description (max 500 characters)",
      "The recommended size for images in the gallery is 1270x760.",
      "The gallery will need 2+ images before it is viewable.",
      "Toast notifications for React with built-in animations",
      "Effortless notification customization for React developers seeking flexibility.",
      "Beautiful toast notifications for React, made simple.",
      "Opinionated toasts for React",
      "Input buffer contains unsupported image format",
      "An opinionated toast component for React.",
    ],
  },
  "how-to-launch-on-betalist": {
    links: [
      "/blog/betalist-vs-uneed",
      "/blog/how-to-launch-on-product-hunt",
      "/blog/how-to-launch-on-indie-hackers",
      "/product-hunt-launch-checklist",
      "/how-to-write-a-show-hn-post",
      "/how-to-promote-on-reddit",
      "/how-to-write-a-product-hunt-tagline",
      "/how-to-launch-a-vibe-coded-app",
      "/blog/product-hunt-alternatives",
      "/tools/og-preview",
      "https://betalist.com/help",
      "https://betalist.com/criteria",
      "https://betalist.com/help/submitting",
      "https://betalist.com/agent",
      "https://betalist.com/terms/submissions",
      "https://betalist.com/boost",
      "https://guides.betalist.com/designing-your-landing-page",
      "https://help.producthunt.com/en/articles/484932-can-i-submit-an-unreleased-product",
      "https://help.producthunt.com/en/articles/9883485-product-hunt-featuring-guidelines",
      "https://help.producthunt.com/en/articles/2724119-how-to-schedule-a-post",
      "https://www.producthunt.com/launch/how-product-hunt-works",
      "https://www.uneed.best/how-it-works",
      "https://help.uneed.best/common-questions-and-issues/what-we-accept",
      "https://news.ycombinator.com/showhn.html",
      "/blog/product-hunt-vs-betalist",
    ],
    quotes: [
      "All submissions are paid. There is no free submission option.",
      "Current plans and prices are shown at the end of the submission form.",
      "Each startup gets up to two opportunities to be featured: once pre-launch and once at launch.",
      "We feature around 20 new startups every day.",
      "Lite: featured within about 14 days. Standard: featured within about 3 days. Premium: featured within about 1 day.",
      "Most submissions wait days or weeks before publishing",
      "Priority listing guarantees faster review, not acceptance or any specific results.",
      "your startup may be featured on any day including weekends and holidays.",
      "All plans include a do-follow backlink if featured, and a full refund if not selected.",
      "Products that only offer an email sign-up are not eligible for the homepage.",
      "will not be indexed on the site, and no users will be able to upvote it until the scheduled time.",
      "Product Hunt is free for everyone to use.",
      "If it's behind a waitlist, an invite code, or a sales call, we can't review it",
      "Don't post landing pages or fundraisers.",
    ],
  },
  "how-to-launch-on-product-hunt": {
    links: [
      "/blog/product-hunt-vs-show-hn",
      "/product-hunt-launch-checklist",
      "/how-to-write-a-product-hunt-tagline",
      "/tools/product-hunt-tagline-checker",
      "/how-to-launch-a-vibe-coded-app",
      "https://web.archive.org/web/20261020131559/https://help.producthunt.com/en/articles/17350772-launch-guide",
      "https://help.producthunt.com/en/articles/479557-how-to-post-a-product",
      "https://help.producthunt.com/en/articles/3615694-community-guidelines",
      "https://help.producthunt.com/en/articles/484935-can-i-ask-my-community-friends-family-to-upvote-a-product",
      "https://help.producthunt.com/en/articles/2724119-how-to-schedule-a-post",
      "https://www.producthunt.com/launch/how-product-hunt-works",
      "https://www.producthunt.com/launch/before-launch",
      "/blog/product-hunt-vs-betalist",
    ],
    quotes: [
      "never ask outright for upvotes or run anything that requires them. It breaks Product Hunt's rules and can get your launch disqualified.",
      "You can and should hunt your own product. There's no need for a special hunter.",
      "Every launch goes live at 12:01 AM Pacific on its scheduled date, so plan around that window.",
      "Hunting is just posting. A hunter can be anybody with a personal Product Hunt account. That can be you, your co-makers, or an enthusiastic user.",
    ],
  },
  "how-to-launch-on-indie-hackers": {
    links: [
      "/how-to-promote-on-reddit",
      "/show-hn-launch-checklist",
      "https://www.indiehackers.com/about",
      "https://www.indiehackers.com/terms",
      "https://www.indiehackers.com/post/tips-for-making-successful-posts-on-indie-hackers-b04454a57a",
      "https://www.indiehackers.com/post/how-do-you-make-a-successful-post-on-indie-hackers-f6745260fd",
    ],
    quotes: [
      "Start interesting discussions, ask useful questions, teach people what you've learned, and share links to relevant resources.",
      "One-sided announcements are boring.",
      "Our ranking algorithm rewards posts that generate discussion and have more comments.",
    ],
  },
  "og-image-size": {
    links: [
      "/tools/og-preview",
      "/product-hunt-launch-checklist#images",
      "/blog/how-to-launch-on-product-hunt",
      "/how-to-write-a-product-hunt-tagline",
      "https://www.linkedin.com/help/linkedin/answer/a521928",
      "https://www.linkedin.com/post-inspector/",
      "https://ogp.me/",
      "https://developers.facebook.com/documentation/sharing/webmasters/images",
      "https://web.archive.org/web/20260112050218/https://developer.x.com/en/docs/x-for-websites/cards/overview/summary-card-with-large-image",
      "https://docs.slack.dev/messaging/unfurling-links-in-messages",
      "https://docs.discord.com/developers/link-previews/overview",
    ],
    quotes: [
      "Minimum image dimensions: 1200 (w) x 627 (h) pixels",
      "Use images that are at least 1200 x 630 pixels for the best display on high resolution devices.",
      "Images for this Card support an aspect ratio of 2:1 with minimum dimensions of 300x157 or maximum of 4096x4096 pixels.",
      "Slack crawls the URL, looks for common OpenGraph and X (formerly known as Twitter) Card metadata, and renders some micro-approximation of the content.",
      "If the page specifies an og:image it should specify og:image:alt.",
    ],
  },
  "product-hunt-alternatives": {
    links: [
      "/blog/product-hunt-vs-show-hn",
      "/blog/betalist-vs-uneed",
      "/how-to-write-a-show-hn-post",
      "/show-hn-launch-checklist",
      "/how-to-promote-on-reddit",
      "/blog/how-to-launch-on-indie-hackers",
      "/blog/how-to-launch-on-product-hunt",
      "/product-hunt-launch-checklist",
      "/tools/product-hunt-tagline-checker",
      "/tools/og-preview",
      "https://betalist.com/help",
      "https://betalist.com/criteria",
      "https://devhunt.org/faq",
      "https://news.ycombinator.com/showhn.html",
      "https://www.uneed.best/how-it-works",
      "https://help.peerlist.io/individual/launchpad/guidelines-faqs",
      "https://fazier.com/submit",
      "https://www.tinystartups.com/terms",
      "https://microlaunch.net/premium",
      "/blog/product-hunt-vs-betalist",
    ],
    quotes: [
      "All submissions are paid. There is no free submission option.",
      "Each startup gets up to two opportunities to be featured: once pre-launch and once at launch.",
      "Launched months or years ago",
      "Newsletter slot (70k+ subscribers)",
      "DevHunt is a launchpad for developer tools, built by developers.",
      "Show HN is for something you've made that other people can play with.",
      "Submitting is not scheduling.",
      "at least 30 days out, at the back of the line.",
      "pick the exact date you want. Published with a do-follow backlink for life, no minimum upvote score.",
      "Anyone with a Verified Peerlist profile can launch their products on Peerlist Launchpad.",
      "Products rank over 1 month",
      "Launching is free; Skip the queue (£29) puts you in the next Monday batch",
      "All sales are final. We do not offer refunds.",
    ],
  },
  "product-hunt-vs-show-hn": {
    links: [
      "/tools/product-hunt-tagline-checker",
      "/tools/show-hn-title-checker",
      "/blog/product-hunt-launch-tools",
      "/blog/how-to-launch-on-product-hunt",
      "/blog/how-to-launch-on-betalist",
      "/blog/betalist-vs-uneed",
      "/blog/how-to-launch-on-indie-hackers",
      "/blog/product-hunt-alternatives",
      "/how-to-write-a-show-hn-post",
      "/show-hn-launch-checklist",
      "/product-hunt-launch-checklist",
      "/#start",
      "/pricing",
      "https://news.ycombinator.com/showhn.html",
      "https://news.ycombinator.com/newsguidelines.html",
      "https://web.archive.org/web/20261020131559/https://help.producthunt.com/en/articles/17350772-launch-guide",
      "https://www.producthunt.com/launch/preparing-for-launch",
      "https://www.producthunt.com/launch/how-product-hunt-works",
      "https://help.producthunt.com/en/articles/484935-can-i-ask-my-community-friends-family-to-upvote-a-product",
      "https://github.com/emilkowalski/sonner",
    ],
    quotes: [
      "If your work isn't ready for users to try out, please don't do a Show HN.",
      "Off topic: blog posts, sign-up pages, newsletters, lists, and other reading material.",
      "Don't post landing pages or fundraisers.",
      "Please don't ask friends to upvote or comment. That's not ok on HN.",
      "Tagline (up to 60 characters)",
      "Please don't. People should upvote things they genuinely like or find interesting, not because they were peer pressured to do so.",
      "Launching costs nothing.",
    ],
  },
  "launchloop-alternatives": {
    links: [
      "/blog/chatgpt-vs-product-hunt-launch-kits",
      "/#start",
      "/pricing",
      "/tools/product-hunt-tagline-checker",
      "/blog/product-hunt-launch-tools",
      "/blog/product-hunt-alternatives",
      "/blog/product-hunt-vs-show-hn",
      "/blog/betalist-vs-uneed",
      "https://startkitz.com/",
      "https://www.overnightcut.com/",
      "https://phlaunchkit.com/tools/product-hunt-tagline-generator",
      "https://getmarketingpack.com/product-hunt-launch-kit",
      "https://launchloop.dev/blog/product-hunt-launch-tools",
    ],
    quotes: [
      "Free to generate. No account required.",
      "Free $0 one-time",
      "Product video studio for software teams",
    ],
  },
  "betalist-vs-uneed": {
    links: [
      "/blog/product-hunt-alternatives",
      "/blog/how-to-launch-on-betalist",
      "/blog/product-hunt-vs-show-hn",
      "https://betalist.com/help",
      "https://betalist.com/criteria",
      "https://betalist.com/agent",
      "https://betalist.com/boost",
      "https://betalist.com/submissions/new",
      "https://www.uneed.best/how-it-works",
      "https://www.uneed.best/pricing",
      "https://help.uneed.best/common-questions-and-issues/what-we-accept",
    ],
    quotes: [
      "All submissions are paid. There is no free submission option.",
      "Current plans and prices are shown at the end of the submission form.",
      "If your startup isn't selected, you get a full refund automatically.",
      "We feature around 20 new startups every day.",
      "Join the free waiting line (free): we assign your launch date automatically, at least 50 days out, on the earliest day with room.",
      "Closed, invite-only or gated products",
      "up to 50 free launches from the waiting line, plus every paid launch (Fast-track, Skip the waiting line and relaunches)",
      "$99 /week",
      "$199 /month",
    ],
  },
  "show-hn-title-checkers-compared": {
    links: [
      "/#start",
      "/pricing",
      "/tools/show-hn-title-checker",
      "/blog/product-hunt-vs-show-hn",
      "/show-hn-launch-checklist",
      "https://news.ycombinator.com/showhn.html",
      "https://news.ycombinator.com/newsguidelines.html",
      "https://launchranked.com/tools/show-hn-title-scorer",
      "https://launchranked.com/blog/how-to-post-a-show-hn",
      "https://reavlo.com/tools/show-hn-title-checker",
      "https://abacklaunch.com/tools/show-hn-title-scorer",
      "https://shipx.live/tools/show-hn-title-scorer",
      "https://discoverlaunches.com/tools/show-hn",
      "https://launchloop.dev/tools/show-hn-title-checker",
    ],
    quotes: [
      "Off topic: blog posts, sign-up pages, newsletters, lists, and other reading material.",
      "If your work isn't ready for users to try out, please don't do a Show HN.",
      'New features and upgrades ("Foo 1.3.1 is out") generally aren\'t substantive enough to be Show HNs. A major overhaul is probably ok.',
      "Join the waitlist for my budgeting app",
      "Gridcast 2.4.1 is out with dark mode",
      "amazing",
    ],
  },

};

test("/blog is a real page now, not a redirect, with every post newest first and a Guides section", async ({ page, request }) => {
  const res = await request.get("/blog", { maxRedirects: 0 });
  expect(res.status()).toBe(200);

  await page.goto("/blog");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Blog");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", SELF("/blog"));
  await expect(page.locator('link[rel="alternate"][type="application/rss+xml"]')).toHaveAttribute("href", SELF("/blog/rss.xml"));

  const entries = page.locator("main ul").first().locator("article");
  await expect(entries).toHaveCount(BLOG_POSTS.length);
  const ordered = blogPosts();
  for (const [i, p] of ordered.entries()) {
    const entry = entries.nth(i);
    await expect(entry.getByRole("link", { name: p.title })).toHaveAttribute("href", postPath(p));
    await expect(entry).toContainText(p.description);
    await expect(entry.locator("time")).toHaveAttribute("datetime", p.published);
    await expect(entry).toContainText(`${p.readingMinutes} min read`);
  }

  const guides = page.locator("section", { has: page.getByRole("heading", { name: "Guides" }) });
  await expect(guides.locator('a[href="/guides"]')).toBeVisible();
  for (const g of GUIDES) await expect(guides.locator(`a[href="${guidePath(g)}"]`)).toBeVisible();
  await expect(guides.locator('a[href="/how-to-launch-a-vibe-coded-app"]')).toBeVisible();

  expect((await jsonLdNodes(page)).map((n) => n["@type"])).toEqual(expect.arrayContaining(["CollectionPage", "BreadcrumbList"]));
  await expect(page.getByRole("navigation", { name: "Free tools and guides" }).locator('a[href="/blog"]')).toBeVisible();
});

test("/blog/rss.xml is valid RSS 2.0 listing every post with absolute URLs", async ({ page, request }) => {
  const res = await request.get("/blog/rss.xml");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/rss+xml");
  const xml = await res.text();

  await page.goto("/blog");
  const feed = await page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    const channel = doc.querySelector("rss > channel");
    return {
      parseError: doc.querySelector("parsererror")?.textContent ?? null,
      version: doc.documentElement.getAttribute("version"),
      root: doc.documentElement.nodeName,
      title: channel?.querySelector(":scope > title")?.textContent,
      link: channel?.querySelector(":scope > link")?.textContent,
      description: channel?.querySelector(":scope > description")?.textContent,
      self: channel?.getElementsByTagNameNS("http://www.w3.org/2005/Atom", "link")[0]?.getAttribute("href"),
      items: Array.from(doc.querySelectorAll("rss > channel > item")).map((item) => ({
        title: item.querySelector("title")?.textContent,
        link: item.querySelector("link")?.textContent,
        guid: item.querySelector("guid")?.textContent,
        description: item.querySelector("description")?.textContent,
        pubDate: item.querySelector("pubDate")?.textContent,
        creator: item.getElementsByTagNameNS("http://purl.org/dc/elements/1.1/", "creator")[0]?.textContent,
      })),
    };
  }, xml);

  expect(feed.parseError).toBeNull();
  expect(feed).toMatchObject({ root: "rss", version: "2.0", title: "LaunchLoop blog" });
  expect(feed.link).toMatch(SELF("/blog"));
  expect(feed.self).toMatch(SELF("/blog/rss.xml"));
  expect(feed.description!.length).toBeGreaterThan(0);
  expect(feed.items.map((i) => i.title)).toEqual(blogPosts().map((p) => p.title));
  for (const [i, p] of blogPosts().entries()) {
    const item = feed.items[i];
    expect(item.link).toMatch(SELF(postPath(p)));
    expect(item.guid).toBe(item.link);
    expect(item.description).toBe(p.description);
    expect(item.creator).toBe(BLOG_AUTHOR.name);
    expect(new Date(item.pubDate!).toISOString().slice(0, 10)).toBe(p.published);
    expect((await request.get(new URL(item.link!).pathname, { maxRedirects: 0 })).status()).toBe(200);
  }
});

test("unknown blog paths are 404s, not redirects to the guides", async ({ request }) => {
  const res = await request.get("/blog/no-such-post", { maxRedirects: 0 });
  expect(res.status()).toBe(404);
});

for (const p of BLOG_POSTS) {
  const path = postPath(p);

  test(`${path} has metadata, BlogPosting, BreadcrumbList and FAQPage JSON-LD, a byline and the CTA`, async ({ page, request }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.title);
    await expect(page).toHaveTitle(`${p.metaTitle} · LaunchLoop`);
    const title = await page.title();
    expect(title.length, title).toBeGreaterThanOrEqual(50);
    expect(title.length, title).toBeLessThanOrEqual(59);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", p.description);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", SELF(path));
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", SELF(path));
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "article");
    await expect(page.locator('link[rel="alternate"][type="application/rss+xml"]')).toHaveAttribute("href", SELF("/blog/rss.xml"));

    await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute("content", SELF(`/og/${p.slug}`));
    const image = await request.get(`/og/${p.slug}`);
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toBe("image/png");

    const byline = page.getByTestId("byline");
    await expect(byline).toContainText(`By ${BLOG_AUTHOR.name}`);
    await expect(byline.locator("time").first()).toHaveAttribute("datetime", p.published);
    await expect(byline).toContainText(`${p.readingMinutes} min read`);

    const nodes = await jsonLdNodes(page);
    const posting = findNode<Record<string, unknown>>(nodes, "BlogPosting");
    expect(posting).toMatchObject({
      headline: p.title,
      description: p.description,
      datePublished: p.published,
      dateModified: p.updated,
      author: { "@type": "Person", name: BLOG_AUTHOR.name },
      publisher: { "@type": "Organization", name: "LaunchLoop" },
    });
    expect(posting.image).toMatch(SELF(`/og/${p.slug}`));
    expect(posting.mainEntityOfPage).toMatch(SELF(path));
    const crumbs = findNode<{ itemListElement: { name: string; item: string }[] }>(nodes, "BreadcrumbList");
    expect(crumbs.itemListElement.map((c) => c.name)).toEqual(["Home", "Blog", p.title]);
    expect(crumbs.itemListElement[2].item).toMatch(SELF(path));
    const faq = findNode<{ mainEntity: unknown[] }>(nodes, "FAQPage");
    expect(faq.mainEntity.length).toBeGreaterThanOrEqual(4);
    await expect(page.locator("article #faq ~ div h3")).toHaveCount(faq.mainEntity.length);

    const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(breadcrumb.getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/blog");

    const article = page.locator("article");
    await expect(article.locator('a[href="/#start"]').first()).toBeVisible();
    await expect(article.locator('a[href="/pricing"]').first()).toBeVisible();

    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toMatch(new RegExp(`<loc>[^<]*${path}</loc>\\s*<lastmod>${p.updated}`));
    for (const llms of ["/llms.txt", "/llms-full.txt"]) {
      const text = await (await request.get(llms)).text();
      expect(text, llms).toContain("## Blog");
      expect(text, llms).toContain(`${path}) (published ${p.published}`);
    }
  });

  test(`${path} has no en or em dashes, an accurate reading time, sources and its contextual links`, async ({ page }) => {
    await page.goto(path);
    const body = page.locator("article > div").first();
    const text = (await page.locator("article").innerText()) + (await page.title()) + ((await page.locator('meta[name="description"]').getAttribute("content")) ?? "");
    expect(text).not.toMatch(/[\u2013\u2014]/);

    const words = (await body.innerText()).split(/\s+/).filter(Boolean).length;
    expect(p.readingMinutes, `${words} words`).toBe(Math.ceil(words / 200));

    await expect(page.locator("h2#sources")).toBeVisible();
    await expect(body).toContainText(/Checked as of (October|November) 2026/);
    const sources = await page.locator("h2#sources ~ ul a").evaluateAll((links) => links.map((a) => a.getAttribute("href")));
    expect(sources.length).toBeGreaterThan(3);
    for (const href of sources) expect(href).toMatch(/^https:\/\//);

    for (const href of EXPECT[p.slug].links) await expect(body.locator(`a[href="${href}"]`).first(), href).toBeVisible();
    for (const quote of EXPECT[p.slug].quotes) await expect(body.locator("q", { hasText: quote }).first(), quote).toBeVisible();
  });
}

test("the alternatives post groups sites by fit, prices each one, and never lists LaunchLoop as a platform", async ({ page }) => {
  await page.goto("/blog/product-hunt-alternatives");
  for (const id of ["at-a-glance", "dev-tools", "early-stage", "general", "communities", "choosing"]) await expect(page.locator(`h2#${id}`)).toBeVisible();
  const sites = ["DevHunt", "Show HN", "BetaList", "r/alphaandbetausers", "Uneed", "Fazier", "Tiny Startups", "Microlaunch", "Peerlist Launchpad", "Indie Hackers", "r/SideProject"];
  const rows = page.locator("#at-a-glance + p + div table tbody tr");
  await expect(rows.locator("th:first-child")).toHaveText(sites);
  for (const id of ["devhunt", "show-hn", "betalist", "alphaandbetausers", "uneed", "fazier", "tiny-startups", "microlaunch", "peerlist", "indie-hackers", "sideproject"]) {
    await expect(page.locator(`h3#${id}`)).toBeVisible();
  }
  await expect(page.locator("article h3", { hasText: "LaunchLoop" })).toHaveCount(0);
  await expect(page.locator("article > div").first()).toContainText("LaunchLoop isn't a launch platform.");
});

test("the alternatives post links both free tools where they help, and no other /tools page", async ({ page, request }) => {
  await page.goto("/blog/product-hunt-alternatives");
  const body = page.locator("article > div").first();
  const toolLinks = await body.locator('a[href^="/tools"]').evaluateAll((links) => links.map((a) => a.getAttribute("href")));
  expect([...new Set(toolLinks)].sort()).toEqual([OG_PREVIEW.path, TAGLINE_CHECKER.path].sort());

  const fazierSubmit = page.locator("h3#fazier ~ p", { hasText: "How to submit." }).first();
  await expect(fazierSubmit.locator(`a[href="${TAGLINE_CHECKER.path}"]`)).toHaveText("Product Hunt tagline checker");
  const sideProjectSubmit = page.locator("h3#sideproject ~ p", { hasText: "How to submit." }).first();
  await expect(sideProjectSubmit.locator(`a[href="${OG_PREVIEW.path}"]`)).toHaveText("OG image preview");
  const nextSteps = page.locator("h2#next + p");
  for (const t of [TAGLINE_CHECKER, OG_PREVIEW]) await expect(nextSteps.locator(`a[href="${t.path}"]`)).toBeVisible();

  for (const t of [TAGLINE_CHECKER, OG_PREVIEW]) expect((await request.get(t.path, { maxRedirects: 0 })).status(), t.path).toBe(200);
});

test("the alternatives post has Uneed's 21 October prices and wait, dates the table, and keeps the old ones out of the page and JSON-LD", async ({ page }) => {
  await page.goto("/blog/product-hunt-alternatives");
  const uneed = page.locator("#at-a-glance + p + div table tbody tr", { has: page.locator("th:first-child", { hasText: /^Uneed$/ }) });
  await expect(uneed.locator("th, td")).toHaveText(["Uneed", "Free waiting line, at least 30 days out", "Fast-track $14.99, Skip the waiting line $39.99, Relaunch $15"]);
  await expect(page.locator("#at-a-glance + p + div + p")).toHaveText("Prices checked on 21 October 2026.");

  const body = page.locator("article > div").first();
  await expect(body.locator("li", { hasText: "Skip the waiting line, $39.99." })).toBeVisible();
  await expect(body.locator("li", { hasText: "Count the wait." })).toContainText("Uneed's free line is at least 30 days away");
  const OLD = /29\.99|5 months|between 30 days and/i;
  await expect(page.locator("article")).not.toContainText(OLD);
  for (const raw of await page.locator('script[type="application/ld+json"]').allTextContents()) expect(raw).not.toMatch(OLD);

  const faq = findNode<{ mainEntity: { name: string; acceptedAnswer: { text: string } }[] }>(await jsonLdNodes(page), "FAQPage");
  const visible = await page.locator("article #faq ~ div h3").allInnerTexts();
  expect(faq.mainEntity.map((q) => q.name)).toEqual(visible);
  for (const q of faq.mainEntity) await expect(body).toContainText(q.acceptedAnswer.text);
});

test("the alternatives table has a caption, scoped headers and a labelled, focusable scroll region", async ({ page }) => {
  await page.goto("/blog/product-hunt-alternatives");
  const region = page.getByRole("region", { name: "Comparison table: free and paid options on each Product Hunt alternative" });
  await expect(region).toHaveAttribute("tabindex", "0");
  const table = region.locator("table");
  await expect(table.locator("caption")).toHaveText("Free or paid, at a glance: each site's free route and the paid options it lists");
  await expect(table.locator("thead th")).toHaveCount(3);
  await expect(table.locator('thead th[scope="col"]')).toHaveCount(3);
  await expect(table.locator("tbody tr")).toHaveCount(11);
  await expect(table.locator('tbody tr > th[scope="row"]:first-child')).toHaveCount(11);
  await expect(table.locator("th:not([scope])")).toHaveCount(0);
  await expect(table.locator("tbody td")).toHaveCount(22);
  await expect(page.getByRole("rowheader", { name: "Peerlist Launchpad" })).toBeVisible();

  await region.focus();
  await expect(region).toBeFocused();
  await expect(page.getByTestId("at-a-glance-scroll-hint")).toBeHidden();
  expect(await region.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("at 375 px the alternatives table scrolls sideways, says so, scrolls from the keyboard, and the page doesn't", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/blog/product-hunt-alternatives");
  const region = page.getByRole("region", { name: "Comparison table: free and paid options on each Product Hunt alternative" });
  await expect(page.getByTestId("at-a-glance-scroll-hint")).toBeVisible();
  await expect(page.getByTestId("at-a-glance-scroll-hint")).toHaveText("Scroll sideways to see all columns →");
  expect(await region.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await region.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

for (const { path, name } of [
  { path: "/blog/product-hunt-alternatives", name: "Comparison table: free and paid options on each Product Hunt alternative" },
  { path: "/blog/how-to-launch-on-betalist", name: "Comparison table: BetaList vs other pre-launch options" },
]) {
  test(`the table scroll region on ${path} shows a focus ring, with an outline for forced-colors mode`, async ({ page }) => {
    await page.goto(path);
    const region = page.getByRole("region", { name });
    const ring = () =>
      region.evaluate((el) => {
        const s = getComputedStyle(el);
        return { focusVisible: el.matches(":focus-visible"), outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, outlineColor: s.outlineColor, boxShadow: s.boxShadow };
      });
    expect((await ring()).outlineStyle).toBe("none");

    await region.focus();
    expect(await ring()).toMatchObject({ focusVisible: true, outlineStyle: "solid", outlineWidth: "2px", outlineColor: "rgba(0, 0, 0, 0)" });
    expect((await ring()).boxShadow).not.toBe("none");

    await page.emulateMedia({ forcedColors: "active" });
    const forced = await ring();
    expect(forced).toMatchObject({ outlineStyle: "solid", outlineWidth: "2px" });
    expect(forced.outlineColor).not.toBe("rgba(0, 0, 0, 0)");
  });
}

test("the alternatives post has BetaList's 24 October wording and none of its retired lines, in the page or the JSON-LD", async ({ page }) => {
  await page.goto("/blog/product-hunt-alternatives");
  const article = page.locator("article");
  await expect(article.locator('a[href^="https://betalist.com/faq"], a[href^="https://betalist.com/support"]')).toHaveCount(0);
  const OLD = /60k|Once pre-launch, and once during launch|weeks ago or longer|weeks old or more|recently launched or still be unreleased|not the right place to promote|BetaList FAQ|BetaList's FAQ|don't match/i;
  await expect(article).not.toContainText(OLD);
  for (const raw of await page.locator('script[type="application/ld+json"]').allTextContents()) expect(raw).not.toMatch(OLD);
  await expect(page.locator("h3#betalist ~ p", { hasText: "Audience." }).first()).toContainText("70k+ subscribers");
});

test("the Product Hunt post hands the step-by-step to the checklist instead of repeating it", async ({ page }) => {
  const ph: BlogPost = BLOG_POSTS.find((p) => p.slug === "how-to-launch-on-product-hunt")!;
  await page.goto(postPath(ph));
  const body = page.locator("article > div").first();
  for (const id of ["how-it-works", "should-you-launch", "who-can-post", "scheduling", "upvotes", "listing", "launch-day"]) await expect(page.locator(`h2#${id}`)).toBeVisible();
  await expect(page.locator("h2#one-week-out, h2#checklist")).toHaveCount(0);
  await expect(body).not.toContainText("Post a mid-day update");

  const listing = await page.locator("h2#listing").evaluate((h2) => {
    const parts: string[] = [];
    const links: string[] = [];
    for (let el = h2.nextElementSibling; el && el.tagName !== "H2"; el = el.nextElementSibling) {
      parts.push((el as HTMLElement).innerText);
      el.querySelectorAll("a").forEach((a) => links.push(a.getAttribute("href") ?? ""));
    }
    return { text: parts.join("\n"), links };
  });
  expect(listing.links).toEqual(expect.arrayContaining(["/product-hunt-launch-checklist#the-listing", "/product-hunt-launch-checklist#images"]));
  for (const repeated of ["240x240", "1270x760", "260 characters", "60 characters", "Up to three topics", "first comment", "Only the product", "Maker comment"]) {
    expect(listing.text, repeated).not.toContain(repeated);
  }
  for (const kept of ["2+ images", "only YouTube links", "Google UTMs", "no penalty for linking directly", "free, paid, and paid", "three shoutouts"]) {
    expect(listing.text, kept).toContain(kept);
  }

  await page.goto("/product-hunt-launch-checklist");
  await expect(page).not.toHaveTitle(/how it works/i);
  await expect(page.locator("h2#the-listing")).toBeVisible();
  await expect(page.locator("h2#images")).toBeVisible();
});

test("the BetaList post says submissions are paid, gives only BetaList's public prices and never claims LaunchLoop submits", async ({ page }) => {
  await page.goto(postPath(BLOG_POSTS.find((p) => p.slug === "how-to-launch-on-betalist")!));
  const body = page.locator("article > div").first();
  for (const id of ["what-it-is", "what-qualifies", "landing-page", "how-to-submit", "pricing", "review", "featured-day", "after", "not-documented"]) {
    await expect(page.locator(`h2#${id}`)).toBeVisible();
  }

  const pricing = await page.locator("h2#pricing").evaluate((h2) => {
    const parts: string[] = [];
    for (let el = h2.nextElementSibling; el && el.tagName !== "H2"; el = el.nextElementSibling) parts.push((el as HTMLElement).innerText);
    return parts.join("\n");
  });
  expect(pricing).toContain("24 October 2026");
  expect(pricing).toContain("$99 a week or $199 a month");
  expect(pricing).toContain("doesn't give a figure");
  expect(pricing.match(/\$[\d,]+/g)).toEqual(["$99", "$199", "$4,999", "$9,999"]);

  await expect(body).toContainText("It doesn't submit anything for you");
  await expect(body).not.toContainText(/LaunchLoop (submits|will submit|posts it)/i);
  await expect(body.locator("q", { hasText: "Your startup must have its own domain" })).toBeVisible();
  await expect(body.locator("q", { hasText: "We do not accept app store links or pages hosted on free subdomains." })).toBeVisible();
});

test("the BetaList post compares pre-launch options in a dated table, has a readiness checklist and leaves LaunchLoop out of the table", async ({ page, request }) => {
  await page.goto(postPath(BLOG_POSTS.find((p) => p.slug === "how-to-launch-on-betalist")!));
  const body = page.locator("article > div").first();
  for (const id of ["checklist", "compared"]) await expect(page.locator(`h2#${id}`)).toBeVisible();

  const table = page.locator("#compared ~ div table").first();
  await expect(table.locator("thead th")).toHaveText(["Site", "Takes a pre-launch page?", "Price", "Wait", "Link to your site"]);
  const rows = table.locator("tbody tr");
  await expect(rows.locator("th:first-child")).toHaveText(["BetaList", "Product Hunt, scheduled launch", "Uneed", "Show HN"]);
  await expect(rows.nth(0).locator("th, td")).toHaveText([
    "BetaList",
    "Yes, with a way to sign up",
    "Paid only; prices shown at the end of the form; full refund if not selected",
    "About 14, 3 or 1 days to be featured, by plan",
    "Do-follow if featured, through a 301 redirect",
  ]);
  await expect(rows.nth(2).locator("td").nth(1)).toHaveText("Free line; Fast-track $14.99; Skip the waiting line $39.99");
  await expect(table).not.toContainText("LaunchLoop");
  await expect(page.locator("#compared ~ div + p").first()).toHaveText("Checked on 25 October 2026.");
  const compared = await page.locator("h2#compared").evaluate((h2) => {
    const parts: string[] = [];
    const links: string[] = [];
    for (let el = h2.nextElementSibling; el && el.tagName !== "H2"; el = el.nextElementSibling) {
      parts.push((el as HTMLElement).innerText);
      el.querySelectorAll("a").forEach((a) => links.push(a.getAttribute("href") ?? ""));
    }
    return { text: parts.join("\n"), links };
  });
  expect(compared.links).toContain("/blog/product-hunt-alternatives");
  expect(compared.text).toContain("isn't a launch board");
  expect(compared.text.match(/\$[\d.,]+/g)).toEqual(["$14.99", "$39.99"]);

  const checklist = page.locator("h2#checklist + p + ul > li");
  await expect(checklist).toHaveCount(11);
  for (const item of await checklist.all()) await expect(item.locator("strong").first()).toBeVisible();
  const og = page.locator(`h2#checklist + p + ul a[href="${OG_PREVIEW.path}"]`);
  await expect(og).toHaveText("OG image preview");
  expect((await request.get(OG_PREVIEW.path, { maxRedirects: 0 })).status()).toBe(200);
  const toolLinks = await body.locator('a[href^="/tools"]').evaluateAll((links) => links.map((a) => a.getAttribute("href")));
  expect([...new Set(toolLinks)]).toEqual([OG_PREVIEW.path]);
});

test("the BetaList comparison table has a caption, scoped headers and a labelled, focusable scroll region", async ({ page }) => {
  await page.goto(postPath(BLOG_POSTS.find((p) => p.slug === "how-to-launch-on-betalist")!));
  const region = page.getByRole("region", { name: "Comparison table: BetaList vs other pre-launch options" });
  await expect(region).toHaveAttribute("tabindex", "0");
  const table = region.locator("table");
  await expect(table.locator("caption")).toHaveText("Pre-launch options compared: BetaList, Product Hunt's scheduled launch, Uneed and Show HN");
  await expect(table.locator("thead th")).toHaveCount(5);
  await expect(table.locator('thead th[scope="col"]')).toHaveCount(5);
  await expect(table.locator("tbody tr")).toHaveCount(4);
  await expect(table.locator('tbody tr > th[scope="row"]:first-child')).toHaveCount(4);
  await expect(table.locator("tbody td")).toHaveCount(16);
  await expect(page.getByRole("rowheader", { name: "Uneed" })).toBeVisible();

  await region.focus();
  await expect(region).toBeFocused();
  // Wide enough that the table fits, so there is nothing to scroll and no hint.
  await expect(page.getByTestId("compared-scroll-hint")).toBeHidden();
  expect(await region.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("at 375 px the BetaList comparison table scrolls sideways, says so, and scrolls from the keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(postPath(BLOG_POSTS.find((p) => p.slug === "how-to-launch-on-betalist")!));
  const region = page.getByRole("region", { name: "Comparison table: BetaList vs other pre-launch options" });
  await expect(page.getByTestId("compared-scroll-hint")).toBeVisible();
  await expect(page.getByTestId("compared-scroll-hint")).toHaveText("Scroll sideways to see all columns →");
  expect(await region.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await region.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
});

test("at 375 px the BetaList scroll cue hides once the table is scrolled, and shows again back at the start", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(postPath(BLOG_POSTS.find((p) => p.slug === "how-to-launch-on-betalist")!));
  const region = page.getByRole("region", { name: "Comparison table: BetaList vs other pre-launch options" });
  const hint = page.getByTestId("compared-scroll-hint");
  await expect(hint).toBeVisible();
  expect(await region.evaluate((el) => el.scrollLeft)).toBe(0);

  await region.evaluate((el) => el.scrollTo({ left: 120 }));
  await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  await expect(hint).toBeHidden();

  await region.evaluate((el) => el.scrollTo({ left: 0 }));
  await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBe(0);
  await expect(hint).toBeVisible();
  await expect(hint).toHaveText("Scroll sideways to see all columns →");
});

test.describe("the Product Hunt launch tools post", () => {
  const path = "/blog/product-hunt-launch-tools";
  const label = "Comparison table: Product Hunt launch tools tested on one repo";
  const TESTED = ["LaunchLoop (ours)", "StartKitz", "ShipProof", "PH LaunchKit", "ChatGPT (free, logged out)", "Screenhance", "Mydentify", "Perspecto", "WhixFrame", "Marketing Pack"];

  test("names the repo and commit, discloses LaunchLoop twice and covers both target phrases in headings and the FAQ", async ({ page }) => {
    await page.goto(path);
    const body = page.locator("article > div").first();
    for (const id of ["at-a-glance", "ph-specs", "method", "copy-tools", "gallery-tools", "repo-to-launch-copy", "gaps", "check", "left-out", "sources"]) {
      await expect(page.locator(`h2#${id}`)).toBeVisible();
    }
    await expect(body.locator("code", { hasText: "8e4662b39255120b62138312058f5d77c0139a5e" })).toBeVisible();
    await expect(body.locator("p").first()).toContainText("MIT-licensed");
    await expect(body.locator("p", { hasText: "LaunchLoop is ours" })).toHaveCount(2);

    const headings = (await page.locator("article h2, article h3").allInnerTexts()).join("\n");
    expect(headings).toContain("Product Hunt launch kit");
    expect(headings).toContain("GitHub repo to launch copy");
    const faq = findNode<{ mainEntity: { name: string; acceptedAnswer: { text: string } }[] }>(await jsonLdNodes(page), "FAQPage");
    const faqText = faq.mainEntity.map((q) => `${q.name} ${q.acceptedAnswer.text}`).join("\n");
    expect(faqText).toContain("Product Hunt launch kit");
    expect(faqText).toMatch(/GitHub repo to launch copy/i);
    expect(faq.mainEntity.map((q) => q.name)).toEqual(await page.locator("article #faq ~ div h3").allInnerTexts());

    const text = await page.locator("article").innerText();
    expect(text, "raw counts only").not.toMatch(/\d\s?%|per ?cent/i);
    expect(text, "no ranking").not.toMatch(/\bwinner is\b|\branked\b|\bscore of\b|\/10\b/i);
  });

  test("the comparison table lists all 10 tools with an accessible, sortable header row", async ({ page }) => {
    await page.goto(path);
    const region = page.getByRole("region", { name: label });
    await expect(region).toHaveAttribute("tabindex", "0");
    const table = region.locator("table");
    await expect(table.locator("caption")).toContainText("Column headings are buttons that sort the table.");
    await expect(table.locator('thead th[scope="col"]')).toHaveCount(10);
    await expect(table.locator("thead th button")).toHaveCount(10);
    await expect(table.locator('tbody tr > th[scope="row"]:first-child')).toHaveText(TESTED);
    await expect(table.locator("th[aria-sort]")).toHaveCount(0);

    const header = table.locator("thead th", { hasText: "Longest tagline (chars)" });
    await header.getByRole("button").click();
    await expect(header).toHaveAttribute("aria-sort", "ascending");
    await expect(table.locator("th[aria-sort]")).toHaveCount(1);
    const firstColumn = () => table.locator('tbody tr > th[scope="row"]').allInnerTexts();
    // Tools without a tagline sort last in both directions.
    expect((await firstColumn()).slice(0, 6)).toEqual(["Marketing Pack", "ShipProof", "PH LaunchKit", "ChatGPT (free, logged out)", "LaunchLoop (ours)", "StartKitz"]);

    await header.getByRole("button").press("Enter");
    await expect(header).toHaveAttribute("aria-sort", "descending");
    expect((await firstColumn()).slice(0, 6)).toEqual(["StartKitz", "LaunchLoop (ours)", "ChatGPT (free, logged out)", "PH LaunchKit", "ShipProof", "Marketing Pack"]);
    expect((await firstColumn()).slice(6).sort()).toEqual(["Mydentify", "Perspecto", "Screenhance", "WhixFrame"]);

    const tool = table.locator("thead th", { hasText: "Tool" }).first();
    await tool.getByRole("button").click();
    await expect(tool).toHaveAttribute("aria-sort", "ascending");
    await expect(header).not.toHaveAttribute("aria-sort");
    expect((await firstColumn())[0]).toBe("ChatGPT (free, logged out)");
  });

  test("at 375 px both tables scroll sideways inside their regions and the page doesn't", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(path);
    for (const [name, hint] of [
      [label, "at-a-glance-scroll-hint"],
      ["Repo facts next to generated launch copy", "repo-copy-scroll-hint"],
    ]) {
      const region = page.getByRole("region", { name });
      await expect(page.getByTestId(hint)).toBeVisible();
      expect(await region.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("states the evidence-backed findings plainly, with our own counts", async ({ page }) => {
    await page.goto(path);
    const section = (id: string) =>
      page.locator(`h3#${id}`).evaluate((h3) => {
        const parts: string[] = [];
        for (let el = h3.nextElementSibling; el && el.tagName !== "H3" && el.tagName !== "H2"; el = el.nextElementSibling) parts.push((el as HTMLElement).innerText);
        return parts.join("\n");
      });
    expect(await section("shipproof")).toContain("described ShipProof itself, not Sonner");
    const chatgpt = await section("chatgpt");
    expect(chatgpt).toContain("43/60");
    expect(chatgpt).toContain("143/260");
    expect(chatgpt).toContain("Our counts are 53 and 193");
    const startkitz = await section("startkitz");
    expect(startkitz).toContain("(79)");
    expect(startkitz).toContain("No Product Hunt description or maker comment");
    const launchloop = await section("launchloop");
    expect(launchloop).toContain("No description and no maker comment");
    expect(await section("mydentify")).toContain("We retried once");
    expect(await section("marketing-pack")).toContain("Emil Kowalski");
    await expect(page.locator("h2#ph-specs + p + ul")).toContainText("recommended, not required");
  });
});

test("the Indie Hackers post dates old advice and quotes the terms as they read now", async ({ page }) => {
  await page.goto(postPath(BLOG_POSTS.find((p) => p.slug === "how-to-launch-on-indie-hackers")!));
  const body = page.locator("article > div").first();
  await expect(body).toContainText("Indie Hackers retired groups in 2026");
  await expect(body.locator('a[href="https://www.indiehackers.com/groups"]').first()).toBeVisible();
  await expect(body.locator("q", { hasText: "Groups no longer exists." })).toBeVisible();
  await expect(body.locator("q", { hasText: "Indie Hackers retired this feature in 2026, and it's not coming back." })).toBeVisible();
  await expect(body).not.toContainText("no longer loads");
  await expect(body).not.toContainText("404");
  await expect(body.locator("h2#replies ~ ul strong").first()).toContainText("2019 and 2020 tips");
  await expect(body.locator("q", { hasText: "You will only use the Services for your own internal, personal, non-commercial use" })).toBeVisible();
  await expect(body.locator("h2#sources ~ p").first()).not.toContainText("Internet Archive");
});

test("the OG image size post labels X's archived docs, says where no size is published and calls 1600×900 house style", async ({ page }) => {
  await page.goto(postPath(BLOG_POSTS.find((p) => p.slug === "og-image-size")!));
  const body = page.locator("article > div").first();
  for (const id of ["quick-answer", "platforms", "meta-tags", "testing", "mistakes", "launch-images"]) await expect(page.locator(`h2#${id}`)).toBeVisible();

  const section = (id: string) =>
    page.locator(`h3#${id}`).evaluate((h3) => {
      const parts: string[] = [];
      const links: string[] = [];
      for (let el = h3.nextElementSibling; el && el.tagName !== "H3" && el.tagName !== "H2"; el = el.nextElementSibling) {
        parts.push((el as HTMLElement).innerText);
        el.querySelectorAll("a").forEach((a) => links.push(a.getAttribute("href") ?? ""));
      }
      return { text: parts.join("\n"), links };
    });

  const x = await section("x");
  await expect(page.locator("h3#x")).toContainText("archived docs");
  expect(x.text).toContain("12 January 2026");
  expect(x.text).toContain("Internet Archive");
  expect(x.links.filter((href) => href.includes("x.com")).length).toBeGreaterThan(0);
  for (const href of x.links.filter((h) => h.includes("x.com"))) expect(href).toMatch(/^https:\/\/web\.archive\.org\/web\/2026/);

  expect((await section("slack")).text).toContain("Slack doesn't publish an image size");
  expect((await section("discord")).text).toContain("They are examples, not a requirement.");
  const noNumber = page.locator("h3#disagree + ul > li", { hasText: "No number at all." });
  await expect(noNumber).toContainText("1200×630 in the Quick Start and oEmbed examples, and 1280×720 in the example in its Video section.");
  await expect(noNumber).not.toContainText("only shows one");
  expect((await section("disagree")).text).toMatch(/Facebook and LinkedIn say 1\.91:1\. X's archived docs say 2:1\./);
  expect((await section("facebook")).links).toContain("https://developers.facebook.com/documentation/sharing/webmasters");

  await expect(page.getByTestId("og-size-tags")).toContainText('<meta property="og:image:width" content="1200" />');
  await expect(page.getByTestId("og-size-tags")).toContainText('<meta name="twitter:card" content="summary_large_image" />');

  const launch = await page.locator("h2#launch-images").evaluate((h2) => {
    const parts: string[] = [];
    for (let el = h2.nextElementSibling; el && el.tagName !== "H2" && el.tagName !== "SECTION"; el = el.nextElementSibling) parts.push((el as HTMLElement).innerText);
    return parts.join("\n");
  });
  expect(launch).toContain("LaunchLoop's house style is a 1600×900 image for launch posts.");
  expect(launch).toContain("none of the docs above set a size for it");
  await expect(body).not.toContainText("all design their large card around");
});
