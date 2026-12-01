# Host it

Run on the server, in the dashboard folder.

- `npm run build`: check (with the library's host files copied in), then the page into `Dist/`.
- `npm run serve -- --host 0.0.0.0 --port 8080`: one Python process serving the page and the analysis API. Its Python is `"python"` in the config.
- Scheduled refresh: `npm run pipeline` (`-- --defaults` puts slow filters back to their defaults). Old data kept if a script fails.
- Fast filters are per reader; a slow filter changes data for everyone.
- Data reading lives in `Analysis/Shared/tables.py` (the place to read from a warehouse).
- Sign-in is the host's job. Readers only: an offline file may suit better (`export-an-offline-report.md`).
- Check: open `http://<server>:8080` from another machine; a filter redraws the visuals; "Data as of" is current.
