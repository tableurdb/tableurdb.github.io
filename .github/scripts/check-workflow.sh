#!/bin/bash
# The publishing workflow reads the product, builds its site with the
# documentation of the latest release, and deploys. This repository holds
# no page of its own.
set -eu
root="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$root"

fail() {
  echo "$1" >&2
  exit 1
}

test -f .github/workflows/pages.yml || fail "the publishing workflow is missing"
test -f .github/workflows/check.yml || fail "the check workflow is missing"
tracked="$(git ls-files)"
echo "$tracked" | grep -qx package.json && fail "this repository still holds a package"
echo "$tracked" | grep -q '^src/' && fail "this repository still holds pages"
echo "$tracked" | grep -q '^public/' && fail "this repository still holds the site's files"

pages=.github/workflows/pages.yml
grep -q '^permissions:$' "$pages" || fail "the publishing workflow has no permissions at the top"
grep -q 'repository: tableurdb/tableurdb' "$pages" || fail "the publishing workflow does not read the product"
grep -q 'ref: main' "$pages" || fail "the publishing workflow does not read the product's main"
grep -q 'persist-credentials: false' "$pages" || fail "the checkout keeps its credentials"
grep -q 'TABLEURDB_REF:' "$pages" || fail "the publishing workflow does not name the release it publishes"
grep -q 'path: apps/site/dist' "$pages" || fail "the publishing workflow does not upload the built site"
grep -q 'check:outside' "$pages" || fail "the publishing workflow does not ask the addresses of other sites"
grep -q 'workflow_dispatch:' "$pages" || fail "the publishing workflow cannot be started by hand"
grep -Fq 'cron: "23 5 * * *"' "$pages" || fail "the morning publication is missing"
grep -Fq 'cron: "17 * * * *"' "$pages" || fail "the hourly publication is missing"
grep -q 'actions/deploy-pages@' "$pages" || fail "the publishing workflow does not deploy"

# Every action is pinned to a commit.
while IFS= read -r line; do
  case "$line" in
    *uses:*)
      what="${line#*uses:}"
      what="${what%%#*}"
      what="$(echo "$what" | tr -d ' "')"
      case "$what" in
        *@????????????????????????????????????????) ;;
        *) fail "$what is not pinned to a commit" ;;
      esac
      ;;
  esac
done < "$pages"

echo "the publishing workflow is well formed"
