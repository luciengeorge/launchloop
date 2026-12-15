/**
 * The @id a page's BreadcrumbList must carry: its canonical URL + "#breadcrumb". The canonical must be the page's own
 * absolute URL. A page without a canonical is allowed only when it is noindex, and then the id is built from baseURL and
 * the path. Pure, so tests/unit/breadcrumb-id.test.ts covers every branch with synthetic pages.
 */
export function expectedBreadcrumbId(page: { path: string; baseURL: string; canonical: string | null; robots: string | null }): string {
  const self = new URL(page.path, page.baseURL).href;
  if (page.canonical === null) {
    if (!/(^|[\s,])noindex([\s,]|$)/i.test(page.robots ?? "")) throw new Error(`${page.path} has no canonical, so it must be noindex (robots: ${page.robots ?? "none"})`);
    return `${self}#breadcrumb`;
  }
  if (page.canonical !== self) throw new Error(`${page.path} canonical ${page.canonical} is not its own URL ${self}`);
  return `${page.canonical}#breadcrumb`;
}
