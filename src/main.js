import './style.css';

const tracks = [
  { name: 'FM LEAD', cls: 'lead', notes: [72, 74, 76, 79, 76, 74, 72, 67, 72, 74, 76, 81, 79, 76, 74, 67], waveform: 'triangle', type: 'fm' },
  { name: 'FM BASS', cls: 'bass', notes: [48, 48, 55, 48, 51, 51, 58, 51, 48, 48, 55, 48, 53, 53, 60, 53], waveform: 'sawtooth', type: 'fm' },
  { name: 'PSG SQUARE', cls: 'psg', notes: [84, 0, 84, 0, 86, 0, 84, 0, 79, 0, 79, 0, 81, 0, 79, 0], waveform: 'square', type: 'psg' }
];
const pattern = tracks.map((t, r) => t.notes.map((n, i) => r === 2 ? n > 0 : [0, 2, 4, 6, 8, 10, 12, 14].includes(i)));
const grid = document.querySelector('#sequencer');
const status = document.querySelector('#status');
const tempo = document.querySelector('#tempo');
const tempoValue = document.querySelector('#tempoValue');
let audio, playing = false, timer = null, step = 0, activeNodes = [];

function drawGrid() {
  grid.innerHTML = '';
  tracks.forEach((track, row) => pattern[row].forEach((on, col) => {
    const cell = document.createElement('button');
    cell.className = 'cell ' + track.cls + (on ? ' active' : '');
    cell.title = track.name + ', step ' + (col + 1);
    cell.setAttribute('aria-label', cell.title + (on ? ', on' : ', off'));
    cell.setAttribute('aria-pressed', String(!!on));
    cell.addEventListener('click', () => { pattern[row][col] = !pattern[row][col]; cell.classList.toggle('active', !!pattern[row][col]); cell.setAttribute('aria-pressed', String(!!pattern[row][col])); });
    grid.append(cell);
  }));
}
drawGrid();

tempo.addEventListener('input', () => tempoValue.textContent = tempo.value + ' BPM');
function getAudio() { if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); return audio; }
function midiHz(n) { return 440 * Math.pow(2, (n - 69) / 12); }
function playNote(track, note, duration, when) {
  const ctx = getAudio(), osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = track.waveform; osc.frequency.setValueAtTime(midiHz(note), when);
  gain.gain.setValueAtTime(0.0001, when); gain.gain.exponentialRampToValueAtTime(track.cls === 'bass' ? .16 : .10, when + .012);
  gain.gain.setValueAtTime(track.cls === 'bass' ? .16 : .10, when + duration * .65);
  gain.gain.exponentialRampToValueAtTime(.0001, when + duration);
  osc.connect(gain); gain.connect(ctx.destination); osc.start(when); osc.stop(when + duration + .02);
  activeNodes.push(osc);
}
function highlight(col) {
  [...grid.children].forEach((el, i) => el.classList.toggle('playing', i % 16 === col));
}
function tick() {
  const beat = 60 / Number(tempo.value), now = getAudio().currentTime;
  tracks.forEach((track, row) => { if (pattern[row][step]) playNote(track, track.notes[step], beat * .22, now); });
  highlight(step); step = (step + 1) % 16;
}
function start() {
  if (playing) return;
  getAudio(); playing = true; step = 0; tick();
  timer = setInterval(tick, (60 / Number(tempo.value) / 4) * 1000);
  status.textContent = 'Playing pattern 01.';
}
function stop() {
  playing = false; if (timer) clearInterval(timer); timer = null;
  activeNodes.forEach(n => { try { n.stop(); } catch {} }); activeNodes = [];
  highlight(-1); status.textContent = 'Playback stopped.';
}
document.querySelector('#playBtn').addEventListener('click', start);
document.querySelector('#stopBtn').addEventListener('click', stop);

// VGM 1.71 writer: YM2612 (0x52/0x53) and SN76489 PSG (0x50).
function exportVGM() {
  stop();
  const bytes = new Array(0x100).fill(0);
  const u8 = n => bytes.push(n & 255);
  const u16 = n => { u8(n); u8(n >>> 8); };
  const u32at = (p, n) => { bytes[p] = n & 255; bytes[p+1] = (n>>>8)&255; bytes[p+2]=(n>>>16)&255; bytes[p+3]=(n>>>24)&255; };
  const ym = (reg, val, port=0) => { u8(port ? 0x53 : 0x52); u8(reg); u8(val); };
  const psg = val => { u8(0x50); u8(val); };
  const wait = samples => { while(samples > 0) { const n = Math.min(samples, 65535); u8(0x61); u16(n); samples -= n; } };
  // Configure all four operators for a clear, simple FM tone on channels 1 and 2.
  for (let ch = 0; ch < 2; ch++) {
    for (let op = 0; op < 4; op++) {
      const slot = [0, 8, 4, 12][op];
      ym(0x30 + slot + ch, 0x01); ym(0x40 + slot + ch, op === 0 ? 0x18 : 0x00);
      ym(0x50 + slot + ch, 0x1F); ym(0x60 + slot + ch, 0x05);
      ym(0x70 + slot + ch, 0x05); ym(0x80 + slot + ch, 0x25);
    }
    ym(0xB0 + ch, 0x07); ym(0xB4 + ch, 0xC0);
  }
  ym(0x22, 0x00); // LFO off
  const bpm = Number(tempo.value), samplesPerStep = Math.round(44100 * 60 / bpm / 4);
  for (let s = 0; s < 16; s++) {
    for (let row = 0; row < 2; row++) {
      const ch = row;
      ym(0x28, ch); // key off
      if (pattern[row][s]) {
        const midi = tracks[row].notes[s], hz = midiHz(midi);
        let block = 0, fnum = Math.round(hz * Math.pow(2, 20 - block) / 144);
        while (fnum > 2047 && block < 7) { block++; fnum = Math.round(hz * Math.pow(2, 20 - block) / 144); }
        ym(0xA0 + ch, fnum & 255); ym(0xA4 + ch, ((fnum >> 8) & 7) | (block << 3));
        ym(0x28, 0xF0 | ch);
      }
    }
    // PSG square channel 1: latch tone, then volume.
    if (pattern[2][s]) {
      const hz = midiHz(tracks[2].notes[s]), period = Math.max(1, Math.min(1023, Math.round(3579545 / (32 * hz))));
      psg(0x80 | (period & 0x0F)); psg((period >> 4) & 0x3F); psg(0x90 | 0x02);
    } else { psg(0x9F); }
    wait(samplesPerStep);
  }
  ym(0x28, 0x00); ym(0x28, 0x01); psg(0x9F); u8(0x66);
  // VGM header fields.
  bytes[0]=0x56; bytes[1]=0x67; bytes[2]=0x6D; bytes[3]=0x20;
  u32at(0x08, 0x00000171); u32at(0x18, 44100 * 4); // total samples
  u32at(0x24, bpm); u32at(0x2C, 3579545); u32at(0x30, 7670454);
  u32at(0x34, 0xCC); u32at(0x04, bytes.length - 4);
  const blob = new Blob([new Uint8Array(bytes)], {type:'application/octet-stream'});
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = 'genesis-sound-lab-pattern-01.vgm'; a.click();
  URL.revokeObjectURL(url);
  status.textContent = 'Exported VGM • 16 steps • ' + bpm + ' BPM.';
}
document.querySelector('#exportBtn').addEventListener('click', exportVGM);
