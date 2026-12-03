# Design library: mastheads

Each is a folder `items/mastheads/<id>-<name>/` in the library folder; list its files with `node support/item.js files <id>`.

id | type | name | purpose | library

- MH-01 | masthead | console-band | A console masthead with a lead figure: the band carries the title, description, meta row, logo, actions and filter chips, with the lead card and its trend beneath, for a dashboard whose top should already answer the main question. | library: ECharts | data: value (text, figure)
- MH-02 | masthead | executive-band | A full-width band masthead with a strong title, a short description, a quiet meta row and the logo on the right, for the top of a report or dashboard read by executives. | library: HTML/CSS | data: value (text, figure)
- MH-03 | masthead | report-cover | An editorial cover masthead on white: logo and period above a large title, the description as a standfirst, then a ruled meta row, for written reports and readouts that open like a document. | library: HTML/CSS | data: value (text, figure)
- MH-04 | masthead | compact-bar | A one-line masthead bar with the logo, title and a short description on the left and the data period, date and author on the right, for dashboards where vertical space matters. | library: HTML/CSS | data: value (text, figure)
- MH-05 | masthead | document-strip | Use for the top of a dense working report: one slim row on the page's own background, title and a short description on the left, who prepared it, the date and the data period as a quiet labelled list on the right, a hairline below. | library: HTML/CSS | data: value (text, figure)
- MH-06 | masthead | executive-cover | Use for the top of a report or dashboard read by executives: a tall tinted cover with the data period as an eyebrow, a large title over a short accent rule, the description as a standfirst, the logo top right and a footer row for who prepared it and the date. | library: HTML/CSS | data: value (text, figure)
