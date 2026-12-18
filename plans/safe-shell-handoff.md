# Safe shell and guarded data access for coding agents: handoff

Record of a design conversation held 16-17 December 2026, plus everything built in it.
Written to be handed to Claude Code to plan implementation.

Contents:

1. Goal and constraints
2. Where it landed (current design)
3. Decisions still open
4. What is tested and what is not
5. Known gaps
6. Setup steps: Claude Code
7. Setup steps: Cursor
8. Conversation record, in order
9. Reference: Claude Code facts gathered
10. Reference: Cursor facts gathered
11. Alternatives discussed and not chosen
12. Smaller snippets produced along the way
13. Full script: `safe_shell.py` (version 3)
14. Full settings file: `safe_shell.toml`
15. Sources

---

## 1. Goal and constraints

Goal, in James's words by the end: "get as close as possible covering almost every scenario... just aiming to prevent random sql queries from running while I step away for a second."

- Only approved route to data: a query tool that strips PHI from results.
- The agent must not reach databases any other way (shell commands, scripts, direct connectors).
- Multiple databases, not Databricks only.
- Must work for a whole team, in Claude Code and ideally Cursor.
- Hooks are not available at work (company concern: prompt injection). Hooks were explored hypothetically.
- No second virtual environment.
- Should behave like the built-in Bash tool, plus checks.
- Later addition: protect certain folders (mainly shared drives) from edits and deletes, with a wildcard list a person can open and edit.
- Accepted: no setup on a laptop is workaround-proof. Only a credential that cannot see PHI, or a credential that is not on the machine, gives a guarantee.

## 2. Where it landed (current design)

One connector script, `tools/safe_shell.py`, run by the project venv's Python, with one settings file, `tools/safe_shell.toml`.

Tools it exposes:

- `shell(command, timeout, run_in_background)`: replaces built-in Bash
- `shell_output(job_id)`, `shell_kill(job_id)`: background commands
- `run_query(source, sql)`: the only approved way to pull data
- `env_info()`: shows project root, shell, venv, settings file, sources, jobs

Layers on every shell command, in order:

1. Blocked command text: database command-line tools, connector library names, SQL typed inline, Python flags that skip the import block
2. Protected paths: read, list, search, copy out allowed; edit, move, delete refused; deleting a parent folder of a protected path refused
3. Script scan: the script file being run is read and checked for connector code, and for protected-path references combined with delete or write calls
4. Credential strip: environment variables with database-looking names are hidden from the command
5. Import block: a folder of stand-in modules is put ahead of site-packages so `import pyodbc` and similar raise ImportError in anything the shell launches

`run_query` checks:

- One statement, read-only (must start with select, with, show, describe, desc, explain; no write keywords)
- No `SELECT *` unless enabled
- Refused if it names a blocked identifier (wildcards)
- Optional allowed-tables list
- Result columns matching blocked identifiers dropped; values matching redact patterns replaced
- Row cap; result saved as CSV under `data/query_results/`; short preview returned
- Every query, allowed or blocked, appended to `query_log.jsonl`

Built-in shells are switched off in Claude Code with deny rules for `Bash`, `PowerShell`, `Monitor`.

Design rule agreed: scripts never connect to a database. `run_query` is the only connection and hands results to scripts as files.

Always protected regardless of settings: the script, the settings file, `.mcp.json`, `.claude/**`, `.cursor/**`.

## 3. Decisions still open

- Shell on Windows: Git Bash (default when found), `pwsh`, or Windows PowerShell.
- `databricks bundle deploy`: currently allowed (pattern exempts `bundle`); every other Databricks command-line use blocked. Confirm.
- Credential strip scope: currently database names only. Stricter list (TOKEN, SECRET, PASSWORD, API_KEY) is in the file, commented out; it breaks GitHub, AWS and npm sign-in through the environment, and the Claude gateway token.
- `script_check` mode for protected paths: `deletes` (default), `writes`, `any`, `off`.
- `run_query` global (current) or limited to one subagent (original idea). Global was chosen for simplicity; see section 8.
- Real PHI field list to replace the example `blocked_identifiers`.
- Whether to use `allowed_tables`.
- Where each database credential comes from (must be environment of the connector process, not a repo file).
- Other database types: only `databricks` and `sqlite` are implemented in `_execute()`.
- Whether `SAFE_SHELL_REQUIRE_VENV=1` is set team-wide (it blocks JavaScript-only projects).
- Settings file location: beside the script, or a shared location via `SAFE_SHELL_SETTINGS`.
- Cursor: needs a hook to turn off its built-in terminal; hooks policy applies there too.
- Whether to ask admins for managed settings or managed hooks so the rules cannot be removed.
- Whether to ask database owners for a login that cannot see PHI (the only real guarantee).
- Pilot group before team rollout.

## 4. What is tested and what is not

Tested on Linux with Bash, 46 cases passing:

- Blocked commands; `databricks bundle` exemption
- Protected paths: direct, relative, after `cd` within one command, after `cd` across calls, parent-folder deletes, redirects, `tee`, copy in refused, copy out allowed, quoted paths, `find -delete`, subshells
- Self-protection of script, settings, `.mcp.json`, `.claude`
- Script scan for connectors; script deleting a protected path
- Import block, including a disguised import (`importlib.import_module("py" + "odbc")`)
- Credential strip
- Working directory carry-over, exit codes, timeouts with full process cleanup, background start/read/stop
- `run_query` against a local SQLite database: all checks, column drop, CSV save, log
- Malformed settings file refuses everything
- Loads as a connector and lists five tools (mcp package 2.3.0)

Not tested:

- Anything on Windows: Git Bash lookup, PowerShell path, drive-letter and network-share path handling, process cleanup
- The Databricks connection inside `run_query`
- Cursor integration
- Value redaction end to end (pattern logic is simple, but no test case hit it in a saved file)

## 5. Known gaps

- A script that connects without a blocked library and without matching scan patterns, for example a raw web request with a token read from disk.
- A script that deliberately removes the import-block folder from `sys.path`.
- A script that writes to a protected path without deleting, under the default `deletes` mode.
- JavaScript has no import block, only the script scan.
- The script scan reads only files named in the command, not files they import.
- Block lists are text matches: a commit message containing a blocked word is refused.
- Conda environments are not detected; only one venv per repo is used.
- No per-command permission prompts for a connector tool; Claude Code's Read deny rules do not reach inside it.
- Claude Code's own Edit and Write tools are not governed by the settings file; they need deny rules (see `--print-claude-rules`).
- Network share paths are not converted by `--print-claude-rules`.
- Query results enter the main conversation context when `run_query` is global.
- Interactive prompts do not work (same as built-in Bash).

## 6. Setup steps: Claude Code

1. Put `safe_shell.py` and `safe_shell.toml` in `tools/` under the project root.
2. Install the connector package into the project venv:

   ```
   .venv\Scripts\python.exe -m pip install mcp
   ```

3. Create `.mcp.json` in the project root:

   ```json
   {
     "mcpServers": {
       "safe-shell": {
         "command": ".venv/Scripts/python.exe",
         "args": ["tools/safe_shell.py"],
         "env": { "SAFE_SHELL_REQUIRE_VENV": "1" }
       }
     }
   }
   ```

   - `command` is what links the venv: the script runs inside it and uses it for every command.
   - Relative paths resolve from where Claude Code is started. Use full paths if launching from a subfolder.

4. Create or merge into `.claude/settings.json`:

   ```json
   {
     "permissions": {
       "deny": [
         "Bash",
         "PowerShell",
         "Monitor",
         "Edit(/tools/safe_shell.py)",
         "Edit(/tools/safe_shell.toml)",
         "Edit(/.mcp.json)",
         "Edit(/.claude/**)"
       ],
       "allow": [
         "mcp__safe-shell__shell",
         "mcp__safe-shell__shell_output",
         "mcp__safe-shell__shell_kill",
         "mcp__safe-shell__run_query",
         "mcp__safe-shell__env_info"
       ]
     }
   }
   ```

5. Edit `safe_shell.toml`: protected paths, real blocked identifiers, hostnames, and a `[sql.sources.<name>]` block per database.
6. Run `python tools/safe_shell.py --print-claude-rules` and paste the output into the deny list.
7. Restart Claude Code, approve the `safe-shell` server.
8. Verify:
   - `/mcp` shows `safe-shell` connected
   - ask Claude to run `env_info`; venv source should read "interpreter running this tool"
   - `python --version` works; `pip show databricks-sql-connector` is blocked
   - `/permissions` lists Bash, PowerShell, Monitor under deny
9. Update any skill or subagent that lists `Bash` in its tools to `mcp__safe-shell__shell`.

Helper commands for people:

- `python tools/safe_shell.py --init-settings`: write a starter settings file
- `python tools/safe_shell.py --check "<command>"`: say whether a command would be allowed, without running it
- `python tools/safe_shell.py --print-claude-rules`: deny rules for Claude Code's own edit tools

Environment variables the script reads (set in the `.mcp.json` `env` block):

- `SAFE_SHELL_ROOT`: project folder (default: current directory)
- `SAFE_SHELL_SETTINGS`: settings file path (default: beside the script)
- `SAFE_SHELL_VENV`: explicit venv path (default: auto)
- `SAFE_SHELL_REQUIRE_VENV`: `1` refuses to run with no venv
- `SAFE_SHELL_SHELL`: `bash`, `powershell`, `pwsh`, `cmd`
- `SAFE_SHELL_BASH_PATH`: full path to `bash.exe` on Windows
- `SAFE_SHELL_LOGIN`: `1` loads the user's shell profile for each command

Venv discovery order:

1. `SAFE_SHELL_VENV` (a wrong path here is treated as no venv, no fallback)
2. The interpreter running the script (recommended route)
3. A venv already active when the editor was launched
4. `.venv`, `venv`, `env` in the project folder, then parents up to the repo root

No venv: runs with system Python and says so in the output, unless `SAFE_SHELL_REQUIRE_VENV=1`, in which case it refuses.

## 7. Setup steps: Cursor

The connector works in Cursor unchanged. Cursor has no setting to switch off its built-in terminal; a hook is the only hard block.

`.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "safe-shell": {
      "command": ".venv/Scripts/python.exe",
      "args": ["tools/safe_shell.py"],
      "env": { "SAFE_SHELL_REQUIRE_VENV": "1" }
    }
  }
}
```

`.cursor/hooks.json`:

```json
{
  "version": 1,
  "hooks": {
    "beforeShellExecution": [
      { "command": "python .cursor/hooks/deny_shell.py", "failClosed": true }
    ]
  }
}
```

`.cursor/hooks/deny_shell.py`:

```python
import json, sys
sys.stdin.read()
print(json.dumps({
    "permission": "deny",
    "agent_message": "The built-in terminal is disabled. Use the safe-shell tool."
}))
```

- Test that the hook fires; there are forum reports of hooks not firing in some versions.
- A project-level hook can be edited by the agent. User-level (`~/.cursor/hooks.json`) is safer; admin-deployed is the only version that holds for a team.
- The safe-shell tool prompts on each call unless added to Cursor's connector allowlist.

## 8. Conversation record, in order

**Q1. Can one subagent be the only thing allowed to use a `run_query` tool, with the main agent locked out?**

- Yes. Define the connector inline in the subagent file's `mcpServers` field instead of `.mcp.json`. The main conversation never gets the tool.
- `tools:` in the subagent file is an allowlist; listing only Read, Grep, Glob and the query tool leaves no Edit, Write or Bash.
- Do not also define the server at project or user level.
- Bash is the real back door.
- Plugin-shipped subagents ignore `mcpServers`, `hooks`, `permissionMode`.
- Project-level inline servers load only after the folder is trusted.
- Managed connector policies still apply.
- Tool restriction is steering; the guarantee should come from the database side.

**Q2. How to prevent the main agent from reaching anything Databricks, with the token usable only by the approved connector, no hooks, several options?**

- "No possible way" is not achievable with settings alone; docs say Bash deny rules and the Bash sandbox are not security boundaries.
- Real guarantees: (1) a token that cannot see PHI; (2) the connector hosted off the machine; (3) the agent in a container with no credential and no route.
- Settings-only steering: (4) permission deny rules for `.env` reads, connector and settings edits, the Databricks command-line tool, web fetches to Databricks hosts; (5) Bash sandbox with the unsandboxed retry off (macOS, Linux, WSL2 only; local connectors run outside it); (6) deny Bash entirely; (7) move the token out of `.env`; (8) managed settings.

**Q3. Does blocking reads of the connection file mean it cannot connect? And how would the off-machine option work?**

- Blocking reads stops the agent seeing the token, not using it: a script can call `load_dotenv()` and connect.
- Off-machine option: a small service between the agent and the database. It authenticates the caller, runs the query with a credential that lives only on the server, strips PHI, returns the rest. Not Databricks-specific.
- It must run inside the company's approved environment, since unscrubbed data passes through it.
- Personal PHI-capable credentials must also leave the laptop or the agent can use those.

**Q4. Multiple databases; and what would hook approaches look like?**

- One gateway with many backends and a `source` argument; a PHI-blind login per database; a federation engine as a single front door; network isolation; settings generalize.
- Hook levels, weakest to strongest: shell blocklist; agent-aware gate using `agent_type`; script content scan on Write and Edit; shell allowlist; guard the guardrails (plus `allowManagedHooksOnly`); output check; model-judged hook.
- Hooks inspect the call, not what a program does once running.

**Q5. Do hooks apply to all subagents?**

- Yes when defined in settings files, managed policy or plugins. Hooks in a subagent's own file run only while that subagent runs.

**Q6. Keep it simple: which hooks?**

- One script on Bash, Write and Edit that rejects database hostnames, client tools, driver imports and `.env` mentions.
- One check that rejects edits to the hook script, settings, connector code and subagent file.
- Skip the "only this subagent" hook; the inline definition already does it.

**Q7. How hooks work and how to create them.**

- Events: PreToolUse (can block), PostToolUse, UserPromptSubmit, SessionStart, Stop, SubagentStop.
- Handler types: command, http, mcp_tool, prompt, agent (experimental).
- Command hook: receives JSON on standard input; exit code 2 blocks, with standard error as the reason; or print JSON with `permissionDecision: "deny"`.
- Registered under `hooks` in a settings file with a `matcher` for the tool name.

**Q8. Managed versus other hook locations.**

- Managed (admin-deployed, everyone), user (`~/.claude/settings.json`), project (`.claude/settings.json`), local (`.claude/settings.local.json`); also plugin hooks and subagent or skill frontmatter.
- All levels run together. `allowManagedHooksOnly` shuts off user, project, local and plugin hooks.

**Q9. With that switch on, are there hook-like alternatives?**

- Put the guard in managed hooks.
- Agent SDK `canUseTool` callback, or `--permission-prompt-tool` in headless mode. Only sees calls that would prompt; add `ask` rules for Bash, PowerShell, Write, Edit to route them there.
- Move the check inside the tool: deny built-in Bash and provide your own.
- Check at the LiteLLM gateway (not verified).
- Mods (`tool.check` event), admin-governed.
- Not confirmed: whether the switch blocks hooks defined in code through the SDK.
- These recreate something admins turned off on purpose; present them as proposals.

**Q10. Detail on the SDK callback option; and reactions to the others.**

- Launch Claude Code through your own Python script and pass a checking function.
- Catches: you lose the normal interface; the Python example needs a placeholder hook; it is Claude Code only; it is the same kind of check as a hook.
- Moving the check inside the tool works in any client that loads the connector. Mods are not hooks but are Claude Code only.

**Q11. Smallest way to replace Bash.**

- A roughly 20-line connector that checks then calls the real shell. Became version 1 of `safe_shell.py`.

**Q12. Disable Bash and PowerShell for a project and all subagents.**

- Bare tool names in `permissions.deny`: `Bash`, `PowerShell`, `Monitor`. Removes the tools entirely, applies to subagents, cannot be re-allowed elsewhere.
- Limits: the file can be edited (add an Edit deny rule); it only holds when project settings load; Cursor unaffected.

**Q13. Cursor; what to link to; Python-only?**

- Same connector works in Cursor.
- Point the connector `command` at the venv's Python; add the venv's script folder to the path passed to commands.
- Written in Python, runs any command.
- On Windows the shell choice matters; the model writes Bash-style commands.

**Q14. Cursor research; show the script; how it finds the venv.**

- See section 10. Version 1 delivered with venv discovery and `env_info`.
- The `mcp` package renamed its main class in version 2; the script handles both.

**Q15. Where the script goes; Cursor hook.**

- Script in the repo (`tools/`), not inside the venv folder. Connector `command` points at the venv's Python.
- Cursor needs the hook in section 7.

**Q16. Exact Claude Code steps.** See section 6.

**Q17. Why leave the shell off the database subagent; how does that subagent work; could the shell check SQL?**

- The database subagent needs only `run_query`.
- The connector process holds the token and connects; the agent sends SQL text.
- SQL checks belong in `run_query`, where SQL arrives as a complete string. The shell mostly sees `python analysis.py`.

**Q18. Define `run_query` globally alongside the shell?**

- Yes. Scrubbing is inside the tool, so every caller gets scrubbed results.
- Consequences: the scrubber is the only control; results land in the main conversation; the token sits in the same process as the shell, so it must stay out of the environment passed to commands.

**Q19. TypeScript and JavaScript, `node_modules`.**

- Needs no special handling. Node finds `node_modules` from the project folder.
- Add JavaScript drivers to the block list; do not require a venv in JavaScript-only projects; a stricter credential strip would remove `NPM_TOKEN`.

**Q20. What does it strip, and what will not work?**

- Strip: environment variables by name only.
- Version 1 breaks listed. Several were overstated: no interactive input, the two-minute default timeout, no variable carry-over and output truncation are all how built-in Bash already behaves.

**Q21. "I want this to be the same exact thing as bash except with my checks."**

- Version 2: working directory carries over; background commands; full cleanup on timeout; Git Bash by default on Windows; credential strip narrowed to database names; optional profile loading.
- Remaining differences: the block list, no per-command prompts, Read deny rules do not reach inside, skills naming `Bash` need updating, conda not detected.

**Q22. Plain-language explanation of the strip and the block list.**

- Block list: a word search on the command text. Blocks harmless commands containing a listed word; passes harmful ones that contain none.
- Strip: commands get a copy of the machine's named settings with database ones removed. Decided by name, not value.
- Neither looks inside files or at output; nothing is deleted.

**Q23. Narrow the flags to "any way the agent could run SQL".**

- Connector checks are the part that matters. `select ... from` is a cheap tripwire that only sees inline SQL.
- Keep the strip; drop the `.env` word match.
- `databricks` allowed only when followed by `bundle`.

**Q24. So a script with SQL in it could still run?**

- Yes. It needs a connector library and a credential. On a typical setup with the connector installed and a token in `.env`, it would connect.

**Q25. Options so there is no workaround, no new venv.**

- Correct framing: scripts may use data but only `run_query` connects.
- No-workaround options need the database or admin side: no PHI-capable login on the machine; tool hosted off the machine; agent in a container.
- Local mechanical options: scripts read files only; import block; script scan; token never in a file.
- Do not move the banned-fields check into the shell.

**Q26. Restated briefly for the "step away for a second" goal.**

- The eight-item setup in section 2. An ordinary attempt hits at least two layers.

**Q27. Build it, plus a protected-paths layer with an editable wildcard list.**

- Version 3 and the settings file. See sections 13 and 14.

## 9. Reference: Claude Code facts gathered

Read from the Claude Code docs on 16-17 December 2026. Some pages were read only in part (sub-agents: first ~90%; hooks: first third).

Subagents:

- `mcpServers` in subagent frontmatter: inline definitions are scoped to that subagent; string references reuse a configured server.
- `tools` is an allowlist; omit to inherit. `disallowedTools` removes from the pool.
- Subagents inherit the main conversation's tools unless `tools` restricts them. Background subagents still get Bash, Edit, Write and all connector tools.
- A subagent uses the main conversation's mode when that is `bypassPermissions`, `acceptEdits` or `auto`.

Permissions:

- Order: deny, then ask, then allow. A deny at any level cannot be overridden.
- A bare tool name in deny removes the tool from context. Scoped rules like `Bash(rm *)` block matching calls.
- Bash rules match command text and are not a security boundary: `Bash(curl *)` does not stop `/usr/bin/curl` or `sh -c 'curl ...'`.
- `Read(path)` deny rules cover built-in file tools and recognized commands like `cat`; a Python script opening the file itself is not covered.
- A `Read` deny also blocks Edit and Write on the same path.
- Path syntax: `//path` absolute, `~/path` home, `/path` relative to the settings source, `path` relative to current directory. Windows `C:\Users\alice` becomes `//c/Users/alice`.
- Connector tool rules: `mcp__<server>__<tool>`; allow rules cannot match on arguments.
- `Agent(name)` deny rules block specific subagents.
- `permissions.blockWritesOutsideWorkingDirectories` makes Write, Edit and NotebookEdit refuse paths outside the working directories in every mode (v2.1.314+). Relevant to shared drives.
- `disableBypassPermissionsMode` and `allowManagedPermissionRulesOnly` exist for locking down.
- Managed settings cannot be overridden by user or project settings.
- Project allow rules apply only after the workspace is trusted; deny and ask rules always apply.

Sandbox:

- Covers Bash, PowerShell and Monitor commands and their children. Subagents use the same sandbox.
- Built-in file tools, command hooks and local connectors run outside it.
- Not a security boundary. macOS, Linux, WSL2; not native Windows.
- `WebFetch(domain:...)` deny rules in settings also feed the sandbox's denied domains.

Hooks:

- Hook input includes `agent_id` and `agent_type` when fired inside a subagent.
- Hooks from settings, managed policy and plugins run inside subagents.
- A PreToolUse deny holds in every permission mode.
- `allowManagedHooksOnly` blocks user, project, local and plugin hooks.

Agent SDK:

- `canUseTool` is called only when the permission flow resolves to a prompt. Calls approved by allow rules or the mode skip it.
- `ask` rules send matching calls to the callback, even in bypass mode.
- Evaluation order: hooks, deny rules, ask rules, permission mode, allow rules, callback.

## 10. Reference: Cursor facts gathered

Read 17 December 2026. Every cursor.com docs link redirected to Grok Build documentation on docs.grok.com, which still uses `.cursor` paths; the relationship was not verified.

- Run modes: Auto-review, Allowlist, Run Everything. No "off" mode, no denylist.
- Allowlist with an empty list behaves like the retired "Ask Every Time". Use plain Allowlist; a forum bug report says "Allowlist (with Sandbox)" auto-runs shell commands even with an empty list.
- `permissions.json` `block_instructions` steer the Auto-review classifier; they are guidance, not hard rules. Lives at `~/.cursor/permissions.json` or `<project>/.cursor/permissions.json`.
- Team admin dashboard controls outrank `permissions.json` and editor settings; admins choose which run modes members can use.
- Hooks: `beforeShellExecution` (input: `command`, `cwd`, `sandbox`; output: `permission` allow/deny/ask) and `preToolUse` (any tool; matcher `Shell`).
- Exit 0 uses the JSON; exit 2 blocks; other codes fail open unless `failClosed` is true.
- Hook file locations: project `.cursor/hooks.json`; user `~/.cursor/hooks.json`; enterprise `C:\ProgramData\Cursor\hooks.json` on Windows, `/etc/cursor/hooks.json` on Linux, `/Library/Application Support/Cursor/hooks.json` on macOS; team hooks from the dashboard (Enterprise).
- Priority: enterprise, team, project, user. Deny beats ask beats allow regardless of source.
- Connectors: `.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (global).

## 11. Alternatives discussed and not chosen

- Subagent-only `run_query` via inline `mcpServers`: dropped for a single global server. Still available; restrict per subagent with `disallowedTools: mcp__safe-shell__run_query`.
- Agent SDK launcher with `canUseTool`: loses the normal interface, Claude Code only.
- Hooks in Claude Code: not available at work.
- Bash sandbox: not on native Windows.
- Second venv holding only the connector libraries: ruled out by the no-new-venv constraint. The import block replaces it.
- SQL checks in the shell: the shell does not see SQL inside files.
- Hosted query service: gives a real guarantee but needs company infrastructure.

## 12. Smaller snippets produced along the way

Subagent with an inline connector (original design):

```yaml
---
name: db-reader
description: Runs read-only queries against the claims database and returns results
tools: Read, Grep, Glob, mcp__db__run_query
mcpServers:
  - db:
      type: stdio
      command: python
      args: ["tools/db_server.py"]
---
You answer data questions by calling run_query. Return only the result and the SQL used.
```

Hosted variant of the same subagent entry:

```yaml
mcpServers:
  - db:
      type: http
      url: https://phi-scrubber.internal.yourco.com/mcp
```

Settings-only steering (no safe shell):

```json
{
  "permissions": {
    "deny": [
      "Read(**/.env*)",
      "Read(~/.databrickscfg)",
      "Edit(/tools/db_server/**)",
      "Edit(/.claude/agents/**)",
      "Bash(databricks *)",
      "WebFetch(domain:*.cloud.databricks.com)",
      "WebFetch(domain:*.azuredatabricks.net)"
    ],
    "disableBypassPermissionsMode": "disable"
  }
}
```

Claude Code hook registration (hypothetical, hooks not available at work):

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash|Write|Edit",
        "hooks": [
          { "type": "command", "command": "python .claude/hooks/db_guard.py" }
        ]
      }
    ]
  }
}
```

Hook script for that registration:

```python
import json, re, sys

event = json.load(sys.stdin)
args = event.get("tool_input", {})
path = args.get("file_path", "").replace("\\", "/")
text = " ".join(str(args.get(k, "")) for k in ("command", "content", "new_string"))

PROTECTED = (".claude/hooks/", ".claude/settings", ".claude/agents/", "tools/db_server/")
FORBIDDEN = r"databricks|pyodbc|psycopg|sqlalchemy|snowflake|\.env\b|yourhost\.cloud\.databricks\.com"

if any(p in path for p in PROTECTED):
    print("Blocked: this file is protected.", file=sys.stderr)
    sys.exit(2)

if re.search(FORBIDDEN, text, re.IGNORECASE):
    print("Blocked: direct database access. Use the db-reader subagent.", file=sys.stderr)
    sys.exit(2)

sys.exit(0)
```

Agent SDK approval callback:

```python
from claude_agent_sdk import ClaudeAgentOptions, query
from claude_agent_sdk.types import PermissionResultAllow, PermissionResultDeny
import re

FORBIDDEN = r"databricks|pyodbc|psycopg|sqlalchemy|\.env\b"

async def guard(tool_name, tool_input, context):
    text = " ".join(str(v) for v in tool_input.values())
    if re.search(FORBIDDEN, text, re.IGNORECASE):
        return PermissionResultDeny(message="Use the db-reader subagent.")
    return PermissionResultAllow(updated_input=tool_input)

options = ClaudeAgentOptions(can_use_tool=guard, setting_sources=["project"])
```

Ask rules that route calls to that callback:

```json
{ "permissions": { "ask": ["Bash", "PowerShell", "Write", "Edit"] } }
```

Optional line for `build_env()` so locally installed Node tools can be called by name:

```python
env["PATH"] = str(ROOT / "node_modules" / ".bin") + os.pathsep + env["PATH"]
```

## 13. Full script: `safe_shell.py` (version 3)

Save as `tools/safe_shell.py`.

````python
"""safe_shell.py (v3) - guarded shell + guarded query tool for coding agents.

Tools exposed over MCP (stdio):
  shell(command, timeout, run_in_background)   run a checked shell command
  shell_output(job_id) / shell_kill(job_id)    manage background commands
  run_query(source, sql)                       the only approved way to pull data
  env_info()                                   show what this tool is using

Layers applied to every shell command, in order:
  1. blocked command text      (database tools, connector names, inline SQL)
  2. protected paths           (folders the agent may read but not change)
  3. script scan               (the file being run is checked for connectors)
  4. credential strip          (database credentials hidden from the command)
  5. import block              (connector libraries cannot be imported)

All lists live in one settings file a person can open and edit:
  safe_shell.toml, next to this script (or the path in SAFE_SHELL_SETTINGS).
The file is re-read on every call, so edits apply immediately.
If the file is malformed, every command is refused until it is fixed.

Command line:
  python safe_shell.py                       run as a connector
  python safe_shell.py --init-settings       write a starter safe_shell.toml
  python safe_shell.py --check "<command>"   say whether a command would be allowed
  python safe_shell.py --print-claude-rules  print matching deny rules for
                                             Claude Code's own Edit/Write tools

This is a filter, not a security boundary. It stops ordinary attempts; a
deliberate multi-step workaround is still possible on a machine that holds a
working database credential.

Requires: pip install mcp      (1.x or 2.x; Python 3.11+, or 3.9+ with tomli)

Environment variables (set in the connector's "env" block):
  SAFE_SHELL_ROOT          project folder                      (default: cwd)
  SAFE_SHELL_SETTINGS      path to the settings file           (default: beside script)
  SAFE_SHELL_VENV          explicit path to the venv           (default: auto)
  SAFE_SHELL_REQUIRE_VENV  "1" = refuse to run if no venv is found
  SAFE_SHELL_SHELL         bash | powershell | pwsh | cmd
  SAFE_SHELL_BASH_PATH     full path to bash.exe on Windows
  SAFE_SHELL_LOGIN         "1" = load the user's shell profile for each command
"""

import atexit
import csv
import datetime as dt
import itertools
import json
import os
import posixpath
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

try:
    import tomllib
except ImportError:                      # Python < 3.11
    try:
        import tomli as tomllib
    except ImportError:
        raise SystemExit("safe_shell needs Python 3.11+, or 'pip install tomli'.")

IS_WINDOWS = os.name == "nt"
SCRIPT_PATH = Path(__file__).resolve()
ROOT = Path(os.environ.get("SAFE_SHELL_ROOT") or os.getcwd()).resolve()
SETTINGS_PATH = Path(os.environ.get("SAFE_SHELL_SETTINGS")
                     or SCRIPT_PATH.with_name("safe_shell.toml")).expanduser().resolve()

# ==========================================================================
# Settings
# ==========================================================================

DEFAULT_TOML = r'''
# safe_shell settings. Edit and save; changes apply on the next command.
# Use single quotes around Windows paths and patterns so backslashes need
# no escaping:  'S:\Shared\Finance\**'

[paths]
# Folders and files the agent may READ but not edit, move or delete.
# Wildcards:  *  = anything within one folder level
#             ** = anything, across folder levels
#             ?  = one character
# A folder pattern covers everything inside it. Relative patterns are
# relative to the project folder.
protected = [
    # 'S:\**',                       # a whole mapped shared drive
    # '\\fileserver\actuarial\**',   # a network share
    # 'reports/final/**',            # a folder inside the project
    # '**/*.xlsx',                   # every Excel file under the project
]

# How scripts that mention a protected path are treated before they run:
#   "off"     - not checked
#   "deletes" - refused if the script also deletes, moves or renames files
#   "writes"  - refused if the script also writes, deletes or moves files
#   "any"     - refused if the script mentions a protected path at all
script_check = "deletes"

[shell]
# A command is refused if its text matches any of these (regular
# expressions, case-insensitive).
blocked_commands = [
    '\bdatabricks\b(?!\s+bundle\b)',          # Databricks CLI except "bundle"
    '\bsnowsql\b|\bsqlcmd\b|\bbcp\b|\bpsql\b|\bmysql\b|\bisql\b',
    '\bpyodbc\b|\bpsycopg\d?\b|\bsqlalchemy\b|\bpymssql\b|\boracledb\b',
    '\bsnowflake\b|@databricks/sql|\bmssql\b|\bmysql2\b',
    '\bselect\b[\s\S]{0,2000}?\bfrom\b',      # SQL typed into the command
    '\b(insert\s+into|delete\s+from|merge\s+into|show\s+tables|describe\s+table)\b',
    '\bspark\.sql\b|\bspark\.table\b',
    '\bpython[\d.]*(\.exe)?\s+(-\w+\s+)*-\w*[EIS]',   # flags that skip the import block
    # 'your-workspace\.cloud\.databricks\.com',
]

# A script file is refused if its contents match any of these.
blocked_in_scripts = [
    '\b(import|from)\s+databricks\b|databricks\.(sql|sdk|connect)|databricks-sql',
    '\bpyodbc\b|\bpsycopg\d?\b|\bsqlalchemy\b|\bpymssql\b|\boracledb\b',
    '\b(import|from)\s+snowflake\b|snowflake\.connector|snowflake-sdk',
    '@databricks/sql|require\([\x27"](mssql|mysql2|pg)[\x27"]\)|from\s+[\x27"](mssql|mysql2|pg)[\x27"]',
    '\bspark\.sql\b|\bspark\.table\b',
    '/api/2\.0/sql/statements|\bjdbc:|cloud\.databricks\.com|azuredatabricks\.net',
]

# Python modules that cannot be imported by anything the shell launches.
# (They raise ImportError, so libraries that treat them as optional still work.)
blocked_imports = [
    "databricks", "pyodbc", "psycopg", "psycopg2", "sqlalchemy", "pymssql",
    "oracledb", "cx_Oracle", "snowflake", "pymysql", "MySQLdb", "teradatasql",
    "redshift_connector", "ibm_db", "jaydebeapi", "turbodbc",
]

# Environment variables whose NAME matches any of these are hidden from
# the commands the shell runs.
stripped_env_names = [
    'DATABRICKS', 'SNOWFLAKE', 'CONNECTION_?STRING', '^PG', '^ODBC',
    '^MSSQL', '^MYSQL', '^ORACLE',
    # Stricter (breaks gh, aws, npm sign-in through the environment):
    # 'TOKEN', 'SECRET', 'PASSWORD', 'PASSWD', 'API_?KEY',
]

[sql]
# Settings for the run_query tool.
max_rows = 5000            # rows saved per query
preview_rows = 20          # rows shown back to the agent
output_dir = "data/query_results"
allow_select_star = false

# A query is refused if it names any of these (wildcards, case-insensitive).
# Matching result columns are also dropped. Replace with your own list.
blocked_identifiers = [
    "*ssn*", "*social_sec*", "*first_name*", "*last_name*", "*full_name*",
    "member_name", "patient_name", "*dob*", "*birth*", "*address*", "*street*",
    "*zip*", "*phone*", "*email*", "*mrn*",
]

# If this list is not empty, every table a query reads must match one entry.
allowed_tables = [
    # "analytics.deidentified.*",
]

# Values matching these are replaced with [REDACTED] in results.
redact_values = [
    '\b\d{3}-\d{2}-\d{4}\b',       # looks like a Social Security number
]

# Where run_query may connect. Credentials are read from environment
# variables of this tool's own process, never from a file in the project.
#
# [sql.sources.claims]
# type = "databricks"
# host_env = "DATABRICKS_HOST"
# http_path_env = "DATABRICKS_HTTP_PATH"
# token_env = "DATABRICKS_TOKEN"
#
# [sql.sources.local]
# type = "sqlite"
# path = "data/local.db"
'''

DEFAULTS = tomllib.loads(DEFAULT_TOML)


class SettingsError(Exception):
    pass


def load_settings() -> dict:
    """Defaults, overlaid by the settings file. A list in the file replaces the default."""
    merged = {k: dict(v) for k, v in DEFAULTS.items()}
    if not SETTINGS_PATH.is_file():
        return merged
    try:
        user = tomllib.loads(SETTINGS_PATH.read_text(encoding="utf-8-sig"))
    except (OSError, tomllib.TOMLDecodeError) as e:
        raise SettingsError(f"{SETTINGS_PATH} could not be read: {e}")
    for section, values in user.items():
        if section not in merged or not isinstance(values, dict):
            raise SettingsError(f"{SETTINGS_PATH}: unknown section [{section}]")
        merged[section].update(values)
    try:
        for key in ("blocked_commands", "blocked_in_scripts", "stripped_env_names"):
            for pat in merged["shell"][key]:
                re.compile(pat)
        for pat in merged["sql"]["redact_values"]:
            re.compile(pat)
    except re.error as e:
        raise SettingsError(f"{SETTINGS_PATH}: bad pattern {pat!r}: {e}")
    if merged["paths"]["script_check"] not in ("off", "deletes", "writes", "any"):
        raise SettingsError(f"{SETTINGS_PATH}: script_check must be off, deletes, "
                            "writes or any")
    return merged


def _any_regex(patterns: list[str]) -> "re.Pattern | None":
    return re.compile("|".join(f"(?:{p})" for p in patterns), re.IGNORECASE) if patterns else None


# ==========================================================================
# Path protection
# ==========================================================================

_CI = re.IGNORECASE if IS_WINDOWS else 0


def _norm(path: str) -> str:
    """One spelling for a path: forward slashes, no trailing slash, drive form X:/..."""
    p = path.strip().strip("\"'").replace("\\", "/")
    unc = p.startswith("//")
    p = re.sub(r"/{2,}", "/", p)
    if unc:
        p = "/" + p
    m = re.match(r"^/([a-zA-Z])(/|$)", p) if IS_WINDOWS else None   # Git Bash /c/Users
    if m:
        p = f"{m.group(1)}:/" + p[m.end():]
    if len(p) > 1 and not re.fullmatch(r"[a-zA-Z]:/", p):
        p = p.rstrip("/")
    return p.lower() if IS_WINDOWS else p


def _is_abs(p: str) -> bool:
    return p.startswith("/") or bool(re.match(r"^[a-zA-Z]:", p))


def _absolute(p: str, base: str) -> str:
    p = _norm(os.path.expanduser(p) if p.startswith("~") else p)
    if not _is_abs(p):
        p = base.rstrip("/") + "/" + p
    drive = ""
    m = re.match(r"^([a-zA-Z]:|//[^/]+/[^/]+)", p)
    if m:
        drive, p = m.group(1), p[m.end():] or "/"
    return drive + posixpath.normpath(p)


class Protected:
    """One protected pattern, compiled."""

    def __init__(self, pattern: str):
        self.raw = pattern
        self.abs = _absolute(pattern, _norm(str(ROOT)))
        cut = re.search(r"[*?\[]", self.abs)
        self.literal = (self.abs[:cut.start()] if cut else self.abs).rstrip("/")
        body = self.abs[:-3] if self.abs.endswith("/**") else self.abs   # folder itself counts
        rx, i = "", 0
        while i < len(body):
            if body.startswith("**", i):
                rx, i = rx + ".*", i + 2
            elif body[i] == "*":
                rx, i = rx + "[^/]*", i + 1
            elif body[i] == "?":
                rx, i = rx + "[^/]", i + 1
            else:
                rx, i = rx + re.escape(body[i]), i + 1
        self.regex = re.compile(f"^{rx}(/.*)?$", _CI)

    def inside(self, path: str) -> bool:
        """path is a protected item or sits within one."""
        return bool(self.regex.match(path))

    def contains_protected(self, path: str) -> bool:
        """path is a folder above protected items (deleting it would delete them)."""
        lit, p = (self.literal.lower(), path.lower()) if IS_WINDOWS else (self.literal, path)
        return bool(lit) and (lit == p or lit.startswith(p.rstrip("/") + "/"))


def always_protected() -> list[str]:
    """This tool's own controls are protected whatever the settings say."""
    return [str(SCRIPT_PATH), str(SETTINGS_PATH), str(ROOT / ".mcp.json"),
            str(ROOT / ".claude") + "/**", str(ROOT / ".cursor") + "/**"]


READ_ONLY = {
    "ls", "dir", "cat", "type", "head", "tail", "less", "more", "grep", "egrep",
    "fgrep", "rg", "findstr", "find", "wc", "stat", "du", "df", "tree", "file",
    "pwd", "cd", "pushd", "popd", "echo", "test", "diff", "cmp", "sort", "uniq",
    "cut", "md5sum", "sha256sum", "realpath", "basename", "dirname", "true",
    "get-childitem", "gci", "get-content", "gc", "select-string", "sls",
    "test-path", "get-item", "gi", "resolve-path", "get-filehash",
    "measure-object", "set-location", "sl", "get-location", "gl",
}
COPY_OUT = {"cp", "copy", "copy-item", "cpi", "xcopy"}
_CD = {"cd", "chdir", "pushd", "set-location", "sl"}
DESTRUCTIVE = {
    "rm", "rmdir", "del", "erase", "rd", "mv", "move", "ren", "rename", "shred",
    "truncate", "remove-item", "ri", "move-item", "mi", "rename-item", "rni",
    "clear-content", "robocopy", "rsync",
}
_TOKEN = re.compile(r'"([^"]*)"|\'([^\']*)\'|([^\s"\'`;|&<>()]+)')
_SPLIT = re.compile(r"\|\||&&|[;|&\n]")
_SAFE_REDIRECT = {"&1", "&2", "/dev/null", "$null", "nul"}


def _first_word(sub: str) -> str:
    words = sub.strip().lstrip("({ ").split()
    while words and re.fullmatch(r"[A-Za-z_]\w*=.*", words[0]):
        words.pop(0)
    if not words:
        return ""
    w = words[0].strip("\"'").replace("\\", "/").rsplit("/", 1)[-1].lower()
    return w[:-4] if w.endswith(".exe") else w


def _is_read_only(sub: str, first: str, tokens: list[str], rules: list[Protected],
                  cwd: str) -> bool:
    for target in re.findall(r">>?\s*([^\s;|&]+)", sub):
        if target.lower() not in _SAFE_REDIRECT:
            return False
    if "$(" in sub or "`" in sub:
        return False
    if first in COPY_OUT:                       # copying OUT of a protected folder is fine
        dest = _absolute(tokens[-1], cwd) if tokens else ""
        return bool(dest) and not any(r.inside(dest) for r in rules)
    if first not in READ_ONLY:
        return False
    low = sub.lower()
    if first == "find" and re.search(r"-(delete|exec|execdir|ok|fprint\w*|fls)\b", low):
        return False
    return True


def check_paths(command: str, cwd: Path, settings: dict) -> str | None:
    """Return a refusal message if the command would change a protected path."""
    rules = [Protected(p) for p in settings["paths"]["protected"] + always_protected()]
    here = _norm(str(cwd))
    cleaned = re.sub(r"\d*>&\d+", " ", command)
    for sub in _SPLIT.split(cleaned):
        if not sub.strip():
            continue
        cwd_rule = next((r for r in rules if r.inside(here)), None)
        first = _first_word(sub)
        tokens = [next(g for g in m.groups() if g is not None) for m in _TOKEN.finditer(sub)]
        paths = [_absolute(t, here) for t in tokens[1:] if t and not t.startswith("-")]
        flat = _norm(sub.replace('"', " ").replace("'", " "))
        hit = cwd_rule
        for r in rules:
            if hit:
                break
            if any(r.inside(p) for p in paths):
                hit = r
            elif _is_abs(r.literal) and len(r.literal) > 3 and r.literal in flat:
                hit = r
        if hit and not _is_read_only(sub, first, tokens, rules, here):
            where = "the current folder is" if hit is cwd_rule else "it touches"
            return (f"BLOCKED: {where} a protected path ({hit.raw}). Protected paths are "
                    "read-only for the agent: listing, reading and copying out are "
                    "allowed; editing, moving and deleting are not. Ask the user to "
                    "make this change themselves.")
        if first in DESTRUCTIVE or (first == "git" and re.search(r"\bgit\s+(clean|rm)\b", sub)) \
                or (first == "find" and "-delete" in sub):
            above = next((r for r in rules for p in paths if r.contains_protected(p)), None)
            if above:
                return (f"BLOCKED: this would remove or move a folder that contains a "
                        f"protected path ({above.raw}). Ask the user to do this themselves.")
        if first in _CD and paths:          # later parts of the command run from there
            here = paths[0]
    return None


# ==========================================================================
# Script scan
# ==========================================================================

SCRIPT_EXTS = {".py", ".pyw", ".ipynb", ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx",
               ".sql", ".sh", ".bash", ".ps1", ".bat", ".cmd", ".r", ".rmd"}
_DELETE_API = re.compile(
    r"\brmtree\b|\bos\.(remove|unlink|rmdir|removedirs|rename|renames|replace)\b|"
    r"\.unlink\(|\.rmdir\(|\.rename\(|\.replace\(|shutil\.move|\bsend2trash\b|"
    r"\bfs\.(rm|rmSync|unlink|unlinkSync|rmdir|rmdirSync|rename|renameSync)\b|"
    r"\bRemove-Item\b|\bMove-Item\b|\brm\s+-|\bdel\s|\bfile\.remove\b|\bunlink\(", re.I)
_WRITE_API = re.compile(
    r"open\([^)]*['\"][wax]b?\+?['\"]|\.write_(text|bytes)\(|\.to_(csv|excel|parquet|json|"
    r"pickle|feather|html)\(|\.savefig\(|\.save\(|shutil\.copy|\.mkdir\(|os\.makedirs|"
    r"\bfs\.(writeFile|writeFileSync|appendFile|appendFileSync|mkdir|mkdirSync|copyFile)\b|"
    r"\bSet-Content\b|\bOut-File\b|\bAdd-Content\b|\bNew-Item\b|\bCopy-Item\b|\bwrite\.csv\b",
    re.I)


def check_scripts(command: str, cwd: Path, settings: dict) -> str | None:
    """Read any script file the command names and apply the script rules to it."""
    blocked = _any_regex(settings["shell"]["blocked_in_scripts"])
    mode = settings["paths"]["script_check"]
    rules = [Protected(p) for p in settings["paths"]["protected"]]
    for m in _TOKEN.finditer(command):
        token = next(g for g in m.groups() if g is not None)
        if Path(token).suffix.lower() not in SCRIPT_EXTS:
            continue
        path = Path(token) if Path(token).is_absolute() else cwd / token
        try:
            if not path.is_file() or path.stat().st_size > 2_000_000:
                continue
            text = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        if blocked:
            hit = blocked.search(text)
            if hit:
                return (f"BLOCKED: {path.name} contains '{hit.group(0)[:60]}'. Scripts may "
                        "not connect to databases. Pull data with the run_query tool, "
                        "then have the script read the saved file.")
        if mode == "off" or not rules:
            continue
        flat = _norm(text.replace("\\\\", "/")) if IS_WINDOWS else text.replace("\\\\", "/").replace("\\", "/")
        for r in rules:
            rel = r.raw.replace("\\", "/")
            needle = r.literal if _is_abs(r.raw.replace("\\", "/")) else \
                re.split(r"[*?\[]", rel)[0].rstrip("/")
            needle = needle.lower() if IS_WINDOWS else needle
            if len(needle) < 3 or needle not in flat:
                continue
            risky = (mode == "any"
                     or (mode == "deletes" and _DELETE_API.search(text))
                     or (mode == "writes" and (_DELETE_API.search(text) or _WRITE_API.search(text))))
            if risky:
                what = {"any": "refers to", "deletes": "refers to, and deletes or moves files near,",
                        "writes": "refers to, and writes or deletes files near,"}[mode]
                return (f"BLOCKED: {path.name} {what} a protected path ({r.raw}). "
                        "Ask the user to run it themselves if it is intended.")
    return None


# ==========================================================================
# Virtual environment, child environment, import block
# ==========================================================================

def _is_venv(path: Path) -> bool:
    return path.is_dir() and (path / "pyvenv.cfg").is_file()


def find_venv() -> tuple[Path | None, str]:
    explicit = os.environ.get("SAFE_SHELL_VENV")
    if explicit:
        p = Path(explicit).expanduser().resolve()
        return (p, "SAFE_SHELL_VENV setting") if _is_venv(p) else \
            (None, f"SAFE_SHELL_VENV points at {p}, which is not a venv")
    if sys.prefix != sys.base_prefix and _is_venv(Path(sys.prefix)):
        return Path(sys.prefix).resolve(), "interpreter running this tool"
    active = os.environ.get("VIRTUAL_ENV")
    if active and _is_venv(Path(active)):
        return Path(active).resolve(), "VIRTUAL_ENV already active"
    for folder in [ROOT, *ROOT.parents]:
        for name in (".venv", "venv", "env"):
            if _is_venv(folder / name):
                return (folder / name).resolve(), f"found {name}/ in {folder}"
        if (folder / ".git").exists():
            break
    return None, "no venv found"


VENV, VENV_SOURCE = find_venv()
REQUIRE_VENV = os.environ.get("SAFE_SHELL_REQUIRE_VENV") == "1"
_WORK = Path(tempfile.mkdtemp(prefix="safe_shell_"))
_STUBS = _WORK / "blocked_imports"


def _write_import_stubs(modules: list[str]) -> None:
    """A folder of stand-in modules that fail on import, placed ahead of site-packages."""
    wanted = {m for m in modules if re.fullmatch(r"[A-Za-z_]\w*", m)}
    have = {p.name for p in _STUBS.iterdir()} if _STUBS.is_dir() else set()
    if wanted == have:
        return
    shutil.rmtree(_STUBS, ignore_errors=True)
    for name in wanted:
        (_STUBS / name).mkdir(parents=True)
        (_STUBS / name / "__init__.py").write_text(
            f'raise ImportError("{name} is blocked by safe-shell. Scripts may not '
            f'connect to databases; pull data with the run_query tool.")\n')
    _STUBS.mkdir(parents=True, exist_ok=True)


def build_env(settings: dict, extra: dict | None = None) -> dict:
    secret = _any_regex(settings["shell"]["stripped_env_names"])
    env = {k: v for k, v in os.environ.items() if not (secret and secret.search(k))}
    if VENV:
        env["VIRTUAL_ENV"] = str(VENV)
        env["PATH"] = str(VENV / ("Scripts" if IS_WINDOWS else "bin")) + os.pathsep + env.get("PATH", "")
        env.pop("PYTHONHOME", None)
    _write_import_stubs(settings["shell"]["blocked_imports"])
    env["PYTHONPATH"] = str(_STUBS) + (os.pathsep + env["PYTHONPATH"] if env.get("PYTHONPATH") else "")
    env.update(extra or {})
    return env


# ==========================================================================
# Shell selection and process handling
# ==========================================================================

_LOGIN = os.environ.get("SAFE_SHELL_LOGIN") == "1"


def _find_git_bash() -> str | None:
    """Plain 'bash' on a Windows PATH is often WSL, so look for Git Bash specifically."""
    cands = [os.environ.get("SAFE_SHELL_BASH_PATH"), os.environ.get("CLAUDE_CODE_GIT_BASH_PATH")]
    git = shutil.which("git")
    if git:
        cands.append(str(Path(git).resolve().parent.parent / "bin" / "bash.exe"))
    for base in (os.environ.get("ProgramFiles"), os.environ.get("ProgramFiles(x86)"),
                 os.environ.get("LocalAppData", "") + r"\Programs"):
        if base:
            cands.append(str(Path(base) / "Git" / "bin" / "bash.exe"))
    return next((c for c in cands if c and Path(c).is_file()), None)


def pick_shell() -> tuple[str, list[str]]:
    choice = (os.environ.get("SAFE_SHELL_SHELL") or "").lower()
    git_bash = _find_git_bash() if IS_WINDOWS else None
    if not choice:
        choice = ("bash" if git_bash else "powershell") if IS_WINDOWS else "bash"
    if choice == "bash":
        exe = git_bash if IS_WINDOWS else shutil.which("bash")
        if not exe:
            raise SystemExit("bash was not found. Install Git for Windows or set SAFE_SHELL_BASH_PATH.")
        return "bash", [exe, "-lc" if _LOGIN else "-c"]
    if choice in ("powershell", "pwsh"):
        if shutil.which(choice) is None:
            raise SystemExit(f"{choice} was not found on PATH")
        return choice, [choice, "-NonInteractive", *([] if _LOGIN else ["-NoProfile"]), "-Command"]
    if choice == "cmd":
        return "cmd", ["cmd", "/d", "/s", "/c"]
    raise SystemExit(f"SAFE_SHELL_SHELL={choice!r} is not bash, powershell, pwsh or cmd")


SHELL_NAME, SHELL_PREFIX = pick_shell()
DEFAULT_TIMEOUT, MAX_TIMEOUT, MAX_OUTPUT_CHARS = 120, 600, 30_000
_CWD_FILE = _WORK / "cwd.txt"
_cwd = ROOT
_cwd_lock = threading.Lock()
_jobs: dict[str, dict] = {}
_job_ids = itertools.count(1)
_GROUP = ({"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP} if IS_WINDOWS
          else {"start_new_session": True})


def _kill_tree(proc: subprocess.Popen) -> None:
    if proc.poll() is not None:
        return
    if IS_WINDOWS:
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(proc.pid)], capture_output=True)
        return
    try:
        os.killpg(proc.pid, signal.SIGTERM)
        proc.wait(timeout=3)
    except subprocess.TimeoutExpired:
        os.killpg(proc.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass


def _with_cwd_capture(command: str) -> str:
    if SHELL_NAME == "bash":
        pwd = "pwd -W 2>/dev/null || pwd" if IS_WINDOWS else "pwd -P"
        return f'{command}\n__rc=$?; ({pwd}) > "$SAFE_SHELL_CWD_FILE" 2>/dev/null; exit $__rc'
    if SHELL_NAME in ("powershell", "pwsh"):
        return (f"{command}\n$__ok=$?; $__rc=$LASTEXITCODE; (Get-Location).ProviderPath | "
                "Set-Content -LiteralPath $env:SAFE_SHELL_CWD_FILE -Encoding UTF8; "
                "if ($null -ne $__rc) { exit $__rc } elseif (-not $__ok) { exit 1 }")
    return command


def _current_cwd() -> Path:
    global _cwd
    with _cwd_lock:
        if not _cwd.is_dir():
            _cwd = ROOT
        return _cwd


def _update_cwd() -> None:
    global _cwd
    try:
        text = _CWD_FILE.read_text(encoding="utf-8-sig").strip()
        _CWD_FILE.unlink()
    except OSError:
        return
    if text and Path(text).is_dir():
        with _cwd_lock:
            _cwd = Path(text).resolve()


def _clip(text: str) -> str:
    return ("[...earlier output truncated...]\n" + text[-MAX_OUTPUT_CHARS:]
            if len(text) > MAX_OUTPUT_CHARS else text)


def check_command(command: str, cwd: Path) -> tuple[str | None, dict | None]:
    """Run every check. Returns (refusal message or None, settings)."""
    try:
        settings = load_settings()
    except SettingsError as e:
        return f"BLOCKED: the safe-shell settings file is invalid, so nothing can run. {e}", None
    blocked = _any_regex(settings["shell"]["blocked_commands"])
    hit = blocked.search(command) if blocked else None
    if hit:
        return (f"BLOCKED: the command contains '{hit.group(0)[:60]}'. Direct database "
                "access is not allowed from the shell. Use the run_query tool for data."), settings
    refusal = check_paths(command, cwd, settings) or check_scripts(command, cwd, settings)
    if refusal:
        return refusal, settings
    if VENV is None and REQUIRE_VENV:
        return (f"BLOCKED: no virtual environment available ({VENV_SOURCE}). Set "
                f"SAFE_SHELL_VENV in the connector config, or create .venv in {ROOT}."), settings
    return None, settings


def run_checked(command: str, timeout: int = DEFAULT_TIMEOUT,
                run_in_background: bool = False) -> str:
    cwd = _current_cwd()
    refusal, settings = check_command(command, cwd)
    if refusal:
        return refusal

    if run_in_background:
        job_id = f"job{next(_job_ids)}"
        log_path = _WORK / f"{job_id}.log"
        log = open(log_path, "w", encoding="utf-8", errors="replace")
        proc = subprocess.Popen(SHELL_PREFIX + [command], cwd=cwd, env=build_env(settings),
                                stdout=log, stderr=subprocess.STDOUT,
                                stdin=subprocess.DEVNULL, **_GROUP)
        _jobs[job_id] = {"proc": proc, "log": log, "path": log_path, "offset": 0,
                         "command": command}
        return (f"Started in the background as {job_id} (in {cwd}). Use "
                f"shell_output('{job_id}') to read its output and shell_kill('{job_id}') to stop it.")

    timeout = max(1, min(int(timeout), MAX_TIMEOUT))
    proc = subprocess.Popen(
        SHELL_PREFIX + [_with_cwd_capture(command)], cwd=cwd,
        env=build_env(settings, {"SAFE_SHELL_CWD_FILE": str(_CWD_FILE)}),
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
        text=True, encoding="utf-8", errors="replace", **_GROUP)
    try:
        output, _ = proc.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        _kill_tree(proc)
        output, _ = proc.communicate()
        return (f"{_clip(output or '')}\n[TIMED OUT after {timeout}s and was stopped. Maximum "
                f"timeout is {MAX_TIMEOUT}s. For servers and watchers, call again with "
                "run_in_background=true.]")
    _update_cwd()
    note = "" if VENV else "\n[note: no venv found - ran with the system Python]"
    moved = "" if _current_cwd() == cwd else f"\n[cwd is now {_current_cwd()}]"
    return f"{_clip(output or '')}\n[exit {proc.returncode}]{moved}{note}"


def job_output(job_id: str) -> str:
    job = _jobs.get(job_id)
    if not job:
        return f"No such job: {job_id}. Known jobs: {sorted(_jobs) or 'none'}"
    job["log"].flush()
    with open(job["path"], encoding="utf-8", errors="replace") as f:
        f.seek(job["offset"])
        new = f.read()
        job["offset"] = f.tell()
    code = job["proc"].poll()
    return f"{_clip(new) or '[no new output]'}\n[{job_id}: " \
           f"{'still running' if code is None else f'finished, exit {code}'}]"


def job_kill(job_id: str) -> str:
    job = _jobs.get(job_id)
    if not job:
        return f"No such job: {job_id}. Known jobs: {sorted(_jobs) or 'none'}"
    if job["proc"].poll() is not None:
        return f"{job_id} had already finished (exit {job['proc'].returncode})."
    _kill_tree(job["proc"])
    return f"{job_id} stopped."


@atexit.register
def _cleanup() -> None:
    for job in _jobs.values():
        _kill_tree(job["proc"])
        job["log"].close()
    shutil.rmtree(_WORK, ignore_errors=True)


# ==========================================================================
# run_query
# ==========================================================================

_WRITE_SQL = {"insert", "update", "delete", "merge", "drop", "alter", "create", "truncate",
              "grant", "revoke", "copy", "call", "exec", "execute", "set", "use", "replace",
              "optimize", "vacuum", "refresh", "msck", "load", "put", "remove", "attach"}
_READ_START = {"select", "with", "show", "describe", "desc", "explain"}


def _wild(patterns: list[str]) -> "re.Pattern | None":
    parts = ["".join(".*" if c == "*" else "." if c == "?" else re.escape(c) for c in p)
             for p in patterns]
    return re.compile("^(?:" + "|".join(parts) + ")$", re.IGNORECASE) if parts else None


def check_sql(sql: str, cfg: dict) -> str | None:
    """Return a refusal message, or None if the query may run."""
    bare = re.sub(r"--[^\n]*|/\*.*?\*/", " ", sql, flags=re.S)          # comments
    bare = re.sub(r"'(?:[^']|'')*'", "''", bare)                         # string values
    body = bare.strip().rstrip(";").strip()
    if not body:
        return "the query is empty"
    if ";" in body:
        return "only one statement is allowed per call"
    words = re.findall(r"[A-Za-z_][\w$]*", body)
    if words[0].lower() not in _READ_START:
        return f"only read queries are allowed (starts with '{words[0]}')"
    write = next((w for w in words if w.lower() in _WRITE_SQL), None)
    if write:
        return f"the query contains the write keyword '{write}'"
    if not cfg["allow_select_star"] and re.search(r"(?<![\w)])\*(?!\s*\))|\.\s*\*",
                                                    re.sub(r"\(\s*\*\s*\)", "()", body)):
        return "SELECT * is not allowed; name the columns you need"
    banned = _wild(cfg["blocked_identifiers"])
    idents = re.findall(r"`[^`]+`|\"[^\"]+\"|\[[^\]]+\]|[A-Za-z_][\w$]*", body)
    for ident in idents:
        name = ident.strip('`"[]')
        if banned and banned.match(name):
            return f"the query names a blocked field or table ('{name}')"
    allowed = _wild(cfg["allowed_tables"])
    if allowed:
        cte = {m.lower() for m in re.findall(r"\b([A-Za-z_]\w*)\s+as\s*\(", body, re.I)}
        for table in re.findall(r"\b(?:from|join)\s+([`\"\[\]\w.$]+)", body, re.I):
            clean = re.sub(r"[`\"\[\]]", "", table)
            if clean.lower() not in cte and not allowed.match(clean):
                return f"table '{clean}' is not on the allowed list"
    return None


def _execute(source: dict, sql: str, limit: int) -> tuple[list[str], list[tuple]]:
    """Run the query and return (column names, rows). Add other database types here."""
    kind = source.get("type")
    if kind == "sqlite":
        import sqlite3
        path = Path(source["path"])
        con = sqlite3.connect(f"file:{path if path.is_absolute() else ROOT / path}?mode=ro", uri=True)
        try:
            cur = con.execute(sql)
            return [d[0] for d in cur.description], cur.fetchmany(limit)
        finally:
            con.close()
    if kind == "databricks":
        from databricks import sql as dbsql          # needs databricks-sql-connector
        missing = [source[k] for k in ("host_env", "http_path_env", "token_env")
                   if not os.environ.get(source[k])]
        if missing:
            raise RuntimeError(f"environment variable(s) not set for this tool: {missing}")
        with dbsql.connect(server_hostname=os.environ[source["host_env"]],
                           http_path=os.environ[source["http_path_env"]],
                           access_token=os.environ[source["token_env"]]) as con:
            with con.cursor() as cur:
                cur.execute(sql)
                return [d[0] for d in cur.description], [tuple(r) for r in cur.fetchmany(limit)]
    raise RuntimeError(f"source type {kind!r} is not implemented; add it to _execute()")


def run_query_checked(source: str, sql: str) -> str:
    try:
        settings = load_settings()
    except SettingsError as e:
        return f"BLOCKED: the safe-shell settings file is invalid. {e}"
    cfg = settings["sql"]
    sources = cfg.get("sources", {})
    out_dir = Path(cfg["output_dir"])
    out_dir = out_dir if out_dir.is_absolute() else ROOT / out_dir
    out_dir.mkdir(parents=True, exist_ok=True)
    stamp = dt.datetime.now().strftime("%Y%m%d_%H%M%S_%f")[:-3]

    def log(status: str, detail: str = "", rows: int = 0) -> None:
        with open(out_dir / "query_log.jsonl", "a", encoding="utf-8") as f:
            f.write(json.dumps({"time": stamp, "source": source, "status": status,
                                "detail": detail, "rows": rows, "sql": sql}) + "\n")

    if source not in sources:
        return f"Unknown source '{source}'. Configured sources: {sorted(sources) or 'none'}"
    problem = check_sql(sql, cfg)
    if problem:
        log("blocked", problem)
        return f"BLOCKED: {problem}."
    try:
        columns, rows = _execute(sources[source], sql, int(cfg["max_rows"]) + 1)
    except Exception as e:                                   # report, never crash the tool
        log("error", f"{type(e).__name__}: {e}")
        return f"Query failed: {type(e).__name__}: {e}"

    truncated = len(rows) > cfg["max_rows"]
    rows = rows[:cfg["max_rows"]]
    banned = _wild(cfg["blocked_identifiers"])
    keep = [i for i, c in enumerate(columns) if not (banned and banned.match(str(c)))]
    dropped = [c for i, c in enumerate(columns) if i not in keep]
    redact = _any_regex(cfg["redact_values"])

    def clean(v):
        return redact.sub("[REDACTED]", v) if redact and isinstance(v, str) else v

    columns = [columns[i] for i in keep]
    rows = [[clean(r[i]) for i in keep] for r in rows]
    out_path = out_dir / f"{source}_{stamp}.csv"
    with open(out_path, "w", newline="", encoding="utf-8") as f:
        csv.writer(f).writerows([columns, *rows])
    log("ok", str(out_path), len(rows))

    preview = [" | ".join(map(str, columns))] + \
              [" | ".join("" if v is None else str(v) for v in r) for r in rows[:cfg["preview_rows"]]]
    notes = []
    if truncated:
        notes.append(f"result cut at {cfg['max_rows']} rows")
    if dropped:
        notes.append(f"blocked columns removed: {dropped}")
    try:
        shown = out_path.relative_to(ROOT)
    except ValueError:
        shown = out_path
    return (f"{len(rows)} rows saved to {shown}\n"
            + (f"[{'; '.join(notes)}]\n" if notes else "")
            + f"First {min(len(rows), cfg['preview_rows'])} rows:\n" + "\n".join(preview))


# ==========================================================================
# Command line helpers and server
# ==========================================================================

def print_claude_rules() -> None:
    """Deny rules for Claude Code's own Edit/Write tools, matching the protected list."""
    settings = load_settings()
    rules, skipped = [], []
    for raw in settings["paths"]["protected"]:
        p = raw.replace("\\", "/")
        if p.startswith("//"):
            skipped.append(raw)
        elif re.match(r"^[a-zA-Z]:", p):
            rules.append(f"Edit(//{p[0].lower()}{p[2:]})")
        elif p.startswith("/"):
            rules.append(f"Edit(/{p})")
        elif p.startswith("~"):
            rules.append(f"Edit({p})")
        else:
            rules.append(f"Edit(/{p})")
    print("Add these to permissions.deny in .claude/settings.json:\n")
    print(json.dumps(rules, indent=2))
    if skipped:
        print("\nNot converted (network share paths). Map the share to a drive letter "
              "and list that instead:", *skipped, sep="\n  ")


def describe() -> str:
    try:
        s = load_settings()
        policy = (f"{len(s['paths']['protected'])} protected path patterns, "
                  f"{len(s['shell']['blocked_commands'])} command patterns, "
                  f"{len(s['shell']['blocked_imports'])} blocked imports, "
                  f"sources: {sorted(s['sql'].get('sources', {})) or 'none'}")
    except SettingsError as e:
        policy = f"INVALID - all commands refused. {e}"
    jobs = [f"{j}: {'running' if d['proc'].poll() is None else 'finished'} - {d['command'][:60]}"
            for j, d in _jobs.items()]
    return (f"project root : {ROOT}\ncurrent dir  : {_current_cwd()}\n"
            f"shell        : {SHELL_NAME} ({SHELL_PREFIX[0]})\n"
            f"venv         : {VENV or 'none'} ({VENV_SOURCE})\n"
            f"settings     : {SETTINGS_PATH}"
            f"{'' if SETTINGS_PATH.is_file() else ' (not found - using built-in defaults)'}\n"
            f"policy       : {policy}\njobs         : {'; '.join(jobs) or 'none'}")


def serve() -> None:
    import anyio
    try:
        from mcp.server.mcpserver import MCPServer           # mcp 2.x
    except ImportError:
        from mcp.server.fastmcp import FastMCP as MCPServer  # mcp 1.x
    mcp = MCPServer("safe-shell")

    @mcp.tool(description=(
        f"Run a {SHELL_NAME} command. Use this for all shell work. Write commands in "
        f"{SHELL_NAME} syntax. The working directory starts at {ROOT} and carries over "
        "between calls; variables set in one call do not. There is no interactive input. "
        f"timeout is in seconds (default {DEFAULT_TIMEOUT}, max {MAX_TIMEOUT}). For dev "
        "servers and other long-running commands set run_in_background=true, then use "
        "shell_output and shell_kill. Database access and changes to protected folders "
        "are refused; use run_query for data."))
    async def shell(command: str, timeout: int = DEFAULT_TIMEOUT,
                    run_in_background: bool = False) -> str:
        return await anyio.to_thread.run_sync(run_checked, command, timeout, run_in_background)

    @mcp.tool(description="Read new output from a background command and see whether "
                          "it is still running.")
    def shell_output(job_id: str) -> str:
        return job_output(job_id)

    @mcp.tool(description="Stop a background command and everything it started.")
    def shell_kill(job_id: str) -> str:
        return job_kill(job_id)

    @mcp.tool(description=(
        "Run one read-only SQL query against a configured source. This is the only "
        "approved way to pull data. The result is checked, saved as a CSV file in the "
        "project, and a short preview is returned; scripts should read the saved file. "
        "Name the columns you need (no SELECT *). Use env_info to see the sources."))
    async def run_query(source: str, sql: str) -> str:
        return await anyio.to_thread.run_sync(run_query_checked, source, sql)

    @mcp.tool(description="Show the project folder, shell, virtual environment, settings "
                          "file, data sources and background jobs this tool is using.")
    def env_info() -> str:
        return describe()

    mcp.run()


if __name__ == "__main__":
    args = sys.argv[1:]
    if args[:1] == ["--init-settings"]:
        if SETTINGS_PATH.exists():
            raise SystemExit(f"{SETTINGS_PATH} already exists; not overwriting.")
        SETTINGS_PATH.write_text(DEFAULT_TOML.lstrip(), encoding="utf-8")
        print(f"Wrote {SETTINGS_PATH}")
    elif args[:1] == ["--check"] and len(args) == 2:
        refusal, _ = check_command(args[1], ROOT)
        print(refusal or "ALLOWED")
    elif args[:1] == ["--print-claude-rules"]:
        print_claude_rules()
    elif args:
        raise SystemExit(__doc__)
    else:
        serve()
````

## 14. Full settings file: `safe_shell.toml`

Save as `tools/safe_shell.toml`. Also produced by `python tools/safe_shell.py --init-settings`.

````toml
# safe_shell settings. Edit and save; changes apply on the next command.
# Use single quotes around Windows paths and patterns so backslashes need
# no escaping:  'S:\Shared\Finance\**'

[paths]
# Folders and files the agent may READ but not edit, move or delete.
# Wildcards:  *  = anything within one folder level
#             ** = anything, across folder levels
#             ?  = one character
# A folder pattern covers everything inside it. Relative patterns are
# relative to the project folder.
protected = [
    # 'S:\**',                       # a whole mapped shared drive
    # '\\fileserver\actuarial\**',   # a network share
    # 'reports/final/**',            # a folder inside the project
    # '**/*.xlsx',                   # every Excel file under the project
]

# How scripts that mention a protected path are treated before they run:
#   "off"     - not checked
#   "deletes" - refused if the script also deletes, moves or renames files
#   "writes"  - refused if the script also writes, deletes or moves files
#   "any"     - refused if the script mentions a protected path at all
script_check = "deletes"

[shell]
# A command is refused if its text matches any of these (regular
# expressions, case-insensitive).
blocked_commands = [
    '\bdatabricks\b(?!\s+bundle\b)',          # Databricks CLI except "bundle"
    '\bsnowsql\b|\bsqlcmd\b|\bbcp\b|\bpsql\b|\bmysql\b|\bisql\b',
    '\bpyodbc\b|\bpsycopg\d?\b|\bsqlalchemy\b|\bpymssql\b|\boracledb\b',
    '\bsnowflake\b|@databricks/sql|\bmssql\b|\bmysql2\b',
    '\bselect\b[\s\S]{0,2000}?\bfrom\b',      # SQL typed into the command
    '\b(insert\s+into|delete\s+from|merge\s+into|show\s+tables|describe\s+table)\b',
    '\bspark\.sql\b|\bspark\.table\b',
    '\bpython[\d.]*(\.exe)?\s+(-\w+\s+)*-\w*[EIS]',   # flags that skip the import block
    # 'your-workspace\.cloud\.databricks\.com',
]

# A script file is refused if its contents match any of these.
blocked_in_scripts = [
    '\b(import|from)\s+databricks\b|databricks\.(sql|sdk|connect)|databricks-sql',
    '\bpyodbc\b|\bpsycopg\d?\b|\bsqlalchemy\b|\bpymssql\b|\boracledb\b',
    '\b(import|from)\s+snowflake\b|snowflake\.connector|snowflake-sdk',
    '@databricks/sql|require\([\x27"](mssql|mysql2|pg)[\x27"]\)|from\s+[\x27"](mssql|mysql2|pg)[\x27"]',
    '\bspark\.sql\b|\bspark\.table\b',
    '/api/2\.0/sql/statements|\bjdbc:|cloud\.databricks\.com|azuredatabricks\.net',
]

# Python modules that cannot be imported by anything the shell launches.
# (They raise ImportError, so libraries that treat them as optional still work.)
blocked_imports = [
    "databricks", "pyodbc", "psycopg", "psycopg2", "sqlalchemy", "pymssql",
    "oracledb", "cx_Oracle", "snowflake", "pymysql", "MySQLdb", "teradatasql",
    "redshift_connector", "ibm_db", "jaydebeapi", "turbodbc",
]

# Environment variables whose NAME matches any of these are hidden from
# the commands the shell runs.
stripped_env_names = [
    'DATABRICKS', 'SNOWFLAKE', 'CONNECTION_?STRING', '^PG', '^ODBC',
    '^MSSQL', '^MYSQL', '^ORACLE',
    # Stricter (breaks gh, aws, npm sign-in through the environment):
    # 'TOKEN', 'SECRET', 'PASSWORD', 'PASSWD', 'API_?KEY',
]

[sql]
# Settings for the run_query tool.
max_rows = 5000            # rows saved per query
preview_rows = 20          # rows shown back to the agent
output_dir = "data/query_results"
allow_select_star = false

# A query is refused if it names any of these (wildcards, case-insensitive).
# Matching result columns are also dropped. Replace with your own list.
blocked_identifiers = [
    "*ssn*", "*social_sec*", "*first_name*", "*last_name*", "*full_name*",
    "member_name", "patient_name", "*dob*", "*birth*", "*address*", "*street*",
    "*zip*", "*phone*", "*email*", "*mrn*",
]

# If this list is not empty, every table a query reads must match one entry.
allowed_tables = [
    # "analytics.deidentified.*",
]

# Values matching these are replaced with [REDACTED] in results.
redact_values = [
    '\b\d{3}-\d{2}-\d{4}\b',       # looks like a Social Security number
]

# Where run_query may connect. Credentials are read from environment
# variables of this tool's own process, never from a file in the project.
#
# [sql.sources.claims]
# type = "databricks"
# host_env = "DATABRICKS_HOST"
# http_path_env = "DATABRICKS_HTTP_PATH"
# token_env = "DATABRICKS_TOKEN"
#
# [sql.sources.local]
# type = "sqlite"
# path = "data/local.db"
````

## 15. Sources

- Claude Code subagents: https://code.claude.com/docs/en/sub-agents
- Claude Code permissions: https://code.claude.com/docs/en/permissions
- Claude Code Bash sandboxing: https://code.claude.com/docs/en/sandboxing
- Claude Code hooks: https://code.claude.com/docs/en/hooks
- Agent SDK permissions: https://code.claude.com/docs/en/agent-sdk/permissions
- Agent SDK approvals and user input: https://code.claude.com/docs/en/agent-sdk/user-input
- Cursor run modes (redirects to docs.grok.com): https://cursor.com/docs/agent/security/run-modes
- Cursor hooks (redirects to docs.grok.com): https://cursor.com/docs/hooks
- Cursor permissions.json reference: https://cursor.com/docs/reference/permissions
- Cursor connectors: https://cursor.com/docs/context/mcp
- Cursor forum, no setting to disable terminal access (May 2026): https://forum.cursor.com/t/disable-all-terminal-console-command-access-for-agents/159569
- Cursor forum, Allowlist with Sandbox auto-runs with empty list: https://forum.cursor.com/t/unauthorized-cli-calls-from-agent/169478
