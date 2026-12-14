import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryStore } from "./memory-store";

const kv = vi.hoisted(() => ({ store: undefined as unknown }));
vi.mock("@/lib/store", () => ({ store: () => kv.store }));
vi.mock("@/lib/email", () => ({ resend: () => null, sendEmail: vi.fn(), newsletterWelcomeEmail: vi.fn(async () => ({})) }));
vi.mock("@/lib/observability", () => ({ captureException: vi.fn(), captureExceptionThrottled: vi.fn(), captureMessage: vi.fn() }));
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
const postJson = (body: Record<string, unknown>, extra: Record<string, string> = {}) =>
  POST(new Request("http://localhost/api/newsletter", { method: "POST", headers: { ...headers(), ...extra, "Content-Type": "application/json" }, body: JSON.stringify(body) }));
const postForm = (fields: Record<string, string>, extra: Record<string, string> = {}) =>
  POST(new Request("http://localhost/api/newsletter", { method: "POST", headers: { ...headers(), ...extra, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(fields) }));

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
    const res = await POST(new Request("http://localhost/api/newsletter", { method: "POST", headers: headers(), body }));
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

describe("POST /api/newsletter honeypot: an empty or missing website field changes nothing", () => {
  async function expectSignedUp(email: string, submitted: "form" | "js") {
    expect(vi.mocked(addContact)).toHaveBeenCalledWith(email, "newsletter", { placement: "home_inline" });
    expect(await (kv.store as MemoryStore).get(`contact:newsletter:${email}`)).toMatchObject({ email, placement: "home_inline" });
    expect(vi.mocked(newsletterWelcomeEmail).mock.calls).toEqual([[{ to: email }]]);
    expect(vi.mocked(sendEmail)).toHaveBeenCalledOnce();
    expect(captured()).toEqual([expect.objectContaining({ event: "newsletter_subscribed", properties: expect.objectContaining({ placement: "home_inline", welcome: "sent", submitted }) })]);
  }

  it.each([
    ["present but empty", { website: "" }],
    ["absent", {}],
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
        headers: { ...headers(), "Content-Type": "application/x-www-form-urlencoded" },
        body: "placement=home_inline&next=%2F&website=&email=raw-form%40launchloop.dev",
      }),
    );
    expect(res.headers.get("location")).toBe("/?subscribed=1&from=home_inline#newsletter");
    await expectSignedUp("raw-form@launchloop.dev", "form");
  });

  it.each([
    ["empty", { website: "" }],
    ["absent", {}],
  ] as const)("JS post with the field %s: contact, welcome email and event, as today", async (_, extra) => {
    const res = await postJson({ email: "js-human@launchloop.dev", placement: "home_inline", analyticsId: PAGE_ID, isWebdriver: false, ...extra });
    expect(await res.json()).toEqual({ ok: true, welcome: "sent" });
    await expectSignedUp("js-human@launchloop.dev", "js");
  });
});
