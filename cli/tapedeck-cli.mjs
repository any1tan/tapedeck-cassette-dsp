#!/usr/bin/env node
/**
 * TapeDeck Analog Cassette Voice Memo & Tape Saturation Studio Pro — POSIX CLI (v1.0.0)
 * Commands:
 *   process <input.wav> [--type type1|type2|type4] [--no-trim] [--no-dolby] [--bits 16|24|32] [-o out.wav] [--json]
 *   trim    <input.wav> [--threshold -38] [--min-silence 360] [-o out.wav] [--json]
 *   jcard   <input.wav> [--type type1|type2|type4] [--title "..."] [--artist "..."] [-o sleeve.html] [--json]
 *   export  <input.wav> --format wav|md|cue|html [--type type1|type2|type4] [-o out]
 *   verify-key <TAPEDECK....> [--json]
 */
import fs from "node:fs";
import path from "node:path";
import {
  ENGINE_VERSION,
  PUBLIC_ED25519_JWK,
  TAPE_FORMULATIONS,
  exportCddaCueSheet,
  exportJCardMarkdown,
  exportPrintableJCardHtml,
  exportProcessedWav,
  parseWavBuffer,
  processTapeAudio,
  verifyProLicenseKey
} from "../engine/tapedeck_core.mjs";

function printHelp() {
  process.stdout.write(
    [
      `TapeDeck Cassette Voice Studio Pro CLI v${ENGINE_VERSION} (100% offline DSP)`,
      "",
      "Usage:",
      "  tapedeck process <input.wav> [--type type1|type2|type4] [--no-trim] [--no-dolby] [--bypass]",
      "                               [--bits 16|24|32] [--wow <ms>] [--flutter <ms>] [--drive <x>]",
      "                               [--title <name>] [--artist <name>] [-o <out.wav>] [--json]",
      "  tapedeck trim <input.wav> [--threshold <-38>] [--min-silence <360>] [-o <out.wav>] [--json]",
      "  tapedeck jcard <input.wav> [--type type1|type2|type4] [--title <name>] [--artist <name>] [-o <sleeve.html>] [--json]",
      "  tapedeck export <input.wav> --format wav|md|cue|html [--type type1|type2|type4] [--no-trim] [--bits 16|24|32] [-o <out>]",
      "  tapedeck verify-key <TAPEDECK....> [--json]",
      ""
    ].join("\n")
  );
}

function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (tok === "--help" || tok === "-h") {
      flags.help = true;
    } else if (tok === "--json") {
      flags.json = true;
    } else if (tok === "--no-trim") {
      flags.noTrim = true;
    } else if (tok === "--no-dolby") {
      flags.noDolby = true;
    } else if (tok === "--bypass") {
      flags.bypass = true;
    } else if (tok.startsWith("--") || tok === "-o") {
      const key = tok === "-o" ? "output" : tok.slice(2);
      const val = argv[i + 1];
      if (val === undefined) throw new Error(`Missing value for ${tok}`);
      flags[key] = val;
      i++;
    } else {
      positionals.push(tok);
    }
  }
  return { positionals, flags };
}

function loadInputWav(filePath) {
  if (!filePath) throw new Error("Missing input WAV path");
  if (!fs.existsSync(filePath)) throw new Error(`Input file not found: ${filePath}`);
  const raw = fs.readFileSync(filePath);
  return parseWavBuffer(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
}

function buildDspOptions(flags, overrides = {}) {
  const formulation = flags.type || "type2";
  if (!TAPE_FORMULATIONS[formulation]) {
    throw new Error(`Invalid tape formulation "${formulation}". Use type1, type2, or type4.`);
  }
  const bits = flags.bits ? Number(flags.bits) : 16;
  if (![16, 24, 32].includes(bits)) {
    throw new Error(`Invalid bit depth "${flags.bits}". Use 16, 24, or 32.`);
  }
  const opts = {
    formulation,
    bypass: Boolean(flags.bypass),
    dolbyB: !flags.noDolby,
    trimSilence: !flags.noTrim,
    outputBits: bits,
    ...overrides
  };
  if (flags.wow !== undefined) opts.wowDepthMs = Number(flags.wow);
  if (flags.flutter !== undefined) opts.flutterDepthMs = Number(flags.flutter);
  if (flags.drive !== undefined) opts.driveScale = Number(flags.drive);
  if (flags.threshold !== undefined) opts.silenceThresholdDb = Number(flags.threshold);
  if (flags["min-silence"] !== undefined) opts.minSilenceMs = Number(flags["min-silence"]);
  return opts;
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv.includes("--help") || argv.includes("-h")) {
    printHelp();
    process.exit(0);
  }

  const cmd = argv[0];
  const { positionals, flags } = parseArgs(argv.slice(1));

  if (cmd === "verify-key") {
    const token = positionals[0];
    if (!token) {
      process.stderr.write("Usage: tapedeck verify-key <TAPEDECK....> [--json]\n");
      process.exit(2);
    }
    const res = await verifyProLicenseKey(token, PUBLIC_ED25519_JWK);
    if (flags.json) {
      process.stdout.write(JSON.stringify(res, null, 2) + "\n");
    } else if (res.valid) {
      process.stdout.write(
        `VALID PRO KEY · product=${res.payload.product} order=${res.payload.orderRef}\n`
      );
    } else {
      process.stderr.write(`INVALID KEY · reason=${res.reason}\n`);
    }
    process.exit(res.valid ? 0 : 2);
  }

  if (cmd === "process") {
    const inFile = positionals[0];
    const wav = loadInputWav(inFile);
    const opts = buildDspOptions(flags);
    const result = processTapeAudio(wav, opts);
    const outPath = flags.output;
    let outBytes = 0;
    if (outPath) {
      const encoded = exportProcessedWav(result, opts.outputBits);
      fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
      fs.writeFileSync(outPath, encoded);
      outBytes = encoded.byteLength;
    }
    const summary = {
      command: "process",
      formulation: result.formulation.id,
      bypass: result.bypass,
      sampleRate: result.sampleRate,
      numChannels: result.numChannels,
      outputBits: opts.outputBits,
      outputPath: outPath || null,
      outputBytes: outBytes,
      metrics: result.metrics,
      chapters: result.chapters
    };
    if (flags.json) {
      process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
    } else {
      process.stdout.write(
        `TapeDeck ${result.formulation.code} · ${result.metrics.inputDurationSec}s -> ${result.metrics.outputDurationSec}s (trimmed ${result.metrics.removedSilenceSec}s) · Peak ${result.metrics.outputPeakDbfs} dBFS · Warmth ${result.metrics.harmonicWarmthPct}%` +
          (outPath ? ` · wrote ${outPath} (${outBytes} bytes)` : "") +
          "\n"
      );
    }
    process.exit(0);
  }

  if (cmd === "trim") {
    const inFile = positionals[0];
    const wav = loadInputWav(inFile);
    const opts = buildDspOptions(flags, {
      bypass: true,
      trimSilence: true
    });
    const result = processTapeAudio(wav, opts);
    const outPath = flags.output;
    let outBytes = 0;
    if (outPath) {
      const encoded = exportProcessedWav(result, opts.outputBits);
      fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
      fs.writeFileSync(outPath, encoded);
      outBytes = encoded.byteLength;
    }
    const summary = {
      command: "trim",
      inputDurationSec: result.metrics.inputDurationSec,
      outputDurationSec: result.metrics.outputDurationSec,
      removedSilenceSec: result.metrics.removedSilenceSec,
      deadAirSavedPct: result.metrics.deadAirSavedPct,
      chaptersCount: result.chapters.length,
      outputPath: outPath || null,
      outputBytes: outBytes
    };
    if (flags.json) {
      process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
    } else {
      process.stdout.write(
        `Trimmed dead-air: ${summary.inputDurationSec}s -> ${summary.outputDurationSec}s (-${summary.removedSilenceSec}s / -${summary.deadAirSavedPct}%) · ${summary.chaptersCount} takes` +
          (outPath ? ` · wrote ${outPath}` : "") +
          "\n"
      );
    }
    process.exit(0);
  }

  if (cmd === "jcard") {
    const inFile = positionals[0];
    const wav = loadInputWav(inFile);
    const opts = buildDspOptions(flags);
    const result = processTapeAudio(wav, opts);
    const meta = {
      title: flags.title || path.basename(inFile, path.extname(inFile)),
      artist: flags.artist || "TapeDeck Studio"
    };
    const html = exportPrintableJCardHtml(result, meta);
    if (flags.output) {
      fs.mkdirSync(path.dirname(path.resolve(flags.output)), { recursive: true });
      fs.writeFileSync(flags.output, html, "utf8");
      if (flags.json) {
        process.stdout.write(
          JSON.stringify({ command: "jcard", outputPath: flags.output, bytes: Buffer.byteLength(html) }) + "\n"
        );
      } else {
        process.stdout.write(`Wrote printable Philips J-Card sleeve to ${flags.output} (${Buffer.byteLength(html)} bytes)\n`);
      }
    } else {
      process.stdout.write(html);
    }
    process.exit(0);
  }

  if (cmd === "export") {
    const inFile = positionals[0];
    const fmt = (flags.format || "").toLowerCase();
    if (!["wav", "md", "cue", "html"].includes(fmt)) {
      throw new Error(`Invalid or missing --format "${fmt}". Use wav, md, cue, or html.`);
    }
    const wav = loadInputWav(inFile);
    const opts = buildDspOptions(flags);
    const result = processTapeAudio(wav, opts);
    const baseName = path.basename(inFile, path.extname(inFile));
    const meta = {
      title: flags.title || baseName,
      artist: flags.artist || "TapeDeck Studio",
      wavFilename: `${baseName}-${result.formulation.id}.wav`
    };

    let payload;
    if (fmt === "wav") {
      payload = exportProcessedWav(result, opts.outputBits);
    } else if (fmt === "md") {
      payload = exportJCardMarkdown(result, meta);
    } else if (fmt === "cue") {
      payload = exportCddaCueSheet(result, meta);
    } else {
      payload = exportPrintableJCardHtml(result, meta);
    }

    if (flags.output) {
      fs.mkdirSync(path.dirname(path.resolve(flags.output)), { recursive: true });
      fs.writeFileSync(flags.output, payload);
      const byteLen = typeof payload === "string" ? Buffer.byteLength(payload, "utf8") : payload.byteLength;
      if (flags.json) {
        process.stdout.write(
          JSON.stringify({ command: "export", format: fmt, outputPath: flags.output, bytes: byteLen }) + "\n"
        );
      } else {
        process.stdout.write(`Exported ${fmt.toUpperCase()} to ${flags.output} (${byteLen} bytes)\n`);
      }
    } else if (fmt === "wav") {
      process.stdout.write(Buffer.from(payload));
    } else {
      process.stdout.write(payload);
    }
    process.exit(0);
  }

  process.stderr.write(`Unknown command: ${cmd}\n`);
  printHelp();
  process.exit(1);
}

main().catch((err) => {
  process.stderr.write(`ERROR: ${err.message}\n`);
  process.exit(1);
});
