import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ACT_SPECS } from '../engine/narrativeData';
import { sceneState, subscribeActChange } from '../engine/sceneState';

const GRID_VERT = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const GRID_FRAG = /* glsl */ `
  uniform vec3 uCyan;
  uniform vec3 uAmber;
  uniform float uProgress;
  varying vec3 vWorld;

  void main() {
    vec2 coord = vWorld.xz * 0.72;
    vec2 grid = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
    float minor = 1.0 - min(min(grid.x, grid.y), 1.0);

    vec2 majorCoord = vWorld.xz * 0.18;
    vec2 majorGrid = abs(fract(majorCoord - 0.5) - 0.5) / fwidth(majorCoord);
    float major = 1.0 - min(min(majorGrid.x, majorGrid.y), 1.0);

    float distFade = exp(-length(vWorld.xz) * 0.075);
    vec3 col = mix(uCyan * 0.42, uAmber * 0.65, major * 0.45 + uProgress * 0.2);
    float alpha = (minor * 0.14 + major * 0.28) * distFade;
    if (alpha < 0.005) discard;

    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const MOTE_COUNT = 160;
const scratchObj = new THREE.Object3D();

interface MoteStaticSeed {
  x: number;
  y: number;
  len: number;
  speed: number;
}

function paintWatermarkCanvas(canvas: HTMLCanvasElement, label: string): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '700 104px "Space Mono", "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Crisp subtle wireframe outline + faint cyber fill
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.26)';
  ctx.fillStyle = 'rgba(0, 240, 255, 0.08)';
  ctx.fillText(label, canvas.width * 0.5, canvas.height * 0.52);
  ctx.strokeText(label, canvas.width * 0.5, canvas.height * 0.52);
}

export function VoidGridEnvironment() {
  const [actIdx, setActIdx] = useState<0 | 1 | 2 | 3 | 4>(() => sceneState.actIndex);
  const motesRef = useRef<THREE.InstancedMesh>(null);
  const watermarkRef = useRef<THREE.Mesh>(null);
  const floorMeshRef = useRef<THREE.Mesh>(null);

  useEffect(() => {
    return subscribeActChange((next) => setActIdx(next));
  }, []);

  const gridMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: GRID_VERT,
        fragmentShader: GRID_FRAG,
        uniforms: {
          uCyan: { value: new THREE.Color('#00f0ff') },
          uAmber: { value: new THREE.Color('#ff9e00') },
          uProgress: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      gridMaterial.dispose();
    };
  }, [gridMaterial]);

  // Local procedural Space Mono CanvasTexture (zero external CDN requests, respects document.fonts.ready)
  const watermarkTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    paintWatermarkCanvas(canvas, ACT_SPECS[0].watermark);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      watermarkTexture.dispose();
    };
  }, [watermarkTexture]);

  const actSpec = ACT_SPECS[actIdx];

  useEffect(() => {
    let cancelled = false;
    const mat = watermarkRef.current?.material as THREE.MeshBasicMaterial | undefined;
    const tex = mat?.map as THREE.CanvasTexture | undefined;
    const canvas = tex?.image as HTMLCanvasElement | undefined;
    if (!tex || !canvas) return;

    paintWatermarkCanvas(canvas, actSpec.watermark);
    tex.needsUpdate = true;

    void document.fonts.ready.then(() => {
      if (cancelled) return;
      paintWatermarkCanvas(canvas, actSpec.watermark);
      tex.needsUpdate = true;
    });

    return () => {
      cancelled = true;
    };
  }, [actSpec.watermark]);

  const seeds = useMemo<readonly MoteStaticSeed[]>(() => {
    const arr: MoteStaticSeed[] = [];
    for (let i = 0; i < MOTE_COUNT; i += 1) {
      const angle = i * 2.399963229728653;
      const radius = 3.2 + (i % 19) * 0.68;
      const x = Math.cos(angle) * radius;
      const y = (((i * 37) % 100) / 100 - 0.5) * 6.8;
      const len = 0.14 + (i % 5) * 0.08;
      const speed = 0.8 + (i % 7) * 0.22;
      arr.push({ x, y, len, speed });
    }
    return arr;
  }, []);

  const moteZRef = useRef<Float32Array | null>(null);
  useEffect(() => {
    const zArr = new Float32Array(MOTE_COUNT);
    for (let i = 0; i < MOTE_COUNT; i += 1) {
      zArr[i] = (((i * 53) % 100) / 100 - 0.5) * 26;
    }
    moteZRef.current = zArr;
  }, []);

  useEffect(() => {
    const mesh = motesRef.current;
    if (!mesh) return;
    const cCyan = new THREE.Color('#00f0ff');
    const cAmber = new THREE.Color('#ff9e00');
    for (let i = 0; i < MOTE_COUNT; i += 1) {
      mesh.setColorAt(i, i % 3 === 0 ? cAmber : cCyan);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);

  useFrame((_state, delta) => {
    const floorMat = floorMeshRef.current?.material as THREE.ShaderMaterial | undefined;
    if (floorMat?.uniforms?.uProgress) {
      floorMat.uniforms.uProgress.value = sceneState.progress;
    }

    const mesh = motesRef.current;
    const zArr = moteZRef.current;
    if (mesh && zArr) {
      const vel = sceneState.scrollVelocity;
      const stretch = 1 + Math.abs(vel) * 9.5;
      const zStep = vel * delta * 24;

      for (let i = 0; i < MOTE_COUNT; i += 1) {
        const s = seeds[i];
        let zVal = zArr[i] + zStep * s.speed;
        if (zVal > 13) zVal -= 26;
        if (zVal < -13) zVal += 26;
        zArr[i] = zVal;

        const zPos = zVal + (sceneState.progress - 0.5) * -10 * s.speed;
        const wrappedZ = ((((zPos + 13) % 26) + 26) % 26) - 13;

        scratchObj.position.set(s.x, s.y, wrappedZ);
        scratchObj.scale.set(0.024, 0.024, s.len * stretch);
        scratchObj.rotation.set(0, 0, 0);
        scratchObj.updateMatrix();
        mesh.setMatrixAt(i, scratchObj.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    if (watermarkRef.current) {
      watermarkRef.current.position.x = 0.65 - sceneState.progress * 1.4;
      watermarkRef.current.position.y = 0.45 + Math.sin(sceneState.progress * Math.PI * 2) * 0.4;
    }
  });

  return (
    <group>
      <mesh
        ref={floorMeshRef}
        position={[0, -3.55, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={gridMaterial}
      >
        <planeGeometry args={[52, 52]} />
      </mesh>
      <mesh position={[0, 3.55, 0]} rotation={[Math.PI / 2, 0, 0]} material={gridMaterial}>
        <planeGeometry args={[52, 52]} />
      </mesh>

      <instancedMesh ref={motesRef} args={[undefined, undefined, MOTE_COUNT]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} transparent opacity={0.52} />
      </instancedMesh>

      {/* Deep Z-Parallax Local Space Mono 3D Act Watermark Plane */}
      <mesh ref={watermarkRef} position={[0.65, 0.45, -7.8]}>
        <planeGeometry args={[12.5, 3.125]} />
        <meshBasicMaterial
          map={watermarkTexture}
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
