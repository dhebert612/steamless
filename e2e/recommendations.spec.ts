import { test, expect, type Page } from "@playwright/test";

/**
 * E2E tests for the Recommendations feature (Issue #32).
 *
 * WHAT THESE TESTS PROVE:
 * These tests run a real Chromium browser against the running Next.js dev server.
 * They prove that:
 *   - The quiz page renders, responds to user interaction, and submits correctly
 *   - The recommendations page renders cards, signals, and the how-it-works modal
 *   - The full user flow works end-to-end: fill quiz → submit → land on recommendations
 *
 * WHY THIS IS DIFFERENT FROM UNIT TESTS:
 * Unit tests mock the module you're testing. E2E tests run the real application
 * in a real browser. React renders, CSS applies, routing happens, fetch() fires —
 * all of it. You cannot fake this with Jest mocks.
 *
 * MOCK STRATEGY:
 * We intercept API calls with page.route() (Playwright's network interception).
 * This is NOT the same as Jest mocking — the real browser makes a real HTTP request
 * and we intercept it at the network layer. The React components, state management,
 * routing, and rendering are all real. We mock the API only because:
 *   1. The test environment has no logged-in session with quiz data in the DB
 *   2. We need deterministic data (known game names, known match percentages)
 *   3. We need to test error states (401, 500) without breaking real data
 */

/* ------------------------------------------------------------------ */
/*  Mock data                                                          */
/* ------------------------------------------------------------------ */

const MOCK_RECOMMENDATIONS = {
  recommendations: [
    {
      gameId: 730,
      gameName: "Counter-Strike 2",
      score: 4.5,
      matchPercent: 87,
      reasons: ["Matches your taste in FPS games"],
      imageUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/730/header.jpg",
      price: 0,
    },
    {
      gameId: 570,
      gameName: "Dota 2",
      score: 3.2,
      matchPercent: 62,
      reasons: ["Matches your taste in Strategy games"],
      imageUrl: "https://cdn.cloudflare.steamstatic.com/steam/apps/570/header.jpg",
      price: 0,
    },
  ],
  signals: {
    hasSteam: false,
    hasQuiz: true,
    hasActivity: false,
  },
};

const MOCK_QUIZ_ANSWERS = {
  quiz: {
    genres: ["RPG", "Action"],
    priceRange: "under30",
    playStyle: "solo",
    sessionLength: "medium",
  },
};

/* ------------------------------------------------------------------ */
/*  Route interception helpers                                         */
/* ------------------------------------------------------------------ */

/** Intercepts GET /api/quiz — returns null (first-time user, no saved quiz). */
async function mockQuizGetEmpty(page: Page) {
  await page.route("**/api/quiz", (route) => {
    if (route.request().method() === "GET") {
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ quiz: null }),
      });
    } else {
      route.continue();
    }
  });
}

/** Intercepts GET /api/quiz — returns existing quiz answers (returning user). */
async function mockQuizGetPrefilled(page: Page) {
  await page.route("**/api/quiz", (route) => {
    if (route.request().method() === "GET") {
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(MOCK_QUIZ_ANSWERS),
      });
    } else {
      route.continue();
    }
  });
}

/** Intercepts POST /api/quiz — returns success. */
async function mockQuizPost(page: Page) {
  await page.route("**/api/quiz", (route) => {
    if (route.request().method() === "POST") {
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true }),
      });
    } else {
      route.continue();
    }
  });
}

/** Intercepts both GET and POST /api/quiz in a single handler. */
async function mockQuizBoth(page: Page, postStatus = 200) {
  await page.route("**/api/quiz", (route) => {
    if (route.request().method() === "GET") {
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ quiz: null }),
      });
    } else {
      route.fulfill({
        status: postStatus,
        contentType: "application/json",
        body: postStatus === 200
          ? JSON.stringify({ success: true })
          : JSON.stringify({ error: "Invalid genre" }),
      });
    }
  });
}

/** Intercepts GET /api/recommendations — returns mock recommendations + signals. */
async function mockRecommendationsAPI(
  page: Page,
  overrides: Partial<typeof MOCK_RECOMMENDATIONS> = {}
) {
  await page.route("**/api/recommendations*", (route) => {
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ...MOCK_RECOMMENDATIONS, ...overrides }),
    });
  });
}

/* ------------------------------------------------------------------ */
/*  Quiz Page                                                          */
/* ------------------------------------------------------------------ */

test.describe("Quiz page (/quiz)", () => {

  test.beforeEach(async ({ page }) => {
    // Mock GET /api/quiz before navigating so the page's useEffect fetch is intercepted
    await mockQuizGetEmpty(page);
    await page.goto("/quiz");
    // Wait for the loading state to clear
    await page.waitForSelector("text=Game Taste Quiz", { timeout: 10000 });
  });

  /**
   * The page must render the quiz heading and the first step (genre selection).
   * This proves the component mounts and renders correctly.
   */
  test("renders quiz heading and genre step on load", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Game Taste Quiz" })).toBeVisible();
    await expect(page.getByText("What genres do you enjoy?")).toBeVisible();
    // Genre buttons should be visible (GenreSelector renders them)
    await expect(page.getByRole("button", { name: "RPG" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Action" })).toBeVisible();
  });

  /**
   * The Next button must be disabled on step 0 until at least one genre is selected.
   * canAdvance = genres.length > 0 — this tests that guard works in the real browser.
   *
   * We target [class*='btn-primary'] (the quiz's primary action button) rather than
   * getByRole("button", { name: "Next" }) because the navbar can render additional
   * elements that also match the "Next" role+name in strict mode.
   */
  test("Next button is disabled until a genre is selected", async ({ page }) => {
    const nextBtn = page.locator("[class*='btn-primary']");
    await expect(nextBtn).toBeDisabled();

    // Click a genre — Next should become enabled
    await page.getByRole("button", { name: "RPG" }).click();
    await expect(nextBtn).toBeEnabled();
  });

  /**
   * Genre buttons toggle on and off.
   * Selecting then deselecting a genre re-disables Next.
   */
  test("genre buttons toggle selection and re-disable Next when deselected", async ({ page }) => {
    const nextBtn = page.locator("[class*='btn-primary']");

    await page.getByRole("button", { name: "Action" }).click();
    await expect(nextBtn).toBeEnabled();

    // Deselect the same genre — Next should be disabled again
    await page.getByRole("button", { name: "Action" }).click();
    await expect(nextBtn).toBeDisabled();
  });

  /**
   * Clicking Next on step 0 advances to step 1 (price range).
   * The genre step disappears and the price range step appears.
   */
  test("clicking Next advances from genre step to price range step", async ({ page }) => {
    await page.getByRole("button", { name: "RPG" }).click();
    await page.locator("[class*='btn-primary']").click();

    await expect(page.getByText("What's your price range?")).toBeVisible();
    await expect(page.getByText("What genres do you enjoy?")).not.toBeVisible();
  });

  /**
   * The Back button on step 1 returns to step 0.
   * This tests the back navigation in the multi-step form.
   */
  test("Back button returns to previous step", async ({ page }) => {
    // Advance to step 1
    await page.getByRole("button", { name: "RPG" }).click();
    await page.locator("[class*='btn-primary']").click();
    await expect(page.getByText("What's your price range?")).toBeVisible();

    // Go back
    await page.locator("[class*='btn-secondary']").click();
    await expect(page.getByText("What genres do you enjoy?")).toBeVisible();
  });

  /**
   * The full 4-step navigation: genre → price → play style → session length.
   * Proves all steps exist and are reachable.
   */
  test("all four steps are reachable via Next", async ({ page }) => {
    const primaryBtn = page.locator("[class*='btn-primary']");

    // Step 0 → 1 (need a genre to advance)
    await page.getByRole("button", { name: "Action" }).click();
    await primaryBtn.click();
    await expect(page.getByText("What's your price range?")).toBeVisible();

    // Step 1 → 2
    await primaryBtn.click();
    await expect(page.getByText("How do you like to play?")).toBeVisible();

    // Step 2 → 3
    await primaryBtn.click();
    await expect(page.getByText("How long are your gaming sessions?")).toBeVisible();

    // On the last step the button label changes
    await expect(primaryBtn).toHaveText("Get Recommendations");
  });

  /**
   * Submitting the quiz on the last step redirects to /recommendations.
   * This is the core user flow: fill quiz → save → get recommendations.
   */
  test("submitting quiz redirects to /recommendations", async ({ page }) => {
    await mockQuizPost(page);
    await mockRecommendationsAPI(page);

    const primaryBtn = page.locator("[class*='btn-primary']");

    // Navigate through all steps
    await page.getByRole("button", { name: "Action" }).click();
    await primaryBtn.click();
    await primaryBtn.click();
    await primaryBtn.click();

    await primaryBtn.click(); // "Get Recommendations"

    // Should land on /recommendations (with ?t= timestamp appended)
    await page.waitForURL(/\/recommendations/, { timeout: 10000 });
    expect(page.url()).toContain("/recommendations");
  });

  /**
   * When GET /api/quiz returns existing answers, the form pre-fills.
   * This tests the "retake quiz" flow — a returning user's saved genres
   * must appear selected so they can edit rather than start from scratch.
   */
  test("pre-fills with existing quiz answers for returning user", async ({ page }) => {
    // Register the prefilled mock AFTER beforeEach registered the empty mock.
    // Playwright uses LIFO order for route handlers — this overrides mockQuizGetEmpty
    // without needing page.unrouteAll() (which would let real network requests through).
    await mockQuizGetPrefilled(page);
    await page.goto("/quiz");
    await page.waitForSelector("text=Game Taste Quiz", { timeout: 10000 });

    // RPG and Action were in the saved quiz — genres.length > 0 → Next is enabled
    await expect(page.locator("[class*='btn-primary']")).toBeEnabled();
  });

  /**
   * When the POST fails (e.g., server returns 400), an error message appears.
   * The user must not be silently left on the quiz page with no feedback.
   */
  test("shows error message when submission fails", async ({ page }) => {
    await mockQuizBoth(page, 400);

    const primaryBtn = page.locator("[class*='btn-primary']");

    // Navigate to last step
    await page.getByRole("button", { name: "Action" }).click();
    await primaryBtn.click();
    await primaryBtn.click();
    await primaryBtn.click();

    await primaryBtn.click(); // "Get Recommendations"

    // Error message should appear on the page
    await expect(page.getByText(/invalid|error|wrong|failed/i)).toBeVisible({ timeout: 5000 });
    // Should NOT have navigated away
    expect(page.url()).toContain("/quiz");
  });
});

/* ------------------------------------------------------------------ */
/*  Recommendations Page                                               */
/* ------------------------------------------------------------------ */

test.describe("Recommendations page (/recommendations)", () => {

  test.beforeEach(async ({ page }) => {
    await mockRecommendationsAPI(page);
    await page.goto("/recommendations");
    await page.waitForSelector("text=Recommended For You", { timeout: 10000 });
  });

  /**
   * Recommendation cards must render with the game name and match percentage.
   * This proves the page correctly maps the API response to card components.
   */
  test("renders recommendation cards with game name and match percentage", async ({ page }) => {
    await expect(page.getByText("Counter-Strike 2")).toBeVisible();
    await expect(page.getByText("Dota 2")).toBeVisible();
    await expect(page.getByText("87% Match")).toBeVisible();
    await expect(page.getByText("62% Match")).toBeVisible();
  });

  /**
   * Reason bullets must appear under each card.
   * This is the "why" text that explains the recommendation.
   */
  test("renders reason bullets on each card", async ({ page }) => {
    await expect(page.getByText("Matches your taste in FPS games")).toBeVisible();
    await expect(page.getByText("Matches your taste in Strategy games")).toBeVisible();
  });

  /**
   * Signal badges show which signals are active.
   * hasQuiz: true → "Taste Quiz ✓", hasSteam: false → "Steam Library —"
   */
  test("shows correct signal badge state from API response", async ({ page }) => {
    // hasQuiz: true in mock → should show checkmark
    await expect(page.getByText(/Taste Quiz.*✓/)).toBeVisible();
    // hasSteam: false in mock → should show dash
    await expect(page.getByText(/Steam Library.*—/)).toBeVisible();
  });

  /**
   * "Retake Quiz" link appears when hasQuiz is true.
   * This tests the conditional rendering in the header row.
   */
  test("shows Retake Quiz link when quiz has been taken", async ({ page }) => {
    await expect(page.getByRole("link", { name: "Retake Quiz" })).toBeVisible();
  });

  /**
   * "Take the Quiz" link appears when hasQuiz is false.
   */
  test("shows Take the Quiz link when no quiz has been taken", async ({ page }) => {
    await page.unrouteAll();
    await mockRecommendationsAPI(page, {
      signals: { hasSteam: false, hasQuiz: false, hasActivity: false },
    });
    await page.goto("/recommendations");
    // Wait for the page to settle (it may show loading first)
    await page.waitForTimeout(500);
    await expect(page.getByRole("link", { name: "Take the Quiz" })).toBeVisible();
  });

  /**
   * The "How It Works" modal opens when the button is clicked
   * and closes when the × button is clicked.
   * This tests the modal state management end-to-end.
   */
  test("How It Works modal opens and closes", async ({ page }) => {
    // Modal should not be visible initially
    await expect(page.getByText("How Recommendations Work")).not.toBeVisible();

    // Open it
    await page.getByRole("button", { name: "How It Works" }).click();
    await expect(page.getByText("How Recommendations Work")).toBeVisible();

    // Close it with the × button
    await page.getByRole("button", { name: "Close" }).click();
    await expect(page.getByText("How Recommendations Work")).not.toBeVisible();
  });

  /**
   * Clicking the overlay (outside the modal box) also closes the modal.
   * This tests the onClick handler on the modal-overlay div.
   */
  test("clicking outside modal overlay closes it", async ({ page }) => {
    await page.getByRole("button", { name: "How It Works" }).click();
    await expect(page.getByText("How Recommendations Work")).toBeVisible();

    // Click the overlay area (top-left corner, outside the modal box)
    await page.locator("[class*='modal-overlay']").click({ position: { x: 5, y: 5 } });
    await expect(page.getByText("How Recommendations Work")).not.toBeVisible();
  });

  /**
   * When the API returns no recommendations and no signals,
   * the NoSignalsPrompt component renders with a link to /quiz.
   */
  test("shows no-signals prompt with Take the Taste Quiz link when user has no data", async ({ page }) => {
    await page.unrouteAll();
    await mockRecommendationsAPI(page, {
      recommendations: [],
      signals: { hasSteam: false, hasQuiz: false, hasActivity: false },
    });
    await page.goto("/recommendations");
    await page.waitForSelector("text=We need to know you better!", { timeout: 10000 });

    await expect(page.getByText("We need to know you better!")).toBeVisible();
    await expect(page.getByRole("link", { name: "Take the Taste Quiz" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Link your Steam account" })).toBeVisible();
  });

  /**
   * When the API returns a 401, the page shows a login error message
   * rather than crashing or showing a blank screen.
   */
  test("shows login error message when API returns 401", async ({ page }) => {
    await page.unrouteAll();
    await page.route("**/api/recommendations*", (route) => {
      route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ error: "Please login to get recommendations" }),
      });
    });
    await page.goto("/recommendations");

    await expect(page.getByText(/log in|login/i)).toBeVisible({ timeout: 10000 });
  });

  /**
   * Each game name on a recommendation card is a link to /games/[id].
   * This proves the routing is wired up correctly.
   */
  test("game name links to the correct game page", async ({ page }) => {
    const link = page.getByRole("link", { name: "Counter-Strike 2" });
    await expect(link).toHaveAttribute("href", "/games/730");
  });
});

/* ------------------------------------------------------------------ */
/*  Full end-to-end flow: quiz → recommendations                      */
/* ------------------------------------------------------------------ */

test.describe("Full flow: fill quiz → submit → view recommendations", () => {

  /**
   * THE CORE USER STORY TEST:
   * "As a game browser, I want to be recommended games based on my taste."
   *
   * This test walks through the entire user journey in a real browser:
   *   1. Navigate to /quiz
   *   2. Select genres (step 0)
   *   3. Choose price range (step 1)
   *   4. Choose play style (step 2)
   *   5. Choose session length (step 3)
   *   6. Submit → POST /api/quiz
   *   7. Automatically redirected to /recommendations
   *   8. Recommendation cards visible with correct data
   *
   * This cannot be replicated by unit tests. It requires a real browser,
   * real React rendering, real routing, and real form submission.
   */
  test("completes quiz and lands on recommendations page with cards", async ({ page }) => {
    // Set up all API mocks before navigating
    await page.route("**/api/quiz", (route) => {
      if (route.request().method() === "GET") {
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ quiz: null }),
        });
      } else {
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true }),
        });
      }
    });
    await mockRecommendationsAPI(page);

    // Step 1: navigate to quiz
    await page.goto("/quiz");
    await page.waitForSelector("text=Game Taste Quiz", { timeout: 10000 });

    const primaryBtn = page.locator("[class*='btn-primary']");

    // Step 2: select genres
    await page.getByRole("button", { name: "Action" }).click();
    await page.getByRole("button", { name: "RPG" }).click();
    await primaryBtn.click();

    // Step 3: price range (default "any" is already selected, just advance)
    await expect(page.getByText("What's your price range?")).toBeVisible();
    await primaryBtn.click();

    // Step 4: play style
    // The radio <input> has opacity:0 / pointer-events:none (styled via label).
    // Click the visible <label> wrapper instead.
    await expect(page.getByText("How do you like to play?")).toBeVisible();
    await page.locator('label:has(input[name="playStyle"][value="solo"])').click();
    await primaryBtn.click();

    // Step 5: session length
    await expect(page.getByText("How long are your gaming sessions?")).toBeVisible();
    await page.locator('label:has(input[name="sessionLength"][value="medium"])').click();

    // Step 6: submit
    await primaryBtn.click(); // "Get Recommendations"

    // Step 7: should redirect to /recommendations
    await page.waitForURL(/\/recommendations/, { timeout: 10000 });

    // Step 8: recommendation cards should be visible
    await page.waitForSelector("text=Recommended For You", { timeout: 10000 });
    await expect(page.getByText("Counter-Strike 2")).toBeVisible();
    await expect(page.getByText("87% Match")).toBeVisible();
    await expect(page.getByText("Matches your taste in FPS games")).toBeVisible();
  });

  /**
   * A user with an existing quiz can retake it.
   * The form pre-fills with their saved answers, they change something,
   * resubmit, and land back on recommendations.
   */
  test("retaking quiz pre-fills, allows changes, and redirects back to recommendations", async ({ page }) => {
    await page.route("**/api/quiz", (route) => {
      if (route.request().method() === "GET") {
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(MOCK_QUIZ_ANSWERS),
        });
      } else {
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true }),
        });
      }
    });
    await mockRecommendationsAPI(page);

    await page.goto("/quiz");
    await page.waitForSelector("text=Game Taste Quiz", { timeout: 10000 });

    const primaryBtn = page.locator("[class*='btn-primary']");

    // Pre-filled: RPG and Action are already selected, Next should be enabled
    await expect(primaryBtn).toBeEnabled();

    // Add one more genre and proceed through all steps
    await page.getByRole("button", { name: "Horror" }).click();
    await primaryBtn.click();
    await primaryBtn.click();
    await primaryBtn.click();
    await primaryBtn.click(); // "Get Recommendations"

    await page.waitForURL(/\/recommendations/, { timeout: 10000 });
    await page.waitForSelector("text=Recommended For You", { timeout: 10000 });
    await expect(page.getByText("Counter-Strike 2")).toBeVisible();
  });
});
