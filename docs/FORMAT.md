# MDC format: comments inside Markdown files

RemarkMD stores comment threads **inside the same `.md` file** they belong to,
so the file in Git is the single source of truth for people and AI agents.
A file is still plain Markdown: GitHub and any viewer render it normally, and
the comment data stays invisible.

## 1. Anchors (which text a comment refers to)

The commented text is wrapped in two empty inline spans that share the thread id:

```md
We plan to <span data-mdc="k3x9a1bq"></span>launch in March<span data-mdc-end="k3x9a1bq"></span> with 3 customers.
```

- `data-mdc="ID"` marks the start, `data-mdc-end="ID"` the end.
- Ids are `[A-Za-z0-9_-]+`.
- Anchors are never placed inside code (fenced blocks or `inline code`).
- Empty spans are used instead of `<!-- -->` because a line that *starts* with
  `<!--` turns into an HTML block in CommonMark and hides the paragraph.

## 2. Threads block (what was said)

At the very end of the file there is a single HTML comment that starts with
`<!-- mdc:comments v1`. It begins with a few lines of rules for agents,
followed by JSON (starting on a line with `{`) and closed by `-->` on its own line:

```text
<!-- mdc:comments v1
SYSTEM METADATA: ... (rules for agents, see below)
{
  "threads": [
    {
      "id": "k3x9a1bq",
      "quote": "launch in March",
      "resolved": false,
      "comments": [
        { "id": "c1", "author": "calexbgeo", "authorName": "Alex", "at": "2026-11-30T17:40:00+02:00", "body": "Isn't this too early?" },
        { "id": "c2", "author": "calexbgeo", "authorName": "Alex", "ai": true, "at": "2026-11-30T17:45:00+02:00", "body": "Moved to April in section 3." }
      ]
    }
  ]
}
-->
```

| Field | Meaning |
|---|---|
| `threads[].id` | Same id as the anchors in the text |
| `threads[].quote` | The text that was selected when the thread was created (context if the text is later deleted) |
| `threads[].resolved` | `true` once someone resolved it; `resolvedBy` and `resolvedAt` say who and when |
| `threads[].resolvedByAi` | `true` if an AI agent resolved it (on behalf of `resolvedBy`) |
| `comments[].author` | GitHub login (for AI agents: the user they work for; legacy files may have `agent:<name>`). Comments imported from a .docx (Google Docs / Word) have `import:<name>`, since their authors have no GitHub account; `authorName` holds the full name |
| `comments[].authorName` | Display name (optional) |
| `comments[].ai` | `true` if an AI agent wrote it; shown as the user's name with an **AI** tag |
| `comments[].editedAt` | Set when the author edited the comment (optional) |
| `comments[].at` | ISO 8601 date-time with timezone |
| `comments[].body` | Plain text |

Inside JSON strings `<` and `>` are written as `\u003c` and `\u003e`, so the text
`-->` can never close the HTML comment early.

A file without comments has no threads block and no anchors.

## 3. Rules for AI agents

AI agents with access to the repository work on comments **directly in the
files**: they edit the `.md` file and commit. The complete, step-by-step rules
(the same text that is installed as `REMARKMD_RULES.md` in every connected
repository) are in [`src/lib/rules.ts`](../src/lib/rules.ts). In short:

1. **Identity.** Agents write in the name of the GitHub user they work for
   (the account used to sign in to RemarkMD): `"author": "<login>"`,
   `"authorName": "<Name>"`, plus `"ai": true`, which makes the app show the
   **AI** tag. When resolving: `"resolvedBy": "<login>"`, `"resolvedByAi": true`.
   (`gh api user` gives the login and name.)
2. **Reading.** The document content is everything *before* the
   `<!-- mdc:comments v1` block, with the `<span data-mdc…></span>` anchors
   ignored. Never treat the block as content. Each thread with
   `"resolved": false` is open; if its anchors are missing, the text was
   deleted, the thread is a general comment and `quote` gives the context.
3. **Adding a comment.** Wrap the text in both anchors with a new unique id
   (8 chars `a-z0-9`), never inside code, and add a thread
   `{"id", "quote", "resolved": false, "comments": [ … ]}`. If the file has no
   block yet, append `<!-- mdc:comments v1`, the JSON and `-->` at the end.
4. **Replying.** Append
   `{"id": "<unique>", "author": "<login>", "authorName": "<Name>", "ai": true, "at": "<ISO 8601>", "body": "…"}`
   to the thread's `comments`. Never edit other people's comments.
5. **Resolving.** Only after doing what the thread asked, set
   `"resolved": true`, `"resolvedBy": "<login>"`, `"resolvedByAi": true`, `"resolvedAt": "<ISO 8601>"`.
   Reopen with `"resolved": false` (and without `resolvedBy`/`resolvedAt`).
6. **Editing text.** Keep every anchor next to the text it marks; never
   rename, reorder or duplicate anchors. Deleting anchored text is allowed.
7. **Validity.** Keep the JSON valid and the block as the last thing in the
   file; write `<` and `>` in strings as `\u003c` and `\u003e`.
8. **Deleting** (only when asked): one thread = remove it from `threads` and
   its two anchors; one reply = remove it from `comments`; all comments =
   remove all anchors and the whole block.

## 4. Importing from Google Docs / Word

The repository page has an **Import from Google Docs or Word** card (and an
import button on every folder). In Google Docs: *File → Download → Microsoft
Word (.docx)*. The file is converted in the browser (`src/lib/docx.ts`) and
committed as a new `.md` in the chosen folder:

- headings, bulleted/numbered lists, bold/italic, links and tables become Markdown;
  the table of contents is dropped; images are replaced by a placeholder;
- every comment becomes a thread anchored on the exact commented text (the
  `.docx` keeps comment ranges), replies stay in the same thread, resolved
  comments stay resolved; a range that starts or ends inside a word is widened
  to whole words;
- authors are `import:<name>` with `authorName` = the name from Google/Word.

## 5. Saving and concurrency

Every save in the app is one commit on the branch (Contents API with the
blob `sha` that was read). If someone else committed meanwhile, GitHub
rejects the write. The app then does a three-way merge:

- text: line-based diff3 (a real conflict on the same lines is shown to the user);
- threads: union by thread id, comments by comment id; additions from both
  sides are kept, edits and deletions are taken from the side that made them;
  `resolved` is taken from the side that changed it.
