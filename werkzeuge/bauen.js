// Setzt Datenumzug.js in die Vorlage ein: node werkzeuge/bauen.js
const fs = require('fs');
const p = (n) => require('path').join(__dirname, n);
const js = fs.readFileSync(p('Datenumzug.js'), 'utf8');
if (/<\/script|<!--/i.test(js) || js.split("const DATEN = '';").length !== 2) throw new Error('Datenumzug.js laesst sich nicht einsetzen');
const out = fs.readFileSync(p('helfer.vorlage.html'), 'utf8').replace('/*WERKZEUG*/', () => js);
if (process.argv[2] === 'pruefen') { if (fs.readFileSync(p('Umzug-Helfer.html'), 'utf8') !== out) throw new Error('Umzug-Helfer.html ist veraltet'); } else fs.writeFileSync(p('Umzug-Helfer.html'), out);
