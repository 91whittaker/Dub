# Fixed first-party native VST3 offline tester
This is a temporary offline synthetic test, NOT a live browser plug-in. It does not read track audio, alter insert slots, or upload files. No third-party VST3s, arbitrary paths, parameters or binary uploads.

## Modes
- Default: off. Mixer Console → empty insert → Dynamics → Dub VST3 Fixture · Offline Test (VST3 badge) explicitly says unavailable and disables Run.
- Local: `DUB_VST3_TEST_PILOT=local` (legacy 1 also accepted). Loopback client and loopback Host only. An optional unchanged previously pinned Dynamics VST3 may be used only here via DUB_VST3_LOCAL_DYNAMICS=1 and private authorized binary present; never included in Docker.
- Hosted: `DUB_VST3_TEST_PILOT=hosted` plus exact HTTPS origin in `DUB_VST3_TEST_ORIGIN` (no trailing slash). Validates Host and Origin rather than untrusted proxy forwarding. This is a narrowly public synthetic test, not identity authentication. Deliberately limits global work to one concurrent job and 3 requests/min per single worker; two fixed subprocesses, four seconds each, no request body. Keep disabled unless approved. Only the compiled fixed half-gain fixture is present in this mode.

## Native build and verification
Docker multistage build uses same python:3.12-slim image + normal OS g++ package; Steinberg MIT pluginterfaces headers and original host/fixture source are vendored. No fetched SDK. Build artifacts and manifest generated in image; no .so or executable committed. Runtime copies only /out/runtime and explicitly includes libstdc++6. Manifest has version and SHA256 of exact built host+fixture, verified before processing. Linux x86_64 only; the original host loads a standard native VST3 factory with the first-party half-gain effect.

```sh
sh tools/vst3-pilot/build-runtime.sh /absolute/path/runtime
```
For local tests choose the candidate's tools/vst3-pilot/runtime directory. Run 24,000 frames at 48 kHz using generated stereo 1 kHz test tone peaks .25/.10; native render verifies every output sample equals half amplitude (tolerance 1e-7). No auto audition. On explicit button click the browser plays the returned native VST3 WAV, unrelated to the Stage mixer/export graph. Result is in-memory only; temporary source/render files removed. Failure clears evidence and audio. Physical-device, browser callback deadline, other rates/plug-ins, full Dynamics source and actual deployed Render image NOT established. Docker executable unavailable in this test environment; local native build and actual hosted-mode loopback HTTPS browser tested.
