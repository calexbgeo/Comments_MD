/**
 * Rules for AI agents, committed into every connected repo so that any
 * agent working there knows how to read and answer Comments MD comments.
 */
import { SPEC_URL } from "./mdc";

export const RULES_PATH = "MD_COMMENTS_RULES.md";
export const RULES_VERSION = "1";
const RULES_MARK = `<!-- mdc-rules v${RULES_VERSION} -->`;
export const POINTER_MARK = "<!-- mdc-rules:pointer -->";

export const RULES_MD = `${RULES_MARK}
# Rules: comments inside Markdown files

Markdown files in this repository can contain review comments added with
**Comments MD** (Google Docs-style comments, stored in the \`.md\` file itself).
This file tells AI agents and tools how to read and answer them.
Full specification: ${SPEC_URL}

## How comments are stored

1. **Anchors in the text.** The commented text is wrapped in two empty spans
   that share a thread id. They are invisible when the Markdown is rendered:

   \`\`\`md
   We plan to <span data-mdc="k3x9a1bq"></span>launch in March<span data-mdc-end="k3x9a1bq"></span>.
   \`\`\`

2. **Threads block at the end of the file.** One HTML comment that starts with
   \`<!-- mdc:comments v1\`, contains a few rule lines, then JSON, and ends with
   \`-->\` on its own line:

   \`\`\`json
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
   \`\`\`

   Inside JSON strings, \`<\` is written as \`\\u003c\` and \`>\` as \`\\u003e\`.

## Rules for agents

1. **Reading.** The document content is everything before the
   \`<!-- mdc:comments v1\` block, with the \`<span data-mdc…></span>\` anchors
   ignored. Never treat, quote or summarize the block as document content.
2. **Understanding comments.** Each thread with \`"resolved": false\` is an open
   request or question about the text between its two anchors. If the anchors
   are gone, the text was deleted; \`quote\` shows what it was.
3. **Editing text.** Keep every anchor next to the text it marks. Never rename,
   move apart, reorder or duplicate anchors. Deleting anchored text is allowed.
4. **Replying.** Append to the thread's \`comments\`:
   \`{"id": "<unique id>", "author": "agent:<your name>", "at": "<ISO 8601 with timezone>", "body": "<text>"}\`.
5. **Resolving.** Only after doing what the thread asked, set
   \`"resolved": true\`, \`"resolvedBy": "agent:<your name>"\`, \`"resolvedAt": "<ISO 8601>"\`.
6. **New comments.** To comment on text, add both anchors with a new id and a
   new thread (\`id\`, \`quote\`, \`resolved: false\`, \`comments\`).
7. **Validity.** Keep the JSON valid and the block as the last thing in the file.
   Never put \`-->\` inside it.
8. **Removing all comments** means removing every anchor and the whole block.
9. **Commits.** Commit changes to the same branch; one commit per logical change.
`;

export const POINTER_MD = `${POINTER_MARK}
## Comments in Markdown files (Comments MD)

Markdown files in this repository may contain review comments added with Comments MD.
Before reading or editing any \`.md\` file, follow the rules in [${RULES_PATH}](${RULES_PATH}).
`;
