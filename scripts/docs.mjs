// node scripts/docs.mjs: the product's guides and release notes, as the
// site's pages, in src/generated/. They come from the latest release, or
// from the tag, branch or commit TABLEURDB_REF names. Nothing is copied by
// hand: a guide is corrected in the product's repository.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import GithubSlugger from "github-slugger";

const repository = "tableurdb/tableurdb";
const out = "src/generated";

/**
 * Each guide and where it goes. One that is `cut` gives a page for each part,
 * and for each part of the parts named `inside`, too long for one page.
 */
const guides = [
  { from: "docs/guide.md", to: "guide", group: "use" },
  { from: "docs/formulas.md", to: "formulas", group: "use" },
  {
    from: "docs/operations.md",
    to: "operations",
    group: "operate",
    cut: true,
    inside: ["Install"],
  },
  { from: "docs/sources.md", to: "sources", group: "connect" },
  { from: "docs/mcp.md", to: "assistants", group: "connect" },
  ...[
    "webhooks",
    "oauth",
    "notifications",
    "rooms",
    "heartbeats",
    "health",
    "metrics",
    "errors",
  ].map((name) => ({
    from: `docs/integrations/${name}.md`,
    to: `integrations/${name}`,
    group: "integrate",
  })),
  { from: "SECURITY.md", to: "security", group: "trust" },
  { from: "ACCESSIBILITY.md", to: "accessibility", group: "trust" },
];

async function ask(url) {
  for (let attempt = 1; ; attempt += 1) {
    const token = url.startsWith("https://api.github.com/")
      ? process.env.GITHUB_TOKEN
      : undefined;
    const answer = await fetch(url, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
      signal: AbortSignal.timeout(20_000),
    }).catch(() => null);
    if (answer?.ok) return answer;
    if (answer?.status === 404) return null;
    if (attempt === 3) {
      throw new Error(`${url} answers ${answer?.status ?? "nothing"}`);
    }
    await new Promise((done) => setTimeout(done, attempt * 2_000));
  }
}

const api = `https://api.github.com/repos/${repository}`;
const ref =
  process.env.TABLEURDB_REF ??
  (await (await ask(`${api}/releases/latest`)).json()).tag_name;
const raw = (path) =>
  `https://raw.githubusercontent.com/${repository}/${ref}/${path}`;

/** A guide's lines, each with whether it is inside a block of code. */
function linesOf(text) {
  let fence = null;
  return text.split("\n").map((line) => {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    const code = fence !== null || mark !== undefined;
    if (mark && fence === null) fence = mark;
    else if (mark && fence && mark.startsWith(fence)) fence = null;
    return { line, code };
  });
}

const plain = (text) =>
  text
    .replace(/!?\[([^[\]]*)\]\([^()]*\)/g, "$1")
    .replace(/[`*]/g, "")
    .trim();

/** What a search engine shows: the first sentences that say something. */
function describe(lines) {
  const paragraph = [];
  for (const { line, code } of lines) {
    if (code || /^\s*([#|>-]|\d+\.|$)/.test(line)) {
      if (paragraph.length > 0) break;
      continue;
    }
    paragraph.push(line.trim());
  }
  const text = plain(paragraph.join(" ")).replace(/\s+/g, " ");
  if (text.length <= 158) return text;
  // Cut at the last space: the text holds single ones alone.
  const start = text.slice(0, 155);
  return `${start.slice(0, start.lastIndexOf(" "))}…`;
}

const pages = [];
/** Where a heading of a guide went: `docs/x.md#anchor` to its address. */
const places = new Map();

for (const guide of guides) {
  const answer = await ask(raw(guide.from));
  if (!answer) {
    throw new Error(`${guide.from} is not in ${ref}`);
  }
  const lines = linesOf(await answer.text());
  const whole = new GithubSlugger();
  const parts = [];
  let within = false;
  for (const entry of lines) {
    const [, marks, heading] = /^(#{1,6}) (.+)$/.exec(entry.line) ?? [];
    if (entry.code || !marks) {
      parts.at(-1)?.lines.push(entry);
      continue;
    }
    const anchor = whole.slug(plain(heading));
    if (marks.length === 2) within = guide.inside?.includes(heading) ?? false;
    const depth = marks.length - 1;
    if (depth === 0 || (guide.cut && depth <= (within ? 2 : 1))) {
      const first = parts.length === 0;
      const path = first
        ? guide.to
        : `${guide.to}/${anchor.replace(/-+/g, "-")}`;
      parts.push({
        title: plain(heading),
        path,
        depth,
        lines: [],
        own: new GithubSlugger(),
      });
      places.set(`${guide.from}#${anchor}`, `/docs/${path}/`);
      if (first) places.set(guide.from, `/docs/${path}/`);
      continue;
    }
    const part = parts.at(-1);
    const level = marks.length - part.depth;
    part.lines.push({ line: `${"#".repeat(level)} ${heading}`, code: false });
    places.set(
      `${guide.from}#${anchor}`,
      `/docs/${part.path}/#${part.own.slug(plain(heading))}`,
    );
  }
  for (const part of parts) pages.push({ ...part, guide });
}

const missing = [];
const images = new Map();
function link(target, page) {
  if (/^[a-z]+:/.test(target)) return target;
  const [file, anchor] = target.split("#");
  const path = file
    ? posix.normalize(posix.join(posix.dirname(page.guide.from), file))
    : page.guide.from;
  const known = places.get(anchor ? `${path}#${anchor}` : path);
  if (known) return known;
  if (/\.(png|webp|svg)$/.test(path)) {
    const name = posix.basename(path);
    images.set(name, path);
    return `${"../".repeat(page.path.split("/").length - 1) || "./"}images/${name}`;
  }
  if (path === "docs/integrations" || path === "docs/integrations/") {
    return "/docs/";
  }
  if (guides.some(({ from }) => from === path)) {
    missing.push(`${page.guide.from}: ${target}`);
  }
  const kind = /\.\w+$|CODEOWNERS$/.test(path) ? "blob" : "tree";
  return `https://github.com/${repository}/${kind}/${ref}/${path}${anchor ? `#${anchor}` : ""}`;
}

/** A link named after its file is named after its page here. */
const titleOf = (address) =>
  pages.find(({ path }) => address.split("#")[0] === `/docs/${path}/`)?.title ??
  "the documentation";

rmSync(out, { recursive: true, force: true });
function write(path, front, body) {
  const file = join(out, path);
  mkdirSync(dirname(file), { recursive: true });
  const head = Object.entries(front)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join("\n");
  writeFileSync(file, `---\n${head}\n---\n\n${body.trim()}\n`);
}

pages.forEach((page, order) => {
  const body = page.lines
    .map(({ line, code }) =>
      code
        ? line
        : line
            .replace(
              /\]\(([^)\s]+)\)/g,
              (_, target) => `](${link(target, page)})`,
            )
            .replace(
              /\[`?[\w/-]+\.md`?\]\((\/docs\/[^)]*)\)/g,
              (_, address) => `[${titleOf(address)}](${address})`,
            ),
    )
    .join("\n");
  write(
    `docs/${page.path}.md`,
    {
      title: page.title,
      description: describe(page.lines) || page.title,
      group: page.guide.group,
      depth: page.depth,
      source: `https://github.com/${repository}/blob/${ref}/${page.guide.from}`,
      path: page.path,
      order,
    },
    body,
  );
});
if (missing.length > 0) {
  throw new Error(
    `Links to a heading that is not there:\n${missing.join("\n")}`,
  );
}
for (const [name, path] of images) {
  const answer = await ask(raw(path));
  if (!answer) throw new Error(`${path} is not in ${ref}`);
  mkdirSync(join(out, "docs/images"), { recursive: true });
  writeFileSync(
    join(out, "docs/images", name),
    Buffer.from(await answer.arrayBuffer()),
  );
}

/** The versions of TableurDB: 0.32.0 is the first under this name. */
const number = (tag) =>
  /^v(\d+)\.(\d+)\.(\d+)$/.exec(tag)?.slice(1).map(Number) ?? null;
const versions = (await (await ask(`${api}/releases?per_page=100`)).json())
  .filter((release) => {
    const at = number(release.tag_name);
    return !release.draft && at && (at[0] > 0 || at[1] >= 32);
  })
  .map((release) => ({
    tag: release.tag_name,
    date: release.published_at.slice(0, 10),
    url: release.html_url,
    body: release.body ?? "",
  }));
mkdirSync(join(out, "releases"), { recursive: true });
for (const { body, ...front } of versions) {
  // The notes' own title would be a second one on the page. They are a tag's
  // message, plain text: a kind of change alone on its line is a heading.
  const notes = body
    .replaceAll("\r\n", "\n")
    .replace(/^(?:# .*|TableurDB [\d.]+)\n+/, "")
    .replace(
      /^(Breaking|Security|Added|Changed|Deprecated|Removed|Fixed)\n/gm,
      "\n## $1\n\n",
    );
  write(`releases/${front.tag}.md`, front, notes);
}
writeFileSync(join(out, "source.json"), `${JSON.stringify({ ref })}\n`);
console.log(
  `${pages.length} pages, ${images.size} pictures, ${versions.length} versions.`,
);
