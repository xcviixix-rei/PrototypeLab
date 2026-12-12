# <img src="assets/nat20-d20.svg" alt="" width="40" height="40" align="top"> Nat20 Prototype Lab

The prototype lab of **Nat20**, an indie game studio: small, fast, playable experiments, each
chasing one question. Each prototype is a self-contained folder that runs in the browser; the home
page lists them all.

**Live site:** <https://xcviixix-rei.github.io/PrototypeLab/>

## Start here

- **Try prototypes:** open the live site, or open `index.html` from this repo in a browser.
- **Add a prototype:** follow [CONTRIBUTING.md](CONTRIBUTING.md) — copy the template, build, register, PR.
- **What we build with and why:** [docs/TECH_STACK.md](docs/TECH_STACK.md).
- **Working with Claude Code:** agents, `/new-prototype` and the other commands are in
  [docs/claude/README.md](docs/claude/README.md).

## Layout

```
index.html                     Home page
assets/                        Shared styles (lab.css), the Nat20 d20 logo and home page code
prototypes/registry.js         The list of prototypes shown on the home page
prototypes/NNN-name/           One folder per prototype
templates/prototype-template/  Starting point for new prototypes
tools/check-lab.mjs            Checks registry and prototype folders: node tools/check-lab.mjs
tools/capture-thumbnail.mjs    Captures a prototype's card thumbnail: node tools/capture-thumbnail.mjs <id>
.claude/                       Claude Code agents, commands and hooks (see docs/claude/README.md)
```

## Prototypes

| # | Name | Status |
|---|---|---|
| 001 | [One More Pump](prototypes/001-one-more-pump/) — push-your-luck balloon roguelite | testing |

## Publishing (one-time setup)

In GitHub: **Settings → Pages → Source: Deploy from a branch → `main` / `(root)` → Save**.
After that, every merge to `main` goes live automatically.
