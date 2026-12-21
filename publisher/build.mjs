import { build } from "esbuild";
import { createHash } from "node:crypto";
import { cp, readFile, readdir, writeFile } from "node:fs/promises";

await cp("public", "dist", { recursive: true });
await build({ entryPoints: ["src/editor.mjs"], bundle: true, format: "esm", outfile: "dist/editor.js", minify: true });

const { outputFiles: [worker] } = await build({ entryPoints: ["src/sw.mjs"], bundle: true, write: false, minify: true });
const version = createHash("sha256").update(worker.contents);
for (const path of (await readdir("public", { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile()).map((entry) => `${entry.parentPath}/${entry.name}`).sort()) {
  version.update(path).update(await readFile(path));
}
version.update(await readFile("dist/editor.js"));
await writeFile("dist/sw.js", worker.text.replace("PUBLISHER_BUILD_VERSION", version.digest("hex").slice(0, 12)));
