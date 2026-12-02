// main.ts — entry program for the make.fun bounty
// "The agent builds a game from one prompt".
//
// The whole entry is a post on X, so this program has exactly one job:
// take POST.json (which names that post's address) out of this repository
// and place a byte-identical copy where the grader looks for it, in the
// output directory the harness hands us through MAKEFUN_OUTPUT_DIR.
// Nothing about the post is decided here — the house reads the post
// itself, straight from X.

import { copyFile, mkdir, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// The repository root is wherever this file lives, whatever the
// working directory happens to be when the grader runs it.
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "out");

async function main(): Promise<void> {
  const source = join(repoRoot, "POST.json");
  const raw = await readFile(source, "utf8");

  // The scorer refuses a post file over 16384 bytes, so refuse it here
  // first, while the cause is still obvious.
  if (Buffer.byteLength(raw, "utf8") > 16384) {
    throw new Error("POST.json is over the 16384 byte limit");
  }

  // Fail loudly on a malformed post file instead of handing the
  // grader something it cannot read.
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("POST.json must hold a JSON object with a url field");
  }
  const url = (parsed as Record<string, unknown>).url;
  if (typeof url !== "string" || !/^https:\/\/(www\.|mobile\.)?(x\.com|twitter\.com)\//.test(url)) {
    throw new Error("POST.json url is not an X post address");
  }

  await mkdir(outDir, { recursive: true });
  await copyFile(source, join(outDir, "POST.json"));
  const postId = url.match(/status\/(\d+)/)?.[1] ?? "unknown";
  console.log(`POST.json copied to ${join(outDir, "POST.json")} (post ${postId})`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
