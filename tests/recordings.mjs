// Run with node tests/recordings.mjs from any directory.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { recordingFor, recordedMotor } from '../recorded.js';
import { engineSpec } from '../engine.js';
import { FLEET } from '../fleet-profiles.js';
import { fleetRows } from '../fleet.js';
import { chassis } from '../physics.js';
import { retired } from '../roster.js';
import engines from '../audio/engines.js';
import gt2 from '../audio/goodwood.js';
import { takes } from '../audio/takes.js';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const {recordings, engines: manifest, shared, sha256} = JSON.parse(read('tools/engine-sources.json'));
const refs = JSON.parse(read('tools/launch-references.json'));
const credits = read('recordings.html');
// Every dealership, saved and swapped engine has a playable recording.
// A missing take must fail here instead of silently invoking the fallback.
const cards = JSON.parse(read('tools/takes.json'));
assert.deepEqual(new Set(Object.keys(cards)), new Set([...Object.keys(chassis), 'ls', 'k20', 's85', 'jz']));
assert.deepEqual(Object.keys(cards).sort(), Object.keys(takes).sort());
for (const [id, item] of Object.entries(cards)) {
  const path = 'audio/rev-' + id + '.mp3';
  assert.equal(takes[id], item.description);
  assert(readFileSync(new URL('../' + path, import.meta.url)).length > 10000, id);
  assert(credits.includes('src="./' + path + '"'), id);
  assert(item.clips.length);
  for (const clip of item.clips) {
    assert.match(clip.sha256, /^[0-9a-f]{64}$/);
    assert(clip.duration > 0 && clip.start >= 0 && clip.author && clip.title, id);
    assert(credits.includes(clip.source.replaceAll('&', '&amp;')) &&
      credits.includes(clip.licenseURL), id);
  }
}
const banks = {...engines, m3:gt2};
// New models have three original pressure layers and no legacy clip bank.
const original = new Set(fleetRows.map(row => row[0]));
for (const id of original) {
  const spec = engineSpec({id});
  assert(Object.hasOwn(chassis,id));
  assert.equal(recordingFor(id), null);
  assert.equal(spec.voiceId,id);
  assert.equal(FLEET[id].inGameMaxRpm,spec.limit);
  assert.equal(FLEET[id].idleRpm,spec.idle);
  assert.equal(FLEET[id].bankSequence.length, Number(spec.layout.slice(1)));
  assert(spec.staging.rpm>spec.idle && spec.staging.rpm<spec.limit);
}
const archived = Object.keys(chassis).filter(id => !original.has(id));
const live = archived.filter(id => !retired.has(id));
assert.equal(new Set(live.map(recordingFor)).size, live.length);
const ids = [...archived, 'ls','k20','s85','jz'];
assert.deepEqual(new Set(ids.map(recordingFor)), new Set(Object.keys(banks)));
assert.deepEqual(new Set(Object.keys(banks)), new Set(Object.keys(manifest)));
const used = new Set();
const clips = new Set();
for(const id of ids) {
  const spec = engineSpec(Object.hasOwn(chassis,id) ? {id} : {id:'mini',swap:id});
  if (!retired.has(id)) {
    assert.equal(refs[id].rpm, spec.staging.rpm, id);
    assert(credits.includes(refs[id].video), id);
  }
  assert.equal(spec.voiceId,id);
  assert.equal(recordingFor(spec.voiceId),shared[id]??id);
  assert(credits.includes('id="'+id+'"'),id);
}
for(const [key,rows] of Object.entries(banks)) {
  assert.equal(rows.length,3);
  for(const [i,[period,bytes]] of rows.entries()) {
    const [source,,rpm] = manifest[key][i+3];
    used.add(source);
    assert(!clips.has(bytes),key);
    clips.add(bytes);
    const size = Buffer.from(bytes,'base64').length;
    assert.equal(size%period,0);
    assert(size/period >= 2);
    assert(Math.abs(20000*120/period/rpm-1)<.04);
  }
}
assert.deepEqual(used, new Set(Object.keys(recordings)));
for(const key of used) {
  const [,,,url,licence] = recordings[key];
  assert.match(sha256[key],/^[0-9a-f]{64}$/);
  assert(credits.includes(url) && credits.includes(licence),key);
}
// Check the actual decoder and buffer sharing without requiring a speaker.
const sources = [];
const makeParam = () => ({setTargetAtTime(value){this.value=value}});
const context = {
  currentTime:0,
  createBuffer(n,size,rate) {
    assert.equal(n,1);
    assert.equal(rate,20000);
    const pcm = new Float32Array(size);
    return {getChannelData:()=>pcm};
  },
  createBufferSource() {
    const s = {connect(){},playbackRate:makeParam(),start(){sources.push(this)}};
    return s;
  },
  createGain(){return {connect(){},gain:makeParam()}}
};
for(const id of ids) {
  const spec = {voiceId:id,idle:800};
  const one = recordedMotor(context,spec);
  const two = recordedMotor(context,spec);
  assert.notEqual(one.output,two.output);
  assert.equal(sources.length,6);
  one.update(3200,.4,.7,.2,0);
  for(let n=0;n<3;n++){
    const a=sources[n], b=sources[n+3];
    assert.equal(a.buffer,b.buffer);
    assert(a.loop && b.loop);
    assert.equal(a.playbackRate.value,4*b.playbackRate.value);
    const pcm=a.buffer.getChannelData(0);
    assert(pcm.every(x=>Math.abs(x)<.9));
    const rms=Math.sqrt(pcm.reduce((sum,x)=>sum+x*x,0)/pcm.length);
    assert(rms>.1 && rms<.2);
  }
  sources.length=0;
}
console.log(original.size,'new profiles,',live.length,'active legacy cars,',ids.length,'archived voices,',clips.size,'unique loops from',used.size,'recordings');
