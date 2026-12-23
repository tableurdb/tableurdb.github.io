// node scripts/check.mjs [folder]: every file, anchor and address the page
// names is there. An address is asked three times before it is said missing.
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const repository = realpathSync(
  resolve(dirname(fileURLToPath(import.meta.url)), ".."),
);

function inside(root, asked) {
  const path = resolve(root, asked);
  const rel = relative(root, path);
  if (rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return null;
  return path;
}

function folderOf(asked) {
  const folder =
    asked === undefined || asked === "."
      ? repository
      : asked === "_site"
        ? join(repository, "_site")
        : null;
  if (!folder) return null;
  try {
    const real = realpathSync(folder);
    if (!inside(repository, real) || !statSync(real).isDirectory()) return null;
    return real;
  } catch {
    return null;
  }
}

function present(root, name) {
  const path = inside(root, name);
  if (!path || !existsSync(path)) return false;
  try {
    return Boolean(inside(root, realpathSync(path)));
  } catch {
    return false;
  }
}

const root = folderOf(process.argv[2]);
if (!root) {
  console.error("The folder to check is a directory of this repository.");
  process.exit(1);
}
const home = "https://tableurdb.github.io/";
const page = readFileSync(join(root, "index.html"), "utf8");
const css = readFileSync(join(root, "styles.css"), "utf8");
const missing = [];

const ids = new Set([...page.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const named = [
  ...[...page.matchAll(/\s(?:href|src|content)="([^"]+)"/g)].map((m) => m[1]),
  ...[...page.matchAll(/\ssrcset="([^"]+)"/g)].flatMap((m) =>
    m[1].split(",").map((entry) => entry.trim().split(/\s+/)[0]),
  ),
  ...[...css.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]),
];
for (const name of named) {
  if (/^#[0-9a-f]{6}$/.test(name)) continue; // a colour
  if (name.startsWith("#")) {
    if (!ids.has(name.slice(1))) missing.push(name);
    continue;
  }
  const local = name.startsWith(home) ? name.slice(home.length) : name;
  if (/^https?:/.test(local) || !/^[\w./-]*$/.test(local)) continue;
  if (local.includes(".") && !present(root, local)) missing.push(name);
}

const addresses = new Set(
  [...page.matchAll(/https:\/\/[^\s"'<>]+/g)]
    .map((m) => m[0].split("#")[0])
    .filter((url) => !url.startsWith(home) && !url.includes("//localhost")),
);
async function answers(url) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const answer = await fetch(url, {
        method: "HEAD",
        signal: AbortSignal.timeout(15_000),
      });
      if (answer.ok) return true;
    } catch {
      // Asked again below.
    }
    if (attempt < 3) await new Promise((done) => setTimeout(done, 2_000));
  }
  return false;
}
await Promise.all(
  [...addresses].map(async (url) => {
    if (!(await answers(url))) missing.push(url);
  }),
);

if (missing.length > 0) {
  console.error(`Not there:\n${missing.join("\n")}`);
  process.exit(1);
}
console.log(`${named.length} names and ${addresses.size} addresses are there.`);
