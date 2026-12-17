@echo off
setlocal
cd /d "%~dp0"
where python >nul 2>nul
if not errorlevel 1 (
  python -B preview.py
) else (
  py -3 -B preview.py
)
if errorlevel 1 pause

