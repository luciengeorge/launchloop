import { type APIRequestContext, expect, type Page, test } from "@playwright/test";
import { INDEXNOW_KEY } from "../../src/lib/indexnow";
import { PRODUCTS } from "../../src/lib/products";
import { STATIC_OG_HEADERS } from "../../src/lib/seo";
import { expectedBreadcrumbId } from "./breadcrumb-id";

test("home has title, description and Open Graph tags", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/LaunchLoop/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /launch/i);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /LaunchLoop/);
  await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute("content", /opengraph-image/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
});

test("home's server HTML carries the Impact site verification meta tag with a value attribute", async ({ request }) => {
  const html = await (await request.get("/")).text();
  expect(html).toContain('<meta name="impact-site-verification" value="0b7b3f21-3941-4494-bcc1-f28c3d5decf1"/>');
});

test("robots, sitemap and llms.txt", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Sitemap:");
  expect(robots).toContain("Disallow: /kit/");

  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/faq");
  expect(sitemap).toContain("/ship-loop");

  const llms = await request.get("/llms.txt");
  expect(llms.headers()["content-type"]).toContain("text/plain");
  const text = await llms.text();
  expect(text).toMatch(/^# LaunchLoop/);
  // The e2e build has the launch promo off, so the kit is at its list price.
  expect(text).toContain(`Launch Kit: ${PRODUCTS.kit.priceLabel} once`);
  expect(text).toContain("/free-startup-directories");
  // The Directory Launch Pack is discontinued: neither llms file mentions it.
  for (const body of [text, await (await request.get("/llms-full.txt")).text()]) {
    expect(body).not.toContain("/directory-pack");
    expect(body).not.toContain("Directory Launch Pack");
  }
  expect(sitemap).toContain("/free-startup-directories");
  expect(sitemap).not.toContain("/directory-pack");
});

test("IndexNow key file is served at /<key>.txt with exactly the key", async ({ request }) => {
  const res = await request.get(`/${INDEXNOW_KEY}.txt`, { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/plain");
  expect(await res.text()).toBe(INDEXNOW_KEY);

  const slash = await request.get(`/${INDEXNOW_KEY}.txt/`, { maxRedirects: 0 });
  expect(slash.status()).toBe(308);
  expect(new URL(slash.headers().location, "http://x").pathname).toBe(`/${INDEXNOW_KEY}.txt`);
});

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

async function sitemapPaths(request: APIRequestContext): Promise<{ paths: string[]; xml: string }> {
  const xml = await (await request.get("/sitemap.xml")).text();
  return { xml, paths: [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]).pathname) };
}

test("FAQ page ships FAQPage JSON-LD", async ({ page }) => {
  await page.goto("/faq");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Frequently asked questions");
  const faq = findNode<{ mainEntity: unknown[] }>(await jsonLdNodes(page), "FAQPage");
  expect(faq.mainEntity.length).toBeGreaterThan(5);
});

test("FAQ explains where the advice comes from, with sources, and the JSON-LD answer matches the page", async ({ page }) => {
  await page.goto("/faq");
  await page.getByRole("navigation", { name: "Questions" }).getByRole("link", { name: "Where does the advice come from?" }).click();
  await expect(page).toHaveURL(/#where-does-the-advice-come-from$/);
  const section = page.locator("#where-does-the-advice-come-from");
  await expect(section.getByRole("heading", { level: 2 })).toHaveText("Where does the advice come from?");
  for (const href of [
    "https://web.archive.org/web/20261020131559/https://help.producthunt.com/en/articles/17350772-launch-guide",
    "https://help.producthunt.com/en/articles/17834537-4-build-your-product-page",
    "https://help.producthunt.com/en/articles/479557-how-to-post-a-product",
    "https://news.ycombinator.com/newsguidelines.html",
    "https://news.ycombinator.com/showhn.html",
    "https://docs.x.com/fundamentals/counting-characters",
    "https://www.linkedin.com/help/linkedin/answer/a528176",
    "/how-to-write-a-product-hunt-tagline",
    "/show-hn-launch-checklist",
    "/how-to-promote-on-reddit",
  ]) {
    await expect(section.locator(`a[href="${href}"]`).first(), href).toBeVisible();
  }
  const text = (await section.textContent()) ?? "";
  expect(text).toContain("drafted by AI");
  expect(text).not.toMatch(/[\u2013\u2014]/);

  const answer = (await section.locator("h2 + p").textContent())?.trim();
  const faq = findNode<{ mainEntity: { name: string; acceptedAnswer: { text: string } }[] }>(await jsonLdNodes(page), "FAQPage");
  expect(faq.mainEntity.find((q) => q.name === "Where does the advice come from?")?.acceptedAnswer.text).toBe(answer);
});

test("sitemap lists every indexable page once, with lastmod, and no redirecting URLs", async ({ request }) => {
  const { xml, paths } = await sitemapPaths(request);
  const expected = [
    "/",
    "/pricing",
    "/ship-loop",
    "/faq",
    "/guides",
    "/tools",
    "/tools/product-hunt-tagline-checker",
    "/tools/og-preview",
    "/tools/show-hn-title-checker",
    "/product-hunt-launch-checklist",
    "/how-to-launch-a-vibe-coded-app",
    "/how-to-promote-on-reddit",
    "/how-to-write-a-show-hn-post",
    "/blog",
    "/blog/og-image-size",
    "/blog/how-to-launch-on-product-hunt",
    "/blog/how-to-launch-on-indie-hackers",
    "/blog/how-to-launch-on-betalist",
    "/blog/product-hunt-alternatives",
    "/privacy",
    "/terms",
    "/free-startup-directories",
  ];
  expect(paths).toEqual(expect.arrayContaining(expected));
  expect(new Set(paths).size).toBe(paths.length);
  expect(xml.match(/<lastmod>\d{4}-\d{2}-\d{2}/g)?.length).toBe(paths.length);
  for (const path of ["/product-hunt-tagline-checker", "/og-preview", "/blog/rss.xml", "/login", "/account", "/directory-pack", "/directory-pack/access"]) expect(paths).not.toContain(path);
  expect(paths.filter((p) => p.startsWith("/directory-pack"))).toEqual([]);
  for (const path of paths) expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(200);
});

test("no rendered page links to the discontinued /directory-pack, or names the Directory Launch Pack", async ({ request }) => {
  const { paths } = await sitemapPaths(request);
  const others = ["/login", "/example-kit", "/7-day-launch-calendar", "/newsletter", "/no-such-page"];
  expect(paths.length).toBeGreaterThan(20);
  for (const path of [...paths, ...others]) {
    const html = await (await request.get(path)).text();
    expect(html, path).toContain("</footer>");
    expect(html, path).not.toMatch(/href="(?:https?:\/\/[^"/]+)?\/directory-pack(?:[/?#"])/);
    expect(html, path).not.toContain("Directory Launch Pack");
  }
});

test("every sitemap page has unique, well-sized metadata with a self canonical and matching social tags", async ({ page, request }) => {
  const { paths } = await sitemapPaths(request);
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const path of paths) {
    await page.goto(path);
    const title = await page.title();
    const description = (await page.locator('meta[name="description"]').getAttribute("content")) ?? "";
    expect(title.length, `${path} title "${title}"`).toBeGreaterThanOrEqual(50);
    expect(title.length, `${path} title "${title}"`).toBeLessThanOrEqual(59);
    expect(description.length, `${path} description`).toBeGreaterThanOrEqual(138);
    expect(description.length, `${path} description`).toBeLessThanOrEqual(158);
    titles.add(title);
    descriptions.add(description);

    const self = path === "/" ? /^http:\/\/127\.0\.0\.1:\d+\/?$/ : new RegExp(`^http://127\\.0\\.0\\.1:\\d+${path}$`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", self);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", self);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", title);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", description);
    await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", title);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
    await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);

    const image = new URL((await page.locator('meta[property="og:image"]').first().getAttribute("content")) ?? "");
    const res = await request.get(image.pathname);
    expect(res.status(), `${path} og:image`).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");
  }
  expect(titles.size).toBe(paths.length);
  expect(descriptions.size).toBe(paths.length);
});

test("every page names @luciengeorge16 as the X account and nothing links the unrelated @LaunchLoop", async ({ page, request }) => {
  const OTHER_ACCOUNT = /(x|twitter)\.com\/launchloop\b/i;
  const metaContent = (html: string, name: string) =>
    html.match(new RegExp(`<meta[^>]*name="${name}"[^>]*content="([^"]*)"`))?.[1] ?? html.match(new RegExp(`<meta[^>]*content="([^"]*)"[^>]*name="${name}"`))?.[1];
  const { paths } = await sitemapPaths(request);
  for (const path of [...paths, "/example-kit"]) {
    const html = await (await request.get(path)).text();
    expect(metaContent(html, "twitter:site"), path).toBe("@luciengeorge16");
    expect(metaContent(html, "twitter:creator") ?? "@luciengeorge16", path).toBe("@luciengeorge16");
    expect(html, path).not.toMatch(OTHER_ACCOUNT);
    expect(html, path).not.toMatch(/"@launchloop"/i);
  }
  for (const path of ["/llms.txt", "/llms-full.txt"]) expect(await (await request.get(path)).text(), path).not.toMatch(OTHER_ACCOUNT);

  await page.goto("/");
  await expect(page.locator('meta[name="twitter:site"]')).toHaveAttribute("content", "@luciengeorge16");
  const org = findNode<{ sameAs: string[] }>(await jsonLdNodes(page), "Organization");
  expect(org.sameAs).toEqual(["https://x.com/luciengeorge16"]);
});

test("trailing slashes and the old tool aliases redirect permanently", async ({ request }) => {
  const redirects: [string, string][] = [
    ["/pricing/", "/pricing"],
    ["/faq/?ref=x", "/faq?ref=x"],
    ["/tools/og-preview/", "/tools/og-preview"],
    ["/blog/", "/blog"],
    ["/blog/how-to-launch-on-product-hunt/", "/blog/how-to-launch-on-product-hunt"],
    ["/product-hunt-tagline-checker", "/tools/product-hunt-tagline-checker"],
    ["/og-preview", "/tools/og-preview"],
  ];
  for (const [from, to] of redirects) {
    const res = await request.get(from, { maxRedirects: 0 });
    expect(res.status(), from).toBe(308);
    const location = new URL(res.headers()["location"], "http://x");
    expect(`${location.pathname}${location.search}`, from).toBe(to);
  }
});

test("404 page has a 404 status, one noindex tag and no canonical", async ({ page }) => {
  const res = await page.goto("/no-such-page");
  expect(res?.status()).toBe(404);
  await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
});

test("guides and tools hubs link every guide and tool", async ({ page, request }) => {
  const { paths } = await sitemapPaths(request);
  await page.goto("/guides");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Launch guides");
  for (const path of ["/product-hunt-launch-checklist", "/how-to-launch-a-vibe-coded-app"]) await expect(page.locator(`main a[href="${path}"]`).first()).toBeVisible();
  expect((await jsonLdNodes(page)).map((n) => n["@type"])).toEqual(expect.arrayContaining(["CollectionPage", "BreadcrumbList"]));

  await page.goto("/tools");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Free launch tools");
  for (const path of paths.filter((p) => p.startsWith("/tools/"))) await expect(page.locator(`main a[href="${path}"]`).first()).toBeVisible();

  await page.goto("/product-hunt-launch-checklist");
  await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Guides" }).click();
  await expect(page).toHaveURL(/\/guides$/);
});

test("pricing ships product JSON-LD with GBP offers; Ship Loop has none (waitlist only); both have breadcrumbs", async ({ page }) => {
  for (const [path, name] of [
    ["/pricing", "LaunchLoop"],
    ["/ship-loop", "Ship Loop"],
  ]) {
    await page.goto(path);
    const nodes = await jsonLdNodes(page);
    const app = findNode<{ name: string; offers?: { name: string; price: string; priceCurrency: string; availability: string }[] }>(nodes, "SoftwareApplication");
    expect(app.name).toBe(name);
    if (name === "Ship Loop") {
      expect(app.offers).toBeUndefined();
    } else {
      expect(app.offers!.map((o) => o.name)).toEqual(["Free preview", "Launch Kit (one-off)"]);
      for (const offer of app.offers!) expect(offer).toMatchObject({ priceCurrency: "GBP", price: expect.stringMatching(/^\d+(\.\d{2})?$/) });
    }
    expect(JSON.stringify(nodes)).not.toMatch(/PreOrder|Ship Loop (monthly|yearly)/);
    expect(nodes.map((n) => n["@type"])).toContain("BreadcrumbList");
  }
});

/**
 * Breadcrumb pages the sitemap can leave out. In the default e2e build the newsletter-calendar flag is off, so these are
 * noindex and unlisted; with the flag on (Preview, production) they are indexable and listed. Checked either way.
 */
const UNLISTED_CRUMB_PAGES = ["/newsletter", "/newsletter/1"];

test("every BreadcrumbList (sitemap pages, /newsletter and /newsletter/1) is named, its @id is the page's canonical + #breadcrumb, and so is each ListItem, with a position and an absolute URL", async ({ page, request, baseURL }) => {
  const { paths } = await sitemapPaths(request);
  const withCrumbs: string[] = [];
  for (const path of [...new Set([...paths, ...UNLISTED_CRUMB_PAGES])]) {
    await page.goto(path);
    const lists = (await jsonLdNodes(page)).filter((n) => n["@type"] === "BreadcrumbList") as unknown as {
      "@id"?: string;
      name?: string;
      itemListElement: { "@type": string; position: number; name?: string; item?: unknown }[];
    }[];
    expect(lists.length, path).toBeLessThanOrEqual(1);
    for (const list of lists) {
      withCrumbs.push(path);
      // Without a list name, Search Console's URL Inspection shows the Breadcrumbs item as "Unnamed item".
      expect(typeof list.name === "string" && list.name.trim().length > 0, `${path} BreadcrumbList name`).toBe(true);
      // The @id is the page's own absolute URL + "#breadcrumb"; expectedBreadcrumbId (unit-tested branch by branch) has the rule.
      const canonicalTag = page.locator('link[rel="canonical"]');
      const canonical = (await canonicalTag.count()) ? await canonicalTag.first().getAttribute("href") : null;
      const robotsTag = page.locator('meta[name="robots"]');
      const robots = (await robotsTag.count()) ? await robotsTag.first().getAttribute("content") : null;
      expect(list["@id"], `${path} BreadcrumbList @id`).toBe(expectedBreadcrumbId({ path, baseURL: baseURL!, canonical, robots }));
      expect(list.itemListElement.length, path).toBeGreaterThanOrEqual(2);
      list.itemListElement.forEach((item, i) => {
        expect(item["@type"], path).toBe("ListItem");
        expect(item.position, path).toBe(i + 1);
        expect(typeof item.name === "string" && item.name.trim().length > 0, `${path} item ${i + 1} name`).toBe(true);
        expect(typeof item.item === "string" && /^https?:\/\/[^/]+\//.test(item.item), `${path} item ${i + 1} url`).toBe(true);
      });
      expect(list.name, path).toBe(list.itemListElement.map((item) => item.name).join(" > "));
    }
  }
  expect(withCrumbs).toEqual(expect.arrayContaining(["/product-hunt-launch-kit", "/faq", "/pricing", "/blog/how-to-launch-on-product-hunt", ...UNLISTED_CRUMB_PAGES]));
});

/** Pages that quote Product Hunt's help-center Launch Guide, whose live article returns 404: they may only call it the former one. */
const FORMER_LAUNCH_GUIDE_PAGES = ["/how-to-write-a-product-hunt-tagline", "/blog/product-hunt-launch-tools", "/blog/how-to-launch-on-product-hunt"];
const BARE_LAUNCH_GUIDE = /(?<![Ff]ormer )Launch Guide/;

test("pages quoting the 404 Launch Guide call it the former Launch Guide everywhere, FAQ JSON-LD included", async ({ page }) => {
  for (const path of FORMER_LAUNCH_GUIDE_PAGES) {
    await page.goto(path);
    // textContent, not innerText: FAQ answers inside closed accordions count too.
    const text = await page.evaluate(() => {
      const body = document.body.cloneNode(true) as HTMLElement;
      body.querySelectorAll("script, style").forEach((el) => el.remove());
      return (body.textContent ?? "").replace(/\s+/g, " ");
    });
    expect(text, path).toContain("former Launch Guide");
    expect(text.match(BARE_LAUNCH_GUIDE), `${path} page text`).toBeNull();
    const jsonLd = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
    expect(jsonLd.match(BARE_LAUNCH_GUIDE), `${path} JSON-LD`).toBeNull();
  }
});

test("site OG image renders", async ({ request }) => {
  const res = await request.get("/opengraph-image");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("image/png");
});

test("social image routes answer X-Robots-Tag: noindex, keep their type and caching, and stay crawlable; pages and feeds don't", async ({ request }) => {
  for (const path of ["/og/faq", "/opengraph-image", "/tools/og-preview/opengraph-image"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    expect(res.headers()["x-robots-tag"], path).toBe("noindex");
    expect(res.headers()["content-type"], path).toBe("image/png");
    expect(res.headers()["cache-control"], path).toBe(STATIC_OG_HEADERS["Cache-Control"]);
  }
  for (const path of ["/", "/blog/how-to-launch-on-product-hunt", "/blog/rss.xml", "/sitemap.xml"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    expect(res.headers()["x-robots-tag"], path).toBeUndefined();
  }
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).not.toMatch(/Disallow: \/(og|.*image)/);
});

test("no page's server HTML carries a root-relative string that 404s, which Google would crawl as a link", async ({ request }) => {
  const { paths } = await sitemapPaths(request);
  // Google also crawls pages that aren't in the sitemap: the noindex public pages and the 404 page.
  const extra = ["/login", "/login/check-email", "/example-kit", "/this-page-does-not-exist"];
  const candidates = new Map<string, string>();
  for (const path of [...paths, ...extra]) {
    // The RSC flight payload is split across self.__next_f.push chunks, and a boundary can fall inside a path
    // ("/how-to" + "-write-a-show-hn-post#replies"). Join the chunks first so a split path isn't read as a short one.
    const html = (await (await request.get(path)).text()).replaceAll('"])</script><script>self.__next_f.push([1,"', "").replaceAll('\\"', '"');
    for (const [, found] of html.matchAll(/"(\/[A-Za-z0-9][\w.~/-]*)"/g)) if (!candidates.has(found)) candidates.set(found, path);
  }
  expect(candidates.size).toBeGreaterThan(10);
  for (const [found, path] of candidates) expect((await request.get(found, { maxRedirects: 0 })).status(), `"${found}" on ${path}`).not.toBe(404);
});

test("brand icons, manifest and llms-full.txt", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveCount(1);
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  const graph = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? "{}");
  const types = graph["@graph"].map((n: { "@type": string }) => n["@type"]);
  expect(types).toEqual(expect.arrayContaining(["Organization", "WebSite", "SoftwareApplication"]));

  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.icons.length).toBeGreaterThan(2);
  expect((await request.get("/favicon.ico")).status()).toBe(200);
  expect((await request.get("/icons/icon-512.png")).status()).toBe(200);
  const full = await (await request.get("/llms-full.txt")).text();
  expect(full).toContain("## FAQ");
});

test("guides have unique metadata and are in the sitemap", async ({ page, request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const path of ["/product-hunt-launch-checklist", "/how-to-launch-a-vibe-coded-app"]) {
    expect(sitemap).toContain(path);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${path}$`));
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", new RegExp(`${path}$`));
  }
});

test("BIMI logo is a public SVG Tiny PS file", async ({ request }) => {
  const res = await request.get("/bimi/logo.svg");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/svg+xml");
  const svg = await res.text();
  expect(svg).toContain('baseProfile="tiny-ps"');
  expect(svg).toContain('version="1.2"');
  expect(svg).toContain("<title>LaunchLoop</title>");
  expect(svg).toMatch(/viewBox="0 0 (\d+) \1"/);
  expect(svg).not.toMatch(/<script|xlink:href|href=|<animate|<set\b|<image/);
  expect(svg).not.toMatch(/<svg[^>]*\s(x|y)=/);
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).not.toMatch(/Disallow: \/bimi/);
});
