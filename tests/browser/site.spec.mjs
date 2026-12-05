import { test, expect } from "@playwright/test";

test("home page shows the profile and global domain graph", async ({ page }) => {
  await page.goto("");
  await expect(page.locator(".personal-profile")).toContainText("工业工程师");
  await expect(page.locator("[data-nav-group][open]")).toHaveCount(0);
  const expected = await page.evaluate(async () => {
    const data = await (await fetch(`${window.WELLS_GARDEN_BASE}site.json`)).json();
    return {
      nodes: data.posts.length + data.navigation.domains.length,
      domains: data.navigation.domains.length
    };
  });

  await page.getByRole("button", { name: "打开全站图谱" }).first().click();
  await expect(page.locator("#graph-modal")).toBeVisible();
  await expect(page.locator("#graph-modal-svg .graph-node")).toHaveCount(expected.nodes);
  await expect(page.locator("#graph-modal-svg .graph-domain")).toHaveCount(expected.domains);
});

test("navigation groups persist across article transitions", async ({ page }) => {
  await page.goto("");
  const fixture = await page.evaluate(async () => {
    const data = await (await fetch(`${window.WELLS_GARDEN_BASE}site.json`)).json();
    return data.navigation.domains.find((domain) => domain.posts.length >= 2);
  });
  expect(fixture).toBeTruthy();
  const [current, next] = fixture.posts;

  await page.goto(`${current.id}/`);
  const group = page.locator(`[data-nav-group="domain:${fixture.name}"]`);
  await expect(group).not.toHaveAttribute("open", "");
  await group.locator("summary").click();
  await expect(group).toHaveAttribute("open", "");
  await group.getByRole("link", { name: next.title }).click();

  await expect(page).toHaveURL(new RegExp(`${next.id}/`));
  await expect(page.locator(".personal-profile")).toBeVisible();
  await expect(page.locator(`[data-nav-group="domain:${fixture.name}"]`)).toHaveAttribute(
    "open",
    ""
  );
  const openedGroups = await page.locator("[data-nav-group][open]").evaluateAll((items) =>
    items.map((item) => item.dataset.navGroup)
  );
  expect(openedGroups).toEqual([`domain:${fixture.name}`]);
});

test("article pages expose only the local graph", async ({ page }) => {
  await page.goto("S26Q4_003/");
  const expectedNodes = await page.evaluate(async () => {
    const current = window.WELLS_GARDEN_CURRENT;
    const data = await (await fetch(`${window.WELLS_GARDEN_BASE}site.json`)).json();
    const neighbors = new Set([current]);
    for (const edge of data.edges) {
      if (edge.source === current || edge.target === current) {
        neighbors.add(edge.source);
        neighbors.add(edge.target);
      }
    }
    return neighbors.size;
  });
  await expect(page.locator(".personal-profile")).toBeVisible();
  await expect(page.locator("[data-graph-mode]")).toHaveCount(0);

  await page.locator("#expand-graph").click();
  await expect(page.locator("#graph-modal-title")).toHaveText("关联笔记");
  await expect(page.locator("#graph-modal-svg .graph-domain")).toHaveCount(0);
  await expect(page.locator("#graph-modal-svg .graph-node")).toHaveCount(expectedNodes);
});

test("article math renders and footnote returns are centered and highlighted", async ({
  page
}) => {
  await page.goto("S26Q4_004/");
  await expect(page.locator("mjx-container").first()).toBeVisible({ timeout: 30_000 });
  expect(await page.locator("mjx-container").count()).toBeGreaterThan(0);

  await page.locator(".footnote-backref").first().click();
  await expect(page.locator(".footnote-return-highlight")).toBeVisible();
  await page.waitForTimeout(700);
  const centerOffset = await page.locator("#fnref-1").evaluate((target) => {
    const rect = target.getBoundingClientRect();
    return Math.abs(rect.top + rect.height / 2 - window.innerHeight / 2);
  });
  expect(centerOffset).toBeLessThan(120);
});
