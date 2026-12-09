// CT-41 state-map, copied from the design library. Edit freely.
// Use for showing a value on the real map of the US states, such as PMPM trend by state, when geography and neighbours matter: states shaded in four steps with a legend, small eastern states and DC in a callout column, hover giving name, value and region, optional region and state highlights.
// data: name (text, one); value (number, one); label (text, optional); group (text, optional); small (number, optional); breaks (figure, optional); chosen-name (figure, optional); chosen-group (figure, optional)
// recipe: name: a state code (NY) or full name; label: the value as shown (+5.5%), else the value is printed; group: the region (hover, chosen-group); small: 1 under the volume floor (outlined, unshaded); breaks: three cuts between the shades, such as 3 6 9
// maps: us-states
// from: design-library
const file         = "sample";
const name         = "area";
const value        = "measure";
const label        = "shown";        // the value as shown (+5.5%); null: the value is printed
const group        = "cluster";      // the region, for hover and chosen_group; null: none
const small        = "low_volume";   // 1 under the volume floor (outlined, unshaded); null: none
const breaks       = "cuts";         // a figure: three cuts between the shades, such as 3 6 9; null: even steps
const chosen_name  = "pick";         // a figure: one area to outline and label; null: none
const chosen_group = "pick_group";   // a figure: one group kept at full colour, the rest dimmed; null: none

/* A row names its region by code or full name. Four steps of the blue by opacity, cut at the breaks; small ones are
   outlined and unshaded; the runtime draws the map, its callout column and the legend. */

export const sample = [
 {"area": "ME", "measure": 4, "shown": "+4.0%", "cluster": "Group A", "low_volume": null, "cuts": "5 7 9", "pick": null, "pick_group": null},
 {"area": "WI", "measure": 5, "shown": "+5.0%", "cluster": "Group B", "low_volume": null},
 {"area": "NH", "measure": 4.5, "shown": "+4.5%", "cluster": "Group A", "low_volume": null},
 {"area": "WA", "measure": 6.5, "shown": "+6.5%", "cluster": "Group D", "low_volume": null},
 {"area": "ID", "measure": 7.5, "shown": "+7.5%", "cluster": "Group D", "low_volume": null},
 {"area": "MN", "measure": 5, "shown": "+5.0%", "cluster": "Group B", "low_volume": null},
 {"area": "IL", "measure": 6, "shown": "+6.0%", "cluster": "Group B", "low_volume": null},
 {"area": "MI", "measure": 5.5, "shown": "+5.5%", "cluster": "Group B", "low_volume": null},
 {"area": "NY", "measure": 7, "shown": "+7.0%", "cluster": "Group A", "low_volume": null},
 {"area": "MA", "measure": 6.5, "shown": "+6.5%", "cluster": "Group A", "low_volume": null},
 {"area": "OR", "measure": 6, "shown": "+6.0%", "cluster": "Group D", "low_volume": null},
 {"area": "NV", "measure": 10, "shown": "+10.0%", "cluster": "Group D", "low_volume": null},
 {"area": "IA", "measure": 4.5, "shown": "+4.5%", "cluster": "Group B", "low_volume": null},
 {"area": "IN", "measure": 6.5, "shown": "+6.5%", "cluster": "Group B", "low_volume": null},
 {"area": "OH", "measure": 6, "shown": "+6.0%", "cluster": "Group B", "low_volume": null},
 {"area": "PA", "measure": 6.5, "shown": "+6.5%", "cluster": "Group A", "low_volume": null},
 {"area": "NJ", "measure": 7.5, "shown": "+7.5%", "cluster": "Group A", "low_volume": null},
 {"area": "CT", "measure": 7, "shown": "+7.0%", "cluster": "Group A", "low_volume": null},
 {"area": "RI", "measure": 5.5, "shown": "+5.5%", "cluster": "Group A", "low_volume": null},
 {"area": "CA", "measure": 8, "shown": "+8.0%", "cluster": "Group D", "low_volume": null},
 {"area": "UT", "measure": 9, "shown": "+9.0%", "cluster": "Group D", "low_volume": null},
 {"area": "CO", "measure": 8.5, "shown": "+8.5%", "cluster": "Group D", "low_volume": null},
 {"area": "NE", "measure": 5, "shown": "+5.0%", "cluster": "Group B", "low_volume": null},
 {"area": "MO", "measure": 6, "shown": "+6.0%", "cluster": "Group B", "low_volume": null},
 {"area": "KY", "measure": 7, "shown": "+7.0%", "cluster": "Group C", "low_volume": null},
 {"area": "WV", "measure": 6.5, "shown": "+6.5%", "cluster": "Group C", "low_volume": null},
 {"area": "VA", "measure": 7, "shown": "+7.0%", "cluster": "Group C", "low_volume": null},
 {"area": "MD", "measure": 7.5, "shown": "+7.5%", "cluster": "Group C", "low_volume": null},
 {"area": "AZ", "measure": 9.5, "shown": "+9.5%", "cluster": "Group D", "low_volume": null},
 {"area": "NM", "measure": 7, "shown": "+7.0%", "cluster": "Group D", "low_volume": null},
 {"area": "KS", "measure": 5.5, "shown": "+5.5%", "cluster": "Group B", "low_volume": null},
 {"area": "AR", "measure": 6.5, "shown": "+6.5%", "cluster": "Group C", "low_volume": null},
 {"area": "TN", "measure": 7.5, "shown": "+7.5%", "cluster": "Group C", "low_volume": null},
 {"area": "NC", "measure": 8, "shown": "+8.0%", "cluster": "Group C", "low_volume": null},
 {"area": "SC", "measure": 8.5, "shown": "+8.5%", "cluster": "Group C", "low_volume": null},
 {"area": "OK", "measure": 6, "shown": "+6.0%", "cluster": "Group C", "low_volume": null},
 {"area": "LA", "measure": 7, "shown": "+7.0%", "cluster": "Group C", "low_volume": null},
 {"area": "MS", "measure": 6.5, "shown": "+6.5%", "cluster": "Group C", "low_volume": null},
 {"area": "AL", "measure": 7, "shown": "+7.0%", "cluster": "Group C", "low_volume": null},
 {"area": "GA", "measure": 8.5, "shown": "+8.5%", "cluster": "Group C", "low_volume": null},
 {"area": "HI", "measure": 4.5, "shown": "+4.5%", "cluster": "Group D", "low_volume": null},
 {"area": "TX", "measure": 9, "shown": "+9.0%", "cluster": "Group C", "low_volume": null},
 {"area": "FL", "measure": 9.5, "shown": "+9.5%", "cluster": "Group C", "low_volume": null},
 {"area": "AK", "measure": 5.5, "shown": "+5.5%", "cluster": "Group D", "low_volume": 1},
 {"area": "VT", "measure": 3, "shown": "+3.0%", "cluster": "Group A", "low_volume": 1},
 {"area": "MT", "measure": 6, "shown": "+6.0%", "cluster": "Group D", "low_volume": 1},
 {"area": "ND", "measure": 4.5, "shown": "+4.5%", "cluster": "Group B", "low_volume": 1},
 {"area": "WY", "measure": 5, "shown": "+5.0%", "cluster": "Group D", "low_volume": 1},
 {"area": "SD", "measure": 4, "shown": "+4.0%", "cluster": "Group B", "low_volume": 1},
 {"area": "DE", "measure": 6, "shown": "+6.0%", "cluster": "Group C", "low_volume": 1},
 {"area": "DC", "measure": 6, "shown": "+6.0%", "cluster": "Group C", "low_volume": 1},
];

export const basisLine = "What is measured by state, the period and the basis; low-volume states outlined and unshaded. Sample values.";

export default (rows, h) => ({
  visualMap: {
    type: "piecewise", breaks: [{ at: h.first(rows, breaks) || "" }], selectedMode: false,
    right: 0, bottom: 0, itemWidth: 16, itemHeight: 12, itemGap: 6, textStyle: { color: "var(--muted)", fontSize: 12 },
    pieces: [0.2, 0.42, 0.68, 1].map(a => ({ color: "var(--blue)", colorAlpha: a })),
  },
  series: [{
    type: "map", map: "us-states", name: h.title(value),
    left: 0, right: 112, top: 4, bottom: 4,
    itemStyle: { areaColor: "var(--track)", borderColor: "var(--paper)", borderWidth: 0.8 },
    label: { show: false },
    chosen: [{ name: h.first(rows, chosen_name) }, { group: h.first(rows, chosen_group) }],
    data: rows.map(r => ({ name: r[name], value: r[value], label: r[label], group: r[group], small: r[small] })),
  }],
});
