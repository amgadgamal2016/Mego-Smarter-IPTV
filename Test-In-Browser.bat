@echo off
title Mego Smarter IPTV - Browser test (close this window to stop)
cd /d "%~dp0app"
echo Opening Mego Smarter IPTV in your browser at http://localhost:8090
echo Keys: Arrows = move, Enter = OK, Esc/Backspace = Back, Space = Play/Pause
echo       R/G/Y/B = color buttons, I = Info, PageUp/PageDown = Channel +/-, [ ] = Rewind/Forward
echo.
start "" http://localhost:8090
python -m http.server 8090
