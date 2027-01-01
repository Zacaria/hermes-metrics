# Contributing

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md) and see the [Security policy](SECURITY.md) for private vulnerability reporting.

## Commit messages and pull request titles

Use [Conventional Commits](https://www.conventionalcommits.org/) for commit messages and pull request titles:

```text
type(optional-scope)!: subject
```

Use a lowercase type such as `feat`, `fix`, `docs`, `refactor`, `test`, or `chore`. The scope and `!` are optional; use `!` for a breaking change. If supplied, the scope must be nonempty and contain no spaces or parentheses. Follow the colon with a space and a nonempty, single-line subject. Pull request titles, each commit message, and code are checked by CI.

Examples:

```text
feat(dashboard): add a daily cost chart
fix!: change the quota signal format
```

## Local checks

CI runs these on every pull request and on `main`; warnings fail:

```sh
uvx ruff@0.17.8 check .
uvx ruff@0.17.8 format --check .
npx --yes @biomejs/biome@2.6.12 ci --error-on-warnings .
uvx --from actionlint-py==1.7.12.25 actionlint
```

To format: `uvx ruff@0.17.8 format .` and `npx --yes @biomejs/biome@2.6.12 format --write .`. After changing `dashboard/dist/index.js` or `style.css`, run `python3 scripts/build_desktop.py`.

Optionally run `lefthook install` once to check commits and pushes locally.

## Releases

Update the version, then generate the new changelog entry (replace `<version>`):

```sh
printf '%s\n' '{"version":"<version>"}' > "$TMPDIR/version.json"
npx --yes --package conventional-changelog@8.1.3 --package conventional-changelog-conventionalcommits@10.4.3 \
  conventional-changelog -p conventionalcommits -c "$TMPDIR/version.json"
```

Review and merge the changes, then run `gh release create v<version> --generate-notes`.
