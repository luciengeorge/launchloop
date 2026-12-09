import type { Metadata } from "next";
import Link from "next/link";
import { Faq } from "@/components/guide-faq";
import { JsonLd } from "@/components/json-ld";
import { ScrollTable } from "@/components/scroll-table";
import { BLOG_AUTHOR, longDate } from "@/lib/blog";
import { siteUrl } from "@/lib/env";
import { PAGES } from "@/lib/pages";
import { LAUNCHLOOP_ROW, PH_COMPETITORS, PH_FIELD_ROWS, PH_KIT_CHECKED, PH_KIT_FAQ, PH_KIT_H1, PH_KIT_SOURCE_LABELS, PH_KIT_SOURCES } from "@/lib/ph-launch-kit";
import { pageMetadata } from "@/lib/seo";
import { breadcrumbs } from "@/lib/structured-data";

const page = PAGES.productHuntLaunchKit;

export const metadata: Metadata = pageMetadata(page);

const link = "font-medium text-foreground underline underline-offset-4 hover:decoration-2";

export default function ProductHuntLaunchKitPage() {
  const base = siteUrl();
  const checked = longDate(PH_KIT_CHECKED);
  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              "@id": `${base}${page.path}#page`,
              url: `${base}${page.path}`,
              name: PH_KIT_H1,
              description: page.description,
              inLanguage: "en-GB",
              dateModified: page.updated,
              isPartOf: { "@id": `${base}/#website` },
            },
            breadcrumbs(base, [{ name: "Product Hunt launch kit", path: page.path }]),
          ],
        }}
      />
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link href="/" className="hover:text-foreground">Home</Link> <span aria-hidden="true">/</span> <span aria-current="page">Product Hunt launch kit</span>
      </nav>

      <article className="mt-4">
        <header className="max-w-3xl space-y-4">
          <h1 className="text-balance text-4xl font-semibold tracking-tight">{PH_KIT_H1}</h1>
          <p className="text-sm text-muted-foreground">
            By {BLOG_AUTHOR.name} · Updated <time dateTime={page.updated}>{longDate(page.updated)}</time>
          </p>
          <div className="space-y-4 text-lg text-muted-foreground" data-testid="direct-answer">
            <p>
              A Product Hunt launch kit is the set of text and images Product Hunt&apos;s submission form asks for: a name, tagline, description, launch tags, gallery images and a first
              comment from the maker. LaunchLoop drafts one from a public GitHub repo or a live URL: it reads your README, package.json, recent commit messages and landing page, writes a
              short product brief, then drafts each field within its limit for you to review and paste in yourself.
            </p>
            <p>
              <Link href="/#start" className={link}>Try the free preview</Link> or look at <Link href="/example-kit" className={link}>an example kit</Link>.
            </p>
          </div>
        </header>

        <div className="mt-12 max-w-3xl space-y-12 text-muted-foreground [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-foreground [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-foreground [&_p]:mt-3">
          <section aria-labelledby="fields">
            <h2 id="fields">Product Hunt&apos;s submission fields and what the kit fills them with</h2>
            <p>
              The limits below are Product Hunt&apos;s own, from its help article{" "}
              <a href={PH_KIT_SOURCES.phBuildPage} className={link} rel="noopener">4. Build your product page</a>, read on {checked}. The right-hand column is what LaunchLoop&apos;s
              kit writes for each field. A limit that Product Hunt does not state on that page is not in the table.
            </p>
            <div className="mt-4">
              <ScrollTable label="Product Hunt submission fields" caption={`Product Hunt submission fields, their limits as of ${checked}, and what LaunchLoop writes for each`} hintTestId="ph-fields-hint">
                <thead>
                  <tr className="border-b border-border text-foreground">
                    <th scope="col" className="py-2 pr-4 align-bottom font-medium">Product Hunt field</th>
                    <th scope="col" className="py-2 pr-4 align-bottom font-medium">Product Hunt&apos;s limit or rule</th>
                    <th scope="col" className="py-2 pr-4 align-bottom font-medium">What LaunchLoop&apos;s kit writes</th>
                    <th scope="col" className="py-2 pr-4 align-bottom font-medium">Source, checked</th>
                  </tr>
                </thead>
                <tbody>
                  {PH_FIELD_ROWS.map((row) => (
                    <tr key={row.field} className="border-b border-border/60 align-top" data-testid="ph-field-row">
                      <th scope="row" className="py-3 pr-4 font-medium text-foreground">{row.field}</th>
                      <td className="py-3 pr-4">{row.phRule}</td>
                      <td className="py-3 pr-4">{row.kitOutput}</td>
                      <td className="py-3 pr-4">
                        <a href={PH_KIT_SOURCES.phBuildPage} className={link} rel="noopener">Product Hunt Help Center<span className="sr-only"> ({row.field})</span></a>
                        <span className="block text-xs whitespace-nowrap"><time dateTime={PH_KIT_CHECKED}>{checked}</time></span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </ScrollTable>
            </div>
            <p>
              Earlier Product Hunt pages said 260 characters for the description: our{" "}
              <Link href="/blog/product-hunt-launch-tools" className={link}>27 October 2026 write-up</Link> quotes its Launch Guide (&ldquo;260 characters max&rdquo;) and
              &ldquo;How to post a product&rdquo; (&ldquo;within 260 characters&rdquo;). On {checked} the help article above says 500. LaunchLoop keeps its description to 260 so it
              fits both.
            </p>
          </section>

          <section aria-labelledby="how">
            <h2 id="how">How LaunchLoop drafts the kit from a repo or URL</h2>
            <p>
              Paste a public GitHub repo or a live URL. For a repo, LaunchLoop reads the README, package.json and the last 20 commit messages through GitHub&apos;s public API, plus your live
              page. It never clones your repo, and private repos are not supported yet. It writes a short product brief first, then drafts the Product Hunt post, an X thread, a LinkedIn post
              and three images from that brief, and checks every limit before you see the kit.
            </p>
            <p>
              The free preview gives you the product brief, your Product Hunt tagline, the first post of your X thread and three watermarked images, with no account or card. Everything is a
              draft: LaunchLoop does not post for you, and it never writes requests for upvotes. See the <Link href="/pricing" className={link}>pricing page</Link> for what the full kit costs.
            </p>
          </section>

          <section aria-labelledby="compare">
            <h2 id="compare">StartKitz, PH LaunchKit and Postjet compared, as of {checked}</h2>
            <p>
              Every fact in this table comes from the tool&apos;s own public pages, linked in the last column and read on {checked}. We build LaunchLoop, so check the linked pages
              yourself: prices and features change, and we have not tested these tools beyond reading their sites.
            </p>
            <div className="mt-4">
              <ScrollTable label="Product Hunt launch kit tools compared" caption={`StartKitz, PH LaunchKit, Postjet and LaunchLoop compared as of ${checked}`} hintTestId="ph-compare-hint" width="wide">
                <thead>
                  <tr className="border-b border-border text-foreground">
                    <th scope="col" className="py-2 pr-4 align-bottom font-medium">Tool</th>
                    <th scope="col" className="py-2 pr-4 align-bottom font-medium">What its site says it does</th>
                    <th scope="col" className="py-2 pr-4 align-bottom font-medium">Starts from</th>
                    <th scope="col" className="py-2 pr-4 align-bottom font-medium">Price as listed</th>
                    <th scope="col" className="py-2 pr-4 align-bottom font-medium">Sources, as of {checked}</th>
                  </tr>
                </thead>
                <tbody>
                  {PH_COMPETITORS.map((c) => (
                    <tr key={c.name} className="border-b border-border/60 align-top" data-testid="ph-compare-row">
                      <th scope="row" className="py-3 pr-4 font-medium text-foreground">{c.name}</th>
                      <td className="py-3 pr-4">{c.what}</td>
                      <td className="py-3 pr-4">{c.startsFrom}</td>
                      <td className="py-3 pr-4">{c.price}</td>
                      <td className="py-3 pr-4">
                        <ul className="space-y-1">
                          {c.sources.map((s) => (
                            <li key={s.href}>
                              <a href={s.href} className={link} rel="noopener">{s.label}</a>
                            </li>
                          ))}
                        </ul>
                        <span className="mt-1 block text-xs whitespace-nowrap">as of {checked}</span>
                      </td>
                    </tr>
                  ))}
                  <tr className="border-b border-border/60 align-top" data-testid="ph-compare-row">
                    <th scope="row" className="py-3 pr-4 font-medium text-foreground">{LAUNCHLOOP_ROW.name}</th>
                    <td className="py-3 pr-4">{LAUNCHLOOP_ROW.what}</td>
                    <td className="py-3 pr-4">{LAUNCHLOOP_ROW.startsFrom}</td>
                    <td className="py-3 pr-4">{LAUNCHLOOP_ROW.price}</td>
                    <td className="py-3 pr-4">
                      <Link href="/pricing" className={link}>LaunchLoop pricing</Link>
                      <span className="mt-1 block text-xs whitespace-nowrap">as of {checked}</span>
                    </td>
                  </tr>
                </tbody>
              </ScrollTable>
            </div>
            <p>
              In short, these are different shapes of tool. StartKitz covers more channels than a Product Hunt kit, PH LaunchKit is a set of free tools you fill in one at a time, and Postjet is
              for short-form social posts. For a wider look at tools and a test run, read{" "}
              <Link href="/blog/product-hunt-launch-tools" className={link}>the Product Hunt launch tools comparison</Link> and{" "}
              <Link href="/blog/chatgpt-vs-product-hunt-launch-kits" className={link}>ChatGPT versus launch kits</Link>.
            </p>
          </section>

          <Faq path={page.path} title="Product Hunt launch kit: FAQ" items={PH_KIT_FAQ} />

          <section aria-labelledby="sources">
            <h2 id="sources">Sources, all read on {checked}</h2>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              {(Object.keys(PH_KIT_SOURCES) as (keyof typeof PH_KIT_SOURCES)[]).map((key) => (
                <li key={key}>
                  <a href={PH_KIT_SOURCES[key]} className={link} rel="noopener">{PH_KIT_SOURCE_LABELS[key]}</a>
                </li>
              ))}
            </ul>
          </section>

          <section aria-label="Related guides">
            <p>
              Related: <Link href="/how-to-write-a-product-hunt-tagline" className={link}>how to write a Product Hunt tagline</Link>,{" "}
              <Link href="/tools/product-hunt-tagline-checker" className={link}>the free tagline checker</Link>, the{" "}
              <Link href="/product-hunt-launch-checklist" className={link}>Product Hunt launch checklist</Link> and the <Link href="/faq" className={link}>LaunchLoop FAQ</Link>.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
