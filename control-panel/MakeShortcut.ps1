# Makes "Control Panel.lnk" (pythonw, no console) here and on the Desktop, with the panel's icon.
# Run once: MakeShortcut.cmd. Optional: -Folder <where> -Arguments "--port 8790" for an extra shortcut.
param([string]$Folder = "", [string]$Arguments = "")

$here = $PSScriptRoot
# pythonw.exe sits beside the python.exe that runs from the command line.
$pythonw = & python -c "import os, sys; print(os.path.join(os.path.dirname(sys.executable), 'pythonw.exe'))"
if (-not $pythonw -or -not (Test-Path $pythonw)) { Write-Host "Could not find pythonw.exe. Is Python installed?"; exit 1 }

$folders = @($here, [Environment]::GetFolderPath("Desktop"))
if ($Folder) { $folders = @($Folder) }
$shell = New-Object -ComObject WScript.Shell
foreach ($place in $folders) {
    $link = $shell.CreateShortcut((Join-Path $place "Control Panel.lnk"))
    $link.TargetPath = $pythonw
    $link.Arguments = ('"' + (Join-Path $here "control_panel.py") + '" ' + $Arguments).Trim()
    $link.WorkingDirectory = $here
    $link.IconLocation = (Join-Path $here "icon.ico") + ",0"
    $link.Description = "Opens the control panel in its own window"
    $link.Save()
    Write-Host ("Made " + (Join-Path $place "Control Panel.lnk"))
}
