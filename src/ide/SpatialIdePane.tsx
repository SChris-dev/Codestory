import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { type CSSProperties, type ReactNode, type RefObject, useRef } from 'react';
import * as THREE from 'three';
import {
  liveMatricesRef,
  pointerState,
  sceneState,
  type SpatialPanePose,
  uiSettings,
} from '../engine/sceneState';
import styles from './SpatialIdePane.module.css';

interface SpatialIdePaneProps {
  poseGetter: () => SpatialPanePose;
  portalRef: RefObject<HTMLDivElement | null>;
  bufIndex: string;
  fileName: string;
  flags?: string;
  widthPx: number;
  accentColor?: string;
  headerExtra?: ReactNode;
  aboveBezel?: ReactNode;
  children: ReactNode;
}

const BASE_TAN = Math.tan((21 * Math.PI) / 180);
const scratchEuler = new THREE.Euler();
const scratchQuat = new THREE.Quaternion();
const scratchAnchor = new THREE.Vector3();

export function SpatialIdePane({
  poseGetter,
  portalRef,
  bufIndex,
  fileName,
  flags = '',
  widthPx,
  accentColor = '#00f0ff',
  headerExtra,
  aboveBezel,
  children,
}: SpatialIdePaneProps) {
  const groupRef = useRef<THREE.Group>(null);
  const domWrapRef = useRef<HTMLDivElement>(null);
  const springRef = useRef({
    x: 0,
    y: 0,
    z: -5.8,
    rx: 0,
    ry: 0,
    rz: 0,
    initialized: false,
  });

  // Spring-damped 3D spatial pane runs right after CameraRig (-2) and before Drei Html (0)
  useFrame((state, rawDelta) => {
    const grp = groupRef.current;
    if (!grp) return;

    const pose = poseGetter();
    const visible = pose.opacity > 0.02;
    grp.visible = visible;

    if (domWrapRef.current) {
      domWrapRef.current.style.opacity = pose.opacity.toFixed(3);
      domWrapRef.current.style.pointerEvents = pose.opacity > 0.22 ? 'auto' : 'none';
      domWrapRef.current.style.visibility = visible ? 'visible' : 'hidden';
    }

    if (!visible) return;

    const cam = state.camera as THREE.PerspectiveCamera;
    const tiltOn =
      uiSettings.tiltEnabled && !uiSettings.reducedMotion && !pointerState.isFrozenMode;
    const ptrRx = tiltOn ? -pointerState.dampedY * 0.1 : 0;
    const ptrRy = tiltOn ? pointerState.dampedX * 0.14 : 0;

    const halfW = Math.abs(pose.z) * BASE_TAN * cam.aspect;
    const cardHalf = (widthPx / 200) * pose.scale;
    const maxX = Math.max(0, halfW - cardHalf - 0.28);
    const targetX = Math.max(-maxX, Math.min(maxX, pose.x));
    const vel = sceneState.scrollVelocity;
    const targetY = pose.y - vel * 0.16;
    const targetZ = pose.z;
    const targetRx = pose.rotX + ptrRx + vel * 0.18;
    const targetRy = pose.rotY + ptrRy;
    const targetRz = pose.rotZ;

    const sp = springRef.current;
    if (!sp.initialized || pointerState.isFrozenMode || uiSettings.reducedMotion) {
      sp.x = targetX;
      sp.y = targetY;
      sp.z = targetZ;
      sp.rx = targetRx;
      sp.ry = targetRy;
      sp.rz = targetRz;
      sp.initialized = true;
    } else {
      const k = 1 - Math.exp(-9 * Math.min(rawDelta, 0.05));
      sp.x += (targetX - sp.x) * k;
      sp.y += (targetY - sp.y) * k;
      sp.z += (targetZ - sp.z) * k;
      sp.rx += (targetRx - sp.rx) * k;
      sp.ry += (targetRy - sp.ry) * k;
      sp.rz += (targetRz - sp.rz) * k;
    }

    const fovComp = BASE_TAN / Math.tan((cam.fov * Math.PI) / 360);
    grp.position
      .set(sp.x * fovComp, sp.y * fovComp, sp.z * fovComp)
      .applyMatrix4(cam.matrixWorld);

    scratchEuler.set(sp.rx, sp.ry, sp.rz);
    scratchQuat.setFromEuler(scratchEuler);
    grp.quaternion.copy(cam.quaternion).multiply(scratchQuat);
    grp.scale.setScalar(pose.scale);
    grp.updateMatrixWorld(true);

    // Export inner card edge in world space for hover LaserTraceLines
    scratchAnchor
      .set(sp.x < 0 ? widthPx / 200 : -widthPx / 200, 0, 0)
      .applyMatrix4(grp.matrixWorld);
    liveMatricesRef.paneAnchor[0] = scratchAnchor.x;
    liveMatricesRef.paneAnchor[1] = scratchAnchor.y;
    liveMatricesRef.paneAnchor[2] = scratchAnchor.z;
  }, -1);

  const portalTarget = portalRef as RefObject<HTMLElement>;

  return (
    <group ref={groupRef}>
      <Html
        transform
        pointerEvents="none"
        portal={portalTarget}
        distanceFactor={4.0}
        position={[0, 0, 0.03]}
        zIndexRange={[25, 1]}
      >
        <div
          ref={domWrapRef}
          style={{
            width: `${widthPx}px`,
            opacity: 0,
            pointerEvents: 'none',
            visibility: 'hidden',
          }}
        >
          {aboveBezel}
          <div
            className={styles.paneShell}
            style={{ '--pane-accent': accentColor } as CSSProperties}
          >
            <span className={`${styles.cornerTick} ${styles.tl}`} aria-hidden="true">
              +
            </span>
            <span className={`${styles.cornerTick} ${styles.tr}`} aria-hidden="true">
              +
            </span>
            <span className={`${styles.cornerTick} ${styles.bl}`} aria-hidden="true">
              +
            </span>
            <span className={`${styles.cornerTick} ${styles.br}`} aria-hidden="true">
              +
            </span>

            <div className={styles.titleBar}>
              <div className={styles.titleLeft}>
                <span className={styles.bufIdx}>[{bufIndex}]</span>
                <span className={styles.fileName}>{fileName}</span>
                {flags && <span className={styles.flags}>{flags}</span>}
              </div>
              {headerExtra}
            </div>

            <div className={styles.paneBody}>{children}</div>
          </div>
        </div>
      </Html>
    </group>
  );
}
