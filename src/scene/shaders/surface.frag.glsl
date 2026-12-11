// surface.frag.glsl — Dual-tone crystalline diamond facets, Fresnel rim & equatorial scan halo
uniform vec3 uLightDir;
uniform float uShadeMix;
uniform float uWireAlpha;
uniform float uSolidAlpha;
uniform float uScanHaloY;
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
varying float vPlateAlpha;

float computeWireEdge(vec3 bary, float thickness) {
  vec3 d = fwidth(bary);
  vec3 a3 = smoothstep(vec3(0.0), d * thickness, bary);
  return 1.0 - min(min(a3.x, a3.y), a3.z);
}

void main() {
  if (vPlateAlpha < 0.02) discard;

  // 1. Crisp flat-faceted face normal from screen-space derivatives
  vec3 N = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  if (!gl_FrontFacing) N = -N;

  // 2. View vector & orbiting directional light alignment
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uLightDir);

  // 3. Lambertian Cyan diffuse + grazing Amber Fresnel rim + crystalline diamond specular glint
  float diffuse = max(dot(N, L), 0.0);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), uRimPower);
  float spec = pow(max(dot(reflect(-L, N), V), 0.0), 18.0);

  // 4. Anti-aliased barycentric facet bezel edge
  float edge = computeWireEdge(vBarycentric, 1.55);

  // 5. Unlit assembly facet vs full dual-tone crystalline diamond shading
  vec3 baseFacet = mix(uVoid * 2.1, uCyan * 0.28, 0.35 + diffuse * 0.65);
  vec3 shaded = uVoid * 1.35
    + uCyan * (diffuse * 0.94 + 0.08)
    + uAmber * (fresnel * 1.48)
    + mix(uCyan, vec3(1.0), 0.58) * (spec * (0.25 + uVsyncWipe * 0.55));

  // Interactive hover isolation from code lines
  if (uHighlightTerm == 1) {
    shaded = uCyan * (0.14 + diffuse * 1.6);
  } else if (uHighlightTerm == 2) {
    shaded = uAmber * (0.08 + fresnel * 1.9);
  } else if (uHighlightTerm == 3) {
    shaded = abs(N) * 1.15;
  }

  vec3 surfaceColor = mix(baseFacet, shaded, uShadeMix);

  // 6. Act 3 equatorial 3D laser scan halo band
  float scanDist = abs(vLocalPos.y - uScanHaloY);
  float scanGlow = smoothstep(0.24, 0.0, scanDist) * uScanActive;
  surfaceColor += mix(uCyan, uMagenta, 0.58) * scanGlow * 2.0;

  // 7. Act 5 VSync cylindrical buffer-swap shockwave pulse
  float wipeCoord = (vLocalPos.y + 1.85) / 3.7;
  float wipeBand = smoothstep(0.11, 0.0, abs(wipeCoord - uVsyncWipe)) * step(0.01, uVsyncWipe) * step(uVsyncWipe, 0.99);
  surfaceColor += uCyan * wipeBand * 2.2;

  // 8. Hovered crystal plate highlight
  float faceHit = step(abs(vFaceId - uHoveredFace), 0.25);
  surfaceColor += uAmber * faceHit * 0.62;

  vec3 wireColor = mix(uCyan, uAmber, fresnel * 0.55 + faceHit * 0.45);
  float finalWireWeight = max(uWireAlpha, uWireOverlay * uSolidAlpha);
  vec3 finalRgb = mix(surfaceColor, wireColor * 1.35, edge * clamp(finalWireWeight, 0.0, 1.0));

  float alpha = clamp(
    (max(uSolidAlpha, edge * uWireAlpha) + scanGlow * 0.55 + wipeBand * 0.5) * vPlateAlpha,
    0.0,
    1.0
  );
  if (alpha < 0.02) discard;

  gl_FragColor = vec4(finalRgb, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
