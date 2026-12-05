// The admin shell: the website Översikt as landing page, the inbox on its own route,
// and no browser translation.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { icp, signInWithLocalII } from "../support/local";

test.describe.configure({ timeout: 180_000 });

async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

test("shell: overview, inbox, no translation", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await signInWithLocalII(page, context);
  const principal = (await page.getByTestId("principal").textContent())!.trim();
  icp("canister", "call", "site", "addAdmin", `(principal "${principal}")`);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 1, name: "Översikt" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("translate", "no");
  await page.getByRole("link", { name: /^Inkorg/ }).click();
  await expect(page).toHaveURL(/\/admin\/inbox$/);
  await expect(page.getByRole("heading", { level: 1, name: "Inkorg" })).toBeVisible();
  await axe(page);
  expect(errors.filter((e) => !/favicon/.test(e))).toEqual([]);
});
