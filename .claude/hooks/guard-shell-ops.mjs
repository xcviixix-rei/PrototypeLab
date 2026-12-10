// PreToolUse hook for Bash/PowerShell.
// - Denies force pushes.
// - Asks the user before staging everything (git add -A / . / --all): sessions stage only their files.
// - Asks the user before shell deletes/moves of prototypes, the template or shared assets.
import process from "node:process";

let raw = "";
for await (const chunk of process.stdin) raw += chunk;

let input;
try {
  input = JSON.parse(raw);
} catch {
  process.exit(0);
}

const command = String(input.tool_input?.command ?? "");
if (!command) process.exit(0);

// Split on command separators so one segment is checked at a time.
const segments = command.split(/&&|\|\||[;\n|]/);

const FORCE_PUSH = /\bgit\s+push\b.*(\s--force\b|\s--force-with-lease\b|\s-f\b|\s\+\S)/i;
const ADD_ALL = /\bgit\s+add\s+(.*\s)?(-A|--all|\.)(\s|$)/i;
const DELETE = /(^|\s)(rm|del|erase|rd|rmdir|remove-item|ri|git\s+rm)\b/i;
const MOVE = /(^|\s)(mv|move|ren|rename|move-item|mi|rename-item|rni|git\s+mv)\b/i;
const SHARED = /(^|[\s"'\/\\])(prototypes|templates|assets)([\/\\\s"']|$)/i;

function decide(decision, reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: decision,
        permissionDecisionReason: reason,
      },
    })
  );
  process.exit(0);
}

for (const seg of segments) {
  if (FORCE_PUSH.test(seg)) {
    decide("deny", "Force pushes are not allowed in this repo; it rewrites the team's history on GitHub.");
  }
}

for (const seg of segments) {
  if (ADD_ALL.test(seg)) {
    decide(
      "ask",
      "This stages every change in the checkout. Sessions share this folder, so stage only this " +
        "session's files with git add <paths> (see Git rules in CLAUDE.md)."
    );
  }
}

for (const seg of segments) {
  if ((DELETE.test(seg) || MOVE.test(seg)) && SHARED.test(seg)) {
    decide(
      "ask",
      "This shell command deletes, moves or renames files under prototypes/, templates/ or assets/. " +
        "Prototypes and shared files may be owned by another session or linked from the home page."
    );
  }
}

process.exit(0);
