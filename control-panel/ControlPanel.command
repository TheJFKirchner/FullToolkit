#!/bin/bash
# Starts the control panel in the background; the panel opens in its own app window.
# It stops by itself when that window is closed. This Terminal window closes straight away.
cd "$(dirname "$0")"
nohup python3 control_panel.py "$@" >/dev/null 2>&1 &
disown
osascript -e 'tell application "Terminal" to close (every window whose name contains "ControlPanel")' >/dev/null 2>&1 &
exit 0
