import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  return readFile(new URL("../out/index.html", import.meta.url), "utf8");
}

test("static export renders the grade CSV upload interface", async () => {
  const html = await render();
  assert.match(html, /<title>Grade Display \| Canvas Grade Summary<\/title>/i);
  assert.match(html, /<h1[^>]*>Turn a Canvas grade export into a clear class summary\.<\/h1>/);
  assert.match(html, /Drag your grade export here/);
  assert.match(html, /Choose CSV file/);
  assert.match(html, /processed only in this browser/);
  assert.doesNotMatch(html, /Fast, private, and focused/);
  assert.doesNotMatch(html, /codex-preview|SkeletonPreview|react-loading-skeleton/);
});

test("keeps the grade report client-side, readable, and exportable", async () => {
  const [page, styles, layout, packageJson, nextConfig, workflow] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
    readFile(new URL("../next.config.ts", import.meta.url), "utf8"),
    readFile(new URL("../.github/workflows/deploy-pages.yml", import.meta.url), "utf8"),
  ]);

  assert.match(page, /^"use client";/);
  assert.match(page, /Current Points/);
  assert.match(page, /Current Score/);
  assert.match(page, /Current Grade/);
  assert.match(page, /Points Possible/);
  assert.match(page, /assignmentColumns/);
  assert.match(page, /selectedStudent\.assignments/);
  assert.match(page, /function parseClassName/);
  assert.match(page, /courseNumber: parts\.slice\(0, 2\)\.join\("-"\)/);
  assert.match(page, /Course number/);
  assert.match(page, /report\.courseNumber/);
  assert.match(page, /Grades-\(\.\+\)/);
  assert.match(page, /replace\(\/\[_-\]\+\/g, " "\)/);
  assert.match(page, /Export CSV/);
  assert.doesNotMatch(page, /<header|brand-mark|Canvas grade summary/);
  assert.match(page, /className="table-export"/);
  assert.match(page, /new Blob/);
  assert.match(page, /gradeColorClass/);
  assert.match(page, /Grade distribution/);
  assert.match(page, /gradeDistribution/);
  assert.match(page, /placeholder="Filter students"/);
  assert.doesNotMatch(page, /Type to filter students|Press Enter to open/);
  assert.match(page, /event\.key === "Enter"/);
  assert.match(page, /event\.key === "Escape"/);
  assert.match(page, /Back to class/);
  assert.match(page, /Assignment details/);
  assert.match(page, /Zeros \/ ungraded/);
  assert.ok(
    page.indexOf('className="table-card"') < page.indexOf('className="distribution-card"'),
  );
  assert.doesNotMatch(page, /fetch\(/);
  assert.match(styles, /tbody tr:nth-child\(even\)/);
  assert.match(styles, /\.distribution-track\s*\{/);
  assert.match(styles, /\.student-filter-input\s*\{/);
  assert.match(styles, /\.table-actions\s*\{/);
  assert.match(styles, /\.student-focus\s*\{/);
  for (const grade of ["a", "b", "c", "d", "f"]) {
    assert.match(styles, new RegExp(`\\.grade-${grade}\\s*\\{`));
  }
  assert.match(layout, /Grade Display \| Canvas Grade Summary/);
  assert.doesNotMatch(layout, /next\/headers|generateMetadata/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
  assert.match(nextConfig, /output: "export"/);
  assert.match(nextConfig, /basePath:/);
  assert.match(workflow, /actions\/upload-pages-artifact@v4/);
  assert.match(workflow, /path: \.\/out/);
  assert.match(workflow, /actions\/deploy-pages@v4/);
});
