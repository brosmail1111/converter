const express = require('express');
const multer = require('multer');
const ffmpeg = require('fluent-ffmpeg');
const fs = require('fs');
const os = require('os');
const path = require('path');

const app = express();
const upload = multer({ dest: os.tmpdir(), limits: { fileSize: 20 * 1024 ** 3 } });

app.use((req, res, next) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/health', (req, res) => res.type('text').send('ok'));

app.post('/trim', upload.single('file'), (req, res) => {
  const { start, end, mode, height } = req.body;
  const s = parseFloat(start), e = parseFloat(end);
  if (!req.file) return res.status(400).send('No file');
  if (!isFinite(s) || !isFinite(e) || e <= s) return res.status(400).send('Bad range');

  const ext = path.extname(req.file.originalname) || '.mp4';
  const out = path.join(os.tmpdir(), 'out-' + Date.now() + ext);
  const cmd = ffmpeg(req.file.path).setStartTime(s).duration(e - s);

  if (mode === 'copy') {
    cmd.videoCodec('copy').audioCodec('copy').outputOptions(['-avoid_negative_ts make_zero', '-movflags +faststart']);
  } else {
    const h = Math.min(2160, parseInt(height) || 720);
    cmd.videoCodec('libx264').audioCodec('aac')
       .outputOptions(['-preset veryfast', '-crf 23', `-vf scale=-2:${h}`, '-movflags +faststart']);
  }

  cmd.on('end', () => {
    res.sendFile(out, () => { fs.unlink(out, () => {}); fs.unlink(req.file.path, () => {}); });
  }).on('error', (err) => {
    fs.unlink(req.file.path, () => {});
    res.status(500).send(err.message);
  }).save(out);
});

app.listen(8787, () => console.log('Backend on http://localhost:8787'));
