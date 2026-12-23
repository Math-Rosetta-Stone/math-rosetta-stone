import { expect, test, type Page } from "@playwright/test";
import { guestRounds, guestTermIds } from "../shared/guest.ts";

// Each test gets a new browser context, so a new guest learner with empty progress.
async function open(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Multiple choice/ })).toBeEnabled();
  return errors;
}

test("a multiple choice round is scored, saved and shown in progress", async ({ page }) => {
  const errors = await open(page);
  await page.getByRole("radio", { name: "5 terms", exact: true }).click();
  await page.getByRole("button", { name: /Multiple choice/ }).click();
  for (let i = 0; i < 5; i++) {
    await page.locator(".choice").first().click();
    await page.getByRole("button", { name: i < 4 ? "Next" : "See results" }).click();
  }
  await expect(page.getByText("Saved to your progress.")).toBeVisible();
  await expect(page.locator(".recap li")).toHaveCount(5);
  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.getByRole("row", { name: /Multiple choice 1/ })).toBeVisible();
  await expect(page.getByText("of 285 terms practiced")).toBeVisible();
  expect(errors).toEqual([]);
});

test("typed games reveal the answer and missed terms can be reviewed", async ({ page }) => {
  const errors = await open(page);
  await page.getByRole("radio", { name: "5 terms", exact: true }).click();
  await page.getByRole("button", { name: /Name the picture/ }).click();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator(".prompt img")).toBeVisible();
    await page.getByRole("button", { name: "Show answer" }).click();
    await expect(page.getByText("The answer is")).toBeVisible();
    await page.keyboard.press("Enter");
  }
  await expect(page.getByText("0 / 5")).toBeVisible();
  await expect(page.getByText("Saved to your progress.")).toBeVisible();
  await page.getByRole("button", { name: "Choose another game" }).click();
  await page.getByLabel("Topic").selectOption({ label: "Missed last time (5)" });
  await page.getByRole("button", { name: /Hangman/ }).click();
  await expect(page.locator(".hidden-word")).toBeVisible();
  for (const letter of "zqxjkvwy") {
    if (await page.getByRole("button", { name: "Next" }).isVisible()) break;
    await page.keyboard.press(letter);
  }
  expect(errors).toEqual([]);
});

test("matching and fill in the blank complete a round", async ({ page }) => {
  const errors = await open(page);
  await page.getByRole("radio", { name: "5 terms", exact: true }).click();
  await page.getByRole("button", { name: /Matching/ }).click();
  const words = page.locator(".matching .column").first().locator(".choice");
  const definitions = page.locator(".matching .column").last().locator(".choice");
  for (let i = 0; i < 5; i++) {
    await words.nth(i).click();
    await definitions.nth(i).click();
  }
  await page.getByRole("button", { name: "Submit" }).click();
  await page.getByRole("button", { name: "See results" }).click();
  await expect(page.getByText("Saved to your progress.")).toBeVisible();

  await page.getByRole("button", { name: "Choose another game" }).click();
  await page.getByRole("button", { name: /Fill in the blank/ }).click();
  await expect(page.locator(".gap")).toBeVisible();
  await page.getByLabel("Missing word").fill("wrong");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Not quite.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the dictionary searches terms and shows translations", async ({ page }) => {
  const errors = await open(page);
  await page.getByRole("link", { name: "Dictionary" }).click();
  await page.getByLabel("Search terms").fill("derivative");
  await page.getByText("derivative", { exact: true }).click();
  await expect(page.getByAltText("Illustration of derivative")).toBeVisible();
  await expect(page.locator(".katex").first()).toBeVisible();
  await page.getByLabel("Translation language").selectOption("French");
  await expect(page.getByText("dérivée")).toBeVisible();
  await page.getByLabel("Search terms").fill("dérivée");
  await expect(page.getByText("1 term")).toBeVisible();
  expect(errors).toEqual([]);
});

test("sign up, log out and log back in keeps progress", async ({ page }) => {
  const errors = await open(page);
  const username = "e2e_" + Math.random().toString(36).slice(2, 10);
  await page.getByRole("radio", { name: "5 terms", exact: true }).click();
  await page.getByRole("button", { name: /Multiple choice/ }).click();
  for (let i = 0; i < 5; i++) {
    await page.locator(".choice").first().click();
    await page.getByRole("button", { name: i < 4 ? "Next" : "See results" }).click();
  }
  await expect(page.getByText("Saved to your progress.")).toBeVisible();

  await page.getByRole("link", { name: "Log in" }).click();
  await page.getByRole("tab", { name: "Sign up" }).click();
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("a long password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("link", { name: username })).toBeVisible();

  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.getByRole("row", { name: /Multiple choice 1/ })).toBeVisible();

  await page.getByRole("link", { name: username }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.getByRole("row", { name: /Multiple choice 0/ })).toBeVisible();

  await page.getByRole("link", { name: "Log in" }).click();
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("wrong password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Wrong username or password.")).toBeVisible();
  await page.getByLabel("Password").fill("a long password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("link", { name: username })).toBeVisible();
  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.getByRole("row", { name: /Multiple choice 1/ })).toBeVisible();
  expect(errors.filter((e) => !e.includes("401"))).toEqual([]);
});

const signUp = (page: Page) =>
  page.request.post("/api/signup", {
    data: {
      username: "e2e_" + Math.random().toString(36).slice(2, 10),
      password: "a long password",
    },
  });

test("practice opens every term with an account and progress shows each topic", async ({
  page,
}) => {
  const errors = await open(page);
  await signUp(page);
  const terms: { id: number; topic: string }[] = await (
    await page.request.get("/api/terms")
  ).json();
  const algebra = terms.filter((t) => t.topic === "Algebra");
  await page.request.post("/api/rounds", {
    data: {
      id: crypto.randomUUID(),
      game: "mcq",
      answers: algebra.slice(0, 4).map((t, i) => ({ termId: t.id, correct: i > 0 })),
    },
  });
  await page.reload();
  await expect(page.getByText("sample terms")).toHaveCount(0);
  await page.getByLabel("Topic").selectOption("Algebra");
  await page.getByRole("button", { name: /Multiple choice/ }).click();
  await expect(page.getByText(`0/${algebra.length}`)).toBeVisible();
  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.getByRole("row", { name: /^Algebra 75% \(3\/4\) 3\/9/ })).toBeVisible();
  await page.getByRole("link", { name: "Dictionary" }).click();
  await expect(page.locator(".tag.locked")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("story mode opens the next level after passing one", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); // The current level pulses.
  const errors = await open(page);
  await page.getByRole("link", { name: "Story" }).click();
  await expect(page.locator(".region")).toHaveCount(10);
  await page.getByRole("link", { name: /Algebra/ }).click();
  await expect(page.getByRole("link", { name: "Sign up to play" })).toBeVisible();

  await signUp(page);
  await page.reload();
  await expect(page.getByRole("button", { name: "Level 2, locked" })).toBeVisible();
  await page.getByRole("button", { name: "Level 2, locked" }).click();
  await expect(page.getByText("Finish level 1 to unlock these terms.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toHaveCount(0);

  const play = async () => {
    for (let i = 0; i < 3; i++) {
      await page.locator(".choice").first().click();
      await page.getByRole("button", { name: i < 2 ? "Next" : "See results" }).click();
    }
    await expect(page.getByText("Saved to your progress.")).toBeVisible();
  };
  await page.getByRole("button", { name: "Level 1, open" }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await play();
  // Answers are random, so keep trying until two of the three terms have been right.
  for (let i = 0; i < 40 && (await page.getByText("Level 1 complete!").count()) === 0; i++) {
    await expect(page.getByText(/more terms? right to pass/)).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await play();
  }
  await expect(page.getByText("Level 1 complete! Level 2 is open.")).toBeVisible();
  await page.getByRole("button", { name: "Back to the map" }).click();
  await expect(page.getByRole("button", { name: "Level 1, done" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Level 2, open" })).toBeVisible();
  await page.getByRole("link", { name: "Back to the map" }).click();
  await expect(page.getByRole("link", { name: "Algebra, 1 of 3 levels" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("every screen fits a phone, including a long username", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const errors = await open(page);
  const fits = async () => {
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(extra).toBeLessThanOrEqual(0);
  };
  await expect(page.getByRole("link", { name: "Log in" })).toBeInViewport({ ratio: 1 });
  await fits();
  await page.getByRole("link", { name: "Log in" }).click();
  await page.getByRole("tab", { name: "Sign up" }).click();
  const username = ("e2e_" + crypto.randomUUID()).slice(0, 32);
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("a long password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("link", { name: username })).toBeInViewport({ ratio: 1 });
  await fits();
  await page.getByRole("link", { name: username }).click();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  await fits();
  await page.getByRole("link", { name: "Dictionary" }).click();
  await expect(page.locator(".entries li").first()).toBeVisible();
  await fits();
  await page.getByRole("link", { name: "Progress" }).click();
  await expect(page.getByRole("heading", { name: "Topics" })).toBeVisible();
  await fits();
  await page.getByRole("link", { name: "Story" }).click();
  await expect(page.locator(".region").first()).toBeVisible();
  await fits();
  await page.getByRole("link", { name: /Calculus/ }).click();
  await expect(page.getByRole("button", { name: "Level 12, locked" })).toBeVisible();
  await fits();
  expect(errors).toEqual([]);
});

test("guests are asked to sign up after their free rounds and can then keep playing", async ({
  page,
}) => {
  const errors = await open(page);
  await expect(
    page.getByText(`You have ${guestRounds} free rounds left with 40 sample terms.`),
  ).toBeVisible();
  for (let i = 0; i < guestRounds - 1; i++) {
    const saved = await page.request.post("/api/rounds", {
      data: { id: crypto.randomUUID(), game: "mcq", answers: [{ termId: 1, correct: false }] },
    });
    expect(saved.ok()).toBe(true);
  }
  await page.reload();
  await expect(page.getByText("You have 1 free round left")).toBeVisible();
  await page.getByRole("radio", { name: "5 terms", exact: true }).click();
  await page.getByRole("button", { name: /Multiple choice/ }).click();
  for (let i = 0; i < 5; i++) {
    await page.locator(".choice").first().click();
    await page.getByRole("button", { name: i < 4 ? "Next" : "See results" }).click();
  }
  await expect(page.getByText("That was your last free round.")).toBeVisible();
  await page.getByRole("button", { name: "Choose another game" }).click();
  await page.getByRole("button", { name: /Matching/ }).click();

  await expect(page.getByRole("tab", { name: "Sign up" })).toHaveAttribute("aria-selected", "true");
  await page.getByLabel("Username").fill("e2e_" + Math.random().toString(36).slice(2, 10));
  await page.getByLabel("Password").fill("a long password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("button", { name: /Matching/ }).click();
  await expect(page.locator(".matching")).toBeVisible();
  expect(errors).toEqual([]);
});

test("matching is graded only on submit and pairs can be changed", async ({ page }) => {
  // Simple definitions make the right answers known.
  await page.route("**/api/terms", async (route) => {
    const all: { id: number }[] = await (await route.fetch()).json();
    const five = all.filter((t) => guestTermIds.has(t.id)).slice(0, 5);
    await route.fulfill({
      json: five.map((t, i) => ({ ...t, word: `Word ${i}`, definition: `Meaning ${i}` })),
    });
  });
  const errors = await open(page);
  await page.getByRole("radio", { name: "5 terms", exact: true }).click();
  await page.getByRole("button", { name: /Matching/ }).click();
  const pair = async (word: number, meaning: number) => {
    await page.getByRole("button", { name: `Word ${word}` }).click();
    await page.getByRole("button", { name: `Meaning ${meaning}` }).click();
  };
  const submit = page.getByRole("button", { name: "Submit" });
  await pair(0, 1);
  await expect(page.getByText("1/5 paired.")).toBeVisible();
  await expect(page.locator(".matching .right, .matching .wrong")).toHaveCount(0);
  await pair(0, 0);
  await expect(page.getByText("1/5 paired.")).toBeVisible();
  await pair(1, 1);
  await pair(2, 2);
  await pair(3, 4);
  await expect(submit).toBeDisabled();
  await pair(4, 3);
  await submit.click();
  await expect(page.getByText("3 of 5 correct.")).toBeVisible();
  await expect(page.locator(".matching .word.right")).toHaveCount(3);
  await expect(page.locator(".matching .word.wrong")).toHaveCount(2);
  await page.getByRole("button", { name: "See results" }).click();
  await expect(page.getByText("3 / 5")).toBeVisible();
  await expect(page.getByText("Saved to your progress.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("guests play only the sample terms", async ({ page }) => {
  const errors = await open(page);
  const terms: { id: number; image: string | null }[] = await (
    await page.request.get("/api/terms")
  ).json();
  const sample = new Set(terms.filter((t) => guestTermIds.has(t.id)).map((t) => t.image));
  await page.getByRole("radio", { name: "15 terms" }).click();
  await page.getByRole("button", { name: /Name the picture/ }).click();
  for (let i = 0; i < 15; i++) {
    expect(sample).toContain(await page.locator(".prompt img").getAttribute("src"));
    await page.getByRole("button", { name: "Show answer" }).click();
    await page.getByRole("button", { name: i < 14 ? "Next" : "See results" }).click();
  }
  await expect(page.getByText("Saved to your progress.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("both hangman blanks fill in together", async ({ page }) => {
  await page.route("**/api/terms", async (route) => {
    const all: { id: number }[] = await (await route.fetch()).json();
    const term = all.find((t) => guestTermIds.has(t.id));
    await route.fulfill({
      json: [{ ...term, word: "Venn diagram", definition: "A Venn diagram shows sets." }],
    });
  });
  const errors = await open(page);
  await page.getByRole("button", { name: /Hangman/ }).click();
  await expect(page.locator(".sentence")).toHaveText("A ____ _______ shows sets.");
  await page.keyboard.press("n");
  await page.keyboard.press("a");
  await expect(page.locator(".sentence")).toHaveText("A __nn __a__a_ shows sets.");
  await expect(page.locator(".hidden-word span").nth(2)).toHaveText("n");
  for (const letter of "vedigrm") await page.keyboard.press(letter);
  await expect(page.locator(".sentence")).toHaveText("A Venn diagram shows sets.");
  await expect(page.getByText("Solved!")).toBeVisible();
  expect(errors).toEqual([]);
});
