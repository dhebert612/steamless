import { test, expect, type Page } from "@playwright/test";

/**
 * E2E tests for feed page scroll behavior.
 *
 * These tests verify the fix for issue #81: whitespace areas on the feed page
 * must trigger scroll events, not just the content cards themselves.
 *
 * ROOT CAUSE:
 * The page used a nested scroll container (.scroll-area with overflow-y: auto)
 * inside a fixed-height wrapper (height: calc(100vh - 70px)). Only .scroll-area
 * captured scroll events, so whitespace outside it — the sidebar, page margins,
 * and gaps between cards and the container edge — was not scrollable.
 *
 * FIX:
 * Removed the fixed height and nested scroll container so the page uses native
 * browser scrolling. Now every pixel on the page surface responds to scroll —
 * content, whitespace, sidebar, and margins alike.
 *
 * MOCK STRATEGY:
 * The /following page fetches feed data from /api/feed on mount. Without
 * authentication the API returns 401 and the page renders with zero cards.
 * We need cards in the page to test scroll behavior (native scroll only
 * activates when content exceeds the viewport), so we intercept /api/feed
 * with page.route() to return mock cards.
 *
 * We do NOT mock /api/auth/me or /api/profile/steam/friends — those fail
 * gracefully (empty sidebar, no user context) and are irrelevant to what
 * we're testing: scroll behavior over whitespace.
 */

/* ------------------------------------------------------------------ */
/*  Mock data — enough cards to make the page taller than the viewport */
/* ------------------------------------------------------------------ */

/**
 * Generate mock feed items. We need several cards so the total page height
 * exceeds the viewport, making the page scrollable. Without enough content,
 * there is nothing to scroll regardless of CSS fixes.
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
/*  Route interception helper                                          */
/* ------------------------------------------------------------------ */

/**
 * Intercepts only /api/feed so the page renders cards for scroll testing.
 *
 * page.route() works at the network level — the React component runs its
 * normal fetch() call but receives our mock response instead of hitting
 * the real server. The component doesn't know the difference.
 *
 * We only mock this single endpoint because it's the only one that
 * affects whether cards render. Auth (/api/auth/me) and friends
 * (/api/profile/steam/friends) fail gracefully and don't affect layout.
 */
async function mockFeedAPI(page: Page) {
  await page.route("**/api/feed*", (route) => {
    const url = new URL(route.request().url());
    const pageNum = parseInt(url.searchParams.get("page") || "1");

    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        /* Return items for page 1 only; subsequent pages return empty so
           the IntersectionObserver sentinel stops triggering infinite scroll. */
        items: pageNum === 1 ? MOCK_FEED_ITEMS : [],
        hasMore: pageNum === 1,
      }),
    });
  });
}

/* ------------------------------------------------------------------ */
/*  Tests                                                              */
/* ------------------------------------------------------------------ */

test.describe("Feed page scroll — whitespace coverage", () => {

  test.beforeEach(async ({ page }) => {
    /* Mock /api/feed BEFORE navigating — the page fetches on mount,
       so the route must be intercepted before the request fires. */
    await mockFeedAPI(page);

    await page.goto("/following");

    /* Wait for at least one card to render, confirming the page loaded
       and our mock data populated the feed. */
    await page.waitForSelector("[class*='card']", { timeout: 10000 });
  });

  /**
   * CORE BUG TEST: Scrolling over whitespace (not over a card) must move
   * the page. This is the exact behavior reported in issue #81.
   *
   * We position the mouse in the gap to the right of the feed cards but
   * still within the page. Before the fix this area was outside the nested
   * scroll container, so wheel events did nothing. With native page scroll,
   * every point on the page is scrollable.
   */
  test("scrolling over whitespace area scrolls the page", async ({ page }) => {
    const card = page.locator("[class*='card']").first();
    const cardBox = await card.boundingBox();
    expect(cardBox).not.toBeNull();

    /* Position the mouse to the right of the card — this is whitespace.
       Cards are 550px wide and centered, so 100px to the right of the
       card's right edge lands in empty page space. */
    const whitespaceX = cardBox!.x + cardBox!.width + 100;
    const whitespaceY = cardBox!.y + cardBox!.height / 2;

    const scrollBefore = await page.evaluate(() => window.scrollY);

    /* Simulate a wheel scroll over the whitespace */
    await page.mouse.move(whitespaceX, whitespaceY);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(500);

    const scrollAfter = await page.evaluate(() => window.scrollY);

    /* If this fails, whitespace still doesn't trigger scroll —
       the original bug has regressed. */
    expect(scrollAfter).toBeGreaterThan(scrollBefore);
  });

  /**
   * SIDEBAR SCROLL TEST: Scrolling over the sidebar must also scroll the page.
   *
   * The sidebar is a separate element from the feed. Before the fix, it sat
   * outside the nested scroll container so scrolling over it did nothing.
   * With native page scroll, the sidebar area is scrollable like everything else.
   */
  test("scrolling over the sidebar area scrolls the page", async ({ page }) => {
    const sidebar = page.locator("[class*='sidebar']").first();
    const sidebarBox = await sidebar.boundingBox();

    /* Sidebar is hidden on viewports <= 900px — skip if not visible */
    if (!sidebarBox) {
      test.skip();
      return;
    }

    const scrollBefore = await page.evaluate(() => window.scrollY);

    /* Scroll over the center of the sidebar */
    await page.mouse.move(
      sidebarBox.x + sidebarBox.width / 2,
      sidebarBox.y + sidebarBox.height / 2
    );
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(500);

    const scrollAfter = await page.evaluate(() => window.scrollY);
    expect(scrollAfter).toBeGreaterThan(scrollBefore);
  });

  /**
   * CARD HEIGHT TEST: Cards should size to their content, not a fixed 700px.
   *
   * The old fixed height: 700px created ~400px of empty space inside each
   * card. Combined with overflow: hidden on the card, scroll events inside
   * that dead zone were swallowed. Cards now grow to fit their content.
   */
  test("cards size to content instead of fixed 700px height", async ({ page }) => {
    const cards = page.locator("[class*='card']");
    const cardCount = await cards.count();

    /* Check up to 3 cards — each should be well under the old 700px.
       Content-sized cards with an image + text are typically 200–500px. */
    for (let i = 0; i < Math.min(cardCount, 3); i++) {
      const box = await cards.nth(i).boundingBox();
      if (box) {
        expect(box.height).toBeLessThan(700);
      }
    }
  });

  /**
   * REGRESSION GUARD: Scrolling directly over a card must still work.
   *
   * The fix switches from a nested scroll container to native page scroll,
   * but scrolling over content must remain functional. This ensures we
   * didn't break the behavior that already worked before the fix.
   */
  test("scrolling over card content still works", async ({ page }) => {
    const card = page.locator("[class*='card']").first();
    const cardBox = await card.boundingBox();
    expect(cardBox).not.toBeNull();

    const scrollBefore = await page.evaluate(() => window.scrollY);

    /* Scroll directly over the center of the first card */
    await page.mouse.move(
      cardBox!.x + cardBox!.width / 2,
      cardBox!.y + cardBox!.height / 2
    );
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(500);

    const scrollAfter = await page.evaluate(() => window.scrollY);
    expect(scrollAfter).toBeGreaterThan(scrollBefore);
  });
});
