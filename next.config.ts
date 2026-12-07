import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import { EXAMPLE_KIT } from "./src/lib/example-kit";
import { NOINDEX_HEADER, NOINDEX_IMAGE_SOURCES } from "./src/lib/noindex-headers";
import { POSTHOG_PROXY_PATH, posthogAssetsHost, posthogHost } from "./src/lib/posthog-config";
import { EXAMPLE_KIT_PATH } from "./src/lib/site";

const nextConfig: NextConfig = {
  // Lets the Playwright build live alongside a running dev server.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  cacheComponents: true,
  partialPrefetching: true,
  // Kit images are rendered from API routes, server actions and pages (via the ZIP); all need the fonts.
  // The directory CSV is read with fs by the free page, the pack's access page and its API (the access CSV and listings routes).
  outputFileTracingIncludes: {
    "/*": ["./assets/fonts/*.ttf"],
    "/free-startup-directories": ["./data/directory-pack/*.csv"],
    "/directory-pack/**": ["./data/directory-pack/*.csv"],
    "/api/directory-pack/**": ["./data/directory-pack/*.csv"],
  },
  redirects() {
    return [
      { source: "/product-hunt-tagline-checker", destination: "/tools/product-hunt-tagline-checker", permanent: true },
      { source: "/og-preview", destination: "/tools/og-preview", permanent: true },
      // The example kit isn't a stored kit, so /kit/<its id> would render the kit page's not-found shell with a 200.
      { source: `/kit/${EXAMPLE_KIT.id}`, destination: EXAMPLE_KIT_PATH, permanent: true },
      // The Directory Launch Pack is discontinued. Buyers' private /directory-pack/access/<id> links still work.
      { source: "/directory-pack", destination: "/free-startup-directories", permanent: true },
      { source: "/directory-pack/", destination: "/free-startup-directories", permanent: true },
      // Cached social previews of the old sales page still point at its share card.
      { source: "/og/directory-pack", destination: "/og/free-startup-directories", permanent: true },
    ];
  },
  headers() {
    return NOINDEX_IMAGE_SOURCES.map((source) => ({ source, headers: [NOINDEX_HEADER] }));
  },
  // First-party proxy for PostHog so ad blockers don't drop conversion events.
  rewrites() {
    return [
      { source: `${POSTHOG_PROXY_PATH}/static/:path*`, destination: `${posthogAssetsHost()}/static/:path*` },
      { source: `${POSTHOG_PROXY_PATH}/array/:path*`, destination: `${posthogAssetsHost()}/array/:path*` },
      { source: `${POSTHOG_PROXY_PATH}/:path*`, destination: `${posthogHost()}/:path*` },
    ];
  },
  // PostHog's API paths end in a slash; the default redirect would break them.
  skipTrailingSlashRedirect: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Source maps upload only when SENTRY_AUTH_TOKEN is set; without it the build still succeeds, with minified stack traces.
export default withSentryConfig(nextConfig, {
  org: "lucien-jp",
  project: "launchloop",
  silent: !process.env.CI,
  widenClientFileUpload: true,
});
