const {default: YTDlpWrap} = require('yt-dlp-wrap');
const rn = require('rn-bridge');

// Using the provided environment variable for yt-dlp path from Android side
const ytDlp = new YTDlpWrap(process.env.YT_DLP_PATH);
const jobs = new Map();
let concurrency = 1;
let running = 0;
const pending = [];

function processNext() {
  while (running < concurrency && pending.length > 0) {
    const job = pending.shift();
    running++;
    run(job).finally(() => {
      running--;
      processNext();
    });
  }
}

async function run({jobId, args}) {
  return new Promise((resolve, reject) => {
    ytDlp
      .exec(args)
      .on('ytDlpEvent', (_, line) => {
        try {
          const p = JSON.parse(line);
          send('PROGRESS', {
            jobId,
            percent: p._percent_str,
            speed: p._speed_str,
            eta: p._eta_str,
          });
        } catch {}
      })
      .on('error', err => {
        send('ERROR', {jobId, message: err.message, retryable: true});
        reject(err);
      })
      .on('close', () => {
        send('DONE', {jobId});
        resolve();
      });
  });
}

function send(type, payload) {
  rn.channel.send(JSON.stringify({type, payload}));
}

rn.channel.on('message', raw => {
  try {
    const {type, payload} = JSON.parse(raw);
    if (type === 'DOWNLOAD') {
      const {jobId, url, isPlaylist, quality, outputDir, cookiesPath} = payload;
      const args = [
        url,
        isPlaylist ? '--yes-playlist' : '--no-playlist',
        '-f',
        quality === 'audio'
          ? 'bestaudio/best'
          : `bestvideo[height<=${quality}]+bestaudio/best`,
        '--merge-output-format',
        'mp4',
        '--progress-template',
        '%(progress)j',
        '--sleep-interval',
        '3',
        '--max-sleep-interval',
        '6',
        '-o',
        `${outputDir}/%(title)s.%(ext)s`,
        ...(cookiesPath ? ['--cookies', cookiesPath] : []),
      ];
      pending.push({jobId, args});
      processNext();
    }
    if (type === 'SET_CONCURRENCY') {
      concurrency = payload.max;
      processNext();
    }
  } catch (error) {
    console.error('Failed to parse incoming message:', error);
  }
});
