import {
  type BoxGeometry,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  type MeshStandardMaterial,
  RedFormat,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
} from 'three';
import type { BoardFinish } from '@/render/scene/boardAppearance';
import type { SceneBox } from '@/render/scene/buildSceneModel';

type PreviewFinish = BoardFinish | 'chipboard';

const tileMm: Readonly<Record<PreviewFinish, number>> = {
  oak: 1800,
  chipboard: 92,
  matte: 24,
  silk: 16,
  softMatte: 12,
};

const roughness: Readonly<Record<PreviewFinish, number>> = {
  oak: 0.72,
  chipboard: 0.89,
  matte: 0.77,
  silk: 0.51,
  softMatte: 0.91,
};

function finishForFace(box: SceneBox, index: number): PreviewFinish | undefined {
  const surface = box.surfaces[index];
  if (surface === 'raw' && box.boardKind === 'chipboard') return 'chipboard';
  if (surface === 'wood') return 'oak';
  if (surface === 'laminate' || surface === 'back') {
    // W PM/ST9 lico tylne A ma inne wykończenie niż widoczne lico B.
    return box.faceFinish === 'softMatte' && index === 4 ? 'matte' : box.faceFinish;
  }
  return undefined;
}

function grainPhase(key: string) {
  let hash = 0;
  for (const letter of key) hash = (Math.imul(hash, 31) + (letter.codePointAt(0) ?? 0)) >>> 0;
  return { width: (hash % 313) / 313, length: ((hash >>> 12) % 211) / 211 };
}

/** UV niezależne od rozmiaru bryły. Pion mapy dębu biegnie wzdłuż L, czyli lokalnej osi X. */
export function boardTextureGeometry(cube: BoxGeometry, box: SceneBox): BoxGeometry {
  const finishes = box.surfaces.map((_, index) => finishForFace(box, index));
  if (finishes.every((finish) => finish === undefined)) return cube;
  const geometry = cube.clone();
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const offset = box.textureOffset ?? { x: 0, y: 0, z: 0 };
  const phase = grainPhase(box.partKey);
  for (let vertex = 0; vertex < position.count; vertex++) {
    // BoxGeometry(1,1,1) ma cztery wierzchołki na każdą z sześciu ścian.
    const face = Math.floor(vertex / 4);
    const finish = finishes[face];
    if (!finish) continue;
    const x = (position.getX(vertex) + 0.5) * box.size.x + offset.x;
    const y = (position.getY(vertex) + 0.5) * box.size.y + offset.y;
    const z = (position.getZ(vertex) + 0.5) * box.size.z + offset.z;
    const tile = tileMm[finish];
    const u = (face < 4 ? z : y) / tile;
    const v = (face < 2 ? y : x) / tile;
    uv.setXY(vertex, u + (finish === 'oak' ? phase.width : 0), v + (finish === 'oak' ? phase.length : 0));
  }
  return geometry;
}

function microtexture() {
  // Drobna, równomierna faktura pod światło. Jej amplituda nie barwi laminatu.
  const size = 64;
  const pixels = new Uint8Array(size * size);
  let seed = 193;
  for (let index = 0; index < pixels.length; index++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    pixels[index] = 104 + (seed >>> 26);
  }
  const texture = new DataTexture(pixels, size, size, RedFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Mapy są współdzielone w obrębie jednej sceny i pobierane tylko przy pierwszym użyciu danego materiału. */
export class BoardTextures {
  private readonly maps = new Map<string, Promise<Texture | undefined>>();
  private readonly loader = new TextureLoader();
  private readonly baseUrl: string;
  private readonly invalidate: () => void;
  private micro: DataTexture | undefined;

  constructor(baseUrl: string, invalidate: () => void) {
    this.baseUrl = baseUrl;
    this.invalidate = invalidate;
  }

  configure(material: MeshStandardMaterial, finish: PreviewFinish): void {
    material.roughness = roughness[finish];
    if (finish === 'oak') {
      this.bind('oak-veneer.webp', true, (map) => {
        material.map = map;
        material.color.set('#ffffff');
        material.needsUpdate = true;
      });
      this.bind('oak-normal.webp', false, (map) => {
        material.normalMap = map;
        material.normalScale.setScalar(0.31);
        material.needsUpdate = true;
      });
    } else if (finish === 'chipboard') {
      this.bind('chipboard.webp', true, (map) => {
        material.map = map;
        material.color.set('#ede0cb');
        material.needsUpdate = true;
      });
    } else {
      this.micro ??= microtexture();
      material.bumpMap = this.micro;
      material.bumpScale = finish === 'softMatte' ? 0.000018 : 0.000045;
    }
  }

  finish(box: SceneBox, index: number): PreviewFinish | undefined {
    return finishForFace(box, index);
  }

  dispose(): void {
    for (const pending of this.maps.values()) void pending.then((map) => map?.dispose());
    this.maps.clear();
    this.micro?.dispose();
    this.micro = undefined;
  }

  private bind(file: string, albedo: boolean, apply: (texture: Texture) => void): void {
    const url = `${this.baseUrl}materials/${file}`;
    const pending =
      this.maps.get(file) ??
      this.loader.loadAsync(url).then(
        (map) => {
          map.wrapS = map.wrapT = RepeatWrapping;
          map.anisotropy = 4;
          if (albedo) map.colorSpace = SRGBColorSpace;
          return map;
        },
        () => undefined,
      );
    this.maps.set(file, pending);
    void pending.then((map) => {
      if (!map || this.maps.get(file) !== pending) return;
      apply(map);
      this.invalidate();
    });
  }
}
