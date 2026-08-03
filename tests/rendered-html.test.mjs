import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the grade CSV upload interface", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Grade Display \| Canvas Grade Summary<\/title>/i);
  assert.match(html, /Turn a Canvas grade export into a clear class summary\./);
  assert.match(html, /Drag your grade export here/);
  assert.match(html, /Choose CSV file/);
  assert.match(html, /processed only in this browser/);
  assert.doesNotMatch(html, /codex-preview|SkeletonPreview|react-loading-skeleton/);
});

test("keeps the grade report client-side and exportable", async () => {
  const [page, layout, packageJson] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
  ]);

  assert.match(page, /^"use client";/);
  assert.match(page, /Current Points/);
  assert.match(page, /Current Score/);
  assert.match(page, /Current Grade/);
  assert.match(page, /Points Possible/);
  assert.match(page, /Export CSV/);
  assert.match(page, /new Blob/);
  assert.doesNotMatch(page, /fetch\(/);
  assert.match(layout, /Grade Display \| Canvas Grade Summary/);
  assert.match(layout, /og\.png/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
});
