import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryStore } from "./memory-store";

const kv = vi.hoisted(() => ({ store: undefined as unknown }));
vi.mock("@/lib/store", () => ({ store: () => kv.store }));
vi.mock("@/lib/email", () => ({ resend: () => null, sendEmail: vi.fn(), newsletterWelcomeEmail: vi.fn(async () => ({})) }));
// Sentry calls are stubbed; logEvent stays real (one console.info line), so the blocked-signup log tests read what the runtime log would show.
vi.mock("@/lib/observability", async (actual) => ({
  ...(await actual<typeof import("@/lib/observability")>()),
  captureException: vi.fn(),
  captureExceptionThrottled: vi.fn(),
  captureMessage: vi.fn(),
}));
// Outside a request scope next/server's after() throws; run the callback straight away instead.
vi.mock("next/server", async (actual) => ({ ...(await actual<typeof import("next/server")>()), after: (fn: () => unknown) => void fn() }));
vi.mock("@/lib/analytics-server", async (actual) => ({ ...(await actual<typeof import("@/lib/analytics-server")>()), captureServerEvent: vi.fn(async () => {}) }));
// A pass-through spy, so a test can tell whether the route tried to add a contact (the call that reaches Resend).
vi.mock("@/lib/audience", async (actual) => {
  const real = await actual<typeof import("@/lib/audience")>();
  return { ...real, addContact: vi.fn(real.addContact) };
});

const { captureServerEvent } = await import("@/lib/analytics-server");
const { addContact } = await import("@/lib/audience");
const { sendEmail, newsletterWelcomeEmail } = await import("@/lib/email");
const { POST } = await import("@/app/api/newsletter/route");

const PAGE_ID = "0a4e365a-c22b-4d4f-9a39-0d1b2c3d4e5f";
let ip = 0;
const headers = () => ({ "x-forwarded-for": `198.51.100.${++ip}` });
/**
 * What a browser sends when a visitor submits the form on our own page: the page's own origin as Origin, and the site's
 * host as the request host. Every helper adds these (and an empty `website` field) unless a test overrides them, so a
 * test only says what it wants to change. An undefined value removes a header or field, e.g. `{ origin: undefined }`.
 */
const OWN = { host: "localhost", origin: "http://localhost" };
type Extra = Record<string, string | undefined>;
const defined = <T extends Record<string, string | undefined>>(o: T) => Object.entries(o).filter(([, v]) => v !== undefined) as [string, string][];
const ownHeaders = (extra: Extra = {}) => Object.fromEntries(defined({ ...headers(), ...OWN, ...extra }));
const postJson = (body: Record<string, unknown>, extra: Extra = {}) =>
  POST(new Request("http://localhost/api/newsletter", { method: "POST", headers: { ...ownHeaders(extra), "Content-Type": "application/json" }, body: JSON.stringify({ website: "", ...body }) }));
const postForm = (fields: Extra, extra: Extra = {}) =>
  POST(new Request("http://localhost/api/newsletter", { method: "POST", headers: { ...ownHeaders(extra), "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(defined({ website: "", ...fields })) }));

const captured = () =>
  vi.mocked(captureServerEvent).mock.calls.map(([event, params]) => ({ event, ...params, properties: params.properties as Record<string, unknown> }));

beforeEach(() => {
  kv.store = new MemoryStore();
});

describe("POST /api/newsletter records newsletter_subscribed on the server", () => {
  it("once per successful JS signup, on the page's id, with placement and welcome, and never the email", async () => {
    const res = await postJson({ email: "Maker@LaunchLoop.dev", placement: "blog", analyticsId: PAGE_ID, isWebdriver: false });
    expect(await res.json()).toEqual({ ok: true, welcome: "sent" });
    expect(captured()).toEqual([
      { event: "newsletter_subscribed", distinctId: PAGE_ID, properties: { placement: "blog", welcome: "sent", submitted: "js", is_webdriver: false } },
    ]);
    expect(JSON.stringify(captured())).not.toMatch(/@|maker/i);
  });

  it("a repeat signup is still one event, with welcome: existing", async () => {
    await postJson({ email: "maker@launchloop.dev", placement: "footer", analyticsId: PAGE_ID });
    await postJson({ email: "MAKER@launchloop.dev", placement: "preview", analyticsId: PAGE_ID });
    expect(captured().map((c) => [c.properties.placement, c.properties.welcome])).toEqual([
      ["footer", "sent"],
      ["preview", "existing"],
    ]);
  });

  it("keeps the QA and automation tags the browser sent, so test traffic stays filterable", async () => {
    await postJson({ email: "qa@launchloop.dev", placement: "footer", analyticsId: PAGE_ID, isTest: true, isWebdriver: true });
    expect(captured()[0].properties).toEqual({ placement: "footer", welcome: "sent", submitted: "js", is_webdriver: true, is_test: true });
  });

  it("without a usable page id (or a junk one) it falls back to a server id", async () => {
    await postJson({ email: "a@launchloop.dev", placement: "footer" });
    await postJson({ email: "b@launchloop.dev", placement: "footer", analyticsId: "maker@launchloop.dev" });
    for (const c of captured()) expect(c.distinctId).toMatch(/^server_[0-9a-f-]{36}$/);
  });

  it("a plain form post (no JavaScript) counts too, marked submitted: form, and ignores ids and tags in the form", async () => {
    const res = await postForm({ email: "nojs@launchloop.dev", placement: "blog", next: "/blog/how-to-launch-on-product-hunt", analyticsId: PAGE_ID, isTest: "true" });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/blog/how-to-launch-on-product-hunt?subscribed=1&from=blog#newsletter");
    expect(captured()).toHaveLength(1);
    expect(captured()[0].distinctId).toMatch(/^server_/);
    expect(captured()[0].properties).toEqual({ placement: "blog", welcome: "sent", submitted: "form" });
  });

  it("a plain form post from a QA-tagged page is is_test, from its Referer, like the JS path from its tab", async () => {
    const blog = "http://localhost/blog/how-to-launch-on-product-hunt";
    await postForm({ email: "qa-form@launchloop.dev", placement: "blog" }, { referer: `${blog}?qa=1` });
    await postForm({ email: "qa-utm@launchloop.dev", placement: "blog" }, { referer: `${blog}?utm_source=qa` });
    expect(captured().map((c) => c.properties)).toEqual([
      { placement: "blog", welcome: "sent", submitted: "form", is_test: true },
      { placement: "blog", welcome: "sent", submitted: "form", is_test: true },
    ]);
  });

  it("an untagged or foreign Referer leaves a form post untagged", async () => {
    await postForm({ email: "real@launchloop.dev", placement: "footer" }, { referer: "http://localhost/pricing" });
    await postForm({ email: "elsewhere@launchloop.dev", placement: "footer" }, { referer: "https://evil.example/?qa=1" });
    await postForm({ email: "noref@launchloop.dev", placement: "footer" });
    for (const c of captured()) expect(c.properties).not.toHaveProperty("is_test");
  });

  it("the JS path also honours a QA Referer, for a submit whose tab lost the flag", async () => {
    await postJson({ email: "qa-js@launchloop.dev", placement: "preview", analyticsId: PAGE_ID }, { referer: "http://localhost/kit/abc?qa=1" });
    expect(captured()[0].properties).toMatchObject({ submitted: "js", is_test: true });
  });

  it("Resend's test addresses are is_test on both paths, and the address itself never reaches analytics", async () => {
    await postJson({ email: "delivered@resend.dev", placement: "footer", analyticsId: PAGE_ID });
    await postForm({ email: "Bounced+run-7@Resend.dev", placement: "blog" });
    expect(captured().map((c) => [c.properties.submitted, c.properties.is_test])).toEqual([
      ["js", true],
      ["form", true],
    ]);
    expect(JSON.stringify(captured())).not.toMatch(/resend|delivered|bounced|@/i);
  });

  it.each(["blog_inline", "home_inline", "newsletter"] as const)("the placement %s is stored on the contact and recorded as itself, on both paths", async (placement) => {
    const store = kv.store as MemoryStore;
    const email = `${placement}@launchloop.dev`;
    await postJson({ email, placement, analyticsId: PAGE_ID });
    expect(await store.get(`contact:newsletter:${email}`)).toMatchObject({ placement });
    const next = { home_inline: "/", blog_inline: "/blog/og-image-size", newsletter: "/newsletter/1" }[placement];
    const res = await postForm({ email: `form-${email}`, placement, next });
    expect(res.headers.get("location")).toBe(`${next}?subscribed=1&from=${placement}#newsletter`);
    expect(await store.get(`contact:newsletter:form-${email}`)).toMatchObject({ placement });
    expect(captured().map((c) => c.properties)).toEqual([
      { placement, welcome: "sent", submitted: "js", is_webdriver: false },
      { placement, welcome: "sent", submitted: "form" },
    ]);
  });

  it("an archive signup still sends exactly one welcome email per address, through the same transactional send", async () => {
    const { sendEmail, newsletterWelcomeEmail } = await import("@/lib/email");
    await postJson({ email: "archive@launchloop.dev", placement: "newsletter", analyticsId: PAGE_ID });
    const again = await postForm({ email: "Archive@LaunchLoop.dev", placement: "newsletter", next: "/newsletter" });
    expect(again.headers.get("location")).toBe("/newsletter?subscribed=1&welcome=existing&from=newsletter#newsletter");
    expect(vi.mocked(newsletterWelcomeEmail).mock.calls).toEqual([[{ to: "archive@launchloop.dev" }]]);
    expect(vi.mocked(sendEmail)).toHaveBeenCalledOnce();
  });

  it("an unknown placement is recorded as footer, like the stored contact", async () => {
    await postJson({ email: "c@launchloop.dev", placement: "sidebar", analyticsId: PAGE_ID });
    expect(captured()[0].properties.placement).toBe("footer");
  });

  it("nothing is recorded when the signup fails", async () => {
    expect((await postJson({ email: "not-an-email", placement: "blog", analyticsId: PAGE_ID })).status).toBe(400);
    const limited = () =>
      POST(new Request("http://localhost/api/newsletter", { method: "POST", headers: { "x-forwarded-for": "203.0.113.9", "Content-Type": "application/json" }, body: "{}" }));
    for (let i = 0; i < 10; i++) await limited();
    expect((await limited()).status).toBe(429);
    (kv.store as MemoryStore).failing = true;
    expect((await postJson({ email: "down@launchloop.dev", placement: "blog", analyticsId: PAGE_ID })).status).toBe(500);
    expect(captured()).toEqual([]);
  });
});

/**
 * Slice 1-honeypot (launchloop-newsletter-signup-forensics). Bots post the no-JS form with every input filled, so a
 * non-empty `website` field marks a bot: it gets exactly the response a new human signup gets, and nothing happens.
 * Expected values come from today's success responses (303 to newsletterReturnPath, or { ok: true, welcome: "sent" }).
 */
describe("POST /api/newsletter honeypot: a filled website field", () => {
  const BOT_URL = "https://cheap-seo.example/";

  /** Nothing about this address reached the contact list, the welcome claim, the email or analytics. */
  async function expectNoSideEffects(email: string) {
    expect(vi.mocked(addContact)).not.toHaveBeenCalled();
    expect(vi.mocked(newsletterWelcomeEmail)).not.toHaveBeenCalled();
    expect(vi.mocked(sendEmail)).not.toHaveBeenCalled();
    expect(captured().filter((c) => c.event === "newsletter_subscribed")).toEqual([]);
    const keys = (kv.store as MemoryStore).keys();
    expect(keys.filter((k) => k.includes(email))).toEqual([]);
  }

  async function snapshot(res: Response) {
    return { status: res.status, location: res.headers.get("location"), type: res.headers.get("content-type"), body: await res.text() };
  }

  it("a form post gets the same 303 a new human signup gets, to the same place", async () => {
    const res = await postForm({ email: "victim@launchloop.dev", placement: "home_inline", next: "/", website: BOT_URL });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/?subscribed=1&from=home_inline#newsletter");
    await expectNoSideEffects("victim@launchloop.dev");
  });

  it("a form post without next or placement goes where a footer signup goes", async () => {
    const res = await postForm({ email: "victim2@launchloop.dev", website: BOT_URL });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/?subscribed=1");
    await expectNoSideEffects("victim2@launchloop.dev");
  });

  it("a multipart form post is caught too", async () => {
    const body = new FormData();
    for (const [k, v] of Object.entries({ email: "victim3@launchloop.dev", placement: "blog_inline", next: "/blog/og-image-size", website: BOT_URL })) body.set(k, v);
    const res = await POST(new Request("http://localhost/api/newsletter", { method: "POST", headers: ownHeaders(), body }));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/blog/og-image-size?subscribed=1&from=blog_inline#newsletter");
    await expectNoSideEffects("victim3@launchloop.dev");
  });

  it("a JS post gets the same JSON success a new human signup gets", async () => {
    const res = await postJson({ email: "victim4@launchloop.dev", placement: "home_inline", analyticsId: PAGE_ID, isWebdriver: false, website: BOT_URL });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, welcome: "sent" });
    await expectNoSideEffects("victim4@launchloop.dev");
  });

  it("the bot's response can't be told apart from a human's: status, Location, content type and body, on both paths", async () => {
    const form = { placement: "blog_inline", next: "/blog/how-to-launch-on-product-hunt" };
    const human = await snapshot(await postForm({ ...form, email: "human-form@launchloop.dev", website: "" }));
    const bot = await snapshot(await postForm({ ...form, email: "bot-form@launchloop.dev", website: BOT_URL }));
    expect(bot).toEqual(human);

    const humanJs = await snapshot(await postJson({ email: "human-js@launchloop.dev", placement: "footer", analyticsId: PAGE_ID, website: "" }));
    const botJs = await snapshot(await postJson({ email: "bot-js@launchloop.dev", placement: "footer", analyticsId: PAGE_ID, website: BOT_URL }));
    expect(botJs).toEqual(humanJs);
  });

  it("a bot posting a victim's address doesn't use up that address's welcome: the real person still gets one later", async () => {
    await postForm({ email: "Hotel-Victim@LaunchLoop.dev", placement: "home_inline", next: "/", website: BOT_URL });
    await expectNoSideEffects("hotel-victim@launchloop.dev");

    const res = await postJson({ email: "hotel-victim@launchloop.dev", placement: "home_inline", analyticsId: PAGE_ID, website: "" });
    expect(await res.json()).toEqual({ ok: true, welcome: "sent" });
    expect(vi.mocked(newsletterWelcomeEmail).mock.calls).toEqual([[{ to: "hotel-victim@launchloop.dev" }]]);
    expect(vi.mocked(sendEmail)).toHaveBeenCalledOnce();
  });
});

describe("POST /api/newsletter honeypot: an empty website field changes nothing", () => {
  async function expectSignedUp(email: string, submitted: "form" | "js") {
    expect(vi.mocked(addContact)).toHaveBeenCalledWith(email, "newsletter", { placement: "home_inline" });
    expect(await (kv.store as MemoryStore).get(`contact:newsletter:${email}`)).toMatchObject({ email, placement: "home_inline" });
    expect(vi.mocked(newsletterWelcomeEmail).mock.calls).toEqual([[{ to: email }]]);
    expect(vi.mocked(sendEmail)).toHaveBeenCalledOnce();
    expect(captured()).toEqual([expect.objectContaining({ event: "newsletter_subscribed", properties: expect.objectContaining({ placement: "home_inline", welcome: "sent", submitted }) })]);
  }

  it.each([
    ["present but empty", { website: "" }],
    ["whitespace only (treated as empty)", { website: "   " }],
  ] as const)("form post with the field %s: contact, welcome email and event, as today", async (_, extra) => {
    const res = await postForm({ email: "nojs-human@launchloop.dev", placement: "home_inline", next: "/", ...extra });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/?subscribed=1&from=home_inline#newsletter");
    await expectSignedUp("nojs-human@launchloop.dev", "form");
  });

  it("the raw urlencoded body the no-JS form sends (website= with no value) still subscribes", async () => {
    const res = await POST(
      new Request("http://localhost/api/newsletter", {
        method: "POST",
        headers: { ...ownHeaders(), "Content-Type": "application/x-www-form-urlencoded" },
        body: "placement=home_inline&next=%2F&website=&email=raw-form%40launchloop.dev",
      }),
    );
    expect(res.headers.get("location")).toBe("/?subscribed=1&from=home_inline#newsletter");
    await expectSignedUp("raw-form@launchloop.dev", "form");
  });

  it("JS post with the field empty: contact, welcome email and event, as today", async () => {
    const res = await postJson({ email: "js-human@launchloop.dev", placement: "home_inline", analyticsId: PAGE_ID, isWebdriver: false, website: "" });
    expect(await res.json()).toEqual({ ok: true, welcome: "sent" });
    await expectSignedUp("js-human@launchloop.dev", "js");
  });
});

/**
 * Slice 2-origin-check (launchloop-newsletter-signup-forensics). After #138 a bot still got through: it loads the home
 * page, then posts the no-JS form with `website` empty or missing and no sign of coming from our page. So a post is a bot
 * when the `website` key is absent, or when it isn't same-origin: it passes only if the Origin's host equals the request
 * host (x-forwarded-host, else host) OR Sec-Fetch-Site is same-origin. A bot gets exactly the response a new human signup
 * gets, and nothing happens. Expected values come from today's success responses (303 to newsletterReturnPath, or
 * { ok: true, welcome: "sent" }) and the rule above, not from any implementation.
 */
describe("POST /api/newsletter origin check", () => {
  const FORM = { placement: "home_inline", next: "/" };
  const HUMAN_LOCATION = "/?subscribed=1&from=home_inline#newsletter";
  let n = 0;
  const fresh = () => `bot-${++n}@launchloop.dev`;

  async function expectNoSideEffects(email: string) {
    expect(vi.mocked(addContact)).not.toHaveBeenCalled();
    expect(vi.mocked(newsletterWelcomeEmail)).not.toHaveBeenCalled();
    expect(vi.mocked(sendEmail)).not.toHaveBeenCalled();
    expect(captured()).toEqual([]);
    expect((kv.store as MemoryStore).keys().filter((k) => k.includes(email))).toEqual([]);
  }

  async function expectSignedUp(email: string, submitted: "form" | "js") {
    expect(vi.mocked(addContact)).toHaveBeenCalledWith(email, "newsletter", { placement: "home_inline" });
    expect(await (kv.store as MemoryStore).get(`contact:newsletter:${email}`)).toMatchObject({ email, placement: "home_inline" });
    expect(vi.mocked(newsletterWelcomeEmail).mock.calls).toEqual([[{ to: email }]]);
    expect(vi.mocked(sendEmail)).toHaveBeenCalledOnce();
    expect(captured()).toEqual([expect.objectContaining({ event: "newsletter_subscribed", properties: expect.objectContaining({ placement: "home_inline", welcome: "sent", submitted }) })]);
  }

  async function snapshot(res: Response) {
    return { status: res.status, location: res.headers.get("location"), type: res.headers.get("content-type"), body: await res.text() };
  }

  /** Both paths, so a rule can't be wired into one only. */
  const bothPaths = (extra: Extra, fields: Extra = {}) => ({
    form: (email: string) => postForm({ ...FORM, email, ...fields }, extra),
    js: (email: string) => postJson({ placement: "home_inline", email, analyticsId: PAGE_ID, isWebdriver: false, ...fields }, extra),
  });

  describe("a missing website key is a bot", () => {
    it("a form post without the key gets the 303 a new human signup gets, and nothing happens", async () => {
      const email = fresh();
      const res = await postForm({ ...FORM, email, website: undefined });
      expect(res.status).toBe(303);
      expect(res.headers.get("location")).toBe(HUMAN_LOCATION);
      await expectNoSideEffects(email);
    });

    it("a multipart form post without the key is a bot too", async () => {
      const email = fresh();
      const body = new FormData();
      for (const [k, v] of Object.entries({ ...FORM, email })) body.set(k, v);
      const res = await POST(new Request("http://localhost/api/newsletter", { method: "POST", headers: ownHeaders(), body }));
      expect(res.status).toBe(303);
      expect(res.headers.get("location")).toBe(HUMAN_LOCATION);
      await expectNoSideEffects(email);
    });

    it("the raw urlencoded body of a bot that drops the field (no website=) is a bot", async () => {
      const email = fresh();
      const res = await POST(
        new Request("http://localhost/api/newsletter", {
          method: "POST",
          headers: { ...ownHeaders(), "Content-Type": "application/x-www-form-urlencoded" },
          body: `placement=home_inline&next=%2F&email=${encodeURIComponent(email)}`,
        }),
      );
      expect(res.headers.get("location")).toBe(HUMAN_LOCATION);
      await expectNoSideEffects(email);
    });

    it("a JS post without the key gets the JSON success a new human signup gets, and nothing happens", async () => {
      const email = fresh();
      const res = await postJson({ email, placement: "home_inline", analyticsId: PAGE_ID, isWebdriver: false, website: undefined });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true, welcome: "sent" });
      await expectNoSideEffects(email);
    });

    it("the bot's response can't be told apart from a human's, on both paths", async () => {
      const form = { placement: "blog_inline", next: "/blog/how-to-launch-on-product-hunt" };
      const humanForm = await snapshot(await postForm({ ...form, email: "human-form@launchloop.dev" }));
      const botForm = await snapshot(await postForm({ ...form, email: "bot-form@launchloop.dev", website: undefined }));
      expect(botForm).toEqual(humanForm);

      const humanJs = await snapshot(await postJson({ email: "human-js@launchloop.dev", placement: "footer", analyticsId: PAGE_ID }));
      const botJs = await snapshot(await postJson({ email: "bot-js@launchloop.dev", placement: "footer", analyticsId: PAGE_ID, website: undefined }));
      expect(botJs).toEqual(humanJs);
    });

    it("a bot posting a victim's address doesn't use up that address's welcome: the real person still gets one later", async () => {
      await postForm({ ...FORM, email: "Hotel-Victim@LaunchLoop.dev", website: undefined });
      await expectNoSideEffects("hotel-victim@launchloop.dev");

      const res = await postJson({ email: "hotel-victim@launchloop.dev", placement: "home_inline", analyticsId: PAGE_ID });
      expect(await res.json()).toEqual({ ok: true, welcome: "sent" });
      expect(vi.mocked(newsletterWelcomeEmail).mock.calls).toEqual([[{ to: "hotel-victim@launchloop.dev" }]]);
      expect(vi.mocked(sendEmail)).toHaveBeenCalledOnce();
    });

    it("an empty website with the key present is still a person (form and JS)", async () => {
      await postForm({ ...FORM, email: "present-form@launchloop.dev", website: "" });
      expect(vi.mocked(addContact)).toHaveBeenCalledWith("present-form@launchloop.dev", "newsletter", { placement: "home_inline" });
      await postJson({ email: "present-js@launchloop.dev", placement: "home_inline", analyticsId: PAGE_ID, website: "" });
      expect(vi.mocked(addContact)).toHaveBeenCalledWith("present-js@launchloop.dev", "newsletter", { placement: "home_inline" });
    });
  });

  describe("a post that isn't same-origin is a bot", () => {
    // Each row is a request that neither carries an Origin on our host nor Sec-Fetch-Site: same-origin.
    it.each([
      ["no Origin and no Sec-Fetch-Site (a script that only sets the form fields)", { origin: undefined }],
      ["a foreign Origin", { origin: "https://evil.example" }],
      ["Origin: null and no Sec-Fetch-Site", { origin: "null" }],
      ["Origin: null with Sec-Fetch-Site: cross-site", { origin: "null", "sec-fetch-site": "cross-site" }],
      ["no Origin with Sec-Fetch-Site: cross-site", { origin: undefined, "sec-fetch-site": "cross-site" }],
      ["no Origin with Sec-Fetch-Site: same-site (a sibling subdomain is not our origin)", { origin: undefined, "sec-fetch-site": "same-site" }],
      ["no Origin with Sec-Fetch-Site: none (typed URL or bookmark, never a form post from our page)", { origin: undefined, "sec-fetch-site": "none" }],
      ["a foreign Origin with Sec-Fetch-Site: cross-site", { origin: "https://evil.example", "sec-fetch-site": "cross-site" }],
      ["a foreign Origin with Sec-Fetch-Site: same-site", { origin: "https://evil.example", "sec-fetch-site": "same-site" }],
      ["an Origin on another port of our host", { origin: "http://localhost:3000" }],
      ["an Origin that only ends with our host (notlocalhost)", { origin: "http://notlocalhost" }],
      ["an Origin that only starts with our host (localhost.evil.example)", { origin: "http://localhost.evil.example" }],
      ["an Origin that isn't a URL at all", { origin: "not a url" }],
      ["an Origin on the apex when the request host is www (host must be equal)", { host: "www.launchloop.dev", origin: "https://launchloop.dev" }],
    ] as const)("%s: both paths get the fake success and nothing happens", async (_, extra) => {
      const form = bothPaths(extra);
      const a = fresh();
      const resForm = await form.form(a);
      expect(resForm.status).toBe(303);
      expect(resForm.headers.get("location")).toBe(HUMAN_LOCATION);
      await expectNoSideEffects(a);

      const b = fresh();
      const resJs = await form.js(b);
      expect(resJs.status).toBe(200);
      expect(await resJs.json()).toEqual({ ok: true, welcome: "sent" });
      await expectNoSideEffects(b);
    });

    it("the bot's response can't be told apart from a human's, on both paths", async () => {
      const form = { placement: "blog_inline", next: "/blog/how-to-launch-on-product-hunt" };
      const humanForm = await snapshot(await postForm({ ...form, email: "human-form@launchloop.dev" }));
      const botForm = await snapshot(await postForm({ ...form, email: "bot-form@launchloop.dev" }, { origin: undefined }));
      expect(botForm).toEqual(humanForm);

      const humanJs = await snapshot(await postJson({ email: "human-js@launchloop.dev", placement: "footer", analyticsId: PAGE_ID }));
      const botJs = await snapshot(await postJson({ email: "bot-js@launchloop.dev", placement: "footer", analyticsId: PAGE_ID }, { origin: "https://evil.example" }));
      expect(botJs).toEqual(humanJs);
    });

    it("a bot posting a victim's address doesn't use up that address's welcome: the real person still gets one later", async () => {
      await postForm({ ...FORM, email: "Origin-Victim@LaunchLoop.dev" }, { origin: undefined });
      await expectNoSideEffects("origin-victim@launchloop.dev");

      const res = await postJson({ email: "origin-victim@launchloop.dev", placement: "home_inline", analyticsId: PAGE_ID });
      expect(await res.json()).toEqual({ ok: true, welcome: "sent" });
      expect(vi.mocked(newsletterWelcomeEmail).mock.calls).toEqual([[{ to: "origin-victim@launchloop.dev" }]]);
      expect(vi.mocked(sendEmail)).toHaveBeenCalledOnce();
    });

    it("a filled website from a foreign origin is still a bot with the same response", async () => {
      const email = fresh();
      const res = await postForm({ ...FORM, email, website: "https://cheap-seo.example/" }, { origin: "https://evil.example" });
      expect(res.headers.get("location")).toBe(HUMAN_LOCATION);
      await expectNoSideEffects(email);
    });

    it("a filled website from our own origin stays caught (honeypot regression)", async () => {
      const email = fresh();
      const res = await postJson({ email, placement: "home_inline", analyticsId: PAGE_ID, website: "https://cheap-seo.example/" }, { "sec-fetch-site": "same-origin" });
      expect(await res.json()).toEqual({ ok: true, welcome: "sent" });
      await expectNoSideEffects(email);
    });

    it("validation still comes first: a bad address from a bot gets the normal 400 / invalid redirect, not the fake success", async () => {
      const js = await postJson({ email: "not-an-email", placement: "home_inline" }, { origin: undefined });
      expect(js.status).toBe(400);
      expect(await js.json()).toMatchObject({ code: "invalid" });
      const form = await postForm({ ...FORM, email: "not-an-email", website: undefined }, { origin: undefined });
      expect(form.headers.get("location")).toBe("/?subscribed=0&error=invalid&from=home_inline#newsletter-home_inline-invalid");
    });
  });

  describe("a real signup from our own pages still goes through", () => {
    // Each row is what a real browser or our own proxy setup sends: Origin on our host and/or Sec-Fetch-Site: same-origin.
    it.each([
      ["Origin on the request host (what a browser sends)", {}],
      ["Origin on the request host with Sec-Fetch-Site: same-origin (a current browser sends both)", { "sec-fetch-site": "same-origin" }],
      ["no Origin but Sec-Fetch-Site: same-origin (a referrer policy or proxy that strips Origin)", { origin: undefined, "sec-fetch-site": "same-origin" }],
      ["Origin: null but Sec-Fetch-Site: same-origin", { origin: "null", "sec-fetch-site": "same-origin" }],
      ["Origin on the host including its port", { host: "127.0.0.1:3418", origin: "http://127.0.0.1:3418" }],
      ["a Vercel preview: Origin matches x-forwarded-host, not the internal host", { host: "internal.example", "x-forwarded-host": "launchloop-git-x.vercel.app", origin: "https://launchloop-git-x.vercel.app" }],
      ["production www: Origin and host both www", { host: "www.launchloop.dev", origin: "https://www.launchloop.dev" }],
      ["a matching Origin even when Sec-Fetch-Site says cross-site (either signal is enough)", { "sec-fetch-site": "cross-site" }],
      ["Sec-Fetch-Site: same-origin even when the Origin isn't ours (either signal is enough)", { origin: "https://evil.example", "sec-fetch-site": "same-origin" }],
    ] as const)("%s: contact, welcome email and event, on both paths", async (_, extra) => {
      const paths = bothPaths(extra);
      const a = fresh();
      const resForm = await paths.form(a);
      expect(resForm.status).toBe(303);
      expect(resForm.headers.get("location")).toBe(HUMAN_LOCATION);
      await expectSignedUp(a, "form");

      vi.clearAllMocks();
      const b = fresh();
      const resJs = await paths.js(b);
      expect(await resJs.json()).toEqual({ ok: true, welcome: "sent" });
      await expectSignedUp(b, "js");
    });

    it("x-forwarded-host wins over host: an Origin that matches only the internal host is a bot", async () => {
      const email = fresh();
      const res = await postForm({ ...FORM, email }, { host: "internal.example", "x-forwarded-host": "launchloop.dev", origin: "http://internal.example" });
      expect(res.headers.get("location")).toBe(HUMAN_LOCATION);
      await expectNoSideEffects(email);
    });

    it("an Origin on the public host passes whatever the internal host is", async () => {
      const email = fresh();
      await postForm({ ...FORM, email }, { host: "internal.example", "x-forwarded-host": "launchloop.dev", origin: "https://launchloop.dev" });
      await expectSignedUp(email, "form");
    });
  });
});

/**
 * Slice 3-blocked-log-edge-tests (launchloop-newsletter-signup-forensics). Every fake success logs one line, so a person
 * wrongly blocked by #139 shows up in the runtime logs: event newsletter_blocked and a reason, nothing else. Reasons, in
 * this order when several apply: honeypot (website filled), missing_key (website not a string), cross_origin (not
 * same-origin). The line goes to console.info, either directly or through logEvent (which is console.info of one JSON line),
 * so the tests read console.info and accept both shapes. The response must not change.
 */
describe("POST /api/newsletter blocked-signup reason log", () => {
  const MARK = { ip: "198.51.100.250", origin: "https://evil-origin-marker.example", ua: "QA-UA-marker/9.9", referer: "https://referer-marker.example/page", custom: "header-value-marker" };
  let info: ReturnType<typeof vi.spyOn>;
  let spies: ReturnType<typeof vi.spyOn>[] = [];

  beforeEach(() => {
    info = vi.spyOn(console, "info").mockImplementation(() => {});
    spies = (["log", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
  });

  /** console.info calls as records: a JSON line ({"event":...}) or (event, fields). Non-log noise is kept as { raw }. */
  function records(): Record<string, unknown>[] {
    return info.mock.calls.map((args: unknown[]) => {
      if (args.length === 1 && typeof args[0] === "string") {
        try {
          const parsed = JSON.parse(args[0]);
          if (parsed && typeof parsed === "object") return parsed as Record<string, unknown>;
        } catch {
          // not JSON
        }
        return { raw: args[0] } as Record<string, unknown>;
      }
      if (typeof args[0] === "string" && args[1] && typeof args[1] === "object") return { event: args[0], ...(args[1] as Record<string, unknown>) };
      return { raw: args } as Record<string, unknown>;
    });
  }
  const blocked = () => records().filter((r) => r.event === "newsletter_blocked" || JSON.stringify(r).includes("newsletter_blocked"));
  /** Everything the route wrote to the console in this test, as one string. */
  const allOutput = () => JSON.stringify([info, ...spies].map((s) => s.mock.calls));

  async function snapshot(res: Response) {
    return { status: res.status, headers: [...res.headers.entries()].sort(), body: await res.text() };
  }

  type Row = [label: string, kind: "form" | "js", fields: Record<string, unknown>, headers: Extra, reason: "honeypot" | "missing_key" | "cross_origin"];
  const rows: Row[] = [
    ["honeypot, form", "form", { website: "https://cheap-seo.example/" }, {}, "honeypot"],
    ["honeypot, JS", "js", { website: "https://cheap-seo.example/" }, {}, "honeypot"],
    ["missing key, form", "form", { website: undefined }, {}, "missing_key"],
    ["missing key, JS", "js", { website: undefined }, {}, "missing_key"],
    ["website null (not a string), JS", "js", { website: null }, {}, "missing_key"],
    ["website a number (not a string), JS", "js", { website: 0 }, {}, "missing_key"],
    ["no Origin and no Sec-Fetch-Site, form", "form", {}, { origin: undefined }, "cross_origin"],
    ["foreign Origin, JS", "js", {}, { origin: MARK.origin }, "cross_origin"],
    ["Origin: null, form", "form", {}, { origin: "null" }, "cross_origin"],
    ["Sec-Fetch-Site: cross-site and no Origin, JS", "js", {}, { origin: undefined, "sec-fetch-site": "cross-site" }, "cross_origin"],
    ["no host, no x-forwarded-host, no Origin, form", "form", {}, { host: undefined, origin: undefined }, "cross_origin"],
    ["precedence: honeypot beats cross_origin", "form", { website: "https://cheap-seo.example/" }, { origin: MARK.origin }, "honeypot"],
    ["precedence: missing_key beats cross_origin, form", "form", { website: undefined }, { origin: undefined }, "missing_key"],
    ["precedence: missing_key (null) beats cross_origin, JS", "js", { website: null }, { origin: MARK.origin }, "missing_key"],
  ];

  const send = (kind: "form" | "js", email: string, fields: Record<string, unknown>, headers: Extra) => {
    const extra: Extra = { "x-forwarded-for": MARK.ip, "user-agent": MARK.ua, referer: MARK.referer, "x-qa-marker": MARK.custom, ...headers };
    return kind === "form"
      ? postForm({ placement: "home_inline", next: "/", email, ...(fields as Extra) }, extra)
      : postJson({ placement: "home_inline", email, analyticsId: PAGE_ID, ...fields }, extra);
  };

  it.each(rows)("%s: logs reason exactly once, nothing else, no PII, and the fake success is unchanged", async (_, kind, fields, headers, reason) => {
    const email = "Blocked-Person@LaunchLoop.dev";
    const res = await send(kind, email, fields, headers);
    if (kind === "form") {
      expect(res.status).toBe(303);
      expect(res.headers.get("location")).toBe("/?subscribed=1&from=home_inline#newsletter");
    } else {
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true, welcome: "sent" });
    }
    expect(vi.mocked(addContact)).not.toHaveBeenCalled();
    expect(blocked()).toEqual([{ event: "newsletter_blocked", reason }]);
    const out = allOutput().toLowerCase();
    for (const secret of [email.toLowerCase(), "blocked-person", MARK.ip, MARK.origin, "evil-origin-marker", MARK.ua.toLowerCase(), "referer-marker", MARK.custom]) expect(out).not.toContain(secret);
  });

  it.each([
    ["form with our Origin", "form", {}],
    ["JS with our Origin", "js", {}],
    ["form with no Origin but Sec-Fetch-Site: same-origin", "form", { origin: undefined, "sec-fetch-site": "same-origin" }],
    ["JS with Sec-Fetch-Site: Same-Origin (any case)", "js", { origin: undefined, "sec-fetch-site": "Same-Origin" }],
  ] as const)("a real signup (%s) logs nothing blocked", async (_, kind, headers) => {
    await send(kind, "real-person@launchloop.dev", { website: "" }, headers);
    expect(vi.mocked(addContact)).toHaveBeenCalledOnce();
    expect(blocked()).toEqual([]);
  });

  it("a bad address or a rate-limited post isn't a fake success, so it logs nothing blocked", async () => {
    expect((await send("js", "not-an-email", { website: undefined }, { origin: undefined })).status).toBe(400);
    const same = { "x-forwarded-for": "203.0.113.200" };
    let last = 0;
    for (let i = 0; i < 11; i++) last = (await postJson({ email: "nope", placement: "footer" }, same)).status;
    expect(last).toBe(429);
    expect(blocked()).toEqual([]);
  });

  it("the response stays identical to a person's (status, every header, body) on both paths", async () => {
    const form = { placement: "blog_inline", next: "/blog/how-to-launch-on-product-hunt" };
    expect(await snapshot(await postForm({ ...form, email: "bot-a@launchloop.dev" }, { origin: undefined }))).toEqual(await snapshot(await postForm({ ...form, email: "person-a@launchloop.dev" })));
    expect(await snapshot(await postJson({ email: "bot-b@launchloop.dev", placement: "footer", website: null }))).toEqual(await snapshot(await postJson({ email: "person-b@launchloop.dev", placement: "footer" })));
    expect(blocked().map((r) => r.reason)).toEqual(["cross_origin", "missing_key"]);
  });
});

/**
 * Pins the #139 decisions that only QA's scratch tests caught (slice 2 verify.md, mutations M6, M8, M9, M14). They pass on
 * today's route; each one fails when its mutation is applied.
 */
describe("POST /api/newsletter origin check: pinned decisions", () => {
  const FORM = { placement: "home_inline", next: "/" };
  let n = 0;
  const fresh = () => "pin-" + ++n + "@launchloop.dev";
  const subscribed = (email: string) => vi.mocked(addContact).mock.calls.some(([e]) => e === email);

  it("x-forwarded-host lists use the first value only (spaces trimmed)", async () => {
    const first = fresh();
    await postForm({ ...FORM, email: first }, { host: "internal.example", "x-forwarded-host": "a.example, b.example", origin: "https://a.example" });
    expect(subscribed(first)).toBe(true);
    const second = fresh();
    const res = await postForm({ ...FORM, email: second }, { host: "internal.example", "x-forwarded-host": "a.example, b.example", origin: "https://b.example" });
    expect(res.headers.get("location")).toBe("/?subscribed=1&from=home_inline#newsletter");
    expect(subscribed(second)).toBe(false);
  });

  it.each([
    ["host header", { host: "LaunchLoop.dev", origin: "https://launchloop.dev" }],
    ["x-forwarded-host", { host: "internal.example", "x-forwarded-host": "WWW.LaunchLoop.dev", origin: "https://www.launchloop.dev" }],
  ] as const)("a mixed-case request host (%s) still matches the Origin's host", async (_, headers) => {
    const email = fresh();
    const res = await postForm({ ...FORM, email }, headers);
    expect(res.status).toBe(303);
    expect(subscribed(email)).toBe(true);
  });

  it.each(["form", "js"] as const)("no host, no x-forwarded-host and no Origin is a bot, not a crash (%s)", async (kind) => {
    const email = fresh();
    const extra = { host: undefined, origin: undefined };
    const res = kind === "form" ? await postForm({ ...FORM, email }, extra) : await postJson({ email, placement: "home_inline" }, extra);
    expect(res.status).toBe(kind === "form" ? 303 : 200);
    if (kind === "form") expect(res.headers.get("location")).toBe("/?subscribed=1&from=home_inline#newsletter");
    else expect(await res.json()).toEqual({ ok: true, welcome: "sent" });
    expect(subscribed(email)).toBe(false);
  });

  it.each(["Same-Origin", "SAME-ORIGIN"])("Sec-Fetch-Site %s (any case) is same-origin", async (value) => {
    const email = fresh();
    await postJson({ email, placement: "home_inline" }, { origin: undefined, "sec-fetch-site": value });
    expect(subscribed(email)).toBe(true);
  });
});
