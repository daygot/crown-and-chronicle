import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

// Keep Worker code, configuration, tests, saves and the personalized HTML out of ASSETS.
const output = 'dist/public';
const files = [
  'manifest.webmanifest', 'game.json', 'styles/main.css',
  'vendor/phaser.min.js', 'vendor/symbols.js', 'vendor/LUCIDE-LICENSE.md', 'vendor/PHASER-LICENSE.md',
  ...['court.mp3', 'battle.mp3', 'court.webp', 'fields.webp', 'leaders.webp', 'sun.webp',
    'icon-180.png', 'icon-192.png', 'icon-512.png'].map(name => 'assets/' + name)
];
for (const entry of readdirSync('src', { recursive: true, withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith('.js')) files.push(join(entry.parentPath, entry.name));
}
rmSync(output, { recursive: true, force: true });
for (const file of files) {
  const destination = join(output, file);
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(file, destination);
}
console.log('Staged', files.length, 'game files in', output);
