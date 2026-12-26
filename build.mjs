// Bundles the game into one self-contained file: dist/house.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const { outputFiles } = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, charset: 'utf8' });
const js = outputFiles[0].text.replaceAll('</script', '<\\/script');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/house.html', readFileSync('src/index.html', 'utf8').replace('/*BUNDLE*/', () => js));
console.log('dist/house.html', (js.length / 1024).toFixed(0), 'KB of script');
