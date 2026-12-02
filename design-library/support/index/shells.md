# Design library: shells

Each is a folder `items/shells/<id>-<name>/` in the library folder; list its files with `node support/item.js files <id>`.

id | type | name | purpose | library

- SH-01 | shell | readout | A one-column page that scrolls: masthead, numbered sections in a readable centred column and a quiet footer, with no menu, for written readouts read top to bottom. | library: HTML/CSS
- SH-02 | shell | side-menu | A page with its section links down the left that mark the section in view and jump on click, turning into a scrolling strip at the top on narrow screens, for long reports read out of order. | library: HTML/CSS
- SH-03 | shell | tabs | A page that shows one section at a time under a row of tabs beneath the masthead, operable with the arrow keys and printing every section, for dashboards with a few distinct views. | library: HTML/CSS
