import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { sceneState } from '../engine/sceneState';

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

    float distFade = exp(-length(vWorld.xz) * 0.08);
    vec3 col = mix(uCyan * 0.38, uAmber * 0.6, major * 0.4 + uProgress * 0.2);
    float alpha = (minor * 0.1 + major * 0.22) * distFade;
    if (alpha < 0.005) discard;

    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Zero-CPU-loop GPU vertex shader starfield (wraps z purely on GPU via mod)
const STAR_VERT = /* glsl */ `
  attribute float aSpeed;
  attribute vec3 aColor;
  uniform float uProgress;
  uniform float uVelocity;
  varying vec3 vColor;

  void main() {
    vec3 p = position;
    float wrappedZ = mod(p.z - uProgress * 12.0 * aSpeed + 13.0, 26.0) - 13.0;
    p.z = wrappedZ;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp((16.0 + abs(uVelocity) * 14.0) / max(1.0, -mvPos.z), 1.5, 5.5);
    vColor = aColor;
  }
`;

const STAR_FRAG = /* glsl */ `
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = smoothstep(0.5, 0.1, d) * 0.65;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

const STAR_COUNT = 96;
const NODE_COUNT = 48;
const scratchObj = new THREE.Object3D();

export function VoidGridEnvironment() {
  const floorMeshRef = useRef<THREE.Mesh>(null);
  const starsRef = useRef<THREE.Points>(null);
  const graphGroupRef = useRef<THREE.Group>(null);
  const graphLinesRef = useRef<THREE.LineSegments>(null);
  const graphNodesRef = useRef<THREE.InstancedMesh>(null);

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

  // Pure GPU starfield (zero per-frame JS loops)
  const starsObj = useMemo(() => {
    const positions = new Float32Array(STAR_COUNT * 3);
    const speeds = new Float32Array(STAR_COUNT);
    const colors = new Float32Array(STAR_COUNT * 3);
    const cCyan = new THREE.Color('#00f0ff');
    const cAmber = new THREE.Color('#ff9e00');

    for (let i = 0; i < STAR_COUNT; i += 1) {
      const angle = i * 2.399963229728653;
      const radius = 3.8 + (i % 17) * 0.62;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = (((i * 37) % 100) / 100 - 0.5) * 7.2;
      positions[i * 3 + 2] = (((i * 53) % 100) / 100 - 0.5) * 26;
      speeds[i] = 0.7 + (i % 7) * 0.22;

      const c = i % 3 === 0 ? cAmber : cCyan;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: {
        uProgress: { value: 0 },
        uVelocity: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  }, []);

  // 48-node 3D cyan sphere-shell constellation surrounding the diamond
  const { nodeCoords, graphLineSegments } = useMemo(() => {
    const coords: [number, number, number][] = [];
    for (let i = 0; i < NODE_COUNT; i += 1) {
      const yN = 1 - (2 * (i + 0.5)) / NODE_COUNT;
      const r = Math.sqrt(Math.max(0, 1 - yN * yN));
      const theta = i * 2.399963;
      const R = 7.5 + (i % 5) * 0.9;
      coords.push([Math.cos(theta) * r * R, yN * R * 0.6, Math.sin(theta) * r * R]);
    }

    const edgePositions: number[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < NODE_COUNT; i += 1) {
      const [x1, y1, z1] = coords[i];
      const neighbors: { j: number; dSq: number }[] = [];
      for (let j = 0; j < NODE_COUNT; j += 1) {
        if (i === j) continue;
        const [x2, y2, z2] = coords[j];
        const dx = x1 - x2;
        const dy = y1 - y2;
        const dz = z1 - z2;
        neighbors.push({ j, dSq: dx * dx + dy * dy + dz * dz });
      }
      neighbors.sort((a, b) => a.dSq - b.dSq);
      for (let n = 0; n < 3; n += 1) {
        const j = neighbors[n].j;
        const key = i < j ? `${i}:${j}` : `${j}:${i}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const [x2, y2, z2] = coords[j];
        edgePositions.push(x1, y1, z1, x2, y2, z2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(edgePositions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: '#00f0ff',
      transparent: true,
      opacity: 0.14,
      toneMapped: false,
    });
    return {
      nodeCoords: coords,
      graphLineSegments: new THREE.LineSegments(geo, mat),
    };
  }, []);

  useEffect(() => {
    const nodes = graphNodesRef.current;
    if (nodes) {
      for (let i = 0; i < nodeCoords.length; i += 1) {
        const [x, y, z] = nodeCoords[i];
        scratchObj.position.set(x, y, z);
        scratchObj.rotation.set(0, 0, 0);
        scratchObj.scale.setScalar(i % 4 === 0 ? 0.065 : 0.038);
        scratchObj.updateMatrix();
        nodes.setMatrixAt(i, scratchObj.matrix);
      }
      nodes.instanceMatrix.needsUpdate = true;
    }

    return () => {
      gridMaterial.dispose();
      starsObj.geometry.dispose();
      (starsObj.material as THREE.Material).dispose();
      graphLineSegments.geometry.dispose();
      (graphLineSegments.material as THREE.Material).dispose();
    };
  }, [graphLineSegments, gridMaterial, nodeCoords, starsObj]);

  useFrame(() => {
    const p = sceneState.progress;

    const floorMat = floorMeshRef.current?.material as THREE.ShaderMaterial | undefined;
    if (floorMat?.uniforms?.uProgress) {
      floorMat.uniforms.uProgress.value = p;
    }

    const starMat = starsRef.current?.material as THREE.ShaderMaterial | undefined;
    if (starMat?.uniforms) {
      starMat.uniforms.uProgress.value = p;
      starMat.uniforms.uVelocity.value = sceneState.scrollVelocity;
    }

    if (graphGroupRef.current) {
      graphGroupRef.current.rotation.y = p * Math.PI * 1.4;
      graphGroupRef.current.rotation.z = (p - 0.5) * 0.25;
      const boost = p < 0.7 ? 0.12 : 0.12 + ((p - 0.7) / 0.3) * 0.24;
      if (graphLinesRef.current) {
        (graphLinesRef.current.material as THREE.LineBasicMaterial).opacity = boost;
      }
      if (graphNodesRef.current) {
        (graphNodesRef.current.material as THREE.MeshBasicMaterial).opacity = Math.min(
          0.85,
          boost * 2.1,
        );
      }
    }
  });

  return (
    <group>
      <mesh
        ref={floorMeshRef}
        position={[0, -4.2, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={gridMaterial}
      >
        <planeGeometry args={[52, 52]} />
      </mesh>

      <primitive ref={starsRef} object={starsObj} />

      <group ref={graphGroupRef}>
        <primitive ref={graphLinesRef} object={graphLineSegments} />
        <instancedMesh ref={graphNodesRef} args={[undefined, undefined, NODE_COUNT]}>
          <octahedronGeometry args={[1, 0]} />
          <meshBasicMaterial color="#00f0ff" transparent opacity={0.35} toneMapped={false} />
        </instancedMesh>
      </group>
    </group>
  );
}
