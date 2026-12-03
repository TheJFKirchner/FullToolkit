# Design library: controls

Each is a folder `items/controls/<id>-<name>/` in the library folder; list its files with `node support/item.js files <id>`.

id | type | name | purpose | library

- CL-01 | control | filter-chips | Removable chips naming the filters a page reflects, each with its own remove button, on white or on the band, for showing and clearing the filters in force. | library: HTML/CSS
- CL-02 | control | period-switch | A segmented switch choosing between a few views, here the time smoothing: the section listed for the chosen view shows and the others hide. | library: HTML/CSS
- CL-03 | control | range-gate | Two sliders picking a low and a high bound that hide table rows outside the range, with a count of how many are shown, for narrowing a list or table by a measure. | library: HTML/CSS
- CL-04 | control | buttons | The button set: primary and secondary on white, solid and outline on the band, and a small CSV button that downloads its rows, for page actions. | library: HTML/CSS
- CL-05 | control | dropdown | A single-choice dropdown with a label, a checked list that opens below and arrow-key, type-ahead and Esc handling, on white or on the band, for picking one value of a filter such as a region or measure. | library: HTML/CSS
- CL-06 | control | multi-select | A dropdown of checkable options that sums up what is chosen on its button and has a Clear all, with arrow-key and Esc handling, on white or on the band, for filters that take several values at once. | library: HTML/CSS
- CL-07 | control | date-range | A from and to date pair with quick ranges counted back from the data's latest date, flagging a start after the end, on white or on the band, for choosing the period a page shows. | library: HTML/CSS
- CL-08 | control | toggle | An on and off switch with its label and state written beside it, on white or on the band, for showing or hiding one thing on a page such as last year's line or estimates. | library: HTML/CSS
- CL-09 | control | search-box | A search box with a magnifier and a clear button that sends what is typed after a short pause, with Esc to clear, on white or on the band, for narrowing a long list or table by name. | library: HTML/CSS
- CL-10 | control | show-hide | Use for a button that hides or reveals a table or other information, reading Show or Hide before its label, on white or on the band. | library: HTML/CSS
