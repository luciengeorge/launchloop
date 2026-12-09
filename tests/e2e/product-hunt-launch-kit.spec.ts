import { expect, type Page, test } from "@playwright/test";

type Node = { "@type": string; [key: string]: unknown };

async function nodes(page: Page): Promise<Node[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.flatMap((raw) => {
    const data = JSON.parse(raw);
    expect(data["@context"]).toBe("https://schema.org");
    return data["@graph"] ?? [data];
  });
}

const H1 = "Product Hunt launch kit generator: tagline, description and maker comment from your repo";
const TITLE = "Product Hunt launch kit generator from your GitHub repo";

test("answer page has the agreed title, canonical, Open Graph tags and a direct answer first", async ({ page }) => {
  await page.goto("/product-hunt-launch-kit");
  await expect(page).toHaveTitle(TITLE);
  await expect(page.locator("h1")).toHaveText(H1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/product-hunt-launch-kit$/);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", TITLE);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", /\/product-hunt-launch-kit$/);
  await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute("content", /\/og\/product-hunt-launch-kit/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
  const answer = page.getByTestId("direct-answer");
  await expect(answer).toContainText("A Product Hunt launch kit is the set of text and images");
  await expect(answer).toContainText("public GitHub repo or a live URL");
  expect((await page.locator("body").innerText()).includes("\u2014")).toBe(false);
});

test("field table matches each Product Hunt limit to kit output, with a source and check date on every row", async ({ page }) => {
  await page.goto("/product-hunt-launch-kit");
  const rows = page.getByTestId("ph-field-row");
  await expect(rows).toHaveCount(8);
  const text = await rows.allInnerTexts();
  const find = (field: string) => text.find((t) => t.startsWith(field)) ?? "";
  expect(find("Name")).toContain("Up to 40 characters");
  expect(find("Tagline")).toContain("Up to 60 characters");
  expect(find("Description")).toContain("Up to 500 characters");
  expect(find("Description")).toContain("260 characters or fewer");
  expect(find("First comment")).toContain("Up to 5,000 characters");
  expect(find("First comment")).toContain("1,000 characters or fewer");
  for (const row of text) expect(row).toContain("9 December 2026");
  const sources = rows.locator('a[href="https://help.producthunt.com/en/articles/17834537-4-build-your-product-page"]');
  await expect(sources).toHaveCount(8);
});

test("comparison names StartKitz, PH LaunchKit and Postjet with source links dated 9 December 2026", async ({ page }) => {
  await page.goto("/product-hunt-launch-kit");
  const rows = page.getByTestId("ph-compare-row");
  await expect(rows).toHaveCount(4);
  for (const [name, href] of [
    ["StartKitz", "https://startkitz.com/"],
    ["PH LaunchKit", "https://phlaunchkit.com/"],
    ["Postjet", "https://postjet.io/"],
  ]) {
    const row = rows.filter({ hasText: name }).first();
    await expect(row.locator(`a[href="${href}"]`)).toHaveCount(1);
    await expect(row).toContainText("as of 9 December 2026");
  }
  await expect(page.getByRole("heading", { level: 2, name: /as of 9 December 2026/ })).toBeVisible();
});

test("FAQPage JSON-LD matches the visible FAQ", async ({ page }) => {
  await page.goto("/product-hunt-launch-kit");
  const node = (await nodes(page)).find((n) => n["@type"] === "FAQPage") as unknown as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] };
  expect(node.mainEntity.length).toBe(6);
  const section = page.locator("section#faq, section[aria-labelledby='faq']");
  for (const item of node.mainEntity) {
    await expect(section.getByRole("heading", { level: 3, name: item.name })).toBeVisible();
    await expect(section.getByText(item.acceptedAnswer.text, { exact: true })).toBeVisible();
  }
  const types = (await nodes(page)).map((n) => n["@type"]);
  expect(types).toEqual(expect.arrayContaining(["WebPage", "BreadcrumbList", "FAQPage"]));
});

test("home page ships FAQPage JSON-LD for the questions it shows, still in a single JSON-LD block", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
  const node = (await nodes(page)).find((n) => n["@type"] === "FAQPage") as unknown as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] };
  expect(node).toBeTruthy();
  const visible = await page.getByTestId("faq-question").allInnerTexts();
  expect(node.mainEntity.map((q) => q.name)).toEqual(visible.map((v) => v.trim()));
  expect(node.mainEntity).toHaveLength(5);
});

test("home page and /faq link to the page, and the sitemap and llms.txt list it", async ({ page, request }) => {
  for (const path of ["/", "/faq"]) {
    await page.goto(path);
    await expect(page.locator('main a[href="/product-hunt-launch-kit"]').first()).toBeVisible();
  }
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/product-hunt-launch-kit</loc>");
  expect(await (await request.get("/llms.txt")).text()).toContain("/product-hunt-launch-kit");
  expect(await (await request.get("/llms-full.txt")).text()).toContain("/product-hunt-launch-kit");
  expect((await request.get("/og/product-hunt-launch-kit")).status()).toBe(200);
});

for (const path of ["/product-hunt-launch-kit", "/free-startup-directories"]) {
  test(`${path} does not scroll sideways at a 390px viewport`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    console.log(`scrollWidth ${path} @390: ${width}`);
    expect(width).toBeLessThanOrEqual(390);
  });
}
