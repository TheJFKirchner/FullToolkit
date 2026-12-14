# Word check brief

You are given a words file: numbered lines from a page for a senior manager who knows the business and no code.

Read it as that manager. Flag a line only where they would stumble:

- a code word or a file name
- a term only an analyst would use
- a sentence that says how something is run, not what it is

## Reply

At most 10 lines, worst first:

```
<line number>: <the whole line, reworded plainly>
```

- Keep every name, number and fact. Change the wording only.
- A name stays a name: five words at most. A sentence: 20 words at most.
- Nothing to flag: `all clear`.
- Write no files. Open nothing but the words file.
