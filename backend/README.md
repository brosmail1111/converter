# Video Toolkit backend

Node + FFmpeg + yt-dlp service for the Video Toolkit page.

## Deploy on Render
1. Push this repo to GitHub.
2. render.com -> New -> Web Service -> connect the repo (Dockerfile is auto-detected).
3. Plan: Free. Create. Wait for the build.
4. Copy the https://<name>.onrender.com URL.

## Use it
Open the toolkit page, Settings, paste the URL, Test, Save.
Health should return "yt-dlp <version>".

## Free tier limits
- Sleeps after ~15 min idle; the first request takes 30-60s to wake.
- 512 MB RAM: 720p and 1080p are fine, long 4K may be killed.
- Public URL, CORS open.
