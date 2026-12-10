// PreToolUse hook for Edit/Write/MultiEdit/NotebookEdit.
// Blocks edits to generated or tool-owned files:
//   .git/, node_modules/, and Unity WebGL output in prototypes/<id>/Build/.
// Exit 2 = block; stderr is shown to Claude as the reason.
import path from "node:path";

let raw = "";
for await (const chunk of process.stdin) raw += chunk;

let input;
try {
  input = JSON.parse(raw);
} catch {
  process.exit(0); // not our business if the payload is unreadable
}

const toolInput = input.tool_input ?? {};
const target = toolInput.file_path ?? toolInput.notebook_path;
if (!target) process.exit(0);

const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const rel = path.relative(path.resolve(projectDir), path.resolve(projectDir, target));

// Outside the project (e.g. scratch files): allow.
if (rel.startsWith("..") || path.isAbsolute(rel)) process.exit(0);

const parts = rel.split(/[\\/]/).map((p) => p.toLowerCase());

function block(reason) {
  process.stderr.write(`Blocked: "${rel}". ${reason}\n`);
  process.exit(2);
}

if (parts[0] === ".git") {
  block("Files in .git/ are managed by Git; use git commands instead.");
}

if (parts.includes("node_modules")) {
  block("node_modules/ is installed by npm; change package.json or the source instead.");
}

// prototypes/<id>/Build/... is Unity WebGL output.
if (parts[0] === "prototypes" && parts.length > 3 && parts[2] === "build") {
  block(
    "This is Unity WebGL build output. Hand edits break the build and are lost on the next build; " +
      "change the Unity project and rebuild instead."
  );
}

process.exit(0);
