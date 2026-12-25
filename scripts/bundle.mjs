import { readFileSync, readdirSync, existsSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const root = existsSync('web/index.html') ? 'web' : '.';
const types = { '.mp3': 'audio/mpeg', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.html': 'text/html; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.md': 'text/plain; charset=utf-8' };
const paths = ['index.html', 'manifest.webmanifest', 'game.json'];
for (const dir of ['src', 'vendor', 'styles', 'assets']) {
  for (const name of readdirSync(join(root, dir), { recursive: true, withFileTypes: true })) {
    if (name.isFile()) paths.push(join(name.parentPath, name.name).slice(root === '.' ? 0 : root.length + 1));
  }
}
const assets = {};
for (const path of paths.sort()) {
  const file = join(root, path);
  if (!existsSync(file) || !types[extname(path)]) continue;
  if (path === 'assets/icon.png' && existsSync(join(root, 'assets/icon-192.png'))) continue;
  const type = types[extname(path)];
  assets['/' + path] = [type, readFileSync(file, (type.startsWith('image/') || type.startsWith('audio/')) ? 'base64' : 'utf8')];
}
// The host accepts a single ESM worker. Wrap our dependency-free named
// exports in module scopes so browser and server run the same rules.
const modules = new Map();
function bundle(path) {
  if (modules.has(path)) return modules.get(path).name;
  const file = path.startsWith('src/') ? join(root, path) : path;
  const source = readFileSync(file, 'utf8').replace(/^import\s*\{([^}]+)\}\s*from '([^']+)';/gm,
    (_, names, target) => 'const {' + names + '} = ' + bundle(join(path, '..', target)) + ';');
  const name = 'module' + modules.size;
  const names = Array.from(source.matchAll(/^export (?:async )?(?:function|const) (\w+)/gm), m => m[1]);
  const code = path === 'worker/index.js' ? source :
    'const ' + name + ' = (() => {\n' + source.replace(/^export /gm, '') + '\nreturn {' + names.join(',') + '};\n})();';
  modules.set(path, { name, code });
  return name;
}
bundle('worker/index.js');
const worker = [...modules.values()].map(m => m.code).join('\n');
mkdirSync('dist/server', { recursive: true });
writeFileSync('dist/server/index.js', worker.replace('/* GAME_ASSETS */ {}', () => JSON.stringify(assets)));
mkdirSync('dist/drizzle', { recursive: true });
for (const name of readdirSync('drizzle').filter(n => n.endsWith('.sql')))
  copyFileSync('drizzle/' + name, 'dist/drizzle/' + name);
if (existsSync('.openai/hosting.json')) {
  mkdirSync('dist/.openai', { recursive: true });
  copyFileSync('.openai/hosting.json', 'dist/.openai/hosting.json');
}
