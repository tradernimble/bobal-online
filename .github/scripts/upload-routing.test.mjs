import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

const liveCovers = [
  ["Testing", "/uploads/e7e9dd45-82b6-4970-815a-c8a5e9515145.jpg"],
  ["konark", "/uploads/8ddeeca7-83bd-4050-8ebc-0c1845955f09.jpg"],
  ["Jatra", "/uploads/1828da4f-0213-4b1b-b48c-8226a74b213e.jpg"],
];

function mediaSrcFromSource() {
  const text = readFileSync(join(root, "apps/web/src/lib/api.ts"), "utf8");
  const start = text.indexOf("const apiBaseUrl");
  const end = text.indexOf("export async function apiRequest");
  assert.ok(start >= 0 && end > start, "mediaSrc block missing from api.ts");
  const chunk = text
    .slice(start, end)
    .replace(/export function /g, "function ")
    .replace(/\(path: string\)/g, "(path)")
    .replace(/\(url\?: string \| null, fallback = ""\)/g, "(url, fallback = \"\")");
  return new Function(`${chunk}\nreturn mediaSrc;`)();
}

function rewritesFromSource() {
  let text = readFileSync(join(root, "apps/web/next.config.ts"), "utf8");
  text = text.replace(/import type[\s\S]*?;\r?\n/, "");
  text = text.replace("const nextConfig: NextConfig =", "const nextConfig =");
  text = text.replace("export default nextConfig;", "return nextConfig;");
  return new Function(text)();
}

test("home cards request the public /uploads URL, which nginx forwards to the API", async () => {
  const previousApi = process.env.NEXT_PUBLIC_API_URL;
  const previousOrigin = process.env.API_ORIGIN;
  process.env.NEXT_PUBLIC_API_URL = "https://dev.bobal.online/api/v1";
  delete process.env.API_ORIGIN;
  try {
    const mediaSrc = mediaSrcFromSource();
    for (const [title, path] of liveCovers) {
      assert.equal(
        mediaSrc(path),
        `https://dev.bobal.online${path}`,
        `${title} card image URL`,
      );
    }

    const looped = await rewritesFromSource().rewrites();
    assert.equal(looped[0].destination, "https://dev.bobal.online/uploads/:path*");

    process.env.API_ORIGIN = "http://127.0.0.1:3111";
    const internal = await rewritesFromSource().rewrites();
    assert.deepEqual(internal, [
      { source: "/uploads/:path*", destination: "http://127.0.0.1:3111/uploads/:path*" },
    ]);
  } finally {
    if (previousApi === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = previousApi;
    if (previousOrigin === undefined) delete process.env.API_ORIGIN;
    else process.env.API_ORIGIN = previousOrigin;
  }
});

test("deploy serves /uploads on the API and does not delete uploaded files", () => {
  const workflow = readFileSync(join(root, ".github/workflows/deploy.yml"), "utf8");
  const rsyncStart = workflow.indexOf("rsync -az --delete");
  const rsyncEnd = workflow.indexOf('"${VPS_USER}@${VPS_HOST}:${VPS_APP_DIR}/"', rsyncStart);
  assert.ok(rsyncStart >= 0 && rsyncEnd > rsyncStart);
  const rsync = workflow.slice(rsyncStart, rsyncEnd);
  assert.match(rsync, /--exclude apps\/api\/uploads\//);

  const script = readFileSync(join(root, ".github/scripts/vps-deploy.sh"), "utf8");
  const originAt = script.indexOf('export API_ORIGIN="http://127.0.0.1:3111"');
  const buildAt = script.indexOf("pnpm --filter @bobal/web build");
  assert.ok(originAt >= 0 && originAt < buildAt, "API_ORIGIN must be set before the web build");

  const blockStart = script.indexOf("location /uploads/");
  const apiStart = script.indexOf("location /api/");
  const rootStart = script.indexOf("location / {");
  assert.ok(blockStart >= 0 && blockStart < apiStart && blockStart < rootStart);
  const block = script.slice(blockStart, apiStart);
  assert.match(block, /proxy_pass http:\/\/127\.0\.0\.1:3111;/);
  assert.doesNotMatch(block, /proxy_pass http:\/\/127\.0\.0\.1:3111\//);
});
