# Reader brief

Your prompt gives three things:

- `Project:` the project's folder.
- `Read:` the one thing in it for you to read. A code file, or a folder.
- where to write your answer.

Your answer feeds a picture for a senior manager who does not know code.

## `Read:` is a code file

Read that one file. Say what it takes in and what it makes.

- Everything the file takes in: a data file, or a database table.
- Everything it makes: a data file, a spreadsheet, a page, a picture.
- Only what this file does. Another code file it runs or borrows from: a `calls:` line. Do not open it.

## `Read:` is a folder

The folder is one finished thing people see: a dashboard, a report, a deck, a site. Say what it is and what it takes in from outside itself.

- Look only inside that folder. Search it (Grep) for the data it reads. Open only the few files that name data or say what the thing is: its settings, its main page, the code that loads data.
- Everything it takes in from outside that folder: one `takes:` line each. Another finished thing it borrows from counts. Files inside the folder are part of it: leave them out.
- One `makes:` line, for the folder itself: its path, its name, what it is. Never the project.

## Both

- Not data: settings, logs, temporary files. Leave them out.
- Check each path with Glob. Not there yet because the code makes it: keep it, as the code writes it.
- A name built from parts (a month in the file name): write the pattern, `data/paid_*.csv`.
- Open no data file.

## Write

The answer file, in exactly this form. One thing per line. A line with nothing to say is left out.

```
file: <the Read: path>
takes: <path, or database <name>.<table>> | <name> | <what it is>
makes: <path> | <name> | <what it is>
calls: <path>
unsure: <a thing it takes or makes that you could not pin down>
```

- Every path starts at the project folder: `reports/claims-review/`, not the full path and not `.`. Forward slashes.
- Name: five words at most, as a manager would say it ("Claims paid, by month"). Never a file name. Two things never get the same name.
- What it is: one sentence, 20 words at most. What the thing holds. For a thing made: what it is built from. Never how the code works.
- Read `banned-words.txt`, beside this page, first. Use no word in it.
- `unsure:` only when you cannot tell which thing is taken or made, or where. Never for a detail of what a file holds. Do not guess.
- Write the answer file before you reply. Nothing to report: write it with the `file:` line alone.

## Reply

One line: `done`, or `stuck: <why>`. Nothing else.
