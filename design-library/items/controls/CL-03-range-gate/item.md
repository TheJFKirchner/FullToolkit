id: CL-03
type: control
name: range-gate
purpose: Use for narrowing a list or table by a measure: two sliders picking a low and a high bound that hide table rows outside the range, with a count of how many are shown.
from: james-themes
places: name; label
kind: range
settings: min, max, step (the slider bounds and step, 0, 100, 1 when absent); rows (sections whose table rows are matched by each row's data-value)
once: true
