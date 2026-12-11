import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  liveMatricesRef,
  pointerState,
  sceneState,
  uiSettings,
} from '../engine/sceneState';

const scratchLookAt = new THREE.Vector3();

export function CameraRig() {
  const { camera } = useThree();

  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);

    // Frame-rate independent damping for scroll velocity & pointer parallax
    const velDecay = 1 - Math.exp(-10 * dt);
    sceneState.scrollVelocity += (0 - sceneState.scrollVelocity) * velDecay;
    if (Math.abs(sceneState.scrollVelocity) < 0.0008) {
      sceneState.scrollVelocity = 0;
    }

    const ptrDamp = 1 - Math.exp(-7 * dt);
    const tiltActive =
      uiSettings.tiltEnabled &&
      !uiSettings.reducedMotion &&
      !pointerState.isTouch &&
      !pointerState.isFrozenMode;

    const targetPtrX = tiltActive ? pointerState.ndcX : 0;
    const targetPtrY = tiltActive ? pointerState.ndcY : 0;
    pointerState.dampedX += (targetPtrX - pointerState.dampedX) * ptrDamp;
    pointerState.dampedY += (targetPtrY - pointerState.dampedY) * ptrDamp;

    // Velocity-coupled chromatic aberration (snaps cleanly to 0 when stopped)
    const wipeBoost =
      sceneState.pipeline.vsyncWipe > 0.02 && sceneState.pipeline.vsyncWipe < 0.98
        ? Math.sin(sceneState.pipeline.vsyncWipe * Math.PI) * 0.0038
        : 0;
    sceneState.pipeline.aberrationOffset = uiSettings.reducedMotion
      ? 0
      : Math.abs(sceneState.scrollVelocity) * 0.0042 + wipeBoost;

    // Spherical orbit camera position + smooth cursor parallax
    const cam = sceneState.camera;
    const yaw = cam.yaw + pointerState.dampedX * 0.095;
    const pitch = cam.pitch + pointerState.dampedY * 0.065;
    const dist = cam.distance * (uiSettings.isCompactViewport ? 1.18 : 1.0);

    const cosPitch = Math.cos(pitch);
    const camX = cam.lookAtX + Math.sin(yaw) * cosPitch * dist;
    const camY = cam.lookAtY + Math.sin(pitch) * dist;
    const camZ = cam.lookAtZ + Math.cos(yaw) * cosPitch * dist;

    camera.position.set(camX, camY, camZ);
    scratchLookAt.set(
      cam.lookAtX + pointerState.dampedX * 0.14,
      cam.lookAtY + pointerState.dampedY * 0.1,
      cam.lookAtZ,
    );
    camera.lookAt(scratchLookAt);
    camera.rotation.z += cam.roll;

    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = uiSettings.reducedMotion
        ? cam.fov
        : cam.fov + Math.abs(sceneState.scrollVelocity) * 5.2;
      if (Math.abs(camera.fov - targetFov) > 0.01) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    }

    camera.updateMatrixWorld();
    liveMatricesRef.viewElements.set(camera.matrixWorldInverse.elements);
    liveMatricesRef.projElements.set(camera.projectionMatrix.elements);
  });

  return null;
}
