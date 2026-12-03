# Design library: motions

Each is a folder `items/motion/<id>-<name>/` in the library folder; list its files with `node support/item.js files <id>`.

id | type | name | purpose | library

- MO-01 | motion | draw-in | Use for a line or area chart that should draw itself from left to right once, as it comes into view; the finished chart is exactly the one drawn without it. | library: ECharts | fits: line and area charts (a line or area series in any ECharts chart; other series stay still) | settings: none
- MO-02 | motion | grow | Use for a bar or column chart that should rise from zero once, as it comes into view, stacked bars included; the finished chart is exactly the one drawn without it. | library: ECharts | fits: bar and column charts, stacked or not (a bar series in any ECharts chart); meter bars in cards and tables | settings: none
- MO-03 | motion | count-up | Use for any visual with big figures, such as hero cards, that should count up to the value each shows once, as it comes into view; every figure keeps its format and ends on its own text. | library: HTML/CSS | fits: hero cards (.lib-card-figure), big figures (.lib-big), and a table total marked data-total | settings: none
- MO-04 | motion | focus | Use for a chart where one item is the point: after a beat it stays in colour and the rest recede to grey, so the room looks at that one; it holds until Replay. | library: ECharts | fits: bar, column and pie charts (one category in colour), and multi-line charts (one series in colour); table rows when on is given | settings: on (the category or series label to keep in colour; default: the largest)
