import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = resolve(__dirname, '../public/models/codestory_diamond.glb');

const _ab = new THREE.Vector3();
const _ac = new THREE.Vector3();
const _n = new THREE.Vector3();

function pushFlatTri(posArr, nrmArr, a, b, c) {
  _ab.subVectors(b, a);
  _ac.subVectors(c, a);
  _n.crossVectors(_ab, _ac).normalize();
  if (!Number.isFinite(_n.x) || _n.lengthSq() < 1e-8) {
    _n.set(0, 1, 0);
  }
  posArr.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  nrmArr.push(_n.x, _n.y, _n.z, _n.x, _n.y, _n.z, _n.x, _n.y, _n.z);
}

function pushFlatQuad(posArr, nrmArr, a, b, c, d) {
  pushFlatTri(posArr, nrmArr, a, b, c);
  pushFlatTri(posArr, nrmArr, a, c, d);
}

function appendGeometryFlat(posArr, nrmArr, geo, matrix) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (matrix) g.applyMatrix4(matrix);
  const p = g.attributes.position;
  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    va.fromBufferAttribute(p, i);
    vb.fromBufferAttribute(p, i + 1);
    vc.fromBufferAttribute(p, i + 2);
    pushFlatTri(posArr, nrmArr, va, vb, vc);
  }
  g.dispose();
}

/**
 * 1. CrystalShards: 20 thick, 45°-beveled cut-crystal prism blocks with inner pavilion facets
 *    and custom glTF attributes (_SHARD_INFO, _SHARD_CENTER, _SHARD_NORMAL).
 */
function buildCrystalShardsMesh() {
  const ico = new THREE.IcosahedronGeometry(1.65, 0);
  const posAttr = ico.attributes.position;

  const pos = [];
  const nrm = [];
  const shardInfo = [];
  const shardCenter = [];
  const shardNormal = [];

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const fc = new THREE.Vector3();
  const fn = new THREE.Vector3();

  const emitTri = (p0, p1, p2, faceId, role, bevel) => {
    pushFlatTri(pos, nrm, p0, p1, p2);
    for (let k = 0; k < 3; k += 1) {
      shardInfo.push(faceId, role, bevel, 0);
      shardCenter.push(fc.x, fc.y, fc.z);
      shardNormal.push(fn.x, fn.y, fn.z);
    }
  };

  for (let f = 0; f < posAttr.count / 3; f += 1) {
    const i0 = f * 3;
    a.fromBufferAttribute(posAttr, i0);
    b.fromBufferAttribute(posAttr, i0 + 1);
    c.fromBufferAttribute(posAttr, i0 + 2);

    fc.copy(a).add(b).add(c).divideScalar(3);
    _ab.subVectors(b, a);
    _ac.subVectors(c, a);
    fn.crossVectors(_ab, _ac).normalize();
    if (fn.dot(fc) < 0) fn.negate();

    // Slight architectural gap between adjacent shards so internal core glow bleeds through
    const a0 = a.clone().lerp(fc, 0.025);
    const b0 = b.clone().lerp(fc, 0.025);
    const c0 = c.clone().lerp(fc, 0.025);

    // Raised outer crown table facet (creates crisp 45° diamond chamfer bevels)
    const at = a0.clone().lerp(fc, 0.24).addScaledVector(fn, 0.095);
    const bt = b0.clone().lerp(fc, 0.24).addScaledVector(fn, 0.095);
    const ct = c0.clone().lerp(fc, 0.24).addScaledVector(fn, 0.095);

    // Solid machined slab thickness + tapered inner pavilion pyramid
    const ai = a0.clone().lerp(fc, 0.14).addScaledVector(fn, -0.065);
    const bi = b0.clone().lerp(fc, 0.14).addScaledVector(fn, -0.065);
    const ci = c0.clone().lerp(fc, 0.14).addScaledVector(fn, -0.065);
    const apex = fc.clone().addScaledVector(fn, -0.26);

    // Crown table (role 0)
    emitTri(at, bt, ct, f, 0, 0.0);

    // 3 angled 45° crown bevels (role 1, bevel 1.0)
    emitTri(a0, b0, bt, f, 1, 1.0);
    emitTri(a0, bt, at, f, 1, 1.0);
    emitTri(b0, c0, ct, f, 1, 1.0);
    emitTri(b0, ct, bt, f, 1, 1.0);
    emitTri(c0, a0, at, f, 1, 1.0);
    emitTri(c0, at, ct, f, 1, 1.0);

    // 3 solid side skirt walls (role 1, bevel 0.7)
    emitTri(a0, ai, bi, f, 1, 0.7);
    emitTri(a0, bi, b0, f, 1, 0.7);
    emitTri(b0, bi, ci, f, 1, 0.7);
    emitTri(b0, ci, c0, f, 1, 0.7);
    emitTri(c0, ci, ai, f, 1, 0.7);
    emitTri(c0, ai, a0, f, 1, 0.7);

    // 3 tapered inner pavilion pyramid facets (role 2, bevel 0.3)
    emitTri(ai, apex, bi, f, 2, 0.3);
    emitTri(bi, apex, ci, f, 2, 0.3);
    emitTri(ci, apex, ai, f, 2, 0.3);
  }

  ico.dispose();

  return {
    name: 'CrystalShards',
    attributes: {
      POSITION: { data: new Float32Array(pos), type: 'VEC3' },
      NORMAL: { data: new Float32Array(nrm), type: 'VEC3' },
      _SHARD_INFO: { data: new Float32Array(shardInfo), type: 'VEC4' },
      _SHARD_CENTER: { data: new Float32Array(shardCenter), type: 'VEC3' },
      _SHARD_NORMAL: { data: new Float32Array(shardNormal), type: 'VEC3' },
    },
  };
}

/**
 * 2. BrilliantCore: Sculpted 14-sided brilliant-cut gemstone inner diamond relic.
 */
function buildBrilliantCoreMesh() {
  const sides = 14;
  const rGirdle = 0.72;
  const rCrown = 0.44;
  const yTable = 0.36;
  const yGirdleTop = 0.08;
  const yGirdleBot = -0.06;
  const yCulet = -0.66;

  const topCenter = new THREE.Vector3(0, yTable + 0.03, 0);
  const botApex = new THREE.Vector3(0, yCulet, 0);

  const crownPts = [];
  const gTopPts = [];
  const gBotPts = [];
  for (let i = 0; i < sides; i += 1) {
    const a = (i / sides) * Math.PI * 2;
    const aCrown = ((i + 0.5) / sides) * Math.PI * 2;
    crownPts.push(new THREE.Vector3(Math.cos(aCrown) * rCrown, yTable, Math.sin(aCrown) * rCrown));
    gTopPts.push(new THREE.Vector3(Math.cos(a) * rGirdle, yGirdleTop, Math.sin(a) * rGirdle));
    gBotPts.push(new THREE.Vector3(Math.cos(a) * rGirdle, yGirdleBot, Math.sin(a) * rGirdle));
  }

  const pos = [];
  const nrm = [];

  for (let i = 0; i < sides; i += 1) {
    const next = (i + 1) % sides;
    const prev = (i + sides - 1) % sides;

    // Crown star table facets
    pushFlatTri(pos, nrm, topCenter, crownPts[next], crownPts[i]);

    // Crown bezel & star triangles (authentic brilliant-cut zigzag faceting)
    pushFlatTri(pos, nrm, gTopPts[i], crownPts[prev], crownPts[i]);
    pushFlatTri(pos, nrm, gTopPts[i], crownPts[i], gTopPts[next]);

    // Machined girdle facets
    pushFlatQuad(pos, nrm, gBotPts[i], gTopPts[i], gTopPts[next], gBotPts[next]);

    // Deep pavilion main facets converging to culet
    pushFlatTri(pos, nrm, gBotPts[i], gBotPts[next], botApex);
  }

  return {
    name: 'BrilliantCore',
    attributes: {
      POSITION: { data: new Float32Array(pos), type: 'VEC3' },
      NORMAL: { data: new Float32Array(nrm), type: 'VEC3' },
    },
  };
}

/**
 * 3. VertexSocket: Sculpted compound 3D stellated star-octahedron socket.
 */
function buildVertexSocketMesh() {
  const pos = [];
  const nrm = [];

  const octA = new THREE.OctahedronGeometry(1.0, 0);
  appendGeometryFlat(pos, nrm, octA, null);
  octA.dispose();

  const octB = new THREE.OctahedronGeometry(0.86, 0);
  const rotMat = new THREE.Matrix4().makeRotationFromEuler(
    new THREE.Euler(Math.PI / 4, Math.PI / 4, 0),
  );
  appendGeometryFlat(pos, nrm, octB, rotMat);
  octB.dispose();

  return {
    name: 'VertexSocket',
    attributes: {
      POSITION: { data: new Float32Array(pos), type: 'VEC3' },
      NORMAL: { data: new Float32Array(nrm), type: 'VEC3' },
    },
  };
}

/**
 * 4. HexStrut: Unit-length (y: 0 -> 1) 3D chamfered hexagonal rod with machined end-collars.
 */
function buildHexStrutMesh() {
  const pos = [];
  const nrm = [];
  const sides = 6;
  const profile = [
    [0.0, 0.016],
    [0.06, 0.022],
    [0.09, 0.038],
    [0.16, 0.038],
    [0.19, 0.022],
    [0.48, 0.022],
    [0.5, 0.031],
    [0.52, 0.022],
    [0.81, 0.022],
    [0.84, 0.038],
    [0.91, 0.038],
    [0.94, 0.022],
    [1.0, 0.016],
  ];

  const rings = profile.map(([y, r]) => {
    const pts = [];
    for (let i = 0; i < sides; i += 1) {
      const a = (i / sides) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    return pts;
  });

  for (let r = 0; r < rings.length - 1; r += 1) {
    const r0 = rings[r];
    const r1 = rings[r + 1];
    for (let i = 0; i < sides; i += 1) {
      const next = (i + 1) % sides;
      pushFlatQuad(pos, nrm, r0[i], r0[next], r1[next], r1[i]);
    }
  }

  return {
    name: 'HexStrut',
    attributes: {
      POSITION: { data: new Float32Array(pos), type: 'VEC3' },
      NORMAL: { data: new Float32Array(nrm), type: 'VEC3' },
    },
  };
}

/**
 * 5. Sculpted 3D Diamond-Profile Astrolabe Gimbal Ring with extruded 3D degree teeth & vernier lugs.
 */
function buildGimbalRingMesh(name, radius, tubeR, teethCount) {
  const pos = [];
  const nrm = [];
  const segs = 96;

  // 4-point beveled diamond cross-section swept cleanly in XY plane
  const rings = [];
  for (let i = 0; i < segs; i += 1) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    rings.push([
      new THREE.Vector3(ca * (radius + tubeR * 1.15), sa * (radius + tubeR * 1.15), 0),
      new THREE.Vector3(ca * radius, sa * radius, tubeR * 0.9),
      new THREE.Vector3(ca * (radius - tubeR * 1.15), sa * (radius - tubeR * 1.15), 0),
      new THREE.Vector3(ca * radius, sa * radius, -tubeR * 0.9),
    ]);
  }

  for (let i = 0; i < segs; i += 1) {
    const next = (i + 1) % segs;
    const r0 = rings[i];
    const r1 = rings[next];
    for (let k = 0; k < 4; k += 1) {
      const kn = (k + 1) % 4;
      pushFlatQuad(pos, nrm, r0[k], r1[k], r1[kn], r0[kn]);
    }
  }

  // Extruded 3D radial degree-tick teeth + 4 cardinal vernier calipers
  const tickGeo = new THREE.BoxGeometry(tubeR * 2.6, tubeR * 0.65, tubeR * 1.15);
  const lugGeo = new THREE.BoxGeometry(tubeR * 4.4, tubeR * 1.9, tubeR * 2.1);
  const m = new THREE.Matrix4();
  const rotZ = new THREE.Matrix4();
  const trans = new THREE.Matrix4();

  for (let t = 0; t < teethCount; t += 1) {
    const a = (t / teethCount) * Math.PI * 2;
    const isCardinal = t % Math.max(1, Math.round(teethCount / 4)) === 0;
    const radialOffset = radius + (isCardinal ? tubeR * 1.6 : tubeR * 1.1);
    rotZ.makeRotationZ(a);
    trans.makeTranslation(Math.cos(a) * radialOffset, Math.sin(a) * radialOffset, 0);
    m.multiplyMatrices(trans, rotZ);
    appendGeometryFlat(pos, nrm, isCardinal ? lugGeo : tickGeo, m);
  }

  tickGeo.dispose();
  lugGeo.dispose();

  return {
    name,
    attributes: {
      POSITION: { data: new Float32Array(pos), type: 'VEC3' },
      NORMAL: { data: new Float32Array(nrm), type: 'VEC3' },
    },
  };
}

function computeVec3MinMax(data) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < data.length; i += 3) {
    if (data[i] < min[0]) min[0] = data[i];
    if (data[i + 1] < min[1]) min[1] = data[i + 1];
    if (data[i + 2] < min[2]) min[2] = data[i + 2];
    if (data[i] > max[0]) max[0] = data[i];
    if (data[i + 1] > max[1]) max[1] = data[i + 1];
    if (data[i + 2] > max[2]) max[2] = data[i + 2];
  }
  return { min, max };
}

/**
 * Packs mesh descriptors into a Khronos glTF 2.0 Binary (.glb) Buffer.
 */
function packGlb(meshDefs) {
  const chunks = [];
  let byteOffset = 0;

  const bufferViews = [];
  const accessors = [];
  const meshes = [];
  const nodes = [];

  for (let m = 0; m < meshDefs.length; m += 1) {
    const def = meshDefs[m];
    const primAttributes = {};

    for (const [attrName, attrDef] of Object.entries(def.attributes)) {
      const floatArr = attrDef.data;
      const rawBuf = Buffer.from(floatArr.buffer, floatArr.byteOffset, floatArr.byteLength);
      const pad = (4 - (rawBuf.length % 4)) % 4;
      const paddedBuf = pad > 0 ? Buffer.concat([rawBuf, Buffer.alloc(pad)]) : rawBuf;

      const bvIdx = bufferViews.length;
      bufferViews.push({
        buffer: 0,
        byteOffset,
        byteLength: rawBuf.length,
        target: 34962, // ARRAY_BUFFER
      });
      chunks.push(paddedBuf);
      byteOffset += paddedBuf.length;

      const compCount = attrDef.type === 'VEC4' ? 4 : attrDef.type === 'VEC3' ? 3 : 2;
      const acc = {
        bufferView: bvIdx,
        componentType: 5126, // FLOAT
        count: floatArr.length / compCount,
        type: attrDef.type,
      };
      if (attrName === 'POSITION') {
        const { min, max } = computeVec3MinMax(floatArr);
        acc.min = min;
        acc.max = max;
      }

      const accIdx = accessors.length;
      accessors.push(acc);
      primAttributes[attrName] = accIdx;
    }

    const meshIdx = meshes.length;
    meshes.push({
      name: def.name,
      primitives: [{ attributes: primAttributes, mode: 4 }],
    });
    nodes.push({ name: def.name, mesh: meshIdx });
  }

  const binBuf = Buffer.concat(chunks);
  const gltfJson = {
    asset: { version: '2.0', generator: 'codestory-diamond-cad-sculptor' },
    scene: 0,
    scenes: [{ name: 'CodestoryRelic', nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binBuf.length }],
  };

  const jsonRaw = Buffer.from(JSON.stringify(gltfJson), 'utf8');
  const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
  const jsonBuf = jsonPad > 0 ? Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]) : jsonRaw;

  const totalLength = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const glb = Buffer.alloc(totalLength);

  // 12-byte GLB header
  glb.writeUInt32LE(0x46546c67, 0); // 'glTF'
  glb.writeUInt32LE(2, 4);
  glb.writeUInt32LE(totalLength, 8);

  // JSON chunk
  let off = 12;
  glb.writeUInt32LE(jsonBuf.length, off);
  glb.writeUInt32LE(0x4e4f534a, off + 4); // 'JSON'
  jsonBuf.copy(glb, off + 8);
  off += 8 + jsonBuf.length;

  // BIN chunk
  glb.writeUInt32LE(binBuf.length, off);
  glb.writeUInt32LE(0x004e4942, off + 4); // 'BIN\0'
  binBuf.copy(glb, off + 8);

  return glb;
}

async function main() {
  const meshDefs = [
    buildCrystalShardsMesh(),
    buildBrilliantCoreMesh(),
    buildVertexSocketMesh(),
    buildHexStrutMesh(),
    buildGimbalRingMesh('GimbalOuter', 2.34, 0.028, 36),
    buildGimbalRingMesh('GimbalMid', 2.6, 0.022, 48),
    buildGimbalRingMesh('GimbalInner', 2.04, 0.02, 24),
  ];

  const glb = packGlb(meshDefs);
  mkdirSync(dirname(OUT_PATH), { recursive: true });
  writeFileSync(OUT_PATH, glb);

  // Self-validate with Three.js GLTFLoader directly in Node 22
  const loader = new GLTFLoader();
  const ab = glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength);
  const parsed = await loader.parseAsync(ab, '');

  const expected = [
    'CrystalShards',
    'BrilliantCore',
    'VertexSocket',
    'HexStrut',
    'GimbalOuter',
    'GimbalMid',
    'GimbalInner',
  ];
  let totalTris = 0;
  for (const name of expected) {
    const obj = parsed.scene.getObjectByName(name);
    if (!obj || !(obj instanceof THREE.Mesh)) {
      throw new Error(`Missing expected mesh node: ${name}`);
    }
    const geo = obj.geometry;
    const verts = geo.attributes.position?.count ?? 0;
    const norms = geo.attributes.normal?.count ?? 0;
    if (verts === 0 || verts !== norms) {
      throw new Error(`Invalid geometry on ${name}: verts=${verts}, norms=${norms}`);
    }
    totalTris += verts / 3;
    if (name === 'CrystalShards') {
      if (
        !geo.attributes._shard_info ||
        !geo.attributes._shard_center ||
        !geo.attributes._shard_normal
      ) {
        throw new Error('CrystalShards missing custom glTF shard attributes');
      }
    }
  }

  console.log(
    `Generated & validated ${OUT_PATH} (${(glb.length / 1024).toFixed(1)} KB, ${expected.length} sculpted meshes, ${totalTris} triangles)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
