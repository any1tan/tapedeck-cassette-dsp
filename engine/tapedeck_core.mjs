/**
 * TapeDeck Analog Cassette Voice Memo & Tape Saturation Studio Pro (v1.0.0)
 * Zero-dependency deterministic audio DSP engine, WAV 16/24/32f codec,
 * Type I/II/IV magnetic tape saturation + Wow/Flutter + Dolby-B + Dead-Air Trimmer,
 * 4 deterministic exporters (.WAV, .MD, .CUE, printable J-Card .HTML),
 * and pure-BigInt RFC 8032 Ed25519 offline license verifier (verify-only public JWK).
 */

export const ENGINE_VERSION = "1.0.0";
export const PRODUCT_ID = "tapedeck-cassette-studio-pro";
export const LICENSE_TOKEN_PREFIX = "TAPEDECK";

/**
 * Verify-only Ed25519 public key (OKP JWK). Private signing scalar is never stored in repo or bundles.
 */
export const PUBLIC_ED25519_JWK = Object.freeze({
  kty: "OKP",
  crv: "Ed25519",
  x: "3Ulz4mAJXZ8kKlAFzjRWH5bPJj3mlvVrj3-s-Kxrjwg"
});

export const TAPE_FORMULATIONS = Object.freeze({
  type1: Object.freeze({
    id: "type1",
    code: "TYPE I",
    shortLabel: "Type I · Fe2O3",
    name: "Type I Ferric (Fe2O3)",
    eqStandard: "120 us Normal Bias",
    shellCode: "FE-60 NORMAL",
    drive: 2.35,
    biasAsymmetry: 0.17,
    hysteresisMix: 0.20,
    outputTrimDb: -0.6,
    headBumpHz: 86,
    headBumpGainDb: 2.7,
    headBumpQ: 1.15,
    azimuthCutoffHz: 11800,
    azimuthOffsetSamples: 1,
    hissFloorDb: -57.5,
    defaultWowRateHz: 1.15,
    defaultWowDepthMs: 1.35,
    defaultFlutterRateHz: 8.8,
    defaultFlutterDepthMs: 0.26,
    characterNote: "Warm ferric mid-bass bump, rich 2nd+3rd harmonic saturation, gentle top-end rounding."
  }),
  type2: Object.freeze({
    id: "type2",
    code: "TYPE II",
    shortLabel: "Type II · CrO2",
    name: "Type II Chrome (CrO2)",
    eqStandard: "70 us High Bias",
    shellCode: "SA-90 CHROME",
    drive: 1.78,
    biasAsymmetry: 0.11,
    hysteresisMix: 0.14,
    outputTrimDb: -0.4,
    headBumpHz: 74,
    headBumpGainDb: 1.9,
    headBumpQ: 1.25,
    azimuthCutoffHz: 15200,
    azimuthOffsetSamples: 1,
    hissFloorDb: -63.5,
    defaultWowRateHz: 0.85,
    defaultWowDepthMs: 0.90,
    defaultFlutterRateHz: 9.8,
    defaultFlutterDepthMs: 0.18,
    characterNote: "Tight chrome transient glue, crisp high-bias definition, balanced studio hiss floor."
  }),
  type4: Object.freeze({
    id: "type4",
    code: "TYPE IV",
    shortLabel: "Type IV · Metal",
    name: "Type IV Metal (IV-E)",
    eqStandard: "70 us Metal Bias",
    shellCode: "MA-XG METAL",
    drive: 1.40,
    biasAsymmetry: 0.065,
    hysteresisMix: 0.10,
    outputTrimDb: -0.2,
    headBumpHz: 62,
    headBumpGainDb: 1.4,
    headBumpQ: 1.05,
    azimuthCutoffHz: 18400,
    azimuthOffsetSamples: 0,
    hissFloorDb: -69.5,
    defaultWowRateHz: 0.65,
    defaultWowDepthMs: 0.55,
    defaultFlutterRateHz: 11.2,
    defaultFlutterDepthMs: 0.11,
    characterNote: "High-headroom metal particle tape with deep 62 Hz weight and extended studio shimmer."
  })
});

export const DEFAULT_PROCESS_OPTIONS = Object.freeze({
  formulation: "type2",
  bypass: false,
  driveScale: 1.0,
  biasScale: 1.0,
  wowRateHz: null,
  wowDepthMs: null,
  flutterRateHz: null,
  flutterDepthMs: null,
  dolbyB: true,
  trimSilence: true,
  silenceThresholdDb: -38,
  minSilenceMs: 360,
  keepPaddingMs: 90,
  spliceGapMs: 120,
  sideSplitSec: 0,
  autoSideSplit: true,
  outputBits: 16,
  tapeTitle: "Field Voice Memo Reel",
  artistName: "TapeDeck Studio",
  seed: 20270101
});

/* ============================================================================
 * 1. Utilities, Base64URL, HTML Escaping & Formatting
 * ============================================================================ */

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dbToLinear(db) {
  return Math.pow(10, db / 20);
}

export function linearToDb(lin) {
  if (!Number.isFinite(lin) || lin <= 1e-10) return -120.0;
  return 20 * Math.log10(lin);
}

export function roundTo(v, digits = 2) {
  const f = Math.pow(10, digits);
  return Math.round(v * f) / f;
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeCueString(value) {
  return String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/"/g, "'")
    .trim()
    .slice(0, 80);
}

export function formatTimeMmSs(seconds) {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

export function formatCddaTimecode(seconds) {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalFrames = Math.round(safe * 75);
  const ff = totalFrames % 75;
  const totalSecs = Math.floor(totalFrames / 75);
  const ss = totalSecs % 60;
  const mm = Math.floor(totalSecs / 60);
  return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}:${String(ff).padStart(2, "0")}`;
}

export function base64UrlEncode(input) {
  const bytes =
    typeof input === "string"
      ? new TextEncoder().encode(input)
      : input instanceof Uint8Array
      ? input
      : new Uint8Array(input);
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;
    out += alphabet[b0 >> 2];
    out += alphabet[((b0 & 3) << 4) | (b1 >> 4)];
    if (hasB1) out += alphabet[((b1 & 15) << 2) | (b2 >> 6)];
    if (hasB2) out += alphabet[b2 & 63];
  }
  return out;
}

export function base64UrlDecode(str) {
  if (typeof str !== "string" || str.length === 0 || !/^[A-Za-z0-9_-]+$/.test(str)) {
    throw new Error("Invalid base64url encoding");
  }
  if (str.length % 4 === 1) {
    throw new Error("Malformed base64url length");
  }
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const out = [];
  for (let i = 0; i < str.length; i += 4) {
    const c0 = alphabet.indexOf(str[i]);
    const c1 = alphabet.indexOf(str[i + 1]);
    const c2 = i + 2 < str.length ? alphabet.indexOf(str[i + 2]) : -1;
    const c3 = i + 3 < str.length ? alphabet.indexOf(str[i + 3]) : -1;
    if (c0 < 0 || c1 < 0 || (i + 2 < str.length && c2 < 0) || (i + 3 < str.length && c3 < 0)) {
      throw new Error("Invalid base64url character");
    }
    out.push((c0 << 2) | (c1 >> 4));
    if (c2 >= 0) out.push(((c1 & 15) << 4) | (c2 >> 2));
    if (c3 >= 0) out.push(((c2 & 3) << 6) | c3);
  }
  const bytes = new Uint8Array(out);
  if (base64UrlEncode(bytes) !== str) {
    throw new Error("Non-canonical base64url token");
  }
  return bytes;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ============================================================================
 * 2. Pure-JS RIFF/WAVE (.wav) Reader & Writer (16-bit, 24-bit, 32-bit float)
 * ============================================================================ */

export function parseWavBuffer(bufferLike) {
  const bytes =
    bufferLike instanceof Uint8Array
      ? bufferLike
      : ArrayBuffer.isView(bufferLike)
      ? new Uint8Array(bufferLike.buffer, bufferLike.byteOffset, bufferLike.byteLength)
      : new Uint8Array(bufferLike);

  if (bytes.byteLength < 44) {
    throw new Error("WAV file too small (<44 bytes)");
  }
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const wave = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff !== "RIFF" || wave !== "WAVE") {
    throw new Error("Invalid RIFF/WAVE header");
  }

  let offset = 12;
  let audioFormat = 0;
  let numChannels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= bytes.byteLength) {
    const chunkId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );
    const chunkSize = dv.getUint32(offset + 4, true);
    const payloadStart = offset + 8;

    if (chunkId === "fmt ") {
      if (chunkSize < 16 || payloadStart + 16 > bytes.byteLength) {
        throw new Error("Truncated WAV fmt chunk");
      }
      audioFormat = dv.getUint16(payloadStart, true);
      numChannels = dv.getUint16(payloadStart + 2, true);
      sampleRate = dv.getUint32(payloadStart + 4, true);
      bitsPerSample = dv.getUint16(payloadStart + 14, true);
      if (audioFormat === 0xfffe && chunkSize >= 40 && payloadStart + 40 <= bytes.byteLength) {
        audioFormat = dv.getUint16(payloadStart + 24, true);
      }
    } else if (chunkId === "data") {
      dataOffset = payloadStart;
      dataSize = Math.min(chunkSize, bytes.byteLength - payloadStart);
      break;
    }

    offset = payloadStart + chunkSize + (chunkSize & 1);
  }

  if (dataOffset < 0 || numChannels < 1 || numChannels > 2) {
    throw new Error("Unsupported WAV layout (only mono/stereo PCM/IEEE float supported)");
  }
  if (sampleRate < 8000 || sampleRate > 192000) {
    throw new Error(`Unsupported WAV sample rate: ${sampleRate} Hz`);
  }
  if (
    !(
      (audioFormat === 1 && (bitsPerSample === 16 || bitsPerSample === 24 || bitsPerSample === 32)) ||
      (audioFormat === 3 && bitsPerSample === 32)
    )
  ) {
    throw new Error(`Unsupported WAV codec: format=${audioFormat} bits=${bitsPerSample}`);
  }

  const bytesPerSample = bitsPerSample / 8;
  const frameSize = bytesPerSample * numChannels;
  const numSamples = Math.floor(dataSize / frameSize);
  const channels = Array.from({ length: numChannels }, () => new Float32Array(numSamples));

  let pos = dataOffset;
  for (let i = 0; i < numSamples; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      let s = 0;
      if (audioFormat === 3 && bitsPerSample === 32) {
        s = dv.getFloat32(pos, true);
      } else if (bitsPerSample === 16) {
        s = dv.getInt16(pos, true) / 32768;
      } else if (bitsPerSample === 24) {
        let val = bytes[pos] | (bytes[pos + 1] << 8) | (bytes[pos + 2] << 16);
        if (val & 0x800000) val |= ~0xffffff;
        s = val / 8388608;
      } else if (bitsPerSample === 32) {
        s = dv.getInt32(pos, true) / 2147483648;
      }
      channels[ch][i] = Number.isFinite(s) ? clamp(s, -1.0, 1.0) : 0;
      pos += bytesPerSample;
    }
  }

  return {
    sampleRate,
    numChannels,
    bitsPerSample,
    audioFormat,
    numSamples,
    durationSec: numSamples / sampleRate,
    channels
  };
}

export function encodeWavBuffer({ sampleRate, channels, bitsPerSample = 16 }) {
  if (!Array.isArray(channels) || channels.length < 1 || channels.length > 2) {
    throw new Error("WAV encoder supports mono or stereo channels");
  }
  if (![16, 24, 32].includes(bitsPerSample)) {
    throw new Error(`Unsupported output bit depth: ${bitsPerSample}`);
  }
  const numChannels = channels.length;
  const numSamples = channels[0].length;
  const isFloat = bitsPerSample === 32;
  const audioFormat = isFloat ? 3 : 1;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numSamples * blockAlign;
  const totalSize = 44 + dataSize;

  const out = new Uint8Array(totalSize);
  const dv = new DataView(out.buffer);

  out.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  dv.setUint32(4, 36 + dataSize, true);
  out.set([0x57, 0x41, 0x56, 0x45], 8); // WAVE
  out.set([0x66, 0x6d, 0x74, 0x20], 12); // fmt 
  dv.setUint32(16, 16, true);
  dv.setUint16(20, audioFormat, true);
  dv.setUint16(22, numChannels, true);
  dv.setUint32(24, sampleRate, true);
  dv.setUint32(28, byteRate, true);
  dv.setUint16(32, blockAlign, true);
  dv.setUint16(34, bitsPerSample, true);
  out.set([0x64, 0x61, 0x74, 0x61], 36); // data
  dv.setUint32(40, dataSize, true);

  let pos = 44;
  for (let i = 0; i < numSamples; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const s = clamp(channels[ch][i] || 0, -1.0, 1.0);
      if (bitsPerSample === 16) {
        const v = s < 0 ? Math.round(s * 32768) : Math.round(s * 32767);
        dv.setInt16(pos, clamp(v, -32768, 32767), true);
      } else if (bitsPerSample === 24) {
        const v = s < 0 ? Math.round(s * 8388608) : Math.round(s * 8388607);
        const c = clamp(v, -8388608, 8388607);
        out[pos] = c & 0xff;
        out[pos + 1] = (c >> 8) & 0xff;
        out[pos + 2] = (c >> 16) & 0xff;
      } else {
        dv.setFloat32(pos, s, true);
      }
      pos += bytesPerSample;
    }
  }
  return out;
}

/* ============================================================================
 * 3. Biquad Filters, Catmull-Rom Delay, Saturation & THD Harmonics Analyzer
 * ============================================================================ */

function designPeakingBiquad(sampleRate, freqHz, gainDb, q) {
  const f = clamp(freqHz, 20, sampleRate * 0.45);
  const A = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * f) / sampleRate;
  const cosW0 = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * Math.max(0.2, q));

  const b0 = 1 + alpha * A;
  const b1 = -2 * cosW0;
  const b2 = 1 - alpha * A;
  const a0 = 1 + alpha / A;
  const a1 = -2 * cosW0;
  const a2 = 1 - alpha / A;

  return {
    b0: b0 / a0,
    b1: b1 / a0,
    b2: b2 / a0,
    a1: a1 / a0,
    a2: a2 / a0
  };
}

function designLowpassBiquad(sampleRate, cutoffHz, q = 0.7071) {
  const f = clamp(cutoffHz, 80, sampleRate * 0.46);
  const w0 = (2 * Math.PI * f) / sampleRate;
  const cosW0 = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * Math.max(0.3, q));

  const b0 = (1 - cosW0) * 0.5;
  const b1 = 1 - cosW0;
  const b2 = (1 - cosW0) * 0.5;
  const a0 = 1 + alpha;
  const a1 = -2 * cosW0;
  const a2 = 1 - alpha;

  return {
    b0: b0 / a0,
    b1: b1 / a0,
    b2: b2 / a0,
    a1: a1 / a0,
    a2: a2 / a0
  };
}

function designHighShelfBiquad(sampleRate, freqHz, gainDb, slope = 0.85) {
  const f = clamp(freqHz, 300, sampleRate * 0.45);
  const A = Math.pow(10, gainDb / 40);
  const w0 = (2 * Math.PI * f) / sampleRate;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const alpha = (sinW0 / 2) * Math.sqrt((A + 1 / A) * (1 / slope - 1) + 2);
  const twoSqrtAAlpha = 2 * Math.sqrt(A) * alpha;

  const b0 = A * (A + 1 + (A - 1) * cosW0 + twoSqrtAAlpha);
  const b1 = -2 * A * (A - 1 + (A + 1) * cosW0);
  const b2 = A * (A + 1 + (A - 1) * cosW0 - twoSqrtAAlpha);
  const a0 = A + 1 - (A - 1) * cosW0 + twoSqrtAAlpha;
  const a1 = 2 * (A - 1 - (A + 1) * cosW0);
  const a2 = A + 1 - (A - 1) * cosW0 - twoSqrtAAlpha;

  return {
    b0: b0 / a0,
    b1: b1 / a0,
    b2: b2 / a0,
    a1: a1 / a0,
    a2: a2 / a0
  };
}

function applyBiquadInPlace(samples, coeffs) {
  let z1 = 0;
  let z2 = 0;
  const { b0, b1, b2, a1, a2 } = coeffs;
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i];
    const y = b0 * x + z1;
    z1 = b1 * x - a1 * y + z2;
    z2 = b2 * x - a2 * y;
    samples[i] = y;
  }
}

function catmullRom(ym1, y0, y1, y2, frac) {
  const f2 = frac * frac;
  const f3 = f2 * frac;
  return (
    0.5 *
    (2 * y0 +
      (-ym1 + y1) * frac +
      (2 * ym1 - 5 * y0 + 4 * y1 - y2) * f2 +
      (-ym1 + 3 * y0 - 3 * y1 + y2) * f3)
  );
}

/**
 * Exact Hann-windowed DFT harmonic distortion analyzer for pure sine / calibration probes.
 * Returns THD %, 2nd (even) & 3rd (odd) harmonic ratios relative to fundamental.
 */
export function measureSignalThd(samples, sampleRate, fundamentalHz = 1000) {
  const n = Math.min(samples.length, 32768);
  const start = Math.floor((samples.length - n) * 0.5);

  function probeMag(freq) {
    if (freq >= sampleRate * 0.48) return 0;
    const w = (2 * Math.PI * freq) / sampleRate;
    let re = 0;
    let im = 0;
    for (let i = 0; i < n; i++) {
      const win = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
      const s = samples[start + i] * win;
      const ph = w * i;
      re += s * Math.cos(ph);
      im -= s * Math.sin(ph);
    }
    return Math.hypot(re, im) / (n * 0.25);
  }

  const h1 = probeMag(fundamentalHz);
  const h2 = probeMag(fundamentalHz * 2);
  const h3 = probeMag(fundamentalHz * 3);
  const h4 = probeMag(fundamentalHz * 4);
  const h5 = probeMag(fundamentalHz * 5);
  const harmRms = Math.sqrt(h2 * h2 + h3 * h3 + h4 * h4 + h5 * h5);
  const thdPct = h1 > 1e-8 ? (harmRms / h1) * 100 : 0;

  return {
    fundamentalHz,
    fundamentalDb: roundTo(linearToDb(h1), 2),
    h2RatioPct: roundTo(h1 > 1e-8 ? (h2 / h1) * 100 : 0, 3),
    h3RatioPct: roundTo(h1 > 1e-8 ? (h3 / h1) * 100 : 0, 3),
    evenHarmonicDb: roundTo(linearToDb(Math.hypot(h2, h4)), 2),
    oddHarmonicDb: roundTo(linearToDb(Math.hypot(h3, h5)), 2),
    thdPct: roundTo(thdPct, 3)
  };
}

/* ============================================================================
 * 4. Voice-Memo Dead-Air Silence Trimmer & Side-A/Side-B Cue Splitter
 * ============================================================================ */

export function detectVoiceSegments(channels, sampleRate, options = {}) {
  const numSamples = channels[0].length;
  const numChannels = channels.length;
  const durationSec = numSamples / sampleRate;
  const thresholdLin = dbToLinear(options.silenceThresholdDb ?? -38);
  const minSilenceSamples = Math.max(1, Math.round(((options.minSilenceMs ?? 360) / 1000) * sampleRate));
  const padSamples = Math.max(0, Math.round(((options.keepPaddingMs ?? 90) / 1000) * sampleRate));
  const winSamples = Math.max(64, Math.round(0.02 * sampleRate)); // 20 ms analysis windows
  const numWins = Math.ceil(numSamples / winSamples);

  const activeMask = new Uint8Array(numWins);
  for (let w = 0; w < numWins; w++) {
    const start = w * winSamples;
    const end = Math.min(numSamples, start + winSamples);
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      let m = 0;
      for (let ch = 0; ch < numChannels; ch++) m += channels[ch][i];
      m /= numChannels;
      sumSq += m * m;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start));
    if (rms >= thresholdLin) activeMask[w] = 1;
  }

  // Raw active ranges
  const rawActive = [];
  let runStart = -1;
  for (let w = 0; w < numWins; w++) {
    if (activeMask[w] === 1 && runStart < 0) {
      runStart = w * winSamples;
    } else if (activeMask[w] === 0 && runStart >= 0) {
      rawActive.push({ start: runStart, end: w * winSamples });
      runStart = -1;
    }
  }
  if (runStart >= 0) {
    rawActive.push({ start: runStart, end: numSamples });
  }

  // Fallback if entire file is below threshold
  if (rawActive.length === 0) {
    return {
      activeRegions: [{ start: 0, end: numSamples }],
      silenceRegions: [],
      removedSilenceSec: 0,
      keptDurationSec: durationSec
    };
  }

  // Merge active ranges separated by gaps shorter than minSilenceSamples
  const merged = [];
  for (const seg of rawActive) {
    const paddedStart = Math.max(0, seg.start - padSamples);
    const paddedEnd = Math.min(numSamples, seg.end + padSamples);
    if (merged.length === 0) {
      merged.push({ start: paddedStart, end: paddedEnd });
    } else {
      const prev = merged[merged.length - 1];
      if (paddedStart - prev.end < minSilenceSamples) {
        prev.end = Math.max(prev.end, paddedEnd);
      } else {
        merged.push({ start: paddedStart, end: paddedEnd });
      }
    }
  }

  // Identify removed dead-air silence regions
  const silenceRegions = [];
  let cursor = 0;
  for (const seg of merged) {
    if (seg.start > cursor) {
      silenceRegions.push({
        startSample: cursor,
        endSample: seg.start,
        startSec: roundTo(cursor / sampleRate, 3),
        endSec: roundTo(seg.start / sampleRate, 3),
        durationSec: roundTo((seg.start - cursor) / sampleRate, 3)
      });
    }
    cursor = seg.end;
  }
  if (cursor < numSamples) {
    silenceRegions.push({
      startSample: cursor,
      endSample: numSamples,
      startSec: roundTo(cursor / sampleRate, 3),
      endSec: roundTo(numSamples / sampleRate, 3),
      durationSec: roundTo((numSamples - cursor) / sampleRate, 3)
    });
  }

  const keptSamples = merged.reduce((acc, s) => acc + (s.end - s.start), 0);
  const removedSamples = Math.max(0, numSamples - keptSamples);

  return {
    activeRegions: merged,
    silenceRegions,
    removedSilenceSec: roundTo(removedSamples / sampleRate, 3),
    keptDurationSec: roundTo(keptSamples / sampleRate, 3)
  };
}

function spliceActiveRegions(channels, sampleRate, activeRegions, spliceGapMs = 120) {
  const numChannels = channels.length;
  const fadeSamples = Math.max(16, Math.round(0.008 * sampleRate)); // 8 ms cosine edge
  const gapSamples = Math.max(0, Math.round((spliceGapMs / 1000) * sampleRate));

  let totalOutSamples = 0;
  for (let idx = 0; idx < activeRegions.length; idx++) {
    totalOutSamples += activeRegions[idx].end - activeRegions[idx].start;
    if (idx + 1 < activeRegions.length) totalOutSamples += gapSamples;
  }

  const outChannels = Array.from({ length: numChannels }, () => new Float32Array(totalOutSamples));
  const chapterOffsets = [];
  let writePos = 0;

  for (let idx = 0; idx < activeRegions.length; idx++) {
    const seg = activeRegions[idx];
    const segLen = seg.end - seg.start;
    const edge = Math.min(fadeSamples, Math.floor(segLen / 4));

    const startOut = writePos;
    for (let i = 0; i < segLen; i++) {
      let env = 1.0;
      if (i < edge) {
        env = 0.5 * (1 - Math.cos((Math.PI * i) / edge));
      } else if (i >= segLen - edge) {
        const tail = segLen - 1 - i;
        env = 0.5 * (1 - Math.cos((Math.PI * tail) / edge));
      }
      for (let ch = 0; ch < numChannels; ch++) {
        outChannels[ch][writePos + i] = channels[ch][seg.start + i] * env;
      }
    }
    chapterOffsets.push({
      startSample: startOut,
      endSample: startOut + segLen,
      origStartSec: roundTo(seg.start / sampleRate, 3),
      origEndSec: roundTo(seg.end / sampleRate, 3)
    });
    writePos += segLen;
    if (idx + 1 < activeRegions.length) {
      writePos += gapSamples;
    }
  }

  return { channels: outChannels, chapterOffsets };
}

/* ============================================================================
 * 5. Main Analog Cassette DSP Pipeline
 * ============================================================================ */

function computeStats(channels) {
  let peak = 0;
  let sumSq = 0;
  let count = 0;
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i++) {
      const v = Math.abs(ch[i]);
      if (v > peak) peak = v;
      sumSq += ch[i] * ch[i];
    }
    count += ch.length;
  }
  const rms = Math.sqrt(sumSq / Math.max(1, count));
  return {
    peakLin: peak,
    peakDbfs: roundTo(linearToDb(peak), 2),
    rmsDbfs: roundTo(linearToDb(rms), 2)
  };
}

function buildWaveformPeaks(channels, bins = 96) {
  const n = channels[0].length;
  const numChannels = channels.length;
  const peaks = new Array(bins).fill(0);
  if (n === 0) return peaks;
  const step = n / bins;
  for (let b = 0; b < bins; b++) {
    const s0 = Math.floor(b * step);
    const s1 = Math.max(s0 + 1, Math.min(n, Math.floor((b + 1) * step)));
    let maxVal = 0;
    for (let i = s0; i < s1; i++) {
      let m = 0;
      for (let ch = 0; ch < numChannels; ch++) m += Math.abs(channels[ch][i]);
      m /= numChannels;
      if (m > maxVal) maxVal = m;
    }
    peaks[b] = roundTo(clamp(maxVal, 0, 1), 4);
  }
  return peaks;
}

export function processTapeAudio(wavInput, userOptions = {}) {
  const wav =
    wavInput instanceof Uint8Array || wavInput instanceof ArrayBuffer || ArrayBuffer.isView(wavInput)
      ? parseWavBuffer(wavInput)
      : wavInput;

  const opts = { ...DEFAULT_PROCESS_OPTIONS, ...userOptions };
  const formulation = TAPE_FORMULATIONS[opts.formulation] || TAPE_FORMULATIONS.type2;
  const sampleRate = wav.sampleRate;
  const numChannels = wav.channels.length;
  const inputStats = computeStats(wav.channels);
  const inputDurationSec = wav.channels[0].length / sampleRate;

  // Step 1: Dead-air detection and optional silence trimming
  const segAnalysis = detectVoiceSegments(wav.channels, sampleRate, opts);
  let workingChannels;
  let chapterOffsets;

  if (opts.trimSilence && segAnalysis.silenceRegions.length > 0 && segAnalysis.activeRegions.length > 0) {
    const spliced = spliceActiveRegions(
      wav.channels,
      sampleRate,
      segAnalysis.activeRegions,
      opts.spliceGapMs
    );
    workingChannels = spliced.channels;
    chapterOffsets = spliced.chapterOffsets;
  } else {
    workingChannels = wav.channels.map((ch) => new Float32Array(ch));
    chapterOffsets = segAnalysis.activeRegions.map((seg) => ({
      startSample: seg.start,
      endSample: seg.end,
      origStartSec: roundTo(seg.start / sampleRate, 3),
      origEndSec: roundTo(seg.end / sampleRate, 3)
    }));
  }

  const outLen = workingChannels[0].length;
  const trimmedDurationSec = outLen / sampleRate;
  const actualRemovedSec = Math.max(0, roundTo(inputDurationSec - trimmedDurationSec, 3));

  // Resolve Wow/Flutter bounded rates and depths
  const wowRateHz = clamp(
    opts.wowRateHz !== null && opts.wowRateHz !== undefined
      ? Number(opts.wowRateHz)
      : formulation.defaultWowRateHz,
    0.5,
    2.2
  );
  const flutterRateHz = clamp(
    opts.flutterRateHz !== null && opts.flutterRateHz !== undefined
      ? Number(opts.flutterRateHz)
      : formulation.defaultFlutterRateHz,
    6.5,
    13.0
  );
  const wowDepthMs = clamp(
    opts.wowDepthMs !== null && opts.wowDepthMs !== undefined
      ? Number(opts.wowDepthMs)
      : formulation.defaultWowDepthMs,
    0,
    3.5
  );
  const flutterDepthMs = clamp(
    opts.flutterDepthMs !== null && opts.flutterDepthMs !== undefined
      ? Number(opts.flutterDepthMs)
      : formulation.defaultFlutterDepthMs,
    0,
    0.65
  );

  const drive = clamp(formulation.drive * (opts.driveScale ?? 1.0), 0.5, 4.5);
  const biasOffset = clamp(formulation.biasAsymmetry * (opts.biasScale ?? 1.0), 0.0, 0.45);
  const hysteresisMix = formulation.hysteresisMix;
  const outputTrimLin = dbToLinear(formulation.outputTrimDb);
  const hissBaseLin = dbToLinear(formulation.hissFloorDb);

  const peakDelayMs = wowDepthMs + flutterDepthMs;
  const maxDelaySlope =
    2 * Math.PI * (wowRateHz * (wowDepthMs / 1000) + flutterRateHz * (flutterDepthMs / 1000));
  const peakPitchDriftCents = opts.bypass
    ? 0
    : roundTo(1200 * Math.log2(1 + maxDelaySlope), 2);

  let harmonicResidualEnergy = 0;
  let signalPostSatEnergy = 0;
  let dolbyAvgAttenDb = 0;

  if (!opts.bypass) {
    // Step 2: Asymmetric tanh hysteresis magnetic saturation (even + odd harmonics)
    const biasDc = Math.tanh(biasOffset);
    const normGain = 1 / Math.max(0.25, Math.tanh(drive));

    for (let ch = 0; ch < numChannels; ch++) {
      const buf = workingChannels[ch];
      let magState = 0;
      let dcBlockX = 0;
      let dcBlockY = 0;
      const dcR = 0.996;

      for (let i = 0; i < buf.length; i++) {
        const x = buf[i];
        magState = (1 - hysteresisMix) * x + hysteresisMix * magState;
        const pre = 0.72 * x + 0.28 * magState;
        const satRaw = (Math.tanh(pre * drive + biasOffset) - biasDc) * normGain * outputTrimLin;
        // 1-pole DC blocker keeps zero-mean output while preserving asymmetric even harmonics
        const y = satRaw - dcBlockX + dcR * dcBlockY;
        dcBlockX = satRaw;
        dcBlockY = y;
        buf[i] = y;

        const diff = y - x * outputTrimLin;
        harmonicResidualEnergy += diff * diff;
        signalPostSatEnergy += y * y;
      }
    }

    // Step 3: 60-110 Hz Head-Bump resonant biquad + HF Azimuth roll-off filter
    const headBumpCoeffs = designPeakingBiquad(
      sampleRate,
      formulation.headBumpHz,
      formulation.headBumpGainDb,
      formulation.headBumpQ
    );
    const azimuthCoeffs = designLowpassBiquad(sampleRate, formulation.azimuthCutoffHz, 0.72);

    for (let ch = 0; ch < numChannels; ch++) {
      applyBiquadInPlace(workingChannels[ch], headBumpCoeffs);
      applyBiquadInPlace(workingChannels[ch], azimuthCoeffs);
    }

    // Optional subtle 1-sample stereo azimuth micro-skew on R channel
    if (numChannels === 2 && formulation.azimuthOffsetSamples > 0) {
      const right = workingChannels[1];
      const shift = formulation.azimuthOffsetSamples;
      for (let i = right.length - 1; i >= shift; i--) {
        right[i] = right[i - shift];
      }
      for (let i = 0; i < shift; i++) right[i] = 0;
    }

    // Step 4: Dual-LFO Wow (0.5-2.2 Hz) & Flutter (6.5-13 Hz) Cubic Fractional Delay
    if (peakDelayMs > 0.001) {
      const wowAmpSamp = (wowDepthMs / 1000) * sampleRate;
      const flutAmpSamp = (flutterDepthMs / 1000) * sampleRate;
      const centerDelay = Math.ceil(wowAmpSamp + flutAmpSamp + 4);
      const bufSize = 4096;
      const bufMask = bufSize - 1;
      const wowInc = (2 * Math.PI * wowRateHz) / sampleRate;
      const flutInc = (2 * Math.PI * flutterRateHz) / sampleRate;

      for (let ch = 0; ch < numChannels; ch++) {
        const src = workingChannels[ch];
        const dst = new Float32Array(outLen);
        const ring = new Float32Array(bufSize);
        let wIdx = 0;
        const chPhaseOffset = ch * 0.14;

        for (let i = 0; i < outLen + centerDelay; i++) {
          const inSample = i < outLen ? src[i] : 0;
          ring[wIdx] = inSample;

          if (i >= centerDelay) {
            const outIdx = i - centerDelay;
            const mod =
              wowAmpSamp * Math.sin(outIdx * wowInc + chPhaseOffset) +
              flutAmpSamp * Math.sin(outIdx * flutInc + chPhaseOffset * 1.7);
            const delaySamp = clamp(centerDelay + mod, 2, bufSize - 4);
            const readPos = wIdx - delaySamp;
            const idx0 = Math.floor(readPos);
            const frac = readPos - idx0;

            const ym1 = ring[(idx0 - 1) & bufMask];
            const y0 = ring[idx0 & bufMask];
            const y1 = ring[(idx0 + 1) & bufMask];
            const y2 = ring[(idx0 + 2) & bufMask];

            dst[outIdx] = catmullRom(ym1, y0, y1, y2, frac);
          }

          wIdx = (wIdx + 1) & bufMask;
        }
        workingChannels[ch] = dst;
      }
    }

    // Step 5: Deterministic Tape Hiss + Dolby-B Style Dynamic High-Shelf Hiss Gate
    const rand = mulberry32((opts.seed ?? 20270101) ^ (formulation.headBumpHz << 8));
    const dolbyShelfClosed = designHighShelfBiquad(sampleRate, 2600, -8.5, 0.85);
    const atkCoeff = Math.exp(-1 / (0.008 * sampleRate));
    const relCoeff = Math.exp(-1 / (0.085 * sampleRate));
    let gateSum = 0;

    for (let ch = 0; ch < numChannels; ch++) {
      const buf = workingChannels[ch];
      let pinkState = 0;
      let env = 0;
      let z1 = 0;
      let z2 = 0;
      const { b0, b1, b2, a1, a2 } = dolbyShelfClosed;

      for (let i = 0; i < buf.length; i++) {
        const dry = buf[i];
        const absDry = Math.abs(dry);
        env = absDry > env ? atkCoeff * env + (1 - atkCoeff) * absDry : relCoeff * env + (1 - relCoeff) * absDry;

        // Deterministic tape oxide hiss (slightly bright high-emphasis pink noise)
        const white = rand() * 2 - 1;
        pinkState = 0.72 * pinkState + 0.28 * white;
        const oxideNoise = (0.45 * white + 0.55 * pinkState) * hissBaseLin;

        const withHiss = dry + oxideNoise;
        if (opts.dolbyB) {
          // Envelope opens high shelf when voice/program is active; closes (-8.5 dB > 2.6 kHz) in quiet tails
          const openRatio = clamp((linearToDb(env + 1e-9) + 52) / 26, 0, 1);
          const closedY = b0 * withHiss + z1;
          z1 = b1 * withHiss - a1 * closedY + z2;
          z2 = b2 * withHiss - a2 * closedY;
          buf[i] = clamp(openRatio * withHiss + (1 - openRatio) * closedY, -0.995, 0.995);
          gateSum += (1 - openRatio) * 8.5;
        } else {
          buf[i] = clamp(withHiss, -0.995, 0.995);
        }
      }
    }
    dolbyAvgAttenDb = opts.dolbyB ? roundTo(gateSum / Math.max(1, outLen * numChannels), 2) : 0;
  }

  const outputStats = computeStats(workingChannels);
  const harmonicWarmthPct = opts.bypass
    ? 0
    : roundTo(clamp(Math.sqrt(harmonicResidualEnergy / Math.max(1e-9, signalPostSatEnergy)) * 100, 0, 99.9), 2);

  // Build Side-A / Side-B Chapters
  const splitThresholdSec =
    opts.sideSplitSec > 0
      ? opts.sideSplitSec
      : opts.autoSideSplit && chapterOffsets.length >= 2
      ? trimmedDurationSec * 0.5
      : trimmedDurationSec + 1;

  const chapters = chapterOffsets.map((c, idx) => {
    const startSec = roundTo(c.startSample / sampleRate, 3);
    const endSec = roundTo(c.endSample / sampleRate, 3);
    let segPeak = 0;
    let segSq = 0;
    let segCount = 0;
    for (let ch = 0; ch < numChannels; ch++) {
      const buf = workingChannels[ch];
      for (let i = c.startSample; i < Math.min(c.endSample, buf.length); i++) {
        const a = Math.abs(buf[i]);
        if (a > segPeak) segPeak = a;
        segSq += buf[i] * buf[i];
        segCount++;
      }
    }
    const side = idx === 0 ? "A" : startSec >= splitThresholdSec ? "B" : "A";
    return {
      index: idx + 1,
      side,
      title: `Take ${String(idx + 1).padStart(2, "0")} · Side ${side}`,
      startSec,
      endSec,
      durationSec: roundTo(endSec - startSec, 3),
      origStartSec: c.origStartSec,
      origEndSec: c.origEndSec,
      cddaIndex: formatCddaTimecode(startSec),
      peakDbfs: roundTo(linearToDb(segPeak), 2),
      rmsDbfs: roundTo(linearToDb(Math.sqrt(segSq / Math.max(1, segCount))), 2)
    };
  });

  const sideAChapters = chapters.filter((c) => c.side === "A");
  const sideBChapters = chapters.filter((c) => c.side === "B");

  return {
    engineVersion: ENGINE_VERSION,
    formulation,
    bypass: Boolean(opts.bypass),
    sampleRate,
    numChannels,
    bitsPerSample: opts.outputBits || 16,
    numSamples: outLen,
    channels: workingChannels,
    settings: {
      formulationId: formulation.id,
      drive: roundTo(drive, 2),
      biasOffset: roundTo(biasOffset, 3),
      headBumpHz: formulation.headBumpHz,
      headBumpGainDb: formulation.headBumpGainDb,
      azimuthCutoffHz: formulation.azimuthCutoffHz,
      wowRateHz: roundTo(wowRateHz, 2),
      wowDepthMs: roundTo(wowDepthMs, 2),
      flutterRateHz: roundTo(flutterRateHz, 2),
      flutterDepthMs: roundTo(flutterDepthMs, 2),
      dolbyB: Boolean(opts.dolbyB),
      trimSilence: Boolean(opts.trimSilence),
      silenceThresholdDb: opts.silenceThresholdDb
    },
    metrics: {
      inputDurationSec: roundTo(inputDurationSec, 3),
      outputDurationSec: roundTo(trimmedDurationSec, 3),
      removedSilenceSec: actualRemovedSec,
      deadAirSavedPct:
        inputDurationSec > 0 ? roundTo((actualRemovedSec / inputDurationSec) * 100, 1) : 0,
      silenceSpansRemoved: opts.trimSilence ? segAnalysis.silenceRegions.length : 0,
      inputPeakDbfs: inputStats.peakDbfs,
      outputPeakDbfs: outputStats.peakDbfs,
      inputRmsDbfs: inputStats.rmsDbfs,
      outputRmsDbfs: outputStats.rmsDbfs,
      harmonicWarmthPct,
      peakPitchDriftCents,
      peakDelayMs: roundTo(peakDelayMs, 2),
      hissFloorDbfs: roundTo(formulation.hissFloorDb - (opts.dolbyB ? 6.0 : 0), 1),
      dolbyAvgAttenDb,
      sideACount: sideAChapters.length,
      sideBCount: sideBChapters.length
    },
    silenceRegions: segAnalysis.silenceRegions,
    chapters,
    waveformInput: buildWaveformPeaks(wav.channels, 96),
    waveformOutput: buildWaveformPeaks(workingChannels, 96)
  };
}

/* ============================================================================
 * 6. Deterministic Sample Synthesizers (Zero External Assets)
 * ============================================================================ */

/**
 * Generates a realistic 6.4 s mono/stereo Voice Memo with 4 formant-rich spoken takes
 * separated by clear dead-air room pauses (0.85 s & 1.05 s) to test Dead-Air Trimming + Side A/B Cues.
 */
export function generateVoiceMemoSample(sampleRate = 44100) {
  const durationSec = 6.4;
  const n = Math.round(durationSec * sampleRate);
  const ch0 = new Float32Array(n);
  const rand = mulberry32(441002027);

  // 4 spoken voice-memo takes with explicit dead-air gaps between them
  const takes = [
    { start: 0.25, end: 1.25, f0: 142, formants: [540, 1480, 2550] },
    { start: 2.05, end: 2.90, f0: 158, formants: [620, 1720, 2780] },
    { start: 3.75, end: 4.55, f0: 134, formants: [490, 1340, 2410] },
    { start: 5.40, end: 6.20, f0: 150, formants: [580, 1610, 2680] }
  ];

  // Gentle room tone (-62 dBFS) across full timeline
  for (let i = 0; i < n; i++) {
    ch0[i] = (rand() * 2 - 1) * 0.00075;
  }

  for (const tk of takes) {
    const s0 = Math.floor(tk.start * sampleRate);
    const s1 = Math.min(n, Math.floor(tk.end * sampleRate));
    const len = s1 - s0;
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const prog = i / Math.max(1, len);
      // Syllable cadence envelope (3-4 syllables per take)
      const edgeEnv = Math.sin(Math.PI * clamp(prog, 0, 1));
      const syllable = 0.55 + 0.45 * Math.pow(Math.abs(Math.sin(Math.PI * t * 4.4)), 0.7);
      const pitchBend = tk.f0 * (1 + 0.06 * Math.sin(2 * Math.PI * t * 1.8));
      const ph = 2 * Math.PI * pitchBend * t;

      const voice =
        0.46 * Math.sin(ph) +
        0.28 * Math.sin(2 * ph + 0.4) +
        0.16 * Math.sin(2 * Math.PI * tk.formants[0] * t) * 0.55 +
        0.11 * Math.sin(2 * Math.PI * tk.formants[1] * t) * 0.45 +
        0.05 * Math.sin(2 * Math.PI * tk.formants[2] * t) * 0.35;

      ch0[s0 + i] += voice * edgeEnv * syllable * 0.62;
    }
  }

  return {
    title: "Field Voice Memo + Dead-Air Trim",
    artist: "Walkman Pocket Reporter",
    sampleRate,
    numChannels: 1,
    bitsPerSample: 16,
    audioFormat: 1,
    numSamples: n,
    durationSec,
    channels: [ch0]
  };
}

/**
 * Generates a 4.0 s stereo 48 kHz Type II CrO2 Analog Synth Loop (warm bass + stereo Rhodes/Juno chords)
 * to showcase stereo tape saturation, 74 Hz head-bump glue, Wow/Flutter shimmer & Dolby-B.
 */
export function generateCrO2SynthLoopSample(sampleRate = 48000) {
  const durationSec = 4.0;
  const n = Math.round(durationSec * sampleRate);
  const left = new Float32Array(n);
  const right = new Float32Array(n);

  // 2 bars of 120 BPM chords (Fmaj7 -> Em7 -> Dm7 -> Cmaj9)
  const chords = [
    { start: 0.0, end: 1.0, bass: 87.31, notes: [174.61, 220.0, 261.63, 329.63] },
    { start: 1.0, end: 2.0, bass: 82.41, notes: [164.81, 196.0, 246.94, 293.66] },
    { start: 2.0, end: 3.0, bass: 73.42, notes: [146.83, 174.61, 220.0, 261.63] },
    { start: 3.0, end: 4.0, bass: 65.41, notes: [130.81, 196.0, 246.94, 293.66] }
  ];

  for (const ch of chords) {
    const s0 = Math.floor(ch.start * sampleRate);
    const s1 = Math.min(n, Math.floor(ch.end * sampleRate));
    for (let i = s0; i < s1; i++) {
      const lt = (i - s0) / sampleRate;
      const env = Math.min(1, lt / 0.025) * Math.exp(-lt * 1.45);
      const bassEnv = Math.min(1, lt / 0.012) * Math.exp(-lt * 2.1);
      const bassSig =
        (0.68 * Math.sin(2 * Math.PI * ch.bass * lt) +
          0.22 * Math.sin(2 * Math.PI * ch.bass * 2 * lt)) *
        bassEnv *
        0.34;

      let lSum = bassSig;
      let rSum = bassSig;
      for (let k = 0; k < ch.notes.length; k++) {
        const f = ch.notes[k];
        const detuneL = 1 - 0.0022 * (k % 2 === 0 ? 1 : -1);
        const detuneR = 1 + 0.0022 * (k % 2 === 0 ? 1 : -1);
        const voiceL =
          Math.sin(2 * Math.PI * f * detuneL * lt) +
          0.24 * Math.sin(4 * Math.PI * f * detuneL * lt);
        const voiceR =
          Math.sin(2 * Math.PI * f * detuneR * lt + 0.35) +
          0.24 * Math.sin(4 * Math.PI * f * detuneR * lt + 0.35);
        const panL = k % 2 === 0 ? 0.68 : 0.42;
        const panR = k % 2 === 0 ? 0.42 : 0.68;
        lSum += voiceL * panL * env * 0.14;
        rSum += voiceR * panR * env * 0.14;
      }

      left[i] = clamp(lSum, -0.88, 0.88);
      right[i] = clamp(rSum, -0.88, 0.88);
    }
  }

  return {
    title: "Type II CrO2 Analog Synth Loop",
    artist: "Cassette Deck Sessions",
    sampleRate,
    numChannels: 2,
    bitsPerSample: 24,
    audioFormat: 1,
    numSamples: n,
    durationSec,
    channels: [left, right]
  };
}

/* ============================================================================
 * 7. Four Deterministic Exporters (.WAV, .MD, .CUE, Printable J-Card .HTML)
 * ============================================================================ */

export function exportProcessedWav(result, bitsPerSample = null) {
  const depth = bitsPerSample || result.bitsPerSample || 16;
  return encodeWavBuffer({
    sampleRate: result.sampleRate,
    channels: result.channels,
    bitsPerSample: depth
  });
}

export function exportJCardMarkdown(result, meta = {}) {
  const title = meta.title || "TapeDeck Cassette Master";
  const artist = meta.artist || "TapeDeck Studio";
  const dateStr = meta.date || "2027-01-01";
  const f = result.formulation;
  const m = result.metrics;
  const s = result.settings;

  const lines = [
    `# ${title} — Cassette J-Card Tracklist & Master Ledger`,
    "",
    `- **Artist / Recorder**: ${artist}`,
    `- **Tape Formulation**: ${f.name} (\`${f.shellCode}\` · ${f.eqStandard})`,
    `- **Master Format**: ${result.sampleRate} Hz · ${result.numChannels === 2 ? "Stereo" : "Mono"} · ${result.bitsPerSample}-bit WAV`,
    `- **Engine Version**: TapeDeck Pro v${result.engineVersion} · Date: ${dateStr}`,
    "",
    "## Analog Calibration Summary",
    "",
    "| Parameter | Measured / Calibrated Value |",
    "| --- | --- |",
    `| Input / Output Duration | ${formatTimeMmSs(m.inputDurationSec)} -> ${formatTimeMmSs(m.outputDurationSec)} (${m.removedSilenceSec.toFixed(2)}s dead-air trimmed, -${m.deadAirSavedPct}%) |`,
    `| Peak Level (In / Out) | ${m.inputPeakDbfs.toFixed(2)} dBFS -> ${m.outputPeakDbfs.toFixed(2)} dBFS |`,
    `| RMS Level (In / Out) | ${m.inputRmsDbfs.toFixed(2)} dBFS -> ${m.outputRmsDbfs.toFixed(2)} dBFS |`,
    `| Hysteresis Saturation | Drive ${s.drive.toFixed(2)}x · Bias +${s.biasOffset.toFixed(3)} · Harmonic Warmth ${m.harmonicWarmthPct.toFixed(2)}% |`,
    `| Playback Head-Bump & Azimuth | +${s.headBumpGainDb.toFixed(1)} dB @ ${s.headBumpHz} Hz · LPF ${s.azimuthCutoffHz} Hz |`,
    `| Wow & Flutter Modulation | Wow ${s.wowRateHz} Hz (${s.wowDepthMs} ms) · Flutter ${s.flutterRateHz} Hz (${s.flutterDepthMs} ms) · Peak Drift +/-${m.peakPitchDriftCents} cents |`,
    `| Dolby-B High-Shelf Hiss Gate | ${s.dolbyB ? `Active (-${m.dolbyAvgAttenDb.toFixed(1)} dB avg gate)` : "Bypassed"} · Floor ${m.hissFloorDbfs} dBFS |`,
    "",
    "## Side A & Side B Tracklist",
    "",
    "| Track | Side | Chapter Title | Start (MM:SS) | 75fps CUE Index | Duration | Peak dBFS |",
    "| --- | --- | --- | --- | --- | --- | --- |"
  ];

  for (const ch of result.chapters) {
    lines.push(
      `| ${String(ch.index).padStart(2, "0")} | Side ${ch.side} | ${ch.title} | ${formatTimeMmSs(ch.startSec)} | \`${ch.cddaIndex}\` | ${ch.durationSec.toFixed(2)}s | ${ch.peakDbfs.toFixed(1)} dBFS |`
    );
  }

  lines.push("");
  return lines.join("\n") + "\n";
}

export function exportCddaCueSheet(result, meta = {}) {
  const title = sanitizeCueString(meta.title || "TapeDeck Cassette Master");
  const performer = sanitizeCueString(meta.artist || "TapeDeck Studio");
  const wavFilename = sanitizeCueString(meta.wavFilename || "tapedeck-master.wav");
  const f = result.formulation;

  const lines = [
    `REM GENERATOR "TapeDeck Cassette Voice Studio Pro v${result.engineVersion}"`,
    `REM TAPE_FORMULATION "${f.code} ${f.shellCode} (${f.eqStandard})"`,
    `REM CALIBRATION "WOW=${result.settings.wowRateHz}Hz/${result.settings.wowDepthMs}ms FLUTTER=${result.settings.flutterRateHz}Hz/${result.settings.flutterDepthMs}ms DOLBY_B=${result.settings.dolbyB ? "ON" : "OFF"}"`,
    `PERFORMER "${performer}"`,
    `TITLE "${title}"`,
    `FILE "${wavFilename}" WAVE`
  ];

  const list =
    result.chapters.length > 0
      ? result.chapters
      : [
          {
            index: 1,
            side: "A",
            title: "Side A Master",
            startSec: 0,
            cddaIndex: "00:00:00"
          }
        ];

  for (let i = 0; i < list.length; i++) {
    const ch = list[i];
    const trackNo = String(i + 1).padStart(2, "0");
    lines.push(`  TRACK ${trackNo} AUDIO`);
    lines.push(`    TITLE "${sanitizeCueString(ch.title)}"`);
    lines.push(`    PERFORMER "${performer}"`);
    lines.push(`    REM SIDE "${ch.side}"`);
    lines.push(`    INDEX 01 ${formatCddaTimecode(ch.startSec)}`);
  }

  return lines.join("\n") + "\n";
}

/**
 * Generates a CSP-safe, 100% HTML-escaped printable Philips Compact Cassette J-Card Insert Sleeve.
 * Exact physical fold geometry:
 *   Back Short Flap: 25 mm x 101.5 mm
 *   Spine:           13 mm x 101.5 mm
 *   Front Cover:     65 mm x 101.5 mm
 *   Total Sleeve:   103 mm x 101.5 mm
 */
export function exportPrintableJCardHtml(result, meta = {}) {
  const safeTitle = escapeHtml(meta.title || "TapeDeck Cassette Master");
  const safeArtist = escapeHtml(meta.artist || "TapeDeck Studio");
  const safeDate = escapeHtml(meta.date || "2027-01-01");
  const f = result.formulation;
  const m = result.metrics;
  const s = result.settings;

  const sideA = result.chapters.filter((c) => c.side === "A");
  const sideB = result.chapters.filter((c) => c.side === "B");

  const renderTrackList = (items, emptyLabel) => {
    if (items.length === 0) {
      return `<li class="jc-empty">${escapeHtml(emptyLabel)}</li>`;
    }
    return items
      .map(
        (ch) =>
          `<li><span class="jc-num">${escapeHtml(String(ch.index).padStart(2, "0"))}</span><span class="jc-name">${escapeHtml(ch.title)}</span><span class="jc-time">${escapeHtml(formatTimeMmSs(ch.startSec))}</span></li>`
      )
      .join("");
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none';">
<title>${safeTitle} — Printable Cassette J-Card Sleeve (103mm x 101.5mm)</title>
<style>
@page { size: A4 landscape; margin: 14mm; }
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 20mm 14mm;
  background: #EAE6DF;
  color: #1B1918;
  font-family: "IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif;
}
.sheet-note {
  max-width: 120mm;
  margin: 0 auto 8mm;
  font-size: 9pt;
  color: #544D46;
  display: flex;
  justify-content: space-between;
  border-bottom: 0.3mm solid #C5BEB2;
  padding-bottom: 2mm;
}
.jcard-frame {
  width: 103mm;
  height: 101.5mm;
  margin: 0 auto;
  background: #F6F3EC;
  border: 0.35mm solid #1B1918;
  display: grid;
  grid-template-columns: 25mm 13mm 65mm;
  box-shadow: 0 4mm 10mm rgba(27, 25, 24, 0.14);
}
.panel {
  height: 101.5mm;
  padding: 4mm 3mm;
  position: relative;
  overflow: hidden;
}
.flap {
  border-right: 0.3mm dashed #8B8278;
  background: #ECE7DE;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  font-size: 6.2pt;
}
.spine {
  border-right: 0.3mm dashed #8B8278;
  background: #1B1918;
  color: #EAE6DF;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  padding: 4mm 1.2mm;
}
.spine-code {
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  font-size: 6.5pt;
  letter-spacing: 0.08em;
  color: #E06D1A;
  font-weight: 700;
}
.spine-title {
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  font-size: 8.5pt;
  font-weight: 700;
  letter-spacing: 0.04em;
  max-height: 70mm;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.front {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 5mm;
  background: linear-gradient(180deg, #F6F3EC 0%, #EFEAE0 100%);
}
.front-band {
  height: 3.5mm;
  background: #E06D1A;
  margin: -5mm -5mm 3mm -5mm;
}
.front-kicker {
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  font-size: 6.5pt;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: #A64322;
}
.front-title {
  margin: 1.5mm 0 1mm;
  font-size: 13pt;
  line-height: 1.15;
  font-weight: 700;
  color: #1B1918;
}
.front-artist {
  font-size: 8.5pt;
  color: #544D46;
  margin-bottom: 3mm;
}
.spec-pill {
  display: inline-block;
  border: 0.3mm solid #1B1918;
  padding: 0.8mm 2mm;
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  font-size: 6.2pt;
  font-weight: 700;
  background: #1B1918;
  color: #EAE6DF;
}
.side-block {
  margin-top: 2.5mm;
}
.side-head {
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  font-size: 6.5pt;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #E06D1A;
  border-bottom: 0.25mm solid #C5BEB2;
  padding-bottom: 0.6mm;
  margin-bottom: 1.2mm;
}
ul.jc-list {
  list-style: none;
  margin: 0;
  padding: 0;
  font-size: 6.6pt;
  line-height: 1.45;
}
ul.jc-list li {
  display: flex;
  justify-content: space-between;
  gap: 1.5mm;
}
.jc-num {
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  color: #8B8278;
}
.jc-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.jc-time {
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  color: #1B1918;
}
.jc-empty {
  color: #8B8278;
  font-style: italic;
}
.front-foot {
  border-top: 0.25mm solid #C5BEB2;
  padding-top: 2mm;
  display: flex;
  justify-content: space-between;
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  font-size: 6pt;
  color: #544D46;
}
.flap-kv {
  margin: 0;
  line-height: 1.45;
}
.flap-kv dt {
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  font-size: 5.5pt;
  color: #7A7168;
  text-transform: uppercase;
}
.flap-kv dd {
  margin: 0 0 1.8mm 0;
  font-weight: 600;
  color: #1B1918;
}
@media print {
  body { background: #FFFFFF; padding: 0; }
  .sheet-note { display: none; }
  .jcard-frame { box-shadow: none; }
}
</style>
</head>
<body>
  <div class="sheet-note">
    <span>Philips Compact Cassette J-Card Insert · 103 mm x 101.5 mm (Fold on dashed lines: 25 mm / 13 mm / 65 mm)</span>
    <span>${safeDate}</span>
  </div>
  <div class="jcard-frame">
    <section class="panel flap" aria-label="Back Short Flap">
      <dl class="flap-kv">
        <dt>Stock</dt><dd>${escapeHtml(f.shellCode)}</dd>
        <dt>Bias EQ</dt><dd>${escapeHtml(f.eqStandard)}</dd>
        <dt>Dolby-B</dt><dd>${s.dolbyB ? "ON (-8.5 dB shelf)" : "OFF"}</dd>
        <dt>Wow / Flut</dt><dd>${escapeHtml(String(s.wowRateHz))} / ${escapeHtml(String(s.flutterRateHz))} Hz</dd>
        <dt>Trimmed</dt><dd>-${escapeHtml(m.removedSilenceSec.toFixed(2))}s dead-air</dd>
        <dt>Length</dt><dd>${escapeHtml(formatTimeMmSs(m.outputDurationSec))}</dd>
      </dl>
      <div>TAPEDECK PRO<br>v${escapeHtml(result.engineVersion)}</div>
    </section>
    <section class="panel spine" aria-label="Cassette Spine">
      <div class="spine-code">${escapeHtml(f.code)}</div>
      <div class="spine-title">${safeTitle} — ${safeArtist}</div>
      <div class="spine-code">${escapeHtml(String(result.sampleRate / 1000))}k</div>
    </section>
    <section class="panel front" aria-label="Front Cover">
      <div>
        <div class="front-band"></div>
        <div class="front-kicker">${escapeHtml(f.name)}</div>
        <h1 class="front-title">${safeTitle}</h1>
        <div class="front-artist">${safeArtist}</div>
        <span class="spec-pill">${escapeHtml(f.shellCode)} · ${escapeHtml(String(result.bitsPerSample))}-BIT</span>
        <div class="side-block">
          <div class="side-head">SIDE A (${escapeHtml(String(sideA.length))})</div>
          <ul class="jc-list">${renderTrackList(sideA, "Continuous Side A Program")}</ul>
        </div>
        <div class="side-block">
          <div class="side-head">SIDE B (${escapeHtml(String(sideB.length))})</div>
          <ul class="jc-list">${renderTrackList(sideB, "Single-Sided Voice Tape")}</ul>
        </div>
      </div>
      <div class="front-foot">
        <span>PEAK ${escapeHtml(m.outputPeakDbfs.toFixed(1))} dBFS</span>
        <span>WARMTH ${escapeHtml(m.harmonicWarmthPct.toFixed(1))}%</span>
        <span>${safeDate}</span>
      </div>
    </section>
  </div>
</body>
</html>
`;
}

/* ============================================================================
 * 8. Pure-BigInt RFC 8032 Ed25519 Offline License Verifier (Verify-Only)
 * ============================================================================ */

const SHA512_K = [
  0x428a2f98d728ae22n, 0x7137449123ef65cdn, 0xb5c0fbcfec4d3b2fn, 0xe9b5dba58189dbbcn,
  0x3956c25bf348b538n, 0x59f111f1b605d019n, 0x923f82a4af194f9bn, 0xab1c5ed5da6d8118n,
  0xd807aa98a3030242n, 0x12835b0145706fben, 0x243185be4ee4b28cn, 0x550c7dc3d5ffb4e2n,
  0x72be5d74f27b896fn, 0x80deb1fe3b1696b1n, 0x9bdc06a725c71235n, 0xc19bf174cf692694n,
  0xe49b69c19ef14ad2n, 0xefbe4786384f25e3n, 0x0fc19dc68b8cd5b5n, 0x240ca1cc77ac9c65n,
  0x2de92c6f592b0275n, 0x4a7484aa6ea6e483n, 0x5cb0a9dcbd41fbd4n, 0x76f988da831153b5n,
  0x983e5152ee66dfabn, 0xa831c66d2db43210n, 0xb00327c898fb213fn, 0xbf597fc7beef0ee4n,
  0xc6e00bf33da88fc2n, 0xd5a79147930aa725n, 0x06ca6351e003826fn, 0x142929670a0e6e70n,
  0x27b70a8546d22ffcn, 0x2e1b21385c26c926n, 0x4d2c6dfc5ac42aedn, 0x53380d139d95b3dfn,
  0x650a73548baf63den, 0x766a0abb3c77b2a8n, 0x81c2c92e47edaee6n, 0x92722c851482353bn,
  0xa2bfe8a14cf10364n, 0xa81a664bbc423001n, 0xc24b8b70d0f89791n, 0xc76c51a30654be30n,
  0xd192e819d6ef5218n, 0xd69906245565a910n, 0xf40e35855771202an, 0x106aa07032bbd1b8n,
  0x19a4c116b8d2d0c8n, 0x1e376c085141ab53n, 0x2748774cdf8eeb99n, 0x34b0bcb5e19b48a8n,
  0x391c0cb3c5c95a63n, 0x4ed8aa4ae3418acbn, 0x5b9cca4f7763e373n, 0x682e6ff3d6b2b8a3n,
  0x748f82ee5defb2fcn, 0x78a5636f43172f60n, 0x84c87814a1f0ab72n, 0x8cc702081a6439ecn,
  0x90befffa23631e28n, 0xa4506cebde82bde9n, 0xbef9a3f7b2c67915n, 0xc67178f2e372532bn,
  0xca273eceea26619cn, 0xd186b8c721c0c207n, 0xeada7dd6cde0eb1en, 0xf57d4f7fee6ed178n,
  0x06f067aa72176fban, 0x0a637dc5a2c898a6n, 0x113f9804bef90daen, 0x1b710b35131c471bn,
  0x28db77f523047d84n, 0x32caab7b40c72493n, 0x3c9ebe0a15c9bebcn, 0x431d67c49c100d4cn,
  0x4cc5d4becb3e42b6n, 0x597f299cfc657e2an, 0x5fcb6fab3ad6faecn, 0x6c44198c4a475817n
];

const MASK64 = 0xffffffffffffffffn;
function rotr64(x, n) {
  return ((x >> BigInt(n)) | ((x << BigInt(64 - n)) & MASK64)) & MASK64;
}

function sha512(data) {
  const msg = data instanceof Uint8Array ? data : new Uint8Array(data);
  const bitLen = BigInt(msg.length) * 8n;
  const padLen = ((112 - ((msg.length + 1) % 128)) + 128) % 128;
  const total = new Uint8Array(msg.length + 1 + padLen + 16);
  total.set(msg, 0);
  total[msg.length] = 0x80;
  const dv = new DataView(total.buffer);
  dv.setBigUint64(total.length - 16, bitLen >> 64n, false);
  dv.setBigUint64(total.length - 8, bitLen & MASK64, false);

  let h0 = 0x6a09e667f3bcc908n;
  let h1 = 0xbb67ae8584caa73bn;
  let h2 = 0x3c6ef372fe94f82bn;
  let h3 = 0xa54ff53a5f1d36f1n;
  let h4 = 0x510e527fade682d1n;
  let h5 = 0x9b05688c2b3e6c1fn;
  let h6 = 0x1f83d9abfb41bd6bn;
  let h7 = 0x5be0cd19137e2179n;

  const w = new Array(80);
  for (let off = 0; off < total.length; off += 128) {
    for (let i = 0; i < 16; i++) {
      w[i] = dv.getBigUint64(off + i * 8, false);
    }
    for (let i = 16; i < 80; i++) {
      const s0 = rotr64(w[i - 15], 1) ^ rotr64(w[i - 15], 8) ^ (w[i - 15] >> 7n);
      const s1 = rotr64(w[i - 2], 19) ^ rotr64(w[i - 2], 61) ^ (w[i - 2] >> 6n);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) & MASK64;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 80; i++) {
      const S1 = rotr64(e, 14) ^ rotr64(e, 18) ^ rotr64(e, 41);
      const ch = (e & f) ^ ((~e & MASK64) & g);
      const temp1 = (h + S1 + ch + SHA512_K[i] + w[i]) & MASK64;
      const S0 = rotr64(a, 28) ^ rotr64(a, 34) ^ rotr64(a, 39);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) & MASK64;

      h = g; g = f; f = e;
      e = (d + temp1) & MASK64;
      d = c; c = b; b = a;
      a = (temp1 + temp2) & MASK64;
    }
    h0 = (h0 + a) & MASK64; h1 = (h1 + b) & MASK64;
    h2 = (h2 + c) & MASK64; h3 = (h3 + d) & MASK64;
    h4 = (h4 + e) & MASK64; h5 = (h5 + f) & MASK64;
    h6 = (h6 + g) & MASK64; h7 = (h7 + h) & MASK64;
  }

  const out = new Uint8Array(64);
  const odv = new DataView(out.buffer);
  [h0, h1, h2, h3, h4, h5, h6, h7].forEach((val, idx) => odv.setBigUint64(idx * 8, val, false));
  return out;
}

const ED_P = (1n << 255n) - 19n;
const ED_L = (1n << 252n) + 27742317777372353535851937790883648493n;
const ED_D = 37095705934669439343138083508754565189542113879843219016388785533085940283555n;
const ED_I = 19681161376707505956807079304988542015446066515923890162744021073123829784752n;

function modP(a) {
  const r = a % ED_P;
  return r >= 0n ? r : r + ED_P;
}

function powMod(base, exp, mod) {
  let res = 1n;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) res = (res * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return res;
}

function invModP(a) {
  return powMod(a, ED_P - 2n, ED_P);
}

const ED_GY = modP(4n * invModP(5n));
function recoverX(y, sign) {
  if (y >= ED_P) return null;
  const y2 = modP(y * y);
  const u = modP(y2 - 1n);
  const v = modP(ED_D * y2 + 1n);
  const x2 = modP(u * invModP(v));
  let x = powMod(x2, (ED_P + 3n) / 8n, ED_P);
  if (modP(x * x - x2) !== 0n) {
    x = modP(x * ED_I);
  }
  if (modP(x * x - x2) !== 0n) return null;
  if (x === 0n && sign === 1n) return null;
  if ((x & 1n) !== sign) x = ED_P - x;
  return x;
}

const ED_GX = recoverX(ED_GY, 0n);
const ED_BASE = [ED_GX, ED_GY, 1n, modP(ED_GX * ED_GY)];
const ED_NEUTRAL = [0n, 1n, 1n, 0n];

function pointAdd(P, Q) {
  const [X1, Y1, Z1, T1] = P;
  const [X2, Y2, Z2, T2] = Q;
  const A = modP((Y1 - X1) * (Y2 - X2));
  const B = modP((Y1 + X1) * (Y2 + X2));
  const C = modP(T1 * 2n * ED_D * T2);
  const D = modP(Z1 * 2n * Z2);
  const E = modP(B - A);
  const F = modP(D - C);
  const G = modP(D + C);
  const H = modP(B + A);
  return [modP(E * F), modP(G * H), modP(F * G), modP(E * H)];
}

function scalarMult(point, scalar) {
  let R = ED_NEUTRAL;
  let Q = point;
  let s = scalar;
  while (s > 0n) {
    if (s & 1n) R = pointAdd(R, Q);
    Q = pointAdd(Q, Q);
    s >>= 1n;
  }
  return R;
}

function pointEqual(P, Q) {
  const [X1, Y1, Z1] = P;
  const [X2, Y2, Z2] = Q;
  return modP(X1 * Z2 - X2 * Z1) === 0n && modP(Y1 * Z2 - Y2 * Z1) === 0n;
}

function bytesToBigIntLE(bytes) {
  let acc = 0n;
  for (let i = bytes.length - 1; i >= 0; i--) {
    acc = (acc << 8n) | BigInt(bytes[i]);
  }
  return acc;
}

function decodePoint(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== 32) return null;
  const copy = new Uint8Array(bytes);
  const sign = BigInt((copy[31] >> 7) & 1);
  copy[31] &= 0x7f;
  const y = bytesToBigIntLE(copy);
  const x = recoverX(y, sign);
  if (x === null) return null;
  return [x, y, 1n, modP(x * y)];
}

export function verifyEd25519Raw(signatureBytes, messageBytes, publicKeyBytes) {
  if (
    !(signatureBytes instanceof Uint8Array) ||
    signatureBytes.length !== 64 ||
    !(publicKeyBytes instanceof Uint8Array) ||
    publicKeyBytes.length !== 32
  ) {
    return false;
  }
  const A = decodePoint(publicKeyBytes);
  if (!A) return false;
  const RBytes = signatureBytes.slice(0, 32);
  const SBytes = signatureBytes.slice(32, 64);
  const R = decodePoint(RBytes);
  if (!R) return false;
  const S = bytesToBigIntLE(SBytes);
  if (S >= ED_L) return false;

  const msg = messageBytes instanceof Uint8Array ? messageBytes : new Uint8Array(messageBytes);
  const hashInput = new Uint8Array(64 + msg.length);
  hashInput.set(RBytes, 0);
  hashInput.set(publicKeyBytes, 32);
  hashInput.set(msg, 64);

  const k = bytesToBigIntLE(sha512(hashInput)) % ED_L;
  const lhs = scalarMult(ED_BASE, S);
  const rhs = pointAdd(R, scalarMult(A, k));
  return pointEqual(lhs, rhs);
}

export async function verifyProLicenseKey(token, pubJwk = PUBLIC_ED25519_JWK) {
  try {
    if (!pubJwk || typeof pubJwk !== "object") {
      return { valid: false, reason: "missing_public_jwk" };
    }
    if (Object.prototype.hasOwnProperty.call(pubJwk, "d")) {
      return { valid: false, reason: "private_jwk_rejected" };
    }
    if (pubJwk.kty !== "OKP" || pubJwk.crv !== "Ed25519" || typeof pubJwk.x !== "string") {
      return { valid: false, reason: "invalid_public_jwk_format" };
    }
    if (typeof token !== "string") {
      return { valid: false, reason: "invalid_token_type" };
    }

    const trimmed = token.trim();
    const parts = trimmed.split(".");
    if (parts.length !== 3 || parts[0] !== LICENSE_TOKEN_PREFIX) {
      return { valid: false, reason: "invalid_token_prefix" };
    }

    const payloadBytes = base64UrlDecode(parts[1]);
    const sigBytes = base64UrlDecode(parts[2]);
    const pubBytes = base64UrlDecode(pubJwk.x);
    if (sigBytes.length !== 64 || pubBytes.length !== 32) {
      return { valid: false, reason: "invalid_crypto_length" };
    }

    const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const sigOk = verifyEd25519Raw(sigBytes, signingInput, pubBytes);
    if (!sigOk) {
      return { valid: false, reason: "signature_verification_failed" };
    }

    const payload = JSON.parse(new TextDecoder().decode(payloadBytes));
    if (payload.product !== PRODUCT_ID || payload.tier !== "pro") {
      return { valid: false, reason: "product_or_tier_mismatch" };
    }

    return {
      valid: true,
      tier: "pro",
      payload
    };
  } catch (err) {
    return {
      valid: false,
      reason: err && err.message ? err.message : "verification_error"
    };
  }
}
