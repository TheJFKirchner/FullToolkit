# Refresh steps: <asset>

- Supply: the load ID, when it is not the last month, week or day that has ended
- Settings: none; every setting is in `settings.json`
- First: none

1. See what the run reads and changes: `python run.py --mode show --load-id <load ID>`, from `data-pipeline/<asset>`. Writes nothing.
2. Run the load: `python run.py --mode load --load-id <load ID>`, from `data-pipeline/<asset>`. Writes the final tables, their backups and the log.
3. Only for a load ID already loaded, to load it again: `python run.py --mode replace --load-id <load ID>`, from `data-pipeline/<asset>`.

- Updates: the load ID's rows in each final table; full: the whole table
- Stays: every other load ID's rows; the last backups
- The job: the same run on its schedule, set in `databricks.yml`; the user turns it on
