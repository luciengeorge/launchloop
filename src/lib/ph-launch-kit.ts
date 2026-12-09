import { LIMITS } from "./limits";

/** The day every Product Hunt limit and competitor fact on /product-hunt-launch-kit was read from the source pages. Re-check and bump when any of it changes. */
export const PH_KIT_CHECKED = "2026-12-09";

/** The page's H1. The meta title in PAGES is shorter: every sitemap page's title must be 50 to 59 characters in all (see tests/e2e/seo.spec.ts). */
export const PH_KIT_H1 = "Product Hunt launch kit generator: tagline, description and maker comment from your repo";

export const PH_KIT_SOURCES = {
  phBuildPage: "https://help.producthunt.com/en/articles/17834537-4-build-your-product-page",
  startkitzHome: "https://startkitz.com/",
  startkitzKit: "https://startkitz.com/product-hunt-launch-kit",
  phLaunchKitHome: "https://phlaunchkit.com/",
  phLaunchKitTagline: "https://phlaunchkit.com/tools/product-hunt-tagline-generator",
  postjetHome: "https://postjet.io/",
} as const;

/**
 * Product Hunt's own limits, as its help article "4. Build your product page" states them on PH_KIT_CHECKED.
 * Only limits that article states are here: a limit we could not read on a Product Hunt page stays out.
 */
export const PH_LIMITS = { name: 40, tagline: 60, description: 500, launchTags: 3, firstComment: 5000, promoOffer: 25, promoCode: 15 } as const;

/** Short link text for the Sources list, so no bare URL has to wrap on a phone. */
export const PH_KIT_SOURCE_LABELS: Record<keyof typeof PH_KIT_SOURCES, string> = {
  phBuildPage: "Product Hunt Help: Build your product page",
  startkitzHome: "StartKitz home and pricing",
  startkitzKit: "StartKitz Product Hunt launch kit page",
  phLaunchKitHome: "PH LaunchKit home",
  phLaunchKitTagline: "PH LaunchKit tagline generator",
  postjetHome: "Postjet home and pricing",
};

export type FieldRow = {
  field: string;
  /** What Product Hunt's own page says. */
  phRule: string;
  /** What LaunchLoop's kit writes for that field. */
  kitOutput: string;
};

const n = (value: number) => value.toLocaleString("en-GB");

export const PH_FIELD_ROWS: readonly FieldRow[] = [
  {
    field: "Name",
    phRule: `Up to ${PH_LIMITS.name} characters. Just the product's name.`,
    kitOutput: `The product name from your brief, trimmed to ${LIMITS.phName} characters.`,
  },
  {
    field: "Tagline",
    phRule: `Up to ${PH_LIMITS.tagline} characters.`,
    kitOutput: `One tagline of ${LIMITS.phTagline} characters or fewer. It is in the free preview.`,
  },
  {
    field: "Description",
    phRule: `Up to ${PH_LIMITS.description} characters.`,
    kitOutput: `A description of ${LIMITS.phDescription} characters or fewer. Earlier Product Hunt pages said ${LIMITS.phDescription}, so LaunchLoop keeps to ${LIMITS.phDescription} on purpose and fits both.`,
  },
  {
    field: "Launch tags",
    phRule: `Required, up to ${PH_LIMITS.launchTags}.`,
    kitOutput: `Up to ${PH_LIMITS.launchTags} suggested topics. You pick the matching tags in Product Hunt's own picker.`,
  },
  {
    field: "Gallery images",
    phRule: "At least 1 required. Recommended size 1270x760px.",
    kitOutput: "One 1270×760 gallery image in your site's colours, plus a 1200×630 Open Graph image and a 1600×900 post image.",
  },
  {
    field: "First comment (maker comment)",
    phRule: `Up to ${n(PH_LIMITS.firstComment)} characters.`,
    kitOutput: `A maker comment of ${n(LIMITS.phMakerComment)} characters or fewer: why you built it, what it does, and a request for feedback, never for upvotes.`,
  },
  {
    field: "Logo",
    phRule: "Required. Recommended size 240x240px; JPG, PNG or GIF, up to 2MB.",
    kitOutput: "Not drafted. You upload your own logo.",
  },
  {
    field: "Promo code",
    phRule: `Optional. Offer text up to ${PH_LIMITS.promoOffer} characters and a code up to ${PH_LIMITS.promoCode} characters.`,
    kitOutput: "Not drafted.",
  },
];

export type Competitor = {
  name: string;
  /** What the tool's own pages say it does. */
  what: string;
  startsFrom: string;
  /** Prices exactly as the tool's own page lists them on PH_KIT_CHECKED. */
  price: string;
  sources: readonly { label: string; href: string }[];
};

export const PH_COMPETITORS: readonly Competitor[] = [
  {
    name: "StartKitz",
    what: "Generates a marketing kit from an app URL. Its Product Hunt copy covers a tagline, a description, topic suggestions and a first comment, next to X, LinkedIn and Reddit drafts, ads and an App Store listing.",
    startsFrom: "An app or landing page URL",
    price:
      "Free tier at $0. Starter $19 one-time (includes Product Hunt and Hacker News launch copy, topics and first comment), Creator $39 one-time, Launch $99 one-time, plus an Opportunity Feed at $59 a month.",
    sources: [
      { label: "StartKitz home and pricing", href: PH_KIT_SOURCES.startkitzHome },
      { label: "StartKitz Product Hunt launch kit page", href: PH_KIT_SOURCES.startkitzKit },
    ],
  },
  {
    name: "PH LaunchKit",
    what: "A set of separate Product Hunt tools: a launch checklist, launch day picker, tagline generator, tagline checker, first-comment writer and gallery and thumbnail checker. Its tagline generator drafts 8 tagline options under 60 characters from a product name and description you type in.",
    startsFrom: "Details you type into each tool",
    price: "Listed as free: its homepage says \"Was a $99 launch bundle · now 100% free\" and \"Free forever\".",
    sources: [
      { label: "PH LaunchKit home", href: PH_KIT_SOURCES.phLaunchKitHome },
      { label: "PH LaunchKit tagline generator", href: PH_KIT_SOURCES.phLaunchKitTagline },
    ],
  },
  {
    name: "Postjet",
    what: "Generates short-form social posts (slideshows and videos) for TikTok, Instagram Reels, YouTube Shorts and Facebook. Its homepage does not mention Product Hunt, so it does a different job from a Product Hunt launch kit.",
    startsFrom: "Your website",
    price:
      "10 free posts, no card. Then Starter $19 a month ($190 billed yearly), Growth $49 a month ($490 billed yearly), Pro $99 a month ($990 billed yearly) and Ultra $199 a month ($1990 billed yearly).",
    sources: [{ label: "Postjet home and pricing", href: PH_KIT_SOURCES.postjetHome }],
  },
];

export const LAUNCHLOOP_ROW = {
  name: "LaunchLoop",
  what: "Drafts landing page copy, a Product Hunt post (name, tagline, description, topics and maker comment), a 5 to 7 post X thread, a LinkedIn post, three images and a launch-day checklist.",
  startsFrom: "A public GitHub repo or a live URL",
  price: "Free preview with no account. The full kit is a one-off payment, not a subscription.",
} as const;

export const PH_KIT_FAQ: readonly { q: string; a: string }[] = [
  {
    q: "What is a Product Hunt launch kit?",
    a: "A Product Hunt launch kit is the set of text and images Product Hunt's submission form asks for: a name, tagline, description, launch tags, gallery images and a first comment from the maker. A generator drafts them from your product so you can review, edit and paste them in yourself.",
  },
  {
    q: "What are Product Hunt's character limits?",
    a: `Product Hunt's help article "4. Build your product page" gives a name of up to ${PH_LIMITS.name} characters, a tagline of up to ${PH_LIMITS.tagline}, a description of up to ${PH_LIMITS.description} and a first comment of up to ${n(PH_LIMITS.firstComment)}. Launch tags are required, up to ${PH_LIMITS.launchTags}. We read those limits on 9 December 2026.`,
  },
  {
    q: `Why does LaunchLoop write descriptions of ${LIMITS.phDescription} characters or fewer?`,
    a: `Earlier Product Hunt pages said ${LIMITS.phDescription} characters, as our 27 October 2026 write-up "Product Hunt launch tools, tested on one repo" quotes, and its current help article says ${PH_LIMITS.description}. LaunchLoop keeps to ${LIMITS.phDescription}, so the draft fits either figure. You can add detail up to the limit Product Hunt shows in the form.`,
  },
  {
    q: "Can LaunchLoop make a Product Hunt kit from a live URL instead of a repo?",
    a: "Yes. Paste a public GitHub repo or a live URL. For a repo, LaunchLoop reads the README, package.json and the last 20 commit messages through GitHub's public API, plus your live page. It never clones your repo, and private repos are not supported yet.",
  },
  {
    q: "Is there a free version?",
    a: "Yes. The free preview gives you the product brief, your Product Hunt tagline, the first post of your X thread and three watermarked images, with no account or card. The description, topics and maker comment are part of the full kit, which you pay for once.",
  },
  {
    q: "Does LaunchLoop post to Product Hunt for me?",
    a: "No. Everything is a draft you review and post yourself. LaunchLoop never writes requests for upvotes, because Product Hunt's rules ban them.",
  },
];
