// surface.frag.glsl — Executed live on WebGL2 & displayed in Act IV buffer
uniform vec3 uLightDir;
uniform float uShadeMix;
uniform float uWireAlpha;
uniform float uSolidAlpha;
uniform float uScanPos;
uniform float uScanActive;
uniform float uVsyncWipe;
uniform float uRimPower;
uniform float uWireOverlay;
uniform int uHighlightTerm;
uniform float uHoveredFace;
uniform vec3 uCyan;
uniform vec3 uAmber;
uniform vec3 uMagenta;
uniform vec3 uVoid;

varying vec3 vWorldPos;
varying vec3 vLocalPos;
varying vec3 vBarycentric;
varying float vVertexId;
varying float vFaceId;

float computeWireEdge(vec3 bary, float thickness) {
  vec3 d = fwidth(bary);
  vec3 a3 = smoothstep(vec3(0.0), d * thickness, bary);
  return 1.0 - min(min(a3.x, a3.y), a3.z);
}

void main() {
  // 1. Derive crisp flat-faceted face normal from screen-space derivatives
  vec3 N = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  if (!gl_FrontFacing) N = -N;

  // 2. View vector & sweeping directional light alignment
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uLightDir);

  // 3. Lambertian Cyan diffuse + grazing Amber Fresnel rim + crystalline diamond specular glint
  float diffuse = max(dot(N, L), 0.0);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), uRimPower);
  float spec = pow(max(dot(reflect(-L, N), V), 0.0), 18.0);

  // 4. Anti-aliased barycentric wireframe cage
  float edge = computeWireEdge(vBarycentric, 1.65);

  // 5. Compose unlit raster base vs full Fragment ALU dual-tone crystalline diamond shading
  vec3 baseFacet = mix(uVoid * 2.2, uCyan * 0.24, 0.35 + diffuse * 0.65);
  vec3 shaded = uVoid * 1.4
    + uCyan * (diffuse * 0.92 + 0.08)
    + uAmber * (fresnel * 1.45)
    + mix(uCyan, vec3(1.0), 0.55) * (spec * uVsyncWipe * 0.65);

  // Interactive GLSL hover term isolation (triggered by hovering code lines)
  if (uHighlightTerm == 1) {
    shaded = uCyan * (0.12 + diffuse * 1.55);
  } else if (uHighlightTerm == 2) {
    shaded = uAmber * (0.06 + fresnel * 1.85);
  } else if (uHighlightTerm == 3) {
    shaded = abs(N) * 1.15;
  }

  vec3 surfaceColor = mix(baseFacet, shaded, uShadeMix);

  // 6. Act III hardware laser scan-plane boundary glow
  float scanDist = abs(vLocalPos.x - uScanPos);
  float scanGlow = smoothstep(0.16, 0.0, scanDist) * uScanActive;
  surfaceColor += mix(uCyan, uMagenta, 0.55) * scanGlow * 2.1;

  // 7. Act V VSync cylindrical buffer-swap shockwave pulse
  float wipeCoord = (vLocalPos.y + 1.85) / 3.7;
  float wipeBand = smoothstep(0.11, 0.0, abs(wipeCoord - uVsyncWipe)) * step(0.01, uVsyncWipe) * step(uVsyncWipe, 0.99);
  surfaceColor += uCyan * wipeBand * 2.2;

  // 8. Hovered triangle face highlight from RasterWatchPane
  float faceHit = step(abs(vFaceId - uHoveredFace), 0.25);
  surfaceColor += uAmber * faceHit * 0.55;

  // Blend barycentric wireframe lines cleanly over facets
  vec3 wireColor = mix(uCyan, uAmber, fresnel * 0.55 + faceHit * 0.45);
  float finalWireWeight = max(uWireAlpha, uWireOverlay * uSolidAlpha);
  vec3 finalRgb = mix(surfaceColor, wireColor * 1.35, edge * clamp(finalWireWeight, 0.0, 1.0));

  float alpha = clamp(max(uSolidAlpha, edge * uWireAlpha) + scanGlow * 0.6 + wipeBand * 0.5, 0.0, 1.0);
  if (alpha < 0.02) discard;

  gl_FragColor = vec4(finalRgb, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
