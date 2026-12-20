/* 把 src 里的 css/js 内联成一个单文件 记账.html */
const fs = require('fs');
const path = require('path');

const root = __dirname;
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const tpl = read('src/index.template.html');
const css = read('src/style.css');
const core = read('src/core.js');
const app = read('src/app.js');

const out = tpl
  .replace('/*STYLE*/', () => '\n' + css + '\n')
  .replace('/*CORE*/', () => '\n' + core + '\n')
  .replace('/*APP*/', () => '\n' + app + '\n');

const target = path.join(root, '记账.html');
fs.writeFileSync(target, out, 'utf8');
fs.writeFileSync(path.join(root, 'index.html'), out, 'utf8'); // GitHub Pages 根路径
console.log('built 记账.html + index.html  ' + (Buffer.byteLength(out) / 1024).toFixed(1) + ' KB');
