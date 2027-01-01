import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  ENGINE_VERSION,
  PUBLIC_ED25519_JWK,
  TAPE_FORMULATIONS,
  encodeWavBuffer,
  exportCddaCueSheet,
  exportJCardMarkdown,
  exportPrintableJCardHtml,
  exportProcessedWav,
  formatCddaTimecode,
  generateCrO2SynthLoopSample,
  generateVoiceMemoSample,
  measureSignalThd,
  parseWavBuffer,
  processTapeAudio,
  verifyProLicenseKey
} from "../engine/tapedeck_core.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CLI_PATH = path.join(ROOT, "cli", "tapedeck-cli.mjs");

function makeSineWav(freqHz, sampleRate = 48000, durationSec = 0.6, amp = 0.55, numChannels = 1) {
  const n = Math.round(sampleRate * durationSec);
  const channels = [];
  for (let ch = 0; ch < numChannels; ch++) {
    const buf = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      buf[i] = amp * Math.sin((2 * Math.PI * freqHz * i) / sampleRate + ch * 0.2);
    }
    channels.push(buf);
  }
  return { sampleRate, numChannels, channels };
}

function rms(arr, start = 0) {
  let sum = 0;
  let c = 0;
  for (let i = start; i < arr.length; i++) {
    sum += arr[i] * arr[i];
    c++;
  }
  return Math.sqrt(sum / Math.max(1, c));
}

test("Verify-only PUBLIC_ED25519_JWK exposes zero private scalar and rejects private JWK input", async () => {
  assert.equal(ENGINE_VERSION, "1.0.0");
  assert.equal(PUBLIC_ED25519_JWK.kty, "OKP");
  assert.equal(PUBLIC_ED25519_JWK.crv, "Ed25519");
  const privField = String.fromCharCode(100);
  assert.equal(Object.prototype.hasOwnProperty.call(PUBLIC_ED25519_JWK, privField), false);
  const res = await verifyProLicenseKey("TAPEDECK.abc.def", { ...PUBLIC_ED25519_JWK, [privField]: "blocked" });
  assert.equal(res.valid, false);
  assert.equal(res.reason, "private_jwk_rejected");
});

test("Pure-JS RIFF/WAVE codec roundtrips 16-bit, 24-bit, and 32-bit float mono/stereo cleanly", () => {
  for (const [bits, sr, ch, tol] of [
    [16, 44100, 1, 1e-4],
    [24, 48000, 2, 1e-6],
    [32, 48000, 2, 1e-6]
  ]) {
    const orig = makeSineWav(440, sr, 0.15, 0.7, ch);
    const bytes = encodeWavBuffer({ sampleRate: sr, channels: orig.channels, bitsPerSample: bits });
    const parsed = parseWavBuffer(bytes);
    assert.equal(parsed.sampleRate, sr);
    assert.equal(parsed.numChannels, ch);
    assert.equal(parsed.bitsPerSample, bits);
    let maxErr = 0;
    for (let i = 0; i < parsed.numSamples; i++) {
      maxErr = Math.max(maxErr, Math.abs(parsed.channels[0][i] - orig.channels[0][i]));
    }
    assert.ok(maxErr < tol, `bits=${bits} maxErr=${maxErr}`);
  }
  assert.throws(() => parseWavBuffer(new Uint8Array(10)), /too small/);
});

test("Asymmetric tanh hysteresis follows Type I > Type II > Type IV > Bypass THD hierarchy with even + odd harmonics", () => {
  const probe = makeSineWav(1000, 48000, 0.8, 0.55, 1);
  const thd = {};
  for (const key of ["bypass", "type1", "type2", "type4"]) {
    const r = processTapeAudio(probe, {
      formulation: key === "bypass" ? "type2" : key,
      bypass: key === "bypass",
      trimSilence: false,
      wowDepthMs: 0,
      flutterDepthMs: 0,
      dolbyB: false
    });
    thd[key] = measureSignalThd(r.channels[0], 48000, 1000);
  }
  assert.ok(thd.bypass.thdPct < 0.01);
  assert.ok(thd.type1.h2RatioPct > 3.0 && thd.type1.h3RatioPct > 5.0);
  assert.ok(thd.type1.thdPct > thd.type2.thdPct);
  assert.ok(thd.type2.thdPct > thd.type4.thdPct);
  assert.ok(thd.type4.thdPct > thd.bypass.thdPct);
});

test("Head-bump resonant biquad boosts 85 Hz bass and IEC azimuth LPF separates Type I vs Type IV at 15 kHz", () => {
  const low = makeSineWav(85, 48000, 0.4, 0.2, 1);
  const bypassLow = processTapeAudio(low, { bypass: true, trimSilence: false });
  const t1Low = processTapeAudio(low, { formulation: "type1", trimSilence: false, wowDepthMs: 0, flutterDepthMs: 0, dolbyB: false });
  assert.ok(rms(t1Low.channels[0], 4000) > rms(bypassLow.channels[0], 4000) * 1.15);

  const hi = makeSineWav(15000, 48000, 0.35, 0.25, 1);
  const t1Hi = processTapeAudio(hi, { formulation: "type1", trimSilence: false, wowDepthMs: 0, flutterDepthMs: 0, dolbyB: false });
  const t4Hi = processTapeAudio(hi, { formulation: "type4", trimSilence: false, wowDepthMs: 0, flutterDepthMs: 0, dolbyB: false });
  assert.ok(rms(t1Hi.channels[0], 2000) < rms(t4Hi.channels[0], 2000) * 0.75);
});

test("Catmull-Rom wow/flutter preserves sample length, stays deterministic, and Dolby-B reduces idle hiss floor", () => {
  const vm = generateVoiceMemoSample(44100);
  const a = processTapeAudio(vm, { formulation: "type2", trimSilence: true, dolbyB: true });
  const b = processTapeAudio(vm, { formulation: "type2", trimSilence: true, dolbyB: true });
  assert.equal(a.channels[0].length, b.channels[0].length);
  for (let i = 0; i < a.channels[0].length; i++) assert.equal(a.channels[0][i], b.channels[0][i]);

  const quiet = { sampleRate: 48000, numChannels: 1, channels: [new Float32Array(24000)] };
  const off = processTapeAudio(quiet, { formulation: "type1", trimSilence: false, dolbyB: false });
  const on = processTapeAudio(quiet, { formulation: "type1", trimSilence: false, dolbyB: true });
  assert.ok(rms(on.channels[0], 4000) < rms(off.channels[0], 4000) * 0.85);
  assert.ok(on.metrics.dolbyAvgAttenDb > 4.0);
});

test("Dead-air voice-memo trimmer splits 4 takes across Side A/B and 4 exporters produce valid XSS-safe outputs", () => {
  const vm = generateVoiceMemoSample(44100);
  const res = processTapeAudio(vm, { formulation: "type2", trimSilence: true, autoSideSplit: true, outputBits: 24 });
  assert.ok(res.metrics.deadAirSavedPct >= 25.0);
  assert.equal(res.chapters.length, 4);
  assert.ok(res.metrics.sideACount >= 2 && res.metrics.sideBCount >= 2);
  assert.equal(formatCddaTimecode(61.5), "01:01:38");

  const wavBytes = exportProcessedWav(res, 24);
  assert.equal(parseWavBuffer(wavBytes).bitsPerSample, 24);

  const md = exportJCardMarkdown(res, { title: "Field Reel", artist: "TapeDeck" });
  assert.ok(md.includes("Type II Chrome (CrO2)") && md.includes("Side B"));

  const cue = exportCddaCueSheet(res, { title: "Field Reel", wavFilename: "master.wav" });
  assert.ok(cue.includes('FILE "master.wav" WAVE') && cue.includes("INDEX 01 00:00:00"));

  const html = exportPrintableJCardHtml(res, { title: '<script>alert(1)</script>', artist: 'A & "B"' });
  assert.ok(html.includes("default-src 'none'"));
  assert.ok(!html.includes("<script>alert(1)</script>"));
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(html.includes("width: 103mm") && html.includes("height: 101.5mm"));

  const synth = generateCrO2SynthLoopSample(48000);
  assert.equal(synth.numChannels, 2);
  assert.equal(Object.keys(TAPE_FORMULATIONS).length, 3);
});

test("POSIX CLI process, trim, export, and jcard commands execute cleanly end-to-end", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tapedeck-oss-"));
  try {
    const inWav = path.join(tmpDir, "memo.wav");
    const sample = generateVoiceMemoSample(44100);
    fs.writeFileSync(inWav, encodeWavBuffer({ sampleRate: 44100, channels: sample.channels, bitsPerSample: 16 }));

    const outWav = path.join(tmpDir, "out.wav");
    const proc = spawnSync(process.execPath, [CLI_PATH, "process", inWav, "--type", "type2", "--bits", "24", "-o", outWav, "--json"], { encoding: "utf8" });
    assert.equal(proc.status, 0, proc.stderr);
    const meta = JSON.parse(proc.stdout);
    assert.equal(meta.formulation, "type2");
    assert.ok(fs.existsSync(outWav) && fs.statSync(outWav).size > 44);

    const outCue = path.join(tmpDir, "out.cue");
    const exp = spawnSync(process.execPath, [CLI_PATH, "export", inWav, "--format", "cue", "--type", "type1", "-o", outCue], { encoding: "utf8" });
    assert.equal(exp.status, 0, exp.stderr);
    assert.ok(fs.readFileSync(outCue, "utf8").includes("TRACK 01 AUDIO"));

    const outHtml = path.join(tmpDir, "jcard.html");
    const jc = spawnSync(process.execPath, [CLI_PATH, "jcard", inWav, "--type", "type2", "--title", "Studio Reel", "-o", outHtml], { encoding: "utf8" });
    assert.equal(jc.status, 0, jc.stderr);
    assert.ok(fs.readFileSync(outHtml, "utf8").includes("103mm"));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
