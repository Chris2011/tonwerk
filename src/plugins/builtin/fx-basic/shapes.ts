/** Samples of a soft clipping curve: `drive` (dB) pushes the sound into it; `bias` makes it uneven, like a valve. */
export function driveCurve(drive: number, bias = 0, points = 2048): Float32Array<ArrayBuffer> {
  const k = 10 ** (drive / 20);
  const curve = new Float32Array(points);
  // the curve without bias passes 0 through 0: an uneven one is moved back, or it would add a constant
  const centre = Math.tanh(bias * k);
  const top = Math.tanh(k * (1 + bias)) - centre;
  const bottom = centre - Math.tanh(k * (-1 + bias));
  for (let i = 0; i < points; i++) {
    const x = (i / (points - 1)) * 2 - 1;
    const y = Math.tanh(k * (x + bias)) - centre;
    curve[i] = y / (y >= 0 ? top : bottom);
  }
  return curve;
}
