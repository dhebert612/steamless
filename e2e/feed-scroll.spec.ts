import { test, expect, type Page } from "@playwright/test";

/**
 * E2E tests for feed page scroll behavior (issue #81).
 *
 * LAYOUT ARCHITECTURE:
 * The /following page uses two independent scroll zones:
 *   1. Feed scroll (.scroll-area) — scrolls feed cards when hovering over
 *      the feed OR any whitespace that isn't the sidebar/navbar.
 *   2. Friends scroll (.sidebar) — scrolls the friends list independently,
 *      only when hovering directly on the sidebar.
 * The navbar, "Following Feed" title, and "Friends" title are pinned and
 * never leave the viewport.
 *
 * BUG:
 * .container used flex: 0 1 auto which shrank it to card width (~550px).
 * The whitespace between the feed and sidebar was outside .scroll-area,
 * so scroll events there did nothing. Cards also had a fixed 700px height
 * creating dead zones where overflow: hidden swallowed scroll events.
 *
 * FIX:
 * Expanded .container to fill available width (flex: 1) so .scroll-area
 * covers the full whitespace. Removed fixed card height. Centered cards
 * with align-items: center on .feed.
 *
 * MOCK STRATEGY:
 * The page fetches /api/feed on mount. Without auth it returns 401 and
 * zero cards render. We mock only /api/feed with page.route() to provide
 * enough cards for the scroll area to overflow. Auth and friends endpoints
 * are NOT mocked — they fail gracefully and don't affect scroll layout.
 */

/* ------------------------------------------------------------------ */
/*  Mock data                                                          */
/* ------------------------------------------------------------------ */

/**
 * Generates mock feed items. We need enough cards so their combined height
 * exceeds the scroll area's visible height, triggering overflow-y: auto.
 * Without overflow there is nothing to scroll regardless of CSS fixes.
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
 *
 * page.route() intercepts at the network level — the React component
 * runs its normal fetch() but receives our mock response. We only mock
 * this one endpoint because it's the only one that determines whether
 * cards render. Auth and friends fail gracefully with no layout impact.
 */
async function mockFeedAPI(page: Page) {
  await page.route("**/api/feed*", (route) => {
    const url = new URL(route.request().url());
    const pageNum = parseInt(url.searchParams.get("page") || "1");

    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        /* Page 1 returns cards; subsequent pages return empty to stop
           the IntersectionObserver from triggering infinite scroll. */
        items: pageNum === 1 ? MOCK_FEED_ITEMS : [],
        hasMore: pageNum === 1,
      }),
    });
  });
}

/* ------------------------------------------------------------------ */
/*  Tests                                                              */
/* ------------------------------------------------------------------ */

test.describe("Feed page scroll — whitespace coverage (#81)", () => {

  test.beforeEach(async ({ page }) => {
    /* Mock /api/feed BEFORE navigating — the page fetches on mount,
       so the route must be intercepted before the request fires. */
    await mockFeedAPI(page);

    await page.goto("/following");

    /* Wait for at least one card to confirm the feed rendered. */
    await page.waitForSelector("[class*='card']", { timeout: 10000 });
  });

  /**
   * CORE LAYOUT TEST: The scroll area must span the full container width.
   *
   * Before the fix, .container shrank to ~550px (card width) via
   * flex: 0 1 auto, so .scroll-area only covered that narrow column.
   * After the fix (flex: 1), .container fills all available space and
   * .scroll-area stretches with it — whitespace is now scrollable.
   */
  test("scroll area spans full container width, not just card width", async ({ page }) => {
    const container = page.locator("[class*='container']").first();
    const scrollArea = page.locator("[class*='scroll-area']").first();

    const containerBox = await container.boundingBox();
    const scrollAreaBox = await scrollArea.boundingBox();

    expect(containerBox).not.toBeNull();
    expect(scrollAreaBox).not.toBeNull();

    /* .scroll-area should match .container's full width. If it does,
       every pixel of whitespace within the container is inside the
       feed's scroll zone and will respond to scroll events. */
    expect(scrollAreaBox!.width).toBeCloseTo(containerBox!.width, 0);
  });

  /**
   * CORE BUG TEST: Scrolling over whitespace must scroll the feed.
   *
   * We position the mouse to the right of the feed cards but still
   * inside the scroll area — this is the whitespace that was previously
   * outside the scroll container and didn't respond to scroll events.
   */
  test("scrolling over whitespace scrolls the feed", async ({ page }) => {
    const scrollArea = page.locator("[class*='scroll-area']").first();
    const scrollAreaBox = await scrollArea.boundingBox();
    expect(scrollAreaBox).not.toBeNull();

    /* Target 20px from the right edge of the scroll area — safely in
       the whitespace zone, well outside the 550px-wide centered cards. */
    const whitespaceX = scrollAreaBox!.x + scrollAreaBox!.width - 20;
    const whitespaceY = scrollAreaBox!.y + scrollAreaBox!.height / 2;

    /* Read the feed scroll position before the wheel event. */
    const scrollBefore = await scrollArea.evaluate((el) => el.scrollTop);

    await page.mouse.move(whitespaceX, whitespaceY);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(500);

    const scrollAfter = await scrollArea.evaluate((el) => el.scrollTop);

    /* If this fails, whitespace is still outside the scroll container. */
    expect(scrollAfter).toBeGreaterThan(scrollBefore);
  });

  /**
   * ISOLATION TEST: Scrolling over whitespace must NOT scroll the sidebar.
   *
   * The page has two independent scroll zones. Scrolling the feed (even
   * over whitespace) should never affect the friends sidebar scroll
   * position. This verifies the zones don't bleed into each other.
   */
  test("scrolling over whitespace does not scroll the sidebar", async ({ page }) => {
    const scrollArea = page.locator("[class*='scroll-area']").first();
    const sidebar = page.locator("[class*='sidebar']").first();
    const scrollAreaBox = await scrollArea.boundingBox();
    const sidebarBox = await sidebar.boundingBox();

    /* Sidebar is hidden on viewports <= 900px */
    if (!sidebarBox) {
      test.skip();
      return;
    }

    expect(scrollAreaBox).not.toBeNull();

    /* Read sidebar scroll position before scrolling the feed whitespace. */
    const sidebarScrollBefore = await sidebar.evaluate((el) => el.scrollTop);

    /* Scroll over whitespace in the feed zone. */
    const whitespaceX = scrollAreaBox!.x + scrollAreaBox!.width - 20;
    const whitespaceY = scrollAreaBox!.y + scrollAreaBox!.height / 2;
    await page.mouse.move(whitespaceX, whitespaceY);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(500);

    /* Sidebar scroll position should be unchanged. */
    const sidebarScrollAfter = await sidebar.evaluate((el) => el.scrollTop);
    expect(sidebarScrollAfter).toBe(sidebarScrollBefore);
  });

  /**
   * CARD HEIGHT TEST: Cards should size to their content, not fixed 700px.
   *
   * The old height: 700px created ~400px of dead space inside each card.
   * With overflow: hidden on the card, scroll events in that dead zone
   * were swallowed and never reached .scroll-area.
   */
  test("cards size to content instead of fixed 700px height", async ({ page }) => {
    const cards = page.locator("[class*='card']");
    const cardCount = await cards.count();

    /* Check up to 3 cards — each should be well under the old 700px.
       Content-sized cards are typically 200–500px depending on image size. */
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
   * The fix widens the container and removes fixed card heights, but
   * scroll-over-content must remain functional. This ensures we didn't
   * break the behavior that already worked before the fix.
   */
  test("scrolling over card content still works", async ({ page }) => {
    const scrollArea = page.locator("[class*='scroll-area']").first();
    const card = page.locator("[class*='card']").first();
    const cardBox = await card.boundingBox();
    expect(cardBox).not.toBeNull();

    const scrollBefore = await scrollArea.evaluate((el) => el.scrollTop);

    /* Scroll directly over the center of the first card. */
    await page.mouse.move(
      cardBox!.x + cardBox!.width / 2,
      cardBox!.y + cardBox!.height / 2
    );
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(500);

    const scrollAfter = await scrollArea.evaluate((el) => el.scrollTop);
    expect(scrollAfter).toBeGreaterThan(scrollBefore);
  });
});
