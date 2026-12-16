import { test, expect, type Page } from "@playwright/test";

async function openTable(page: Page, options = {}, seed = 0.1) {
  await page.addInitScript(({ options, seed }) => {
    // Seed only this test's isolated app instance.
    Math.random = () => seed;
    localStorage.setItem("blackjack.preferences.v1", JSON.stringify({ speed: 0, ...options }));
  }, { options, seed });
  await page.goto("/");
  await expect(page.getByRole("status")).toBeVisible();
  await expect(page.getByRole("status")).not.toHaveText("Dealing…");
  await page.evaluate(() => document.fonts.ready);
}

for (const [width, height] of [[1440, 900], [1280, 720], [900, 800], [768, 1024], [390, 844], [320, 640]]) {
  test("table at " + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await openTable(page);
    await expect(page.getByRole("heading", { name: "Hi-Lo count" })).toBeVisible();
    await expect(page.locator(".player-hand .dealt")).toHaveCount(2);
    await page.screenshot({ path: info.outputPath("table.png"), fullPage: true });
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width);
    await expect(page.getByRole("region", { name: "Table actions" })).toBeInViewport();
    const header = await page.locator("header").boundingBox();
    expect(header!.height).toBeLessThan(110);
    await expect(page.getByRole("button", { name: "Hit", exact: true })).toBeEnabled();
    await expect(page.locator(".dealer .dealt")).toHaveCount(2);
    await expect(page.locator(".dealer").getByRole("img", { name: "Face-down card" })).toBeVisible();
  });
}

test("hidden count, strategy, keyboard play, settlement and reset", async ({ page }, info) => {
  await openTable(page);
  await expect(page.locator(".wallet")).toHaveText("$990");
  await expect(page.locator(".count-values b")).toHaveText(["-2", "-0.5"]);
  await expect(page.locator(".shoe")).toContainText("204 cards · 3.92 decks");
  await page.getByRole("button", { name: "Hide count" }).click();
  await page.getByLabel("Your running count").fill("-2");
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByText("Correct -2")).toBeVisible();
  await page.getByRole("button", { name: "Hint" }).click();
  await expect(page.locator(".hint")).toHaveText("Stand");
  await page.keyboard.press("s");
  await expect(page.getByText(/Dealer wins/)).toBeVisible();
  await expect(page.getByLabel("Your running count")).toHaveValue("");
  await page.getByRole("button", { name: "History" }).click();
  await expect(page.getByRole("dialog")).toContainText("Bet $10");
  await expect(page.getByRole("dialog")).not.toContainText("Running");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Show count" }).click();
  await expect(page.locator(".count-values b")).toHaveText(["-3", "-0.8"]);
  await page.screenshot({ path: info.outputPath("settled.png") });
  await page.getByRole("button", { name: "New session" }).click();
  await page.getByRole("button", { name: "Start new session" }).click();
  await expect(page.locator(".record b")).toHaveText(["0", "0", "0", "$0"]);
});

test("shuffle and settings wait for the next deal, including on a crowded phone", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTable(page);
  await page.getByRole("button", { name: "Shuffle on next deal" }).click();
  await expect(page.getByText(/New shoe next deal/)).toBeVisible();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByLabel("Decks in shoe").selectOption("1");
  await page.getByLabel("Other players").selectOption("6");
  await page.screenshot({ path: info.outputPath("settings.png") });
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.locator(".wallet")).toHaveText("$990");
  await expect(page.locator(".bot")).toHaveCount(0);
  await page.getByRole("button", { name: "Stand", exact: true }).click();
  await page.getByLabel("Next bet").fill("20");
  await page.getByRole("button", { name: "Deal hand" }).click();
  await expect(page.locator(".bot")).toHaveCount(6);
  await expect(page.locator(".wager b")).toHaveText("$20");
  await expect(page.getByText("New shoe", { exact: true })).toBeVisible();
  await expect(page.getByRole("meter")).toHaveAttribute("aria-valuemax", "52");
  await page.screenshot({ path: info.outputPath("crowded.png"), fullPage: true });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390);
});

test("a split activates one hand at a time and settles both", async ({ page }, info) => {
  await openTable(page, {}, 0.053);
  await page.getByRole("button", { name: "Split", exact: true }).click();
  await expect(page.locator(".player-hand")).toHaveCount(2);
  await expect(page.locator(".hand-label.active")).toContainText("Hand 1");
  await page.keyboard.press("s");
  await expect(page.locator(".hand-label.active")).toContainText("Hand 2");
  await page.screenshot({ path: info.outputPath("split.png") });
  await page.keyboard.press("s");
  await expect(page.getByText(/Split hands/)).toBeVisible();
  await expect(page.locator(".hand-bet")).toHaveCount(2);
});

test("six cards remain legible on the smallest table", async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    // During the four-deck shuffle, select low ranks in successive suits.
    let suit = 0;
    Math.random = () => (13 * (suit++ % 10) + 3.95) / 208;
    localStorage.setItem("blackjack.preferences.v1", JSON.stringify({ speed: 0 }));
  });
  await page.goto("/");
  const hand = page.locator(".player-hand .dealt");
  for (let n = 3; n <= 6; n++) {
    await page.getByRole("button", { name: "Hit", exact: true }).click();
    await expect(hand).toHaveCount(n);
  }
  const bounds = await hand.evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().toJSON()));
  expect(bounds[0].left).toBeGreaterThan(0);
  expect(bounds.at(-1).right).toBeLessThan(320);
  for (let i = 1; i < bounds.length; i++) {
    expect(bounds[i].left - bounds[i - 1].left).toBeGreaterThan(bounds[i].width * 0.25);
  }
  await page.screenshot({ path: info.outputPath("long.png"), fullPage: true });
});

test("wager limits, out-of-chips recovery and inactive double", async ({ page }) => {
  await openTable(page);
  await page.keyboard.press("s");
  const input = page.getByLabel("Next bet");
  await input.fill("991");
  await expect(page.getByRole("button", { name: "Deal hand" })).toBeDisabled();
  await input.fill("990");
  await input.press("Enter");
  await expect(page.locator(".wallet")).toHaveText("$0");
  await expect(page.getByRole("button", { name: "Double", exact: true })).toBeDisabled();
  await page.keyboard.press("h");
  await expect(page.getByText("Out of chips")).toBeVisible();
  await page.getByRole("region", { name: "Table actions" }).getByRole("button", { name: "New session" }).click();
  await page.getByRole("button", { name: "Start new session" }).click();
  await expect(page.locator(".wallet")).toHaveText("$990");
});

test("timed drill pauses, scores, and leaves the live table untouched", async ({ page }, info) => {
  await openTable(page);
  await page.getByRole("button", { name: "Count drill" }).click();
  await page.getByRole("combobox", { name: "Cards" }).selectOption("5");
  await page.getByLabel("Time per card").selectOption("300");
  await page.screenshot({ path: info.outputPath("drill.png") });
  await page.getByRole("button", { name: "Start drill" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByText("Paused")).toBeVisible();
  await page.getByRole("button", { name: "Resume" }).click();
  await page.getByLabel("Final count").fill("-2");
  await page.getByRole("button", { name: "Check count" }).click();
  await expect(page.getByText("Correct!")).toBeVisible();
  await expect(page.locator(".review > div")).toHaveCount(5);
  await page.getByRole("button", { name: "Table", exact: true }).click();
  await expect(page.locator(".count-values b")).toHaveText(["-2", "-0.5"]);
  await expect(page.locator(".wallet")).toHaveText("$990");
});

test("a natural settles once and auto-deal waits for the settings dialog", async ({ page }) => {
  await page.clock.install();
  await openTable(page, { autoDeal: true, delay: 4000 }, 0.25);
  await expect(page.locator(".wallet")).toHaveText("$1,015");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.clock.fastForward(5000);
  await expect(page.locator(".round").first()).toHaveText("Round 01");
  await page.getByRole("button", { name: "Done" }).click();
  await page.clock.fastForward(4500);
  await expect(page.locator(".round").first()).toHaveText("Round 02");
});

test("animated deal and double show only exposed cards, even after a pause", async ({ page }) => {
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 5000));
  await page.addInitScript(() => { Math.random = () => 0.15; });
  await page.goto("/");
  await expect(page.locator(".dealt")).toHaveCount(1);
  await expect(page.locator(".count-values b").first()).toHaveText("+1");
  await page.clock.runFor(300);
  await expect(page.locator(".count-values b").first()).toHaveText("0");
  await page.getByRole("button", { name: "History" }).click();
  await page.clock.runFor(1000);
  await expect(page.locator(".player-hand .dealt")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.clock.runFor(300);
  await expect(page.locator(".count-values b").first()).toHaveText("+1");
  await page.keyboard.press("d");
  await expect(page.locator(".wallet")).toHaveText("$980");
  await expect(page.getByRole("button", { name: "Hit", exact: true })).toBeDisabled();
  await page.clock.runFor(500);
  await expect(page.locator(".wallet")).toHaveText("$1,020");
  await expect(page.getByText(/You win/)).toBeVisible();
});
