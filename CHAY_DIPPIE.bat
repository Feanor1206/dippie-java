@echo off
setlocal EnableExtensions
chcp 65001 >nul
title Dippie
set "PS_EXE=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if not exist "%PS_EXE%" set "PS_EXE=powershell.exe"
set "PSModulePath=%ProgramFiles%\WindowsPowerShell\Modules;%SystemRoot%\System32\WindowsPowerShell\v1.0\Modules"

"%PS_EXE%" -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\run-all.ps1" %*
set "EXIT_CODE=%ERRORLEVEL%"
if "%~1"=="" pause >nul
exit /b %EXIT_CODE%
