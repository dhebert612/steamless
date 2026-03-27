import { test, expect, type Page } from "@playwright/test";

/**
 * E2E tests for feed page scroll behavior (issue #81).
 *
 * LAYOUT ARCHITECTURE:
 * The /following page has two independent scroll zones:
 *   1. Feed scroll (.scroll-area, overflow-y: auto) — scrolls feed cards.
 *   2. Friends scroll (.sidebar, overflow-y: auto) — scrolls friends list.
 * The navbar, "Following Feed" title, and "Friends" title stay pinned.
 *
 * BUG:
 * Scrolling only worked when the cursor was directly over feed cards.
 * Three types of whitespace did not trigger any scroll:
 *   a) Body background on left/right of the 900px page-wrapper (~190px each
 *      on a 1280px viewport) — completely outside .scroll-area in the DOM.
 *   b) The 2rem flex gap between the feed container and sidebar.
 *   c) Dead zones inside cards from a fixed height: 700px with overflow: hidden.
 *
 * FIX (CSS + JS):
 *   - CSS: flex: 1 on .container expands .scroll-area to cover the flex gap (b).
 *   - CSS: Removed height: 700px on .card to eliminate dead zones (c).
 *   - CSS: align-items: center on .feed to keep cards centered.
 *   - JS: A document-level wheel event listener in page.tsx forwards scroll
 *     events from anywhere outside .scroll-area and .sidebar to .scroll-area,
 *     making the body whitespace (a) scroll the feed.
 *
 * MOCK STRATEGY:
 * We mock only /api/feed with page.route() to provide enough cards for the
 * scroll area to overflow. Auth and friends endpoints are NOT mocked — they
 * fail gracefully and don't affect scroll layout.
 */

/* ------------------------------------------------------------------ */
/*  Mock data                                                          */
/* ------------------------------------------------------------------ */

/**
 * Generates mock feed items. We need enough cards so their combined height
 * exceeds the scroll area's visible height, triggering overflow-y: auto.
 */
function buildMockFeedItems(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    type: i % 3 === 0 ? "review" : i % 3 === 1 ? "comment" : "reaction",
    id: i + 1,
    userId: 100 + i,
    username: `testuser${i}`,
    profilePicture: null,
    emoji: i % 3 === 2 ? "thumbsUp" : undefined,
    gameId: 730 + i,
    gameName: `Test Game ${i}`,
    comment: i % 3 === 1 ? `This is a test comment ${i}` : undefined,
    review: i % 3 === 0 ? true : undefined,
    createdAt: new Date(Date.now() - i * 3600000).toISOString(),
  }));
}

const MOCK_FEED_ITEMS = buildMockFeedItems(8);

/* ------------------------------------------------------------------ */
/*  Route interception                                                 */
/* ------------------------------------------------------------------ */

/**
 * Intercepts /api/feed so the page renders cards for scroll testing.
 * We only mock this one endpoint — auth and friends fail gracefully.
 */
async function mockFeedAPI(page: Page) {
  await page.route("**/api/feed*", (route) => {
    const url = new URL(route.request().url());
    const pageNum = parseInt(url.searchParams.get("page") || "1");

    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        items: pageNum === 1 ? MOCK_FEED_ITEMS : [],
        hasMore: pageNum === 1,
      }),
    });
  });
}

/**
 * Helper: reads the feed scroll area's scrollTop value.
 */
async function getFeedScrollTop(page: Page): Promise<number> {
  return page.locator("[class*='scroll-area']").first().evaluate((el) => el.scrollTop);
}

/* ------------------------------------------------------------------ */
/*  Tests                                                              */
/* ------------------------------------------------------------------ */

test.describe("Feed page scroll — whitespace coverage (#81)", () => {

  test.beforeEach(async ({ page }) => {
    /* Mock /api/feed BEFORE navigating so the initial fetch is intercepted. */
    await mockFeedAPI(page);
    await page.goto("/following");
    await page.waitForSelector("[class*='card']", { timeout: 10000 });
  });

  /**
   * CORE BUG TEST: Scrolling over the body whitespace (the dark area to
   * the left of the page-wrapper) must scroll the feed.
   *
   * On a 1280px viewport, the 900px page-wrapper is centered, leaving
   * ~190px of body background on each side. Before the fix, wheel events
   * there had nothing to scroll because no scrollable element existed at
   * that position. The JS wheel forwarder in page.tsx now catches these
   * events and applies them to .scroll-area.
   */
  test("scrolling over left body whitespace scrolls the feed", async ({ page }) => {
    const pw = await page.locator("[class*='page-wrapper']").first().boundingBox();
    expect(pw).not.toBeNull();

    /* Target the center of the left body gap — halfway between x=0 and
       the page-wrapper's left edge. This is pure body background. */
    const bodyX = pw!.x / 2;
    const bodyY = pw!.y + pw!.height / 2;

    const scrollBefore = await getFeedScrollTop(page);

    await page.mouse.move(bodyX, bodyY);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(500);

    const scrollAfter = await getFeedScrollTop(page);
    expect(scrollAfter).toBeGreaterThan(scrollBefore);
  });

  /**
   * Same test for the right side body whitespace, to confirm both sides
   * of the page-wrapper forward scroll events to the feed.
   */
  test("scrolling over right body whitespace scrolls the feed", async ({ page }) => {
    const pw = await page.locator("[class*='page-wrapper']").first().boundingBox();
    const vp = page.viewportSize()!;
    expect(pw).not.toBeNull();

    /* Target the center of the right body gap. */
    const rightEdge = pw!.x + pw!.width;
    const bodyX = rightEdge + (vp.width - rightEdge) / 2;
    const bodyY = pw!.y + pw!.height / 2;

    const scrollBefore = await getFeedScrollTop(page);

    await page.mouse.move(bodyX, bodyY);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(500);

    const scrollAfter = await getFeedScrollTop(page);
    expect(scrollAfter).toBeGreaterThan(scrollBefore);
  });

  /**
   * ISOLATION TEST: Scrolling over body whitespace must NOT scroll the
   * sidebar. The two scroll zones must remain independent.
   */
  test("scrolling over body whitespace does not scroll the sidebar", async ({ page }) => {
    const pw = await page.locator("[class*='page-wrapper']").first().boundingBox();
    const sidebar = page.locator("[class*='sidebar']").first();
    const sidebarBox = await sidebar.boundingBox();
    expect(pw).not.toBeNull();

    if (!sidebarBox) { test.skip(); return; }

    const sidebarScrollBefore = await sidebar.evaluate((el) => el.scrollTop);

    /* Scroll over left body whitespace. */
    await page.mouse.move(pw!.x / 2, pw!.y + pw!.height / 2);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(500);

    const sidebarScrollAfter = await sidebar.evaluate((el) => el.scrollTop);
    expect(sidebarScrollAfter).toBe(sidebarScrollBefore);
  });

  /**
   * CARD HEIGHT TEST: Cards should size to their content, not fixed 700px.
   * The old height created dead zones where overflow: hidden swallowed
   * scroll events before they could reach .scroll-area.
   */
  test("cards size to content instead of fixed 700px height", async ({ page }) => {
    const cards = page.locator("[class*='card']");
    const cardCount = await cards.count();

    for (let i = 0; i < Math.min(cardCount, 3); i++) {
      const box = await cards.nth(i).boundingBox();
      if (box) {
        expect(box.height).toBeLessThan(700);
      }
    }
  });

  /**
   * REGRESSION GUARD: Scrolling directly over a card must still work.
   * The fix must not break existing scroll-over-content behavior.
   */
  test("scrolling over card content still works", async ({ page }) => {
    const card = page.locator("[class*='card']").first();
    const cardBox = await card.boundingBox();
    expect(cardBox).not.toBeNull();

    const scrollBefore = await getFeedScrollTop(page);

    await page.mouse.move(
      cardBox!.x + cardBox!.width / 2,
      cardBox!.y + cardBox!.height / 2
    );
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(500);

    const scrollAfter = await getFeedScrollTop(page);
    expect(scrollAfter).toBeGreaterThan(scrollBefore);
  });
});
