const express = require('express');
const multer = require('multer');
const ffmpeg = require('fluent-ffmpeg');
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const YTDLP = process.env.YTDLP_PATH || 'yt-dlp';
const app = express();
const upload = multer({ dest: os.tmpdir(), limits: { fileSize: 64 * 1024 ** 3 } });

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const clean = (p) => fs.unlink(p, () => {});
const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'vt-'));

app.get('/health', (req, res) => {
  execFile(YTDLP, ['--version'], (err, out) => {
    res.type('text').send(err ? 'ffmpeg ok, yt-dlp MISSING' : 'yt-dlp ' + out.trim());
  });
});

app.get('/probe', (req, res) => {
  const url = req.query.url;
  if (!url) return res.status(400).send('No url');
  execFile(YTDLP, ['-J', '--no-playlist', '--no-warnings', url],
    { maxBuffer: 128 * 1024 * 1024 }, (err, stdout) => {
      if (err) return res.status(500).send(err.message.split('\n')[0]);
      try {
        const info = JSON.parse(stdout);
        const heights = (info.formats || [])
          .filter(f => f.vcodec !== 'none' && f.height)
          .map(f => f.height);
        res.json({
          title: info.title,
          duration: info.duration,
          maxHeight: heights.length ? Math.max(...heights) : 0
        });
      } catch (e) { res.status(500).send('Bad metadata'); }
    });
});

// upload.none() parses the multipart text fields; without it req.body is undefined.
app.post('/yt', upload.none(), (req, res) => {
  const body = req.body || {};
  const url = body.url;
  const s = parseFloat(body.start);
  const e = parseFloat(body.end);
  const h = Math.min(2160, parseInt(body.height) || 1080);

  if (!url) return res.status(400).send('No url');
  if (!isFinite(s) || !isFinite(e) || e <= s) return res.status(400).send('Bad range');

  const dir = tmpDir();
  const args = [
    '--no-playlist', '--no-warnings', '--no-progress',
    '-f', 'bv*[height<=' + h + ']+ba/b[height<=' + h + ']/b',
    '--download-sections', '*' + s + '-' + e,
    '--force-keyframes-at-cuts',
    '--remux-video', 'mp4',
    '-P', dir, '-o', 'clip.%(ext)s',
    url
  ];

  execFile(YTDLP, args, { maxBuffer: 64 * 1024 * 1024 }, (err) => {
    if (err) {
      fs.rm(dir, { recursive: true, force: true }, () => {});
      return res.status(500).send(err.message.split('\n').slice(-3).join(' '));
    }
    const file = fs.readdirSync(dir).find(f => f.startsWith('clip.'));
    if (!file) {
      fs.rm(dir, { recursive: true, force: true }, () => {});
      return res.status(500).send('yt-dlp produced no file');
    }
    res.sendFile(path.join(dir, file), () => {
      fs.rm(dir, { recursive: true, force: true }, () => {});
    });
  });
});

app.post('/keyframes', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).send('No file');
  execFile('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0', '-skip_frame', 'nokey',
    '-show_entries', 'frame=pts_time', '-of', 'csv=p=0', req.file.path
  ], { maxBuffer: 64 * 1024 * 1024 }, (err, stdout) => {
    clean(req.file.path);
    if (err) return res.status(500).send(err.message);
    res.json(stdout.split('\n').map(s => parseFloat(s)).filter(t => isFinite(t)));
  });
});

app.post('/trim', upload.single('file'), (req, res) => {
  const body = req.body || {};
  const s = parseFloat(body.start);
  const e = parseFloat(body.end);
  const mode = body.mode;
  const height = body.height;

  if (!req.file) return res.status(400).send('No file');
  if (!isFinite(s) || !isFinite(e) || e <= s) return res.status(400).send('Bad range');

  const ext = path.extname(req.file.originalname) || '.mp4';
  const out = path.join(os.tmpdir(), 'out-' + Date.now() + ext);
  const cmd = ffmpeg(req.file.path).setStartTime(s).duration(e - s);

  if (mode === 'copy') {
    cmd.videoCodec('copy').audioCodec('copy')
       .outputOptions(['-avoid_negative_ts make_zero', '-movflags +faststart']);
  } else {
    const h = Math.min(2160, parseInt(height) || 720);
    cmd.videoCodec('libx264').audioCodec('aac')
       .outputOptions(['-preset veryfast', '-crf 23', '-vf scale=-2:' + h, '-movflags +faststart']);
  }

  cmd.on('end', () => { res.sendFile(out, () => { clean(out); clean(req.file.path); }); })
     .on('error', (err) => { clean(req.file.path); clean(out); res.status(500).send(err.message); })
     .save(out);
});

app.listen(process.env.PORT || 8787, () => console.log('Backend up'));
