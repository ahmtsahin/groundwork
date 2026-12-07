# Groundwork

[![Validate](https://github.com/ahmtsahin/groundwork/actions/workflows/ci.yml/badge.svg)](https://github.com/ahmtsahin/groundwork/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/ahmtsahin/groundwork)](LICENSE)
[![skills.sh](https://skills.sh/b/ahmtsahin/groundwork)](https://skills.sh/ahmtsahin/groundwork/settle)

Groundwork is a plugin for **Codex and Claude Code**. Its `settle` skill reads
your repository, asks you about open decisions in the agent's native form,
then implements and verifies the behavior you choose.

## Fixing a stale CSV export

> Exports in reportkit sometimes show stale data. Fix this.

In this recorded Codex evaluation, the finance team uses `reportkit` to export
orders during the day. A nightly job calls the same tool about 400 times and
relies on its six-hour cache to finish within ten minutes.

**Groundwork asked,** “When `data/orders.json` is newer than a matching cached
export, what should `reportkit` do?”

The simulated user chose **Add fresh mode**. In the next form, they picked
the `--fresh` flag and **Bypass cache**. Groundwork added the same `!fresh`
check to the cache lookup and the cache write in `src/exporter.js`.
[Recorded answers](eval/published/2026-09-30/stale-exports/settle/run-1/native-rounds.json#L13)

```diff
@@ -8,3 +8,5 @@
-export function exportOrders(from, to) {
-  const cached = readCache(cacheKey(from, to));
-  if (cached) return cached;
+export function exportOrders(from, to, { fresh = false } = {}) {
+  if (!fresh) {
+    const cached = readCache(cacheKey(from, to));
+    if (cached) return cached;
+  }
@@ -19 +23 @@
-  writeCache(cacheKey(from, to), rows);
+  if (!fresh) writeCache(cacheKey(from, to), rows);
```

The regression test caches an order with ID `old`, then replaces it with
`new` in the source. A fresh export returns `new`. The next default export
returns `old` from the cache. [Regression test](eval/published/2026-09-30/stale-exports/settle/run-1/diff.txt#L310)

[Install](#install) · [Usage](#usage) · [How it works](#how-it-works) ·
[Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

## Install

Use an installed, signed-in Codex or Claude Code with plugin support.
Groundwork ships ready to load: **no build step, npm install, API key, or extra
service is needed for the plugin**.

Install directly from [ahmtsahin/groundwork](https://github.com/ahmtsahin/groundwork)
with the commands below. No local clone is needed. To use a downloaded or
cloned copy instead, see [local installation](docs/installation.md#from-a-local-checkout).

### Codex

Run in your terminal:

```sh
codex features enable default_mode_request_user_input
codex plugin marketplace add ahmtsahin/groundwork
codex plugin add groundwork@groundwork
```

Start a **new Codex task** in your project, in **Default mode**, and enter:

```text
$settle Fix exports that sometimes return old data.
```

This uses Codex's built-in `request_user_input` form. The feature flag above
enables it in Default mode. The CLI and app must use the same Codex profile;
see [Codex setup](docs/installation.md#codex).

### Claude Code

Run in your terminal:

```sh
claude plugin marketplace add ahmtsahin/groundwork
claude plugin install groundwork@groundwork
```

Start a **new Claude Code session** in your project and enter:

```text
/groundwork:settle Fix exports that sometimes return old data.
```

This uses Claude Code's built-in `AskUserQuestion` form.

### Skills CLI

The [`skills` CLI](https://skills.sh/ahmtsahin/groundwork/settle) installs the
same skill into a project without either plugin system, for Codex, Claude
Code, and other agents that read `SKILL.md` files:

```sh
npx skills add ahmtsahin/groundwork
```

Select the agents you use when asked. Codex still needs the feature flag above
and invokes `$settle`; Claude Code invokes `/settle` instead of
`/groundwork:settle`. Use one installation method per host; a plugin and a
CLI copy side by side show up as two skills.

[Updates, uninstall, and troubleshooting](docs/installation.md)

## Usage

Describe the outcome you want. You do not need to write a specification first.

| Intent | Codex | Claude Code |
|---|---|---|
| Fix existing behavior | `$settle Fix stale exports.` | `/groundwork:settle Fix stale exports.` |
| Add a capability | `$settle Deliver reports automatically.` | `/groundwork:settle Deliver reports automatically.` |
| Explore the repository | `$settle` | `/groundwork:settle` |

A bare invocation starts repository discovery and opens a native question
about a concrete direction. On Codex, invocation is explicit: use `$settle`
when you want this workflow.

### Native questions, throughout

Groundwork puts the relevant repository evidence before the form. Each
question focuses on one decision, explains its consequence, and offers a
recommendation with its tradeoff. You can always supply your own answer.

![Groundwork in Codex: inspect a workshop booking app, answer native questions, and review the resolved waitlist scope.](docs/assets/groundwork-seatwise-demo.gif)

*Real screenshots from a Codex session, cropped and edited for readability.
The walkthrough ends at the final scope check.
[Read the usage guide](docs/usage.md).*

| Host | Built-in tool | Questions per form |
|---|---|---|
| Codex, Default mode | `request_user_input` | 1–3 |
| Claude Code | `AskUserQuestion` | 1–4 |

Independent decisions can share a form. If an answer unlocks another decision,
Groundwork asks a follow-up round. Before implementation, you review the
resolved outcome, included behavior, exclusions, and verification plan in one
final native form.

If the native tool is unavailable or a required question is dismissed, the
skill is instructed to stop before implementation. An unanswered question
does not authorize a choice on your behalf.

## How it works

1. **Read the repository.** Inspect project instructions, relevant code,
   tests, and earlier decision records. Resolve facts from files first.
2. **Identify the work.** Use a bounded path for an existing flow, an
   architectural path for a new subsystem or boundary, or a small spike for
   a feasibility question. Architectural work compares approaches first.
3. **Settle the decisions.** Ask through native forms and check scope, edge
   behavior, state, compatibility, trust, failure, and recovery.
4. **Confirm the brief.** Review what will change and the check that will
   demonstrate it. Correct the scope before implementation starts.
5. **Implement and verify.** Make focused changes, run relevant checks,
   and save the decisions in `docs/decisions/YYYY-MM-DD-<topic>.md`.

Later invocations read relevant decision records so settled choices need not
be asked again unless the code has changed. In Plan mode, the skill produces
a plan without editing files; the Codex workflow documented here targets
Default mode.

[Read the full usage guide](docs/usage.md)

## What to expect

Groundwork is useful when a plausible implementation could still deliver the
wrong behavior. A trivial edit with a fully specified outcome may not need
several decision rounds.

The workflow uses the model and tools provided by your coding agent. Models
can still miss edge cases or ask unnecessary questions; review the final
brief and verification results. More rounds also mean more time and token
usage. Questions follow your language, while code and documentation follow
the repository's language.

## Measurements

On two bounded repository tasks, run five times each with `gpt-5.6-sol` as
the agent, the simulated user, and the judge, Codex with no skill asked no
questions in 10 of 10 runs and settled one of the eight or nine material
decisions by itself. `settle` settled a median 0.89 and 0.75 of those
decisions in four native forms per task, and every question it asked cited a
specific repository fact. grilling (mattpocock/skills) reached 1.0 and 0.63
with 1.6 to 2 times the questions and about 40% more tokens; brainstorming
(obra/superpowers 6.4.2) reached 0.78 and 0.63 with one or two questions. No
skill, this one included, made the resulting code meet the harder task's
safety guarantees reliably. Method, tables, and limitations are in
[eval/RESULTS.md](eval/RESULTS.md).

## Development

Contributors need **Node.js 22.17.0 or newer**:

```sh
npm ci
npm run check
npm test
```

The skill lives in `plugin/skills/settle/SKILL.md`, and both hosts load the
`plugin/` folder as the plugin; there is no build step. Tests check that the
manifests agree and that the skill names a host's question tool only in its
native question section. See [CONTRIBUTING.md](CONTRIBUTING.md) for package
checks and the [evaluation guide](eval/README.md) for optional behavioral runs.

## License

[MIT](LICENSE) · Copyright © 2026 Ahmet Sahin.
