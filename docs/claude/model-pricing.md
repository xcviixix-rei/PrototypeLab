# Claude model pricing

**Last verified:** 2026-12-09 from the [official pricing page](https://platform.claude.com/docs/en/about-claude/pricing).
All prices are USD per million tokens (MTok) on the Claude API (first-party). Amazon Bedrock and
Google-managed Vertex AI set their own prices.

> Claude Code subscriptions (Pro / Max / Team / Enterprise) are not billed per token. These rates
> matter when you run Claude Code on an API key or Console account, or call the API from tools.
> Agents in this project still use them as the **relative cost** guide when choosing a model.

## Current models

| Model | Model ID | Input | 5m cache write | 1h cache write | Cache hit | Output | Context |
|---|---|---:|---:|---:|---:|---:|---|
| Claude Fable 5.2 | `claude-fable-5-2` | $8.00 | $10.00 | $16.00 | $0.20 | $40.00 | 1M |
| Claude Mythos 5.2 ¹ | `claude-mythos-5-2` | $8.00 | $10.00 | $16.00 | $0.20 | $40.00 | 1M |
| Claude Fable 5.1 | `claude-fable-5-1` | $10.00 | $12.50 | $20.00 | $0.25 | $50.00 | 1M |
| Claude Mythos 5.1 ¹ | `claude-mythos-5-1` | $10.00 | $12.50 | $20.00 | $0.25 | $50.00 | 1M |
| Claude Fable 5 | `claude-fable-5` | $10.00 | $12.50 | $20.00 | $1.00 | $50.00 | 1M |
| Claude Mythos 5 ¹ | — | $10.00 | $12.50 | $20.00 | $1.00 | $50.00 | 1M |
| **Claude Opus 5.5** | `claude-opus-5-5` | **$4.00** | $5.00 | $8.00 | $0.20 | **$20.00** | 1M |
| Claude Opus 5 | `claude-opus-5` | $5.00 | $6.25 | $10.00 | $0.50 | $25.00 | 1M |
| Claude Opus 4.8 | `claude-opus-4-8` | $5.00 | $6.25 | $10.00 | $0.50 | $25.00 | 1M |
| Claude Opus 4.7 | `claude-opus-4-7` | $5.00 | $6.25 | $10.00 | $0.50 | $25.00 | 1M |
| Claude Opus 4.6 | `claude-opus-4-6` | $5.00 | $6.25 | $10.00 | $0.50 | $25.00 | 1M |
| Claude Opus 4.5 | — | $5.00 | $6.25 | $10.00 | $0.50 | $25.00 | 200K |
| **Claude Sonnet 5.5** | `claude-sonnet-5-5` | **$2.00** | $2.50 | $4.00 | $0.10 | **$10.00** | 1M |
| Claude Sonnet 5 ² | `claude-sonnet-5` | $2.00 | $2.50 | $4.00 | $0.20 | $10.00 | 1M |
| Claude Sonnet 4.6 | `claude-sonnet-4-6` | $3.00 | $3.75 | $6.00 | $0.30 | $15.00 | 1M |
| **Claude Haiku 5.5** (prompt ≤ 100K) | `claude-haiku-5-5` | **$0.10** | $0.125 | $0.20 | $0.01 | **$0.50** | 1M |
| Claude Haiku 5.5 (prompt > 100K) | `claude-haiku-5-5` | $0.50 | $0.625 | $1.00 | $0.05 | $2.50 | 1M |
| Claude Haiku 4.5 | `claude-haiku-4-5` | $1.00 | $1.25 | $2.00 | $0.10 | $5.00 | 200K |

¹ Mythos models: verified organizations only.
² Sonnet 5's launch price of $2 / $10 is now permanent; the planned rise to $3 / $15 was cancelled.

**Retired on the Claude API** (may remain on some cloud platforms): Opus 4.1 and Opus 4 ($15 / $75),
Sonnet 4.5 and Sonnet 4 ($3 / $15).

### Cache multipliers

Cache writes cost 1.25× input (5-minute) or 2× input (1-hour). Cache hits cost:

- 0.025× input: Fable 5.2 / 5.1, Mythos 5.2 / 5.1
- 0.05× input: Opus 5.5, Sonnet 5.5
- 0.1× input: every other model

### Other modifiers

| Modifier | Effect |
|---|---|
| Batch API | 50% off input and output (Opus 5.5: $2 / $10; Sonnet 5.5: $1 / $5; Haiku 5.5: $0.05 / $0.25) |
| Fast mode | Opus 5.5 $8 / $40; Fable 5.2 and Mythos 5.2 $16 / $80; Opus 5 (preview) $10 / $50. Not with Batch. |
| `inference_geo: "us"` | 1.1× on all token prices (Claude 4.6 and later) |
| Long context | Flat price across the full 1M window, except Haiku 5.5 (higher price above 100K prompt tokens) |
| Web search | $10 per 1,000 searches, plus tokens |
| Web fetch | Tokens only |
| Code execution | Free with web search/fetch; otherwise 1,550 free hours/month, then $0.05 per container-hour |
| Managed Agents | Tokens plus $0.08 per session-hour while running |

**Tokenizer note:** Claude 4.7 and later models produce roughly 30% more tokens for the same text than
Sonnet 4.6 and earlier, so compare cost per task, not per token.


## Model tiers used by this project

The project uses a **cost-tiered** policy. Claude Code subagent aliases resolve to the current
model of each family: `opus` → Opus 5.5, `sonnet` → Sonnet 5.5, `haiku` → Haiku 5.5.

| Tier | Model | Relative cost (output) | Agents |
|---|---|---|---|
| Reasoning | Opus 5.5 ($4 / $20) | 40× Haiku, 2× Sonnet | `prototype-designer`, `code-reviewer` (both only on request) |
| Building | Sonnet 5.5 ($2 / $10) | 20× Haiku | `prototype-builder`, `unity-webgl-integrator`, `lab-maintainer`, `qa-tester` (on request) |
| Scouting | Haiku 5.5 ($0.10 / $0.50) | 1× | `lab-scout` |

### Effort per agent

Each agent also sets `effort` in its frontmatter (`low` / `medium` / `high` / `xhigh` / `max`). Effort
controls how much the model thinks and how many tokens it spends, so it is the second cost lever
after the model itself. Without a setting, Opus 5.5 and Haiku 5.5 default to `medium` and Sonnet 5.5
to `high`.

| Agent | Model | Effort | Why |
|---|---|---|---|
| `prototype-designer` | Opus 5.5 | medium | On request only; the lead writes normal briefs itself |
| `code-reviewer` | Opus 5.5 | high | On request only; when asked for, a review should be thorough |
| `prototype-builder` | Sonnet 5.5 | medium | Coding small pages against a clear brief |
| `unity-webgl-integrator` | Sonnet 5.5 | medium | Mostly well-documented settings and file moves |
| `lab-maintainer` | Sonnet 5.5 | medium | Small, well-scoped changes to shared files |
| `qa-tester` | Sonnet 5.5 | medium | On request only; checks derived from written success criteria |
| `lab-scout` | Haiku 5.5 | low | Search and lookup only; speed matters more than depth |

`xhigh` and `max` are not used by default. Raise one agent a level only when it keeps failing at
`high` on the same kind of task, and lower one when its output is consistently fine and you want
it cheaper or faster. Change one agent at a time so you can tell what made the difference.

Rules of thumb:

1. A file listing or a quick grep → do it directly; starting any agent costs more than the lookup.
   Web research and searches across many files → `lab-scout` (Haiku).
2. Building and changing prototypes against a brief → one Sonnet agent per task.
3. Briefs and planning → the lead (main session). QA and review agents only when the user asks.
4. Fable 5.2 ($8 / $40) is **not** assigned to any agent. Use it only when you explicitly ask for it
   on a problem the Opus agents have failed to solve.

### Example cost of one prototype (API billing)

A typical `/new-prototype` run on the lean path: the lead writes the brief in its own session
(about 15K in / 5K out, no cold start), the builder takes 200K in / 25K out, with about 60% of input
served from cache.

| Step | Model | Lean path (now) | Old path (until 2026-12-14) |
|---|---|---:|---:|
| Scout | Haiku 5.5 | — (lead uses `ls`) | < $0.01 |
| Brief | Opus 5.5 | $0.13 (lead) | $0.17 (designer agent) |
| Build | Sonnet 5.5 | $0.42 | $0.42 |
| QA | Sonnet 5.5 | — | $0.19 |
| Review | Opus 5.5 | — | $0.27 |
| Fix + re-review round | Sonnet + Opus | — | ≈ $0.40 each |
| **Total** | | **≈ $0.55** | **≈ $1.06 – $1.46** |

Not in the table: each agent handoff also costs the lead a turn, so the old path's five to seven
handoffs added more on top. Long design docs are the other big lever: a 900-line `DESIGN.md` costs
more to write than the whole brief step above, and the builder reads it on every turn.

## Updating this file

Re-check the [pricing page](https://platform.claude.com/docs/en/about-claude/pricing) when a new
model ships, update the tables and the **Last verified** date, and revisit the tier table if a newer
Haiku, Sonnet or Opus changes the cost ratios. The same price table is kept in the
`Claude-PC-Skills` project; update both together.
