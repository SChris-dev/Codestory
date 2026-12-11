import * as THREE from 'three';

const f32Buffer = new ArrayBuffer(4);
const f32View = new Float32Array(f32Buffer);
const dataView = new DataView(f32Buffer);

/**
 * Converts a finite JS number to its exact IEEE-754 single-precision big-endian hex string.
 * Examples: 1.0 -> "0x3F800000", -0.5 -> "0xBF000000", 0 -> "0x00000000".
 */
export function floatToHex32(value: number): string {
  const normalized = Object.is(value, -0) || Math.abs(value) < 1e-7 ? 0 : value;
  f32View[0] = normalized;
  const uint32 = dataView.getUint32(0, false);
  return `0x${uint32.toString(16).toUpperCase().padStart(8, '0')}`;
}

export function formatSignedFloat(value: number, digits = 4): string {
  const clean = Math.abs(value) < 1e-6 ? 0 : value;
  const fixed = Math.abs(clean).toFixed(digits);
  return clean < 0 ? `-${fixed}` : `+${fixed}`;
}

/**
 * Formats Three.js column-major Matrix4.elements into mathematically true row-major rows [r0..r3].
 */
export function formatMatrix4Rows(
  elements: ArrayLike<number>,
): [string[], string[], string[], string[]] {
  const rows: string[][] = [[], [], [], []];
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const val = elements[c * 4 + r] ?? 0;
      const clean = Math.abs(val) < 1e-4 ? 0 : val;
      const sign = clean < 0 ? '-' : ' ';
      rows[r].push(`${sign}${Math.abs(clean).toFixed(2)}`);
    }
  }
  return rows as [string[], string[], string[], string[]];
}

export interface UniqueVertexRecord {
  index: number;
  byteOffset: number;
  addressHex: string;
  x: number;
  y: number;
  z: number;
  hexX: string;
  hexY: string;
  hexZ: string;
  floatX: string;
  floatY: string;
  floatZ: string;
  flatX: number;
  flatY: number;
  flatZ: number;
  corridorZ: number;
}

export interface TriangleFaceRecord {
  faceIndex: number;
  vertexIds: [number, number, number];
  a: [number, number, number];
  b: [number, number, number];
  c: [number, number, number];
  center: [number, number, number];
  normal: [number, number, number];
}

export interface IcosahedronDataBundle {
  radius: number;
  uniqueVertices: UniqueVertexRecord[];
  faces: TriangleFaceRecord[];
  edges: readonly (readonly [number, number])[];
  positions: Float32Array;
  flatPositions: Float32Array;
  corridorOffsets: Float32Array;
  faceCenters: Float32Array;
  faceNormals: Float32Array;
  barycentrics: Float32Array;
  vertexIds: Float32Array;
  faceIds: Float32Array;
}

let cachedBundle: IcosahedronDataBundle | null = null;

export function getIcosahedronData(radius = 1.65): IcosahedronDataBundle {
  if (cachedBundle !== null && cachedBundle.radius === radius) {
    return cachedBundle;
  }

  const geo = new THREE.IcosahedronGeometry(radius, 0);
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const vertexCount = posAttr.count; // 60 (20 triangles * 3)

  const positions = new Float32Array(posAttr.array);
  const flatPositions = new Float32Array(vertexCount * 3);
  const corridorOffsets = new Float32Array(vertexCount * 3);
  const barycentrics = new Float32Array(vertexCount * 3);
  const vertexIds = new Float32Array(vertexCount);
  const faceIds = new Float32Array(vertexCount);

  const uniqueMap = new Map<string, UniqueVertexRecord>();
  const uniqueVertices: UniqueVertexRecord[] = [];

  for (let i = 0; i < vertexCount; i += 1) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const key = `${x.toFixed(3)}_${y.toFixed(3)}_${z.toFixed(3)}`;

    let rec = uniqueMap.get(key);
    if (!rec) {
      const idx = uniqueVertices.length;
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      // Clean flat 3x4 VRAM buffer grid positioned center-right beside the HexBufferSplit
      const flatX = (col - 1) * 1.15;
      const flatY = (1.5 - row) * 0.92;
      const flatZ = 0;
      const corridorZ = (idx - 5.5) * 0.72;

      rec = {
        index: idx,
        byteOffset: idx * 12,
        addressHex: `0x7FFE${(0x0400 + idx * 12).toString(16).toUpperCase().padStart(4, '0')}`,
        x,
        y,
        z,
        hexX: floatToHex32(x),
        hexY: floatToHex32(y),
        hexZ: floatToHex32(z),
        floatX: formatSignedFloat(x, 4),
        floatY: formatSignedFloat(y, 4),
        floatZ: formatSignedFloat(z, 4),
        flatX,
        flatY,
        flatZ,
        corridorZ,
      };
      uniqueMap.set(key, rec);
      uniqueVertices.push(rec);
    }

    vertexIds[i] = rec.index;
    faceIds[i] = Math.floor(i / 3);

    flatPositions[i * 3] = rec.flatX;
    flatPositions[i * 3 + 1] = rec.flatY;
    flatPositions[i * 3 + 2] = rec.flatZ;

    corridorOffsets[i * 3] = (rec.index % 2 === 0 ? 1 : -1) * 0.42;
    corridorOffsets[i * 3 + 1] = ((rec.index % 4) - 1.5) * 0.28;
    corridorOffsets[i * 3 + 2] = rec.corridorZ;

    const corner = i % 3;
    barycentrics[i * 3] = corner === 0 ? 1 : 0;
    barycentrics[i * 3 + 1] = corner === 1 ? 1 : 0;
    barycentrics[i * 3 + 2] = corner === 2 ? 1 : 0;
  }

  const faces: TriangleFaceRecord[] = [];
  const faceCenters = new Float32Array(vertexCount * 3);
  const faceNormals = new Float32Array(vertexCount * 3);
  const edgeSet = new Set<string>();
  const rawEdges: [number, number][] = [];
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const nrm = new THREE.Vector3();

  for (let f = 0; f < vertexCount / 3; f += 1) {
    const i0 = f * 3;
    const i1 = i0 + 1;
    const i2 = i0 + 2;

    vA.set(positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2]);
    vB.set(positions[i1 * 3], positions[i1 * 3 + 1], positions[i1 * 3 + 2]);
    vC.set(positions[i2 * 3], positions[i2 * 3 + 1], positions[i2 * 3 + 2]);

    ab.subVectors(vB, vA);
    ac.subVectors(vC, vA);
    nrm.crossVectors(ab, ac).normalize();

    const cx = (vA.x + vB.x + vC.x) / 3;
    const cy = (vA.y + vB.y + vC.y) / 3;
    const cz = (vA.z + vB.z + vC.z) / 3;

    for (let k = 0; k < 3; k += 1) {
      const vi = (i0 + k) * 3;
      faceCenters[vi] = cx;
      faceCenters[vi + 1] = cy;
      faceCenters[vi + 2] = cz;
      faceNormals[vi] = nrm.x;
      faceNormals[vi + 1] = nrm.y;
      faceNormals[vi + 2] = nrm.z;
    }

    const triIds: [number, number, number] = [vertexIds[i0], vertexIds[i1], vertexIds[i2]];
    const pairs: [number, number][] = [
      [triIds[0], triIds[1]],
      [triIds[1], triIds[2]],
      [triIds[2], triIds[0]],
    ];
    for (let e = 0; e < pairs.length; e += 1) {
      const a = Math.min(pairs[e][0], pairs[e][1]);
      const b = Math.max(pairs[e][0], pairs[e][1]);
      const key = `${a}:${b}`;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        rawEdges.push([a, b]);
      }
    }

    faces.push({
      faceIndex: f,
      vertexIds: triIds,
      a: [vA.x, vA.y, vA.z],
      b: [vB.x, vB.y, vB.z],
      c: [vC.x, vC.y, vC.z],
      center: [cx, cy, cz],
      normal: [nrm.x, nrm.y, nrm.z],
    });
  }

  // Sort the 30 unique edges crown-to-base by midpoint Y descending for crisp progressive drawing
  rawEdges.sort((e1, e2) => {
    const midY1 = (uniqueVertices[e1[0]].y + uniqueVertices[e1[1]].y) * 0.5;
    const midY2 = (uniqueVertices[e2[0]].y + uniqueVertices[e2[1]].y) * 0.5;
    return midY2 - midY1;
  });

  geo.dispose();

  cachedBundle = {
    radius,
    uniqueVertices,
    faces,
    edges: rawEdges,
    positions,
    flatPositions,
    corridorOffsets,
    faceCenters,
    faceNormals,
    barycentrics,
    vertexIds,
    faceIds,
  };

  return cachedBundle;
}
