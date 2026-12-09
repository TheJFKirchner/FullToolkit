# Sharing through GitHub (`github.html`)

Title: **Sharing through GitHub**

Opening paragraph:

Everything in Cosmo is plain files in folders: the skills, the brain, every project. That makes GitHub the natural place to keep and share them. GitHub is a service that stores a folder and its full history online, and lets several people work on the same files without overwriting each other. I use it for three things: keeping my own brain safe, sharing what we know as a team, and handing a project to someone else. You do not need to know GitHub to use any of this. A skill does the pushing and pulling for you.

## Your brain and the team's

A folder that GitHub keeps track of is called a repo. Your personal brain is one repo, and it is yours. A team brain is a second, shared repo that everyone on the team can read.

You work in your own. When a page is ready, you promote it to the team's. You can also drop documents in, have the lasting facts pulled out of them, and put those in front of the team the same way.

What that gives a team:

- **One place for shared knowledge.** Not scattered across chats, inboxes and people's heads.
- **The same answers.** Everyone's assistant reads the same pages, so two people asking the same question get the same definition.
- **You learn from each other's sessions.** What a colleague's session worked out on Tuesday is on the page yours reads on Thursday.
- **A single source of truth,** with its history: who changed what, and when.

A simple diagram (plain boxes and arrows, no animation): "Your brain (your repo)" → promote a page → "The team's brain (shared repo)" → read by → "Every teammate's assistant". A second arrow into your brain from "Your sessions" (file it) and from "Documents you drop in" (ingest).

## Sharing a project

One of the most annoying things about AI work is handing it to someone else. The files are on your machine, the context is in a chat nobody else can see, and the other person's assistant has no idea where to start.

A Cosmo project is just a folder, so it can live in the team's repo or in a repo of its own. Push it, and your progress is shared straight away.

And because every Cosmo project is laid out the same way, a teammate using the same setup does not have to work it out. Their assistant knows how to pick the project up: the map says where things are, the plan says what was asked and what was chosen and why, the project log says what was learned about the data, the index lists every file, and the rerun steps say how to run it again. It reads your project the way yours does.

REAL: the folder listing of the toolkit's `sample-project/` (top-level folders and files, as a plain tree), with a short note beside each of the five files just named (`CLAUDE.md` map, `plan.md`, `project-log.md` if present, `index.md`, `rerun-steps.md`) saying what a teammate's assistant gets from it. Caption: "What a shared project looks like to the next person's assistant."

## MetaSync: the syncing is done for you

This one is not in this repo. At work I use a skill called MetaSync to keep everything in step, and it is the reason nobody on the team has to learn GitHub's commands.

- **It checks every repo in your folders and tells you what changed.** A teammate updated the team brain. I added or changed a Cosmo skill. You hear about it when you run the skill, not weeks later.
- **It does the pulling and pushing.** For every repo in your folders, as it runs.
- **It opens pull requests for shared team repos.** A pull request is a proposed change that someone looks at before it goes in, so shared pages are never just overwritten.

You run one skill. It brings in what others changed and sends out what you changed.

Note (a quiet, plain note): MetaSync is one of a few skills I use at work that are not part of this copy of Cosmo.

## Why it is worth it when you work with an assistant

- **Everything can be undone.** An assistant works by changing files, and GitHub keeps every version of every file.
- **Your work follows you.** What you did on one computer, or in a cloud session, is there on the next.
- **You see a change before you share it.** A pull request shows exactly what was added and removed.

## Key pieces

| Piece | What it is |
| --- | --- |
| Your personal brain | A repo of your own; its folders and pages are set up by `cosmo-setup` |
| The team brain | An optional shared repo that everyone's assistant reads |
| `brain-promote` | The skill that moves a page from yours to the team's |
| `brain-ingest` | The skill that pulls lasting facts out of documents you drop in |
| A project | A folder with a map, a plan, a project log, an index and rerun steps; it can be a repo of its own |
| MetaSync | The syncing skill I use at work; not in this repo |

Bottom links: Previous page: The brain. Home.

Builder notes: this is the seventh page, after The brain. Plain and short like the others; one simple static diagram and one real folder tree are the only visuals. Do not mention any other syncing skill by name, and do not say who is or is not familiar with GitHub.
