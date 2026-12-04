import { DataTexture, EquirectangularReflectionMapping, LinearFilter, MathUtils, SRGBColorSpace } from 'three';

/** Panorama neutralnego studia z podłogą, oknami i słupkami. Wszystkie lustra odbijają to samo otoczenie. */
export function mirrorEnvironment() {
  const w = 256,
    h = 128;
  const data = new Uint8Array(w * h * 4);
  const silver = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const lat = y / h;
    for (let x = 0; x < w; x++) {
      const az = x / w;
      const bay = (az * 9) % 1;
      const floor = 0.37 + 0.07 * Math.cos(az * Math.PI * 4);
      const window = lat > floor && lat < 0.79 && bay > 0.14 && bay < 0.92;
      const glazingBar = bay > 0.51 && bay < 0.54;
      const tone = lat <= floor ? 65 + 140 * lat : window && !glazingBar ? 208 + 40 * lat : 102 + 55 * lat;
      const i = (y * w + x) * 4;
      data[i] = tone;
      data[i + 1] = Math.min(255, tone + 3);
      data[i + 2] = Math.min(255, tone + 7);
      data[i + 3] = 255;
      // Delikatne ukośne pasma utrzymują rozpoznawalność połysku również przy jednolitym odbiciu ściany.
      const u = az - 0.58 * lat;
      const band = (start: number, end: number) =>
        MathUtils.smoothstep(u, start, start + 0.07) * (1 - MathUtils.smoothstep(u, end, end + 0.07));
      const value = 188 + 51 * band(0.06, 0.22) + 27 * band(0.3, 0.34) + 12 * az;
      silver[i] = value;
      silver[i + 1] = value + 2;
      silver[i + 2] = value + 3;
      silver[i + 3] = 255;
    }
  }
  const texture = new DataTexture(data, w, h);
  texture.mapping = EquirectangularReflectionMapping;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  const finish = new DataTexture(silver, w, h);
  finish.colorSpace = SRGBColorSpace;
  finish.magFilter = LinearFilter;
  finish.needsUpdate = true;
  return { environment: texture, finish };
}
