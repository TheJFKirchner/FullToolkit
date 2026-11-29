# Add a reader input (a control)

What this does
1. Copies one control from the design library (a dropdown, multi-select, switch, toggle, search box, date range) into
   the report as `controls/<name>.html`, under the masthead or inside a section.
2. The control changes what is shown, never the data: a report is drawn once. Blocks you mark appear only while
   the control has a matching value.

Step 1: pick the control
  The library's `support/index/controls.md` lists them (CL-05 dropdown, CL-06 multi-select, CL-08 toggle ...).

Step 2: add it (in the report folder)
  python run.py add-control region --use CL-05                    under the masthead (the default)
  python run.py add-control region --use CL-05 --in s2_trend      inside that section
  -> prints the kind of value it sends, the values in the copy, a ready `data-when` example and any notes.

  | Part | Where it comes from |
  | --- | --- |
  | `region` | a short name you choose; marks use it |
  | `CL-05` | the id from `support/index/controls.md` |
  | `s2_trend` | a section's file name without `.py` (`python run.py list`) |

Step 3: set its options
  Edit `controls/region.html`: the options in it are the values it sends.

Step 4: mark what it drives
  A whole section: in its file,  WHEN = "region=north|south"
  Any block in a section's HTML:  data-when="region=north"   (several conditions: separate with `;`)
  Table rows from the data:  data-slot="label@data-when-region"  on the row, so each row carries its own value
  Ranges and dates: give the block a `data-value` (a number, or YYYY-MM or YYYY-MM-DD)
  Search: blocks match on their text, or on `data-search`

  | Control | Sends | A block shows when |
  | --- | --- | --- |
  | Dropdown, period switch, buttons | one value | its value is listed |
  | Multi-select, chips | a list | any chosen value is listed, or nothing is chosen |
  | Toggle | on or off | it matches (`name=true`, `name=false`) |
  | Search box | text | its text contains the typed words |
  | Range | low and high | its `data-value` lies between them |
  | Date range | from and to | its `data-value` lies between them |

  A hidden section also leaves the side menu or tabs. The starting state is applied when the page opens.

Step 5: build and look
  python run.py report

If a part is missing
  CL-02 and CL-03 work once per page: a second copy is refused.
  Buttons that do something (download), and chips (a removed chip cannot come back): the command says so; wire them yourself.
  Anything else: listen in your own script: `document.addEventListener('item:change', function (e) { /* e.detail.id, e.detail.value */ })`.
  A report made before mastheads: `--under-masthead` stops and suggests `--in <section>`, which works.
