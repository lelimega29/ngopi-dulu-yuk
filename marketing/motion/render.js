const { chromium } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process');
const [,, scenesFile, outFile] = process.argv;
const FPS = 30, dir = '/tmp/claude-0/s/305899224978/scratchpad/motion/frames';
(async () => {
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
  const html = fs.readFileSync(__dirname + '/motion.html', 'utf8').replace('__LOGO__', fs.readFileSync(__dirname + '/../../logo.svg', 'utf8')).replace('__SCENES__', fs.readFileSync(scenesFile, 'utf8'));
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  const total = await p.evaluate(() => TOTAL), n = Math.round(total * FPS);
  for (let f = 0; f < n; f++) {
    await p.evaluate(t => renderAt(t), f / FPS);
    await p.screenshot({ path: `${dir}/f${String(f).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
  }
  await b.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${dir}/f%04d.jpg`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', outFile]);
  console.log('ok', n, 'frames', outFile);
})();
