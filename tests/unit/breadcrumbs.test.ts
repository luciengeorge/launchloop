import { describe, expect, it } from "vitest";
import { breadcrumbs } from "@/lib/structured-data";

const base = "https://launchloop.dev";

describe("breadcrumbs JSON-LD", () => {
  it("names the list and every item, so Search Console shows no Unnamed item", () => {
    const list = breadcrumbs(base, [
      { name: "Blog", path: "/blog" },
      { name: "How to launch on Product Hunt", path: "/blog/how-to-launch-on-product-hunt" },
    ]);
    expect(list).toEqual({
      "@type": "BreadcrumbList",
      "@id": "https://launchloop.dev/blog/how-to-launch-on-product-hunt#breadcrumb",
      name: "Home > Blog > How to launch on Product Hunt",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://launchloop.dev/" },
        { "@type": "ListItem", position: 2, name: "Blog", item: "https://launchloop.dev/blog" },
        { "@type": "ListItem", position: 3, name: "How to launch on Product Hunt", item: "https://launchloop.dev/blog/how-to-launch-on-product-hunt" },
      ],
    });
  });

  it("gives a one-level page its own @id and a two-step name", () => {
    const list = breadcrumbs(base, [{ name: "Product Hunt launch kit", path: "/product-hunt-launch-kit" }]);
    expect(list["@id"]).toBe("https://launchloop.dev/product-hunt-launch-kit#breadcrumb");
    expect(list.name).toBe("Home > Product Hunt launch kit");
  });
});
