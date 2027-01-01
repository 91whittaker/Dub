# Saturation antialias candidate (local QA)

This candidate preserves the original nonlinear lookup (clamped tanh curve), a-rate drive and worklet registration, dry/wet alignment, sample sanitizer, and fixed 80-sample PDC. It deliberately increases nonlinear oversampling to 32× for 44.1 kHz and 16× for 48/96 kHz. The final decimator is ordinary symmetric FIR (129 taps), not halfband, so near-Nyquist nonlinear harmonics are attenuated before decimation rather than folded into lower frequencies.

## Kernels

Generate four freestanding kernels with Python 3 (standard library only):

~~~sh
python generate-saturation-kernels.py 4 simd
python generate-saturation-kernels.py 4 scalar
python generate-saturation-kernels.py 5 simd
python generate-saturation-kernels.py 5 scalar
~~~
The worklet embeds those binaries in respectively wasm16simd, wasm16scalar, wasm32simd, wasm32scalar. Both kernels use duplicated 256-frame rings, unrolled symmetric FIR, fixed memory, and an identical scalar lookup for nonlinear transfer. Scalar WASM performs two separate channel passes with restored ring indexes. Browser chooses SIMD, then portable scalar WASM, then the matching pure JS path.

The 16× stages use half-lengths [64,24,12,8]; the 32× stages use [64,24,12,6,4]. Each stage contributes 2*half/(2**(stage+1)) output samples, totaling 80 samples in both cases. The exact composite dry impulse response is computed from the matching linear scalar path and convolved with the input; no competing dry resampler.

## Coefficient reproducibility

Original halfband coefficients retain normalized Kaiser beta 8.6. At 48/96k, the sharp final FIR uses normalized beta 7.5 Kaiser sinc, normalized frequency cutoff 44/192 and half-length 64. At 44.1k, the narrower transition uses SciPy `remez(129,[0,20,22.05,26,26.01,44.1],[1,0,0],weight=[1,2,200],fs=88.2,grid_density=32)`, normalized by tap sum and storing first 65 symmetric taps. Passband <=20k approximately -0.057..0 dB; near stop <=-55.75 dB; far stop <=-95.75 dB. At 48k, the sharp FIR passes 20k within ±0.0001dB and stops from 24k <=-77 dB; at 96k it intentionally transitions around 44k.

The transition band above specified 20k audio passband at 44.1k is not a flat response region. At 21 kHz, fundamental falls in transition, so nonharmonic residual relative to that fundamental may worsen; do not claim universal full-Nyquist flatness or unbounded realtime capacity.

## Tests

Run `probe.mjs` for direct synthetic tone residual and folded aliases; `check.mjs` for stereo automation, wet/dry impulse latency and null; `multi-check.mjs` for synchronized four-node timings and output hashes across SIMD, portable scalar WASM and pure JS. Browser fixture runs real OfflineAudioContext + AudioWorklets at 44.1/48/96k, baseline comparison, independent nodes and actual wet/dry blend.

The no-WASM JS fallback is functional but cannot guarantee realtime capacity for multiple 96k inserts on slow devices. Physical iOS hardware, long-running realtime audio, and chains still need validation; direct timing is not a hardware guarantee.
