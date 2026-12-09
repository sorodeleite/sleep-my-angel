const fs = require('fs');
const path = require('path');
const { generate: generateAudioManifest } = require('./audio-manifest');

const root = path.resolve(__dirname, '..');
const targets = process.argv.includes('--site-only') ? ['site'] : ['www', 'site'];
const appAudio = path.join(root, 'media', 'meditacao');
const files = [
  'index.html',
  'privacy.html',
  'avaliacao.html',
  'avaliacao.css',
  'styles.css',
  'planner.css',
  'manifest.webmanifest',
  'sw.js'
];
const directories = ['js', 'assets'];


async function ensureEmojiFont() {
  const destination = path.join(root, 'assets', 'fonts', 'apple-emoji.ttf');
  const expectedSize = 2691100;
  const expectedBlobSha = 'dd87e820d00c206539421ef450132d6d3c711543';
  function gitBlobSha(buffer) {
    const header = Buffer.concat([Buffer.from('blob ' + buffer.length), Buffer.from([0])]);
    return require('crypto').createHash('sha1').update(header).update(buffer).digest('hex');
  }
  if (fs.existsSync(destination)) {
    const existing = fs.readFileSync(destination);
    if (existing.length === expectedSize && gitBlobSha(existing) === expectedBlobSha) return;
    throw new Error('a fonte Apple Emoji local está incompleta ou foi alterada; remova assets/fonts/apple-emoji.ttf e tente novamente');
  }
  const source = 'https://raw.githubusercontent.com/sorodeleite/little-pause/50b69532d1d0855440f0e2631c878b3b0ceddbe2/app/src/main/assets/calendar/emoji/apple-emoji.ttf';
  const response = await fetch(source);
  if (!response.ok) throw new Error('não consegui obter a fonte Apple Emoji do Little Pause (HTTP ' + response.status + ')');
  const font = Buffer.from(await response.arrayBuffer());
  if (font.length !== expectedSize || gitBlobSha(font) !== expectedBlobSha) {
    throw new Error('a fonte Apple Emoji recebida não corresponde à versão validada do Little Pause');
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, font);
  console.log('fonte Apple Emoji do Little Pause preparada (' + Math.round(font.length / 1024) + ' KB)');
}


async function ensureYoutubeBundle() {
  const destination = path.join(root, 'assets', 'vendor', 'youtubei-browser.js');
  if (fs.existsSync(destination)) {
    const existing = fs.readFileSync(destination, 'utf8');
    if (existing.length > 100000 && existing.includes('Innertube')) return;
    throw new Error('o módulo local do YouTube está incompleto; remova assets/vendor/youtubei-browser.js e tente novamente');
  }
  const source = 'https://cdn.jsdelivr.net/npm/youtubei.js@18.3.0/bundle/browser.js';
  const response = await fetch(source);
  if (!response.ok) throw new Error('não consegui preparar o módulo local do YouTube (HTTP ' + response.status + ')');
  const bundle = await response.text();
  if (bundle.length < 100000 || !bundle.includes('Innertube')) {
    throw new Error('o módulo do YouTube recebido não corresponde ao bundle de navegador esperado');
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, bundle);
  console.log('módulo de áudio do YouTube preparado localmente (' + Math.round(bundle.length / 1024) + ' KB)');
}

function copyFile(name, destination) {
  const source = path.join(root, name);
  if (!fs.existsSync(source)) {
    throw new Error('arquivo ausente: ' + name);
  }
  fs.copyFileSync(source, path.join(destination, name));
}

function copyDirectory(name, destination) {
  const source = path.join(root, name);
  fs.cpSync(source, path.join(destination, name), {
    recursive: true,
    filter: function (file) {
      if (/\.(azw3|azw|mobi|prc)$/i.test(file)) return false;
      if (/assets[\\/]books[\\/]texto[\\/].*\.txt$/i.test(file)) return false;
      if (/assets[\\/]readme-photos[\\/]/i.test(file) && path.basename(file) !== 'readme-photos') {
        const appImages = new Set([
          'tumblr_095bd1f9adbbfc70eabb0168b575af87_0802485b_1280.jpg',
          'tumblr_3627acec240809122de5d5afa6912f5b_16b02d5f_1280.webp',
          'tumblr_91662fd1300010d18e42efd98b8460b6_324119a2_1280.jpg',
          'tumblr_bd8e9efc0a9c6fd799342197e304508b_3adc1fa5_1280.jpg',
          'tumblr_db6ab36987b578f88c6ed96f4578a05c_fcb8ffe3_400.png'
        ]);
        if (!appImages.has(path.basename(file))) return false;
      }
      return true;
    }
  });
}

function copyAppAudio(destination) {
  if (!fs.existsSync(appAudio)) {
    throw new Error('media/meditacao ausente: o app sairia sem as meditações');
  }
  const files = fs.readdirSync(appAudio).filter(function (name) {
    return /\.(m4a|mp3|wav|ogg|flac|opus|aac)$/i.test(name);
  });
  if (files.length === 0) {
    throw new Error('media/meditacao está vazia: o app sairia sem as meditações');
  }
  const target = path.join(destination, 'audios', 'meditacao');
  fs.mkdirSync(target, { recursive: true });
  fs.cpSync(appAudio, target, { recursive: true });
  const total = files.reduce(function (sum, name) {
    return sum + fs.statSync(path.join(appAudio, name)).size;
  }, 0);
  console.log('meditações no app: ' + files.length + ' faixas, ' + Math.round(total / 1024 / 1024) + ' MB');
}

(async function () {
  await ensureEmojiFont();
  await ensureYoutubeBundle();
  generateAudioManifest({ quiet: true });

  for (const target of targets) {
  const destination = path.join(root, target);
  fs.rmSync(destination, { recursive: true, force: true });
  fs.mkdirSync(destination, { recursive: true });

  files.forEach(function (name) {
    copyFile(name, destination);
  });

  directories.forEach(function (name) {
    copyDirectory(name, destination);
  });

  if (target === 'www') {
    copyAppAudio(destination);
  }

    console.log('build ' + target + ' pronto');
  }
})().catch(function (error) {
  console.error(error);
  process.exitCode = 1;
});