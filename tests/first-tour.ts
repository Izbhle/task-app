import { expect, type Page } from "@playwright/test";

// Existing scenarios exercise ordinary planner interactions, not onboarding.
// Explicitly dismiss a new installation's welcome; retained deployment builds
// without a tour still have the same normal Now heading.
export async function skipFirstTour(page: Page) {
  const skip = page.getByRole("button", {
    name: /^(Einführung überspringen|Skip the tour)$/,
  });
  const board = page.getByRole("heading", {
    name: /^(Aktuell|Now)$/,
    level: 1,
  });
  await expect(skip.or(board).first()).toBeVisible();
  if (await skip.isVisible()) {
    await skip.click();
    await expect(skip).toHaveCount(0);
  }
  await expect(board).toBeVisible();
}
