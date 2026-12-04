import { DataTexture, EquirectangularReflectionMapping, SRGBColorSpace } from 'three';

/** Odbicie neutralnego studia: podłoga, ściana, dwa jasne softboksy. Wspólna mapa dla wszystkich luster. */
export function mirrorEnvironment() {
  const w = 128,
    h = 64;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const lat = y / h;
    for (let x = 0; x < w; x++) {
      const az = x / w;
      const sky = lat < 0.44 ? 102 + lat * 60 : 165 + lat * 50;
      const light = lat > 0.42 && lat < 0.88 && ((az > 0.08 && az < 0.24) || (az > 0.63 && az < 0.73)) ? 40 : 0;
      const shade = az > 0.3 && az < 0.47 ? -22 : 0;
      const i = (y * w + x) * 4;
      data[i] = Math.min(255, sky + light + shade);
      data[i + 1] = Math.min(255, sky + light + shade + 3);
      data[i + 2] = Math.min(255, sky + light + shade + 7);
      data[i + 3] = 255;
    }
  }
  const texture = new DataTexture(data, w, h);
  texture.mapping = EquirectangularReflectionMapping;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
