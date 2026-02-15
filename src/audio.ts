export function applyLinearFade(
  samples: ArrayLike<number>,
  sampleRate: number,
  fadeDurationSec = 0.008
): Float32Array {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) {
    throw new Error("sampleRate must be a positive finite number");
  }
  if (!Number.isFinite(fadeDurationSec) || fadeDurationSec < 0) {
    throw new Error("fadeDurationSec must be a non-negative finite number");
  }

  const output = Float32Array.from(samples);
  const fadeSamples = Math.min(
    Math.floor(fadeDurationSec * sampleRate),
    Math.floor(output.length / 2)
  );

  for (let i = 0; i < fadeSamples; i += 1) {
    const gain = i / fadeSamples;
    output[i] *= gain;
    output[output.length - 1 - i] *= gain;
  }

  return output;
}

export function normalizePeak(
  samples: ArrayLike<number>,
  targetPeak = 0.9
): Float32Array {
  if (!Number.isFinite(targetPeak) || targetPeak <= 0 || targetPeak > 1) {
    throw new Error("targetPeak must be in the range (0, 1]");
  }

  const output = Float32Array.from(samples);
  let peak = 0;

  for (const sample of output) {
    const absSample = Math.abs(sample);
    if (absSample > peak) {
      peak = absSample;
    }
  }

  if (peak === 0 || peak <= targetPeak) {
    return output;
  }

  const scale = targetPeak / peak;
  for (let i = 0; i < output.length; i += 1) {
    output[i] *= scale;
  }

  return output;
}
