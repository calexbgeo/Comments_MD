<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# RemarkMD

AI-first document collaboration on Markdown files; GitHub is the source of truth.

## Reading or editing Markdown documents with comments

Any `.md` file may contain comment anchors (`<span data-mdc="ID"></span>` …
`<span data-mdc-end="ID"></span>`) and a trailing `<!-- mdc:comments v1 … -->`
block with comment threads as JSON. Follow the rules in
[docs/FORMAT.md](docs/FORMAT.md): ignore anchors and the block as content,
keep anchors when editing, reply/resolve only by editing the JSON as described.

## Code map

- `src/lib/mdc.ts`: the file format (parse, serialize, anchors, 3-way merge).
- `src/lib/render.ts`: Markdown → React with source offsets; selection → source position.
- `src/components/DocView.tsx`: document page (comments, editing, history, saving).
- `src/app/api/*`: thin GitHub proxy (OAuth/token session in an encrypted cookie).
- `scripts/selftest.ts`: run `node scripts/selftest.ts` after changing the format.
- `src/lib/rules.ts`: agent rules; after changing them run `node scripts/write-rules.ts`
  to refresh the public copy `REMARKMD_RULES.md` (linked from every comments block).

<!-- mdc-rules:pointer -->
## Comments in Markdown files (RemarkMD)

Markdown files in this repository may contain review comments (RemarkMD).
Before reading or editing any `.md` file, and to add, reply to or resolve
comments as an AI agent, follow the rules in [REMARKMD_RULES.md](REMARKMD_RULES.md).
