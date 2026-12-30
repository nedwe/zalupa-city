/* Zalupa City — builds a standalone index.html from index.template.html.
 * Inlines css/style.css and js/*.js so index.html works as one file
 * (open it directly, send it to a friend, no server needed).
 * Run: node build.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const root = __dirname;
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

const JS_FILES = ['js/config.js', 'js/config-exp.js', 'js/sprites.js', 'js/life-sprites.js', 'js/extras-sprites.js', 'js/building-variants.js', 'js/storage.js', 'js/storage-cloud.js', 'js/auth.js', 'js/life.js', 'js/render.js', 'js/winter.js', 'js/life-ui.js', 'js/extras-core.js', 'js/extras-city.js', 'js/extras-ui.js', 'js/game.js', 'js/game-loop.js', 'js/tutorial.js'];

// Small safe minifier: drops block comments and indentation, keeps code readable enough.
function compact(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n');
}

let css = compact(read('css/fonts.css')) + '\n' + compact(read('css/style.css')) + '\n' + compact(read('css/life.css')) + '\n' + compact(read('css/extras.css')) + '\n' + compact(read('css/winter.css'));
let js = compact(JS_FILES.map((f) => read(f)).join('\n'));

// A literal </script> inside inline JS would close the script tag early.
js = js.replace(/<\/script/gi, '<\\/script');

const template = read('index.template.html');
if (!template.includes('<!-- GAME_CSS -->') || !template.includes('<!-- GAME_JS -->')) {
  throw new Error('index.template.html must contain <!-- GAME_CSS --> and <!-- GAME_JS --> markers');
}

const html = template
  .replace('<!-- GAME_CSS -->', () => '<style>\n' + css + '</style>')
  .replace('<!-- GAME_JS -->', () => '<script>\n' + js + '</script>\n');

fs.writeFileSync(path.join(root, 'index.html'), html);
console.log('index.html built: ' + html.length + ' bytes');
