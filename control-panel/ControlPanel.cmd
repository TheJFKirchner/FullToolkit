@echo off
rem Starts the control panel with no window of its own; the panel opens in its own app window.
rem Extra words (such as --port 8790) are passed on. Pinnable shortcut: run MakeShortcut.cmd once.
cd /d "%~dp0"
where pythonw >nul 2>nul && (start "" pythonw control_panel.py %*) || (start "" pyw control_panel.py %*)
