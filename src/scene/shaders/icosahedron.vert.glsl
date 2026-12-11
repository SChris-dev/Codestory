// icosahedron.vert.glsl — Executed live on WebGL2 & displayed in Act II buffer
attribute vec3 aFlatPos;
attribute vec3 aCorridorOffset;
attribute vec3 aBarycentric;
attribute float aVertexId;
attribute float aFaceId;

uniform float uCorridorSpreadZ;
uniform float uVertexCollapse;
uniform float uHoveredVertex;
uniform float uScrollVelocity;

varying vec3 vWorldPos;
varying vec3 vLocalPos;
varying vec3 vBarycentric;
varying float vVertexId;
varying float vFaceId;

void main() {
  // Stage 1: Unpack flat VRAM coordinates into a deep 3D memory corridor
  vec3 corridorPos = aFlatPos + aCorridorOffset * uCorridorSpreadZ;

  // Stage 2: Fold memory corridor vertices into the 3D icosahedron hull
  vec3 morphed = mix(corridorPos, position, uVertexCollapse);

  // Subtle kinetic shear coupled to active scroll velocity (zero when stopped)
  morphed.y += uScrollVelocity * morphed.x * 0.08;
  morphed.z += uScrollVelocity * morphed.y * 0.06;

  // Interactive hover pulse when visitor traces a vertex row in the IDE
  float isHovered = step(abs(aVertexId - uHoveredVertex), 0.25);
  morphed += normalize(position) * isHovered * 0.16 * uVertexCollapse;

  // MVP transform: Model -> View -> Projection
  vec4 worldPosition = modelMatrix * vec4(morphed, 1.0);
  vWorldPos = worldPosition.xyz;
  vLocalPos = morphed;
  vBarycentric = aBarycentric;
  vVertexId = aVertexId;
  vFaceId = aFaceId;

  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
