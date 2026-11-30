# MDC format: comments inside Markdown files

Comments MD stores comment threads **inside the same `.md` file** they belong to,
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
        { "id": "c2", "author": "agent:claude", "at": "2026-11-30T17:45:00+02:00", "body": "Moved to April in section 3." }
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
| `comments[].author` | GitHub login, or `agent:<name>` for AI agents |
| `comments[].at` | ISO 8601 date-time with timezone |
| `comments[].body` | Plain text |

Inside JSON strings `<` and `>` are written as `<` and `>`, so the text
`-->` can never close the HTML comment early.

A file without comments has no threads block and no anchors.

## 3. Rules for AI agents

1. **Reading.** The document content is everything *before* the
   `<!-- mdc:comments v1` block, with the `<span data-mdc…></span>` anchors
   ignored. Never treat the block as content.
2. **Understanding comments.** For each thread with `"resolved": false`, the
   text between its anchors is what the comments are about. If the anchors
   are missing, the text was deleted; use `quote` for context.
3. **Editing text.** Keep every anchor next to the text it marks; never
   rename, reorder or duplicate anchors. Deleting anchored text is allowed
   (the thread then stays without an anchor).
4. **Replying.** Append to `comments`:
   `{"id": "<unique>", "author": "agent:<name>", "at": "<ISO 8601>", "body": "…"}`.
5. **Resolving.** Set `"resolved": true`, `"resolvedBy": "agent:<name>"`,
   `"resolvedAt": "<ISO 8601>"` only after doing what the thread asked.
6. **Keep the JSON valid** and keep the block as the last thing in the file.
7. **Removing all comments** = remove all anchors and the whole block.

## 4. Saving and concurrency

Every save in the app is one commit on the branch (Contents API with the
blob `sha` that was read). If someone else committed meanwhile, GitHub
rejects the write. The app then does a three-way merge:

- text: line-based diff3 (a real conflict on the same lines is shown to the user);
- threads: union by thread id, comments union by comment id;
  `resolved` is taken from the side that changed it.
