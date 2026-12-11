import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { type ReactNode, type RefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { pointerState, type SpatialPanePose, uiSettings } from '../engine/sceneState';
import styles from './SpatialIdePane.module.css';

interface SpatialIdePaneProps {
  poseGetter: () => SpatialPanePose;
  portalRef: RefObject<HTMLDivElement | null>;
  bufIndex: string;
  fileName: string;
  flags?: string;
  widthPx: number;
  bezelWidth: number;
  bezelHeight: number;
  accentColor?: string;
  headerExtra?: ReactNode;
  aboveBezel?: ReactNode;
  children: ReactNode;
}

export function SpatialIdePane({
  poseGetter,
  portalRef,
  bufIndex,
  fileName,
  flags = '[RO]',
  widthPx,
  bezelWidth,
  bezelHeight,
  accentColor = '#00f0ff',
  headerExtra,
  aboveBezel,
  children,
}: SpatialIdePaneProps) {
  const groupRef = useRef<THREE.Group>(null);
  const domWrapRef = useRef<HTMLDivElement>(null);
  const borderLineRef = useRef<THREE.Line>(null);
  const backMatRef = useRef<THREE.MeshBasicMaterial>(null);

  // Build native THREE.Line primitive directly (avoids R3F 9.8.2 commitUpdate bug on <threeLine>)
  const borderLine = useMemo(() => {
    const hw = bezelWidth * 0.5;
    const hh = bezelHeight * 0.5;
    const pts = [
      new THREE.Vector3(-hw, -hh, 0.01),
      new THREE.Vector3(hw, -hh, 0.01),
      new THREE.Vector3(hw, hh, 0.01),
      new THREE.Vector3(-hw, hh, 0.01),
      new THREE.Vector3(-hw, -hh, 0.01),
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: '#00f0ff',
      transparent: true,
      opacity: 0.5,
      toneMapped: false,
    });
    return new THREE.Line(geo, mat);
  }, [bezelHeight, bezelWidth]);

  useEffect(() => {
    const line = borderLineRef.current;
    if (!line) return;
    (line.material as THREE.LineBasicMaterial).color.set(accentColor);
  }, [accentColor, borderLine]);

  useEffect(() => {
    return () => {
      borderLine.geometry.dispose();
      (borderLine.material as THREE.Material).dispose();
    };
  }, [borderLine]);

  useFrame(() => {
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

    const tiltOn =
      uiSettings.tiltEnabled && !uiSettings.reducedMotion && !pointerState.isFrozenMode;
    const ptrRx = tiltOn ? -pointerState.dampedY * 0.08 : 0;
    const ptrRy = tiltOn ? pointerState.dampedX * 0.11 : 0;

    grp.position.set(pose.x, pose.y, pose.z);
    grp.rotation.set(pose.rotX + ptrRx, pose.rotY + ptrRy, pose.rotZ);
    grp.scale.setScalar(pose.scale);

    if (borderLineRef.current) {
      (borderLineRef.current.material as THREE.LineBasicMaterial).opacity = pose.opacity * 0.6;
    }
    if (backMatRef.current) {
      backMatRef.current.opacity = pose.opacity * 0.28;
    }
  });

  const portalTarget = portalRef as RefObject<HTMLElement>;

  return (
    <group ref={groupRef}>
      {/* Extruded 3D Z-Offset Depth Shadow Plate */}
      <mesh position={[0, 0, -0.1]}>
        <planeGeometry args={[bezelWidth * 1.03, bezelHeight * 1.03]} />
        <meshBasicMaterial
          ref={backMatRef}
          color="#02040a"
          transparent
          opacity={0.28}
          depthWrite={false}
        />
      </mesh>

      {/* 3D WebGL Wireframe Bezel Border via native THREE.Line primitive */}
      <primitive ref={borderLineRef} object={borderLine} />

      {/* 3D Transformed Interactive Terminal DOM via External Portal */}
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
          <div className={styles.paneShell}>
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
                <span className={styles.flags}>{flags}</span>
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
