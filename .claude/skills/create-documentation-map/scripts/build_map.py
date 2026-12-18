# Builds a one-page map of boxes in stages, joined by lines, from a map file.
# Run: python build_map.py "<map.json>"   Writes <map>.html beside the map file and prints its path.
import json
import sys
from pathlib import Path

TEMPLATE = Path(__file__).resolve().parent.parent / "template" / "map.html"


def find_problems(map_data):
    problems = []
    boxes_by_id = {}
    for box in map_data["boxes"]:
        boxes_by_id[box["id"]] = box

    for link in map_data["links"]:
        start = boxes_by_id.get(link["from"])
        end = boxes_by_id.get(link["to"])
        if start is None:
            problems.append(f'A line names a box "{link["from"]}" that does not exist.')
        elif end is None:
            problems.append(f'A line from "{start["name"]}" names a box "{link["to"]}" that does not exist.')
        else:
            start_stage = map_data["stages"].index(start["stage"])
            end_stage = map_data["stages"].index(end["stage"])
            if end_stage < start_stage:
                problems.append(f'The line from "{start["name"]}" to "{end["name"]}" goes back to an earlier stage, "{end["stage"]}".')

    for box in map_data["boxes"]:
        if len(box["name"].split()) > 5:
            problems.append(f'The box "{box["name"]}" has a name of more than 5 words.')
        if len(box["says"].split()) > 20:
            problems.append(f'What the box "{box["name"]}" says is more than 20 words.')
    return problems


def place_in_columns(map_data):
    stage_of_box = {}
    for box in map_data["boxes"]:
        stage_of_box[box["id"]] = map_data["stages"].index(box["stage"])

    # Each box sits one column right of whatever in its own stage leads to it.
    # Repeating once per box is enough for the longest chain to reach its last box.
    steps_into_stage = {}
    for box in map_data["boxes"]:
        steps_into_stage[box["id"]] = 0
    for _ in map_data["boxes"]:
        for link in map_data["links"]:
            if stage_of_box[link["from"]] == stage_of_box[link["to"]]:
                step_after_start = steps_into_stage[link["from"]] + 1
                steps_into_stage[link["to"]] = max(steps_into_stage[link["to"]], step_after_start)

    stage_widths = [1] * len(map_data["stages"])
    for box_id, stage in stage_of_box.items():
        stage_widths[stage] = max(stage_widths[stage], steps_into_stage[box_id] + 1)

    column_of_box = {}
    for box_id, stage in stage_of_box.items():
        first_column_of_stage = sum(stage_widths[:stage])
        column_of_box[box_id] = first_column_of_stage + steps_into_stage[box_id]
    return stage_widths, column_of_box


def order_within_columns(map_data, column_of_box, column_count):
    columns = []
    for _ in range(column_count):
        columns.append([])
    for box in map_data["boxes"]:
        columns[column_of_box[box["id"]]].append(box["id"])

    neighbours = {}
    for box in map_data["boxes"]:
        neighbours[box["id"]] = []
    for link in map_data["links"]:
        neighbours[link["from"]].append(link["to"])
        neighbours[link["to"]].append(link["from"])

    # Moving each box towards the average height of the boxes it links to makes fewer lines cross.
    # Heights are counted from the middle of each column, because the page centres every column.
    for _ in range(6):
        for column in columns:
            height = {}
            for other_column in columns:
                middle = (len(other_column) - 1) / 2
                for row, box_id in enumerate(other_column):
                    height[box_id] = row - middle

            wanted_height = {}
            for box_id in column:
                if neighbours[box_id]:
                    total = sum(height[neighbour] for neighbour in neighbours[box_id])
                    wanted_height[box_id] = total / len(neighbours[box_id])
                else:
                    wanted_height[box_id] = height[box_id]
            column.sort(key=lambda box_id: wanted_height[box_id])
    return columns


def page_data(map_data):
    stage_widths, column_of_box = place_in_columns(map_data)
    columns = order_within_columns(map_data, column_of_box, sum(stage_widths))

    boxes_by_id = {}
    for box in map_data["boxes"]:
        boxes_by_id[box["id"]] = box

    page_boxes = []
    for column_number, column in enumerate(columns):
        for box_id in column:
            box = dict(boxes_by_id[box_id])
            del box["source"]
            box["column"] = column_number
            page_boxes.append(box)

    page_stages = []
    for name, width in zip(map_data["stages"], stage_widths):
        page_stages.append({"name": name, "columns": width})

    page = dict(map_data)
    del page["for"]
    page["stages"] = page_stages
    page["boxes"] = page_boxes
    return page


def main():
    map_path = Path(sys.argv[1]).resolve()
    map_data = json.loads(map_path.read_text(encoding="utf-8"))

    problems = find_problems(map_data)
    if problems:
        print("No page written. Fix these in the map file first:")
        for problem in problems:
            print(" - " + problem)
        sys.exit(1)

    # A "<" in the text could end the page's data block early, so it is written in its escaped form.
    page = page_data(map_data)
    data_text = json.dumps(page, ensure_ascii=False).replace("<", "\\u003c")
    page_text = TEMPLATE.read_text(encoding="utf-8").replace("MAP_DATA", data_text)
    page_path = map_path.with_suffix(".html")
    page_path.write_text(page_text, encoding="utf-8")
    print(page_path)

    column_count = 0
    for stage in page["stages"]:
        column_count += stage["columns"]
    print(f"{column_count} columns wide")


if __name__ == "__main__":
    main()
