'use strict';

// Package the file:// application without bundler dependencies. The CSP
// authorizes the exact embedded scripts/styles and prevents network requests.
const path = require('node:path');
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const read = name => readFileSync(path.join(root, name), 'utf8').replace(/\r\n?/g, '\n');
const hash = content => "'sha256-" + createHash('sha256').update(content).digest('base64') + "'";
const icon = 'data:image/svg+xml;base64,' + Buffer.from(read('src/logo.svg')).toString('base64');
const css = read('src/style.css');
const scripts = [];
let page = read('index.html')
  .replaceAll('src/logo.svg', icon)
  .replace('<link rel="stylesheet" href="src/style.css">', () => '<style>' + css + '</style>')
  .replace(/  <script defer src="([^"]+)"><\/script>\n/g, (_, name) => {
    const script = read(name);
    if (/<\/script/i.test(script)) throw new Error('Unexpected script terminator in ' + name);
    scripts.push(script);
    return '';
  });
if (!scripts.length) throw new Error('No scripts to package');
const csp = [
  "default-src 'none'", 'script-src ' + scripts.map(hash).join(' '),
  'style-src ' + hash(css), 'img-src data:', "connect-src 'none'",
  "base-uri 'none'", "form-action 'none'",
].join('; ');
page = page
  .replace(/(http-equiv="Content-Security-Policy" content=")[^"]+/, (_, prefix) => prefix + csp)
  .replace('</body>', () => '<!--\n' + read('vendor/three.LICENSE.txt') + '-->\n' +
    scripts.map(script => '<script>' + script + '</script>').join('\n') + '\n</body>');
mkdirSync(path.join(root, 'dist'), { recursive: true });
writeFileSync(path.join(root, 'dist', 'Skydive-Car.html'), page);
console.log('Built dist/Skydive-Car.html (' + Math.round(Buffer.byteLength(page) / 1024) + ' KiB)');
