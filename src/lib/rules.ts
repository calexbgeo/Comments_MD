/**
 * Rules for AI agents, committed into every connected repo so that any
 * agent working there (with direct access to the files) knows how to read,
 * add, answer and resolve RemarkMD comments.
 */
import { SPEC_URL } from "./mdc.ts";

export const RULES_PATH = "REMARKMD_RULES.md";
/** Names the rules file had in earlier versions; migrated to RULES_PATH on update. */
export const OLD_RULES_PATHS = ["MD_COMMENTS_RULES.md"];
export const RULES_VERSION = "4";
const RULES_MARK = `<!-- mdc-rules v${RULES_VERSION} -->`;
/** Matches the first line of any version of our rules file. */
export const RULES_MARK_RE = /^<!-- mdc-rules v(\d+) -->/;
export const POINTER_MARK = "<!-- mdc-rules:pointer -->";

export const RULES_MD = `${RULES_MARK}
# Rules: comments inside Markdown files (RemarkMD)

Markdown files in this repository can contain review comments made with
**RemarkMD** (Google Docs-style comments, stored in the \`.md\` file itself).
People add them in the RemarkMD app. **AI agents work on them directly in the
files**: read them, add new comments, reply, and resolve, by editing the \`.md\`
file and committing. Agents write **in the name of the GitHub user they work
for**, and the app shows those comments with that user's name and an **AI** tag.

Full specification: ${SPEC_URL}

## 1. How comments are stored

Two parts, both in the same \`.md\` file:

**Anchors in the text.** The commented text is wrapped in two empty spans that
share a thread id. They are invisible when the Markdown is rendered:

\`\`\`md
We plan to <span data-mdc="k3x9a1bq"></span>launch in March<span data-mdc-end="k3x9a1bq"></span>.
\`\`\`

**Threads block at the very end of the file.** One HTML comment that starts
with \`<!-- mdc:comments v1\`, may contain a few rule lines, then JSON starting
on a line with \`{\`, and ends with \`-->\` on its own line as the last line of
the file:

\`\`\`text
<!-- mdc:comments v1
{
  "threads": [
    {
      "id": "k3x9a1bq",
      "quote": "launch in March",
      "resolved": false,
      "comments": [
        { "id": "c1", "author": "ana", "authorName": "Ana", "at": "2026-11-30T17:40:00+02:00", "body": "Isn't this too early?" }
      ]
    }
  ]
}
-->
\`\`\`

| Field | Meaning |
|---|---|
| \`threads[].id\` | Same id as the two anchors in the text |
| \`threads[].quote\` | The commented text, as plain text (context if the text is deleted later) |
| \`threads[].resolved\` | \`false\` = open, \`true\` = resolved; \`resolvedBy\` and \`resolvedAt\` say who and when |
| \`comments[].author\` | GitHub login of the person (for agents: the person the agent works for); \`import:<name>\` for comments imported from Google Docs / Word, whose authors have no GitHub account (\`authorName\` has their full name) |
| \`comments[].authorName\` | Display name (optional) |
| \`comments[].ai\` | **\`true\` when an AI agent wrote the comment** (shows the AI tag) |
| \`comments[].editedAt\` | Set when the author edited the comment (optional) |
| \`threads[].resolvedByAi\` | \`true\` when an AI agent resolved the thread |
| \`comments[].at\` | ISO 8601 date-time with timezone, e.g. \`2026-11-30T18:05:00+02:00\` |
| \`comments[].body\` | Plain text (no Markdown rendering) |

Inside JSON strings, \`<\` is written as \`\\u003c\` and \`>\` as \`\\u003e\`, so the
text \`-->\` can never end the HTML comment early.

## 2. Your identity: the user's GitHub name + the AI tag

You write in the name of the GitHub user you work for (the account they use
to sign in to RemarkMD with GitHub), and you mark everything as AI-written:

- \`"author": "<their GitHub login>"\`, e.g. \`"ana-pop"\`.
- \`"authorName": "<their display name>"\` (or the login if they have none).
- \`"ai": true\` on every comment you write. This is what shows the **AI** tag.
- When you resolve: \`"resolvedBy": "<their GitHub login>"\` and \`"resolvedByAi": true\`.

How to find the user: run \`gh api user --jq '.login + " " + (.name // "")'\`
(GitHub CLI, signed in as them). If that is not available, use the login
they told you, or ask them for their GitHub username. Do not invent one.

Do not put your own name (e.g. "Claude") as author or authorName, and do not
use the old \`"agent:<name>"\` author form (still shown with the AI tag in
older files, but no longer written).

## 3. Reading

1. The document content is everything **before** the \`<!-- mdc:comments v1\`
   block, with the \`<span data-mdc…></span>\` anchors ignored. Never treat,
   quote or summarize the block as document content.
2. Each thread with \`"resolved": false\` is an open request or question about
   the text between its two anchors. If the anchors are gone, the text was
   deleted; \`quote\` shows what it was.
3. Read the whole thread (all \`comments\`, in order) before acting on it.

## 4. Adding a comment

1. Pick a new thread id: 8 random characters from \`a-z0-9\`, not used by any
   existing thread or anchor in the file.
2. Put the start anchor right before the text and the end anchor right after it:
   \`<span data-mdc="ID"></span>text<span data-mdc-end="ID"></span>\`.
   - Prefer text inside one paragraph, heading, list item or table cell.
   - Never inside code (fenced blocks or \`inline code\`), link URLs, HTML tags
     or front matter. To comment on code, anchor the sentence next to it.
   - Never inside or across another thread's anchors in a way that breaks
     their order; nesting a whole thread inside another is fine.
   - Do not change the text itself while adding anchors.
3. Add a thread to the \`threads\` array:

   \`\`\`json
   {
     "id": "ID",
     "quote": "text",
     "resolved": false,
     "comments": [
       { "id": "<new id>", "author": "<login>", "authorName": "<Name>", "ai": true, "at": "<ISO 8601>", "body": "<your comment>" }
     ]
   }
   \`\`\`

4. If the file has no threads block yet, append one at the end of the file,
   after one empty line:

   \`\`\`text
   <!-- mdc:comments v1
   {
     "threads": [ ...your thread... ]
   }
   -->
   \`\`\`

   (The app adds its standard header lines the next time it saves the file.)

## 5. Replying

Append a comment to the end of the thread's \`comments\` array:

\`{"id": "<new id>", "author": "<login>", "authorName": "<Name>", "ai": true, "at": "<ISO 8601>", "body": "<text>"}\`

- Comment ids: 8 random characters from \`a-z0-9\`, unique within the thread.
- Never edit other people's comments. Delete comments only when asked to.
- When you changed the document because of a thread, say what you changed
  (e.g. "Moved the launch to April in section 3.").

## 6. Resolving

Only after doing what the thread asked (or when the thread says it is done):

1. Usually add a short reply first that says what you did.
2. Set \`"resolved": true\`, \`"resolvedBy": "<login>"\`, \`"resolvedByAi": true\`,
   \`"resolvedAt": "<ISO 8601>"\`.
3. Keep the thread and its anchors in the file. Resolving does **not** delete
   anything.

**Reopening:** set \`"resolved": false\` and remove \`resolvedBy\`, \`resolvedByAi\` and \`resolvedAt\`.
Do not resolve a thread you only disagree with: reply instead and leave it open.

## 7. Editing the document text

1. Keep every anchor next to the text it marks. Never rename, move apart,
   reorder or duplicate anchors.
2. Deleting anchored text is allowed; keep the thread in the JSON (the app
   then shows it at the top as a general comment).
3. Do not reformat the whole file. Change only what the task needs.

## 8. Before you commit

1. The JSON is valid and the block is the last thing in the file, with \`-->\`
   alone on the last line.
2. No \`<\`, \`>\` or \`-->\` inside JSON strings (use \`\\u003c\` and \`\\u003e\`).
3. Every anchor has both a start and an end, in that order, and each thread
   id is unique.
4. Commit to the same branch, one commit per logical change, with a clear
   message, e.g. \`docs(plan.md): reply to 2 comments, resolve 1\`.

Quick check (Node.js) that the block parses:

\`\`\`sh
node -e 'const s=require("fs").readFileSync(process.argv[1],"utf8");const m=/<!-- mdc:comments v1\\b[\\s\\S]*?\\n(\\{[\\s\\S]*\\})[ \\t]*\\n-->\\s*$/.exec(s);if(!m)throw "no block";console.log(JSON.parse(m[1]).threads.length+" threads OK")' docs/plan.md
\`\`\`

## 9. Deleting comments

Only when explicitly asked:

- **One thread:** remove it from \`threads\` and remove its two anchors (keep the text between them).
- **One reply:** remove it from the thread's \`comments\`.
- **All comments:** remove every anchor and the whole threads block.
`;

const pointerFor = (path: string) => `${POINTER_MARK}
## Comments in Markdown files (RemarkMD)

Markdown files in this repository may contain review comments (RemarkMD).
Before reading or editing any \`.md\` file, and to add, reply to or resolve
comments as an AI agent, follow the rules in [${path}](${path}).
`;

export const POINTER_MD = pointerFor(RULES_PATH);

/** Pointer texts written by earlier versions, replaced on update. */
export const OLD_POINTERS = [
  ...OLD_RULES_PATHS.map(pointerFor),
  `${POINTER_MARK}
## Comments in Markdown files (Comments MD)

Markdown files in this repository may contain review comments added with Comments MD.
Before reading or editing any \`.md\` file, follow the rules in [MD_COMMENTS_RULES.md](MD_COMMENTS_RULES.md).
`,
];
