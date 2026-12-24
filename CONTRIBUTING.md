# Contributing

- What a page says of the product must be true of its latest release.
- A page changes in both languages at once: the build stops when one is missing.
- The documentation is corrected in [its own repository](https://github.com/tableurdb/tableurdb/tree/main/docs), and comes here with the next release.
- Colours, type and the pictures' data are the product's: [`docs/brand.md`](https://github.com/tableurdb/tableurdb/blob/main/docs/brand.md). Data shown is made up.
- Before a pull request: `pnpm format:check && pnpm types && pnpm build && pnpm check`.
- Titles follow [Conventional Commits](https://www.conventionalcommits.org).

A change to the product itself goes to [tableurdb/tableurdb](https://github.com/tableurdb/tableurdb/blob/main/CONTRIBUTING.md).
