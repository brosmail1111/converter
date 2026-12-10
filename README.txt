VIDEO TOOLKIT — LOCAL TEST (WINDOWS)

The YouTube clipper cannot work when index.html is opened directly as a file:// page. YouTube requires a web origin/Referer. This folder includes a tiny local server that sends the required Referrer-Policy header.

1. Keep index.html, server.ps1, and Start-Local.bat together in this folder.
2. Double-click Start-Local.bat. If Windows asks for permission, allow PowerShell to run this local script.
3. A browser should open at http://127.0.0.1:8765/ . Check that the address bar starts with http://127.0.0.1:8765/ — not file://.
4. Paste a YouTube URL and click Load preview. Once the player loads and its duration appears, set the start/end and click Create clip. There is no fixed clip-length cap, but long 4K recordings need substantial free memory and storage and may fail in the browser.
5. In the screen-share prompt, select this browser tab and enable tab audio if you want sound. Keep the tab open and in front.
6. Keep the PowerShell window open while using the app. Press Ctrl+C in that window to stop the local server.

If YouTube still reports Error 153 on this local page, the browser, a privacy extension, or your network is removing the Referer. Try Chrome Incognito with extensions disabled. A clip cannot be created until the preview loads. Use only videos you own or have permission to clip.
