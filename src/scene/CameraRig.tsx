import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  liveMatricesRef,
  pointerState,
  sceneState,
  uiSettings,
} from '../engine/sceneState';

const scratchLookAt = new THREE.Vector3();

export function CameraRig() {
  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const camObj = state.camera;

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

    // Velocity-gated datamosh + chromatic aberration (erupts across act cuts on scroll, settles cleanly to 0 when stopped)
    const absVel = Math.abs(sceneState.scrollVelocity);
    if (!pointerState.isFrozenMode) {
      sceneState.cinematography.effectiveDatamosh = uiSettings.reducedMotion
        ? 0
        : Math.max(
            sceneState.cinematography.datamoshImpulse * Math.min(absVel * 3.2, 1.0),
            absVel * 0.38,
          );
    }

    const wipeBoost =
      sceneState.pipeline.vsyncWipe > 0.02 && sceneState.pipeline.vsyncWipe < 0.98
        ? Math.sin(sceneState.pipeline.vsyncWipe * Math.PI) * 0.0038
        : 0;
    sceneState.pipeline.aberrationOffset = uiSettings.reducedMotion
      ? 0
      : absVel * 0.0046 + sceneState.cinematography.effectiveDatamosh * 0.0062 + wipeBoost;

    // Spherical orbit camera centered on the diamond + opposite-side framing offset
    const cam = sceneState.camera;
    const yaw = cam.yaw + pointerState.dampedX * 0.095;
    const pitch = cam.pitch + pointerState.dampedY * 0.065;
    const dist = cam.distance * (uiSettings.isCompactViewport ? 1.18 : 1.0);

    const cx = liveMatricesRef.heroWorldPos[0] + cam.lookAtX;
    const cy = liveMatricesRef.heroWorldPos[1] + cam.lookAtY;
    const cz = liveMatricesRef.heroWorldPos[2] + cam.lookAtZ;

    const cosPitch = Math.cos(pitch);
    const camX = cx + Math.sin(yaw) * cosPitch * dist;
    const camY = cy + Math.sin(pitch) * dist;
    const camZ = cz + Math.cos(yaw) * cosPitch * dist;

    camObj.position.set(camX, camY, camZ);

    const framing = uiSettings.isCompactViewport ? 0 : cam.framing;
    const rX = Math.cos(yaw);
    const rZ = -Math.sin(yaw);
    scratchLookAt.set(
      cx + rX * framing + pointerState.dampedX * 0.14,
      cy + pointerState.dampedY * 0.1,
      cz + rZ * framing,
    );
    camObj.lookAt(scratchLookAt);
    camObj.rotation.z += cam.roll;

    if (camObj instanceof THREE.PerspectiveCamera) {
      const targetFov = uiSettings.reducedMotion
        ? cam.fov
        : cam.fov + Math.abs(sceneState.scrollVelocity) * 5.2;
      if (Math.abs(camObj.fov - targetFov) > 0.01) {
        camObj.fov = targetFov;
        camObj.updateProjectionMatrix();
      }
    }

    camObj.updateMatrixWorld();
    liveMatricesRef.viewElements.set(camObj.matrixWorldInverse.elements);
    liveMatricesRef.projElements.set(camObj.projectionMatrix.elements);
  }, -2);

  return null;
}
