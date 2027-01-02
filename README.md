# TapeDeck Analog Cassette DSP Engine & CLI (`tapedeck-cassette-dsp`)

Zero-dependency offline **analog cassette DSP engine and POSIX CLI** implementing **asymmetric `tanh` magnetic hysteresis saturation**, **playback head-bump peaking biquad EQ (`62–86 Hz`)**, **IEC Type I / Type II CrO2 / Type IV Metal high-frequency roll-off**, **4-point Catmull-Rom fractional delay-line wow & flutter**, **Dolby-B envelope-tracking high-shelf hiss reduction**, **dead-air voice-memo silence trimming**, and **four deterministic exporters (`.WAV`, `.MD`, `75 fps` `.CUE`, printable Philips `103 mm × 101.5 mm` J-Card `.HTML`)**.

- **Zero Runtime Dependencies & Pure-JS RIFF/WAVE Codec**: Runs on stock Node.js `>= 20` (`node:fs`, `node:path`) with zero native add-ons, zero external `npm` packages, and zero telemetry. Reads and writes 16-bit PCM, 24-bit PCM, and 32-bit IEEE float `.wav` files (including `WAVE_FORMAT_EXTENSIBLE`) at 44.1 kHz and 48 kHz (mono and stereo).
- **3 Calibrated IEC Magnetic Formulations**:
  - **Type I Ferric (`Fe2O3`, `120 us`)**: `2.35x` drive, `+0.170` bias asymmetry, `86 Hz` (`+2.7 dB`) head-bump, `11.8 kHz` azimuth roll-off, rich even (2nd) + odd (3rd) harmonic warmth.
  - **Type II Chrome (`CrO2`, `70 us`)**: `1.78x` drive, `+0.110` bias asymmetry, `74 Hz` (`+1.9 dB`) tight punch, `15.2 kHz` high-bias roll-off, balanced studio glue.
  - **Type IV Metal (`MA-XG`, `70 us`)**: `1.40x` drive, `+0.065` bias asymmetry, `62 Hz` (`+1.4 dB`) low-end weight, `18.4 kHz` wide headroom, `-69.5 dBFS` noise floor.
- **Catmull-Rom Cubic Wow & Flutter**: Dual-LFO fractional delay ring buffer (`0.5–2.2 Hz` capstan wow + `6.5–13.0 Hz` pinch-roller flutter) with exact peak pitch-drift reporting in musical cents and bit-identical deterministic output.
- **Dolby-B Hiss Gate & Voice-Memo Dead-Air Trimmer**: Seeded oxide hiss filtered through an envelope-tracking `-8.5 dB` high-shelf gate (`2.6 kHz`), plus `20 ms` RMS dead-air detection with `8 ms` half-cosine splice fades and automatic Side-A / Side-B chapter splitting.
- **Four Deterministic Exporters**: Master `.WAV` (16/24/32-bit), J-Card Tracklist `.MD`, `75 fps` CDDA/Podcast `.CUE`, and CSP-locked (`default-src 'none'`) XSS-escaped printable Philips J-Card Sleeve `.HTML`.

## Open-Core (MIT Free) vs. TapeDeck Studio Pro (`$19` One-Time Instant ZIP)

| Edition & Capability | Open-Core MIT (This Repo — `$0`) | [TapeDeck Studio Pro (`$19` One-Time ZIP)](https://ko-fi.com/s/480c6fae7e) |
| --- | --- | --- |
| RIFF/WAVE 16/24/32f IEC Type I/II/IV `tanh` hysteresis, `62–86 Hz` head-bump biquad, Catmull-Rom wow/flutter, Dolby-B gate & `.WAV`/`.CUE`/J-Card `.HTML` CLI | Included (`MIT`) | Included (`MIT`) |
| Deterministic verification suite (`node --test test/open_core.test.mjs`) & local CI automation | Included | Included |
| Offline HTML5 Tactile Cassette Deck Studio (`connect-src 'none'`, `.woff2` fonts) + Chrome/Firefox MV3 Extension + Priority Mastering Presets | — | **Included in Instant `.ZIP`** |
| Checkout & Terms | Free (`git clone`) | **[1-Click `$19` Instant Download](https://ko-fi.com/s/480c6fae7e)** (Card, Apple Pay & PayPal · No Subscription) |

> **Direct `$19` Instant Checkout:** **[Download TapeDeck Studio Pro (`$19` One-Time `.ZIP`)](https://ko-fi.com/s/480c6fae7e)** — Offline HTML5 Studio + Chrome/Firefox MV3 Extension + Priority Presets · All bundles: **[ko-fi.com/1tanany/shop](https://ko-fi.com/1tanany/shop)**

---

## Quickstart (Node.js >= 20, Zero `npm install` Needed)

```bash
git clone https://github.com/any1tan/tapedeck-cassette-dsp.git
cd tapedeck-cassette-dsp
node --test test/open_core.test.mjs
```

### Command-Line Usage (`cli/tapedeck-cli.mjs`)

```bash
# Process a WAV recording through Type II Chrome (CrO2) with Dolby-B & dead-air trimming
node cli/tapedeck-cli.mjs process input.wav --type type2 --bits 24 -o master-cro2.wav --json

# Process through Type I Ferric without trimming silence
node cli/tapedeck-cli.mjs process voice-memo.wav --type type1 --no-trim -o ferric-full.wav

# Trim dead air only (bypass tape saturation) and report silence saved
node cli/tapedeck-cli.mjs trim voice-memo.wav --threshold -38 --min-silence 360 -o trimmed.wav

# Export 75-fps CDDA .CUE sheet, Markdown tracklist, or printable Philips J-Card HTML sleeve
node cli/tapedeck-cli.mjs export input.wav --format cue --type type2 --title "Tape Reel 01" -o reel.cue
node cli/tapedeck-cli.mjs export input.wav --format md --type type2 --title "Tape Reel 01" -o tracklist.md
node cli/tapedeck-cli.mjs jcard input.wav --type type1 --title "Field Memo" --artist "Desk Mic" -o jcard.html
```

---

## Formulation Calibration & Measured 1 kHz Sine Benchmarks

| Formulation | IEC EQ | Drive / Bias | Head-Bump (`f / Gain / Q`) | Azimuth LPF (`Q=0.72`) | 1 kHz THD (`amp=0.55`) | Default Peak Pitch Drift |
| --- | --- | --- | --- | --- | --- | --- |
| **Type I Ferric (`type1`)** | `120 us` | `2.35x` / `+0.170` | `86 Hz` / `+2.7 dB` / `1.15` | `11,800 Hz` | `11.51%` (even + odd) | `+/- 41.28 cents` |
| **Type II Chrome (`type2`)** | `70 us` | `1.78x` / `+0.110` | `74 Hz` / `+1.9 dB` / `1.25` | `15,200 Hz` | `7.40%` (even + odd) | `+/- 27.29 cents` |
| **Type IV Metal (`type4`)** | `70 us` | `1.40x` / `+0.065` | `62 Hz` / `+1.4 dB` / `1.05` | `18,400 Hz` | `4.72%` (even + odd) | `+/- 16.58 cents` |

---

## Programmatic ESM Usage (`engine/tapedeck_core.mjs`)

```js
import {
  exportCddaCueSheet,
  exportProcessedWav,
  generateVoiceMemoSample,
  measureSignalThd,
  processTapeAudio
} from "./engine/tapedeck_core.mjs";

const sample = generateVoiceMemoSample(44100);
const result = processTapeAudio(sample, {
  formulation: "type2",
  dolbyB: true,
  trimSilence: true,
  outputBits: 24
});

const masterWavBytes = exportProcessedWav(result, 24);
const cueText = exportCddaCueSheet(result, { title: "Field Reel 01", wavFilename: "master.wav" });
console.log(result.metrics.deadAirSavedPct, result.chapters.length, masterWavBytes.byteLength, cueText.length);
```

---

## Offline Audio Pro Studio Bundles (`$19` One-Time)

- **TapeDeck Studio Pro (`$19` One-Time Instant `.ZIP`)**: **[https://ko-fi.com/s/480c6fae7e](https://ko-fi.com/s/480c6fae7e)**
- **StemMeter LUFS & Stem Null-Test Studio Pro (`$19` One-Time)**: **[https://ko-fi.com/s/c0c97db615](https://ko-fi.com/s/c0c97db615)**
- **BPM Checker & Camelot Key Studio Pro (`$19` One-Time)**: **[https://ko-fi.com/s/b8e4d4624b](https://ko-fi.com/s/b8e4d4624b)**
- **Browser-Local WebAudio Chord & Key Studio**: **[https://chordfinderfromaudio.com/](https://chordfinderfromaudio.com/)**
- **Any1Tan Offline Pro Storefront (All `$19` One-Time Suites)**: **[https://ko-fi.com/1tanany/shop](https://ko-fi.com/1tanany/shop)**

## Technical Reference Specification

- **[Analog Cassette `tanh` Hysteresis, Catmull-Rom Wow/Flutter Delay Lines, and Head-Bump Biquad DSP Math](https://gist.github.com/any1tan/96509e7a1e6bcda22356c312960aaa00)** — Exact asymmetric hysteresis + DC-blocker equations, Audio EQ Cookbook peaking & IEC low-pass biquads, 4-point Catmull-Rom pitch-drift math, Dolby-B gate envelope math, and a runnable Python 3 verifier.

## License

MIT © Any1Tan
