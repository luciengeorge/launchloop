import { expect, test } from "@playwright/test";
import { renderToStaticMarkup } from "react-dom/server";
import { HeaderAuth, SignedInLinks } from "@/components/header-auth";

const count = (html: string, needle: string) => html.split(needle).length - 1;

for (const promo of [false, true]) {
  test(`promo ${promo ? "on" : "off"}: the server (signed-out) header has one of each test id`, () => {
    const html = renderToStaticMarkup(<HeaderAuth promo={promo} />);
    expect(count(html, 'data-testid="nav-login"')).toBe(1);
    expect(count(html, 'data-testid="kit-price-promo"')).toBe(promo ? 1 : 0);
    expect(html).not.toContain("nav-my-kits");
  });

  test(`promo ${promo ? "on" : "off"}: the signed-in links' invisible signed-out copy carries no test ids`, () => {
    const html = renderToStaticMarkup(<SignedInLinks promo={promo} />);
    expect(count(html, 'data-testid="nav-my-kits"')).toBe(1);
    expect(count(html, 'data-testid="nav-logout"')).toBe(1);
    expect(html).not.toContain('data-testid="nav-login"');
    expect(html).not.toContain('data-testid="kit-price-promo"');
    // The copy is still there, so the group keeps the signed-out width.
    expect(html).toMatch(/<div class="invisible [^"]*" aria-hidden="true" inert="">/);
    expect(count(html, ">Log in<")).toBe(1);
  });
}

const text = (html: string) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const ctaOf = (html: string) => html.match(/<a[^>]*class="[^"]*px-3 sm:px-4[^"]*"[^>]*>.*?<\/a>/)?.[0] ?? "";

test("the CTA is the kit's (Get my launch kit, £19 to the kit form), and no header state links the discontinued Directory Launch Pack", () => {
  const html = renderToStaticMarkup(<HeaderAuth promo={false} />);
  const cta = ctaOf(html);
  expect(cta).toContain('href="/?plan=kit#start"');
  expect(text(cta)).toBe("Get my launch kit, £19");
  for (const promo of [false, true]) {
    for (const rendered of [renderToStaticMarkup(<HeaderAuth promo={promo} />), renderToStaticMarkup(<SignedInLinks promo={promo} />)]) {
      expect(rendered).not.toContain("/directory-pack");
      expect(rendered).not.toContain("nav-pack-cta");
      expect(text(rendered)).not.toMatch(/directory pack/i);
    }
  }
});
