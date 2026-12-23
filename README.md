# TableurDB's site

What is at <https://tableurdb.github.io>. The product, its releases and its documentation are in [tableurdb/tableurdb](https://github.com/tableurdb/tableurdb).

| Where                                         | What                                                                                                  |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `src/content/en`, `src/content/fr`            | The pages, one file each, in both languages                                                           |
| `src/components`, `src/layouts`, `src/styles` | How they are laid out                                                                                 |
| `scripts/docs.mjs`                            | Brings the documentation and the release notes of the latest release: nothing of them is written here |
| `scripts/check.mjs`                           | Follows every link and anchor of the built site                                                       |

A push to `main` builds, checks and publishes; so does each morning, which brings in a new release. The site sets no cookie, loads nothing from elsewhere, and is read without JavaScript, the search aside.

```bash
pnpm install
node scripts/docs.mjs
pnpm dev
```

Node and pnpm are those of `mise.toml`. `TABLEURDB_REF=main node scripts/docs.mjs` takes the documentation of another branch or tag.

IBM Plex is under the [SIL Open Font License](public/fonts/OFL.txt); the rest is under the [MIT License](LICENSE).
