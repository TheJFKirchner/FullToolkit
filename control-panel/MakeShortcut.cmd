@echo off
rem One-time setup: makes a pinnable "Control Panel" shortcut here and on the Desktop.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0MakeShortcut.ps1" %*
