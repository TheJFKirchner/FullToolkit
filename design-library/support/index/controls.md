# Design library: controls

Each is `items/controls/<id>-<name>.js`, from the library folder.

id | type | name | purpose | library | React form, if any

- CL-01 | control | filter-chips | Use for showing and clearing the filters in force: removable chips naming the filters a page reflects, each with its own remove button, on white or on the band. | library: HTML/CSS | React form
- CL-02 | control | period-switch | Use for choosing between a few views, here the time smoothing: a segmented switch where the section listed for the chosen view shows and the others hide. | library: HTML/CSS | React form
- CL-03 | control | range-gate | Use for narrowing a list or table by a measure: two sliders picking a low and a high bound that hide table rows outside the range, with a count of how many are shown. | library: HTML/CSS | React form
- CL-04 | control | buttons | Use for page actions: primary and secondary buttons on white, solid and outline on the band, and a small CSV button that downloads its rows. | library: HTML/CSS | React form
- CL-05 | control | dropdown | Use for picking one value of a filter such as a region or measure: a single-choice dropdown with a label, a checked list that opens below and arrow-key, type-ahead and Esc handling, on white or on the band. | library: HTML/CSS | React form
- CL-06 | control | multi-select | Use for filters that take several values at once: a dropdown of checkable options that sums up what is chosen on its button and has a Clear all, with arrow-key and Esc handling, on white or on the band. | library: HTML/CSS | React form
- CL-07 | control | date-range | Use for choosing the period a page shows: a from and to date pair with quick ranges counted back from the data's latest date, flagging a start after the end, on white or on the band. | library: HTML/CSS | React form
- CL-08 | control | toggle | Use for showing or hiding one thing on a page such as last year's line or estimates: an on and off switch with its label and state written beside it, on white or on the band. | library: HTML/CSS | React form
- CL-09 | control | search-box | Use for narrowing a long list or table by name: a search box with a magnifier and a clear button that sends what is typed after a short pause, with Esc to clear, on white or on the band. | library: HTML/CSS | React form
- CL-10 | control | show-hide | Use for a button that hides or reveals a table or other information, reading Show or Hide before its label, on white or on the band. | library: HTML/CSS | React form
