# Refreshes the data, then checks it; a report is also built. Run: python refresh.py [--set name=value]
# Reads tables/*.py and what their build() reads; writes the data folder's Parquet files (the map's "data"); a report: <folder name>.html.
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from tool.refresh import main  # noqa: E402

sys.exit(main(sys.argv[1:]))
