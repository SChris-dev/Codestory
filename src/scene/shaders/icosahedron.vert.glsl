// icosahedron.vert.glsl — Pure-GPU 20-plate exploded CAD crystal assembly
attribute vec3 aFaceCenter;
attribute vec3 aFaceNormal;
attribute vec3 aBarycentric;
attribute float aVertexId;
attribute float aFaceId;

uniform float uFaceAssemble;
uniform float uHoveredVertex;
uniform float uHoveredFace;
uniform float uScrollVelocity;

varying vec3 vWorldPos;
varying vec3 vLocalPos;
varying vec3 vBarycentric;
varying float vVertexId;
varying float vFaceId;
varying float vPlateAlpha;

void main() {
  // Stagger all 20 triangular crystal plates across uFaceAssemble (0..1)
  float stagger = aFaceId / 19.0;
  float localT = clamp(uFaceAssemble * 1.55 - stagger * 0.55, 0.0, 1.0);
  float inv = 1.0 - localT;
  float easeOut = 1.0 - inv * inv * inv;

  // Materialize each triangular plate floating +1.45u outside its slot and cascade-slam shut
  float plateScale = smoothstep(0.0, 0.28, localT);
  float explodeDist = (1.0 - easeOut) * 1.45;

  vec3 relCorner = (position - aFaceCenter) * plateScale;
  vec3 tiltAxis = normalize(cross(aFaceNormal, vec3(0.23, 1.0, 0.37)));
  float tiltAngle = (1.0 - easeOut) * 0.72;
  float c = cos(tiltAngle);
  float s = sin(tiltAngle);

  // Rodrigues rotation of each floating plate as it locks into place
  vec3 rotatedCorner = relCorner * c
    + cross(tiltAxis, relCorner) * s
    + tiltAxis * dot(tiltAxis, relCorner) * (1.0 - c);

  vec3 morphed = aFaceCenter + aFaceNormal * explodeDist + rotatedCorner;

  // Interactive hover pop: hovered face lifts along its normal; hovered vertex pulses outward
  float faceHit = step(abs(aFaceId - uHoveredFace), 0.25);
  morphed += aFaceNormal * faceHit * 0.16 * easeOut;

  float vertHit = step(abs(aVertexId - uHoveredVertex), 0.25);
  morphed += normalize(position) * vertHit * 0.12 * easeOut;

  // Subtle velocity kinetic shear (zero when scrolling stops)
  morphed.x += uScrollVelocity * morphed.y * 0.06;

  vec4 worldPosition = modelMatrix * vec4(morphed, 1.0);
  vWorldPos = worldPosition.xyz;
  vLocalPos = morphed;
  vBarycentric = aBarycentric;
  vVertexId = aVertexId;
  vFaceId = aFaceId;
  vPlateAlpha = plateScale;

  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
