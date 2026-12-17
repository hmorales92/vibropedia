// ===== Fourier Series Module =====

/**
 * Compute Fourier coefficients for standard periodic waveforms.
 * Returns {a0, an: fn(n), bn: fn(n)} for the series:
 *   f(t) = a0/2 + sum( an(n)*cos(n*w*t) + bn(n)*sin(n*w*t) )
 * where w = 2*pi*freq
 */
export function fourierCoefficients(type, amplitude = 1) {
  const A = amplitude;

  switch (type) {
    case 'square':
      return {
        a0: 0,
        an: () => 0,
        bn: (n) => (n % 2 === 0) ? 0 : (4 * A) / (n * Math.PI),
      };

    case 'triangle':
      return {
        a0: 0,
        an: () => 0,
        bn: (n) => (n % 2 === 0) ? 0 : (8 * A * Math.pow(-1, (n - 1) / 2)) / (n * n * Math.PI * Math.PI),
      };

    case 'sawtooth':
      // Rising ramp A(2t/T - 1) on [0, T): bn = -2A/(nπ). The previous
      // (-1)^(n+1) sign belongs to a ramp centred on t = 0, i.e. shifted by T/2
      // from the exact waveform drawn next to it.
      return {
        a0: 0,
        an: () => 0,
        bn: (n) => (-2 * A) / (n * Math.PI),
      };

    default:
      return { a0: 0, an: () => 0, bn: () => 0 };
  }
}

/**
 * Reconstruct a signal from Fourier coefficients.
 * @param {object} coeffs - {a0, an, bn} from fourierCoefficients
 * @param {number} freq - fundamental frequency (Hz)
 * @param {number} N - number of harmonics
 * @param {number[]} tArray - time array
 * @returns {number[]} reconstructed signal values
 */
export function reconstructSignal(coeffs, freq, N, tArray) {
  const omega = 2 * Math.PI * freq;
  return tArray.map(t => {
    let val = coeffs.a0 / 2;
    for (let n = 1; n <= N; n++) {
      val += coeffs.an(n) * Math.cos(n * omega * t);
      val += coeffs.bn(n) * Math.sin(n * omega * t);
    }
    return val;
  });
}

/**
 * Generate the exact waveform for comparison.
 * @param {string} type - 'square', 'triangle', 'sawtooth'
 * @param {number} amplitude
 * @param {number} freq - fundamental frequency (Hz)
 * @param {number[]} tArray - time array
 * @returns {number[]}
 */
export function exactWaveform(type, amplitude, freq, tArray) {
  const T = 1 / freq;
  return tArray.map(t => {
    const phase = ((t % T) + T) % T; // normalized to [0, T)
    const x = phase / T; // [0, 1)
    switch (type) {
      case 'square':
        return x < 0.5 ? amplitude : -amplitude;
      case 'triangle':
        if (x < 0.25) return 4 * amplitude * x;
        if (x < 0.75) return 2 * amplitude - 4 * amplitude * x;
        return -4 * amplitude + 4 * amplitude * x;
      case 'sawtooth':
        return amplitude * (2 * x - 1);
      default:
        return 0;
    }
  });
}
