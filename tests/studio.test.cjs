const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lab = require('../public/assets/lab.js');
const link = require('../public/assets/scenario-link.js');
const root = path.resolve(__dirname, '../public');
const html = fs.readFileSync(path.join(root,'index.html'), 'utf8');

test('home humidity choices round-trip to the active lab with identical outputs', () => {
  const presets = [...html.matchAll(/data-preview="([a-z]+)"/g)].map(m => m[1]);
  assert.deepEqual(presets, ['dry','reference','humid']);
  const results = presets.map(id => {
    const config = lab.fromPreset(id);
    const preview = lab.simulate(config, false);
    const full = lab.simulate(link.parse(link.encode(config)).config, true);
    for (const [k,field] of [['heat','served'],['free','evaporated'],['guard','evaporated']]) {
      assert.equal(preview[k][field],full[k][field]);
    }
    return [config.rh, preview.guard.evaporated.toFixed(3)];
  });
  assert.deepEqual(results, [[55,'1.736'],[75,'1.719'],[90,'1.648']]);
});
test('the simulation has stable, unique IDs and valid internal control targets', () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const [,val] of html.matchAll(/\s(?:aria-labelledby|aria-controls|data-result-jump|for)="([^"]+)"/g)){
    val.split(/\s+/).forEach(id=>assert.ok(ids.includes(id),'Missing ID '+id));
  }
});
test('all local styles, scripts, illustrations, font files and research archives exist', () => {
  const paths=[...html.matchAll(/(?:href|src)="([^"#]+)"/g)].map(m=>m[1]).filter(x=>!x.includes(':'));
  for (const file of paths.filter(f=>f.endsWith('.css'))) {
    const css = fs.readFileSync(path.join(root,file),'utf8');
    for(const [,url] of css.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)){
      if(!url.includes(':'))paths.push(path.join(path.dirname(file),url).replace(/\\/g,'/'));
    }
  }
  assert.equal(paths.filter(p=>p.endsWith('.zip')).length,7);
  assert.equal(new Set(paths.filter(p=>p.endsWith('.woff'))).size,4);
  for(const file of paths){const fp=file.endsWith('/')?path.join(root,file,'index.html'):path.join(root,file);assert.ok(fs.statSync(fp).size>0,file);}
  assert.equal(fs.existsSync(path.join(root,'qa-responsive.html')),false);
});
