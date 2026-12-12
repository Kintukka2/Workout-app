/**
 * GLSL for the hologram (WebGL 2, GLSL ES 3.00). Two programs: the point
 * cloud and the ring it stands on. Both write premultiplied colour and are
 * blended additively, so nothing needs sorting and the canvas stays
 * transparent wherever no light falls.
 */

/** Regions a point can belong to: head and neck, then the five segments. */
export const REGIONS = 6

/** Attribute locations of the point cloud program. */
export const AT_POSITION = 0
export const AT_NORMAL = 1
export const AT_REGION = 2
export const AT_SEED = 3

export const pointsVertex = /* glsl */ `#version 300 es
precision highp float;

layout(location = ${AT_POSITION}) in vec3 position;
layout(location = ${AT_NORMAL}) in vec3 normal;
layout(location = ${AT_REGION}) in float region;
layout(location = ${AT_SEED}) in float seed;

uniform mat4 uModelView;   // rotations and translations only, so it also turns normals
uniform mat4 uProjection;

uniform vec4 uTint[${REGIONS}];   // rgb, brightness
uniform vec2 uShape[${REGIONS}];  // point size factor, glow
uniform float uPoint;             // diameter of a point's core, device pixels
uniform float uScan;              // height of the scan band, metres; everything above it is awake
uniform float uBand;              // strength of the band, 0 when it is not running
uniform vec3 uBandColor;
uniform float uGhost;             // brightness of points the band has not reached yet
uniform float uOpacity;

out vec4 vColor;    // rgb, alpha
out vec2 vRadius;   // core radius and sprite radius, pixels
out float vGlow;

void main() {
  int r = int(region + 0.5);
  vec4 tint = uTint[r];
  vec2 shape = uShape[r];

  vec4 view = uModelView * vec4(position, 1.0);
  gl_Position = uProjection * view;

  // Shell lighting: surfaces seen edge-on shine, surfaces turned away recede.
  vec3 n = mat3(uModelView) * normal;
  float facing = dot(n, normalize(-view.xyz));
  float rim = 1.0 - abs(facing);
  rim *= rim;
  float front = smoothstep(-0.3, 0.25, facing);
  float light = mix(0.26, 1.0, front) * (0.5 + 1.0 * rim);

  // The scan band travels down the body on arrival: points wake as it passes.
  float passed = position.y - uScan;
  float reached = smoothstep(0.0, 0.03, passed);
  float band = uBand * exp(-passed * passed / 0.00011);
  float trail = uBand * reached * exp(-passed / 0.16);

  float level = tint.a * mix(uGhost, 1.0, reached);
  float grain = 0.78 + 0.44 * seed;
  float brightness = level * light * grain * (1.0 + 1.3 * trail) + band * 1.4;
  vec3 color = mix(tint.rgb, uBandColor, clamp(band + 0.4 * trail, 0.0, 1.0));
  // Edges run a little hot.
  color = mix(color, vec3(1.0), 0.22 * rim * front * min(1.0, level));

  float glow = max(shape.y * reached * (0.35 + 0.65 * front), band * 0.6);
  // What brightness cannot show any more goes into size.
  float core = 0.5 * uPoint * shape.x * (0.86 + 0.28 * seed) * mix(0.82, 1.0, front) * sqrt(max(1.0, brightness)) * (1.0 + 0.35 * band);
  float sprite = core * (1.0 + 2.8 * min(1.0, glow * 4.0)) + 1.0;

  vColor = vec4(color, min(1.0, brightness) * uOpacity);
  vRadius = vec2(core, sprite);
  vGlow = glow;
  gl_PointSize = 2.0 * sprite;
}
`

export const pointsFragment = /* glsl */ `#version 300 es
precision highp float;

in vec4 vColor;
in vec2 vRadius;
in float vGlow;

out vec4 outColor;

void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0 * vRadius.y;
  // A disc with a one pixel soft edge, and around it a halo that has faded out at the sprite's rim.
  float core = 1.0 - smoothstep(vRadius.x - 0.55, vRadius.x + 0.55, r);
  float halo = vGlow * exp(-4.5 * r * r / (vRadius.y * vRadius.y));
  float alpha = vColor.a * (core + 0.07 * halo);
  if (alpha < 0.004) discard;
  outColor = vec4(vColor.rgb * alpha, alpha);
}
`

export const ringVertex = /* glsl */ `#version 300 es
precision highp float;

layout(location = 0) in vec2 corner;   // a corner of the unit square, -1 to 1

uniform mat4 uModelView;
uniform mat4 uProjection;
uniform float uRadius;

out vec2 vPlane;

void main() {
  // A square on the ground, a little larger than the ring.
  vPlane = corner * (uRadius + 0.03);
  gl_Position = uProjection * uModelView * vec4(vPlane.x, 0.0, vPlane.y, 1.0);
}
`

export const ringFragment = /* glsl */ `#version 300 es
precision highp float;

in vec2 vPlane;

uniform vec3 uLine;     // hairline colour
uniform vec3 uAccent;   // tone of the figure
uniform float uRadius;  // metres
uniform float uDraw;    // 0 to 1: how much of the ring has been drawn, from the front round to the back
uniform float uOpacity;

out vec4 outColor;

const float PI = 3.141592653589793;

// A line one pixel wide: d is the distance to it and w how far one pixel reaches, both in metres.
float hair(float d, float w) {
  return 1.0 - smoothstep(0.3, 1.0, abs(d) / w);
}

void main() {
  float r = length(vPlane);
  vec2 radial = vPlane / max(r, 1e-5);
  vec2 around = vec2(-radial.y, radial.x);
  // The plane is seen at a shallow angle, so a pixel covers more ground along one direction than the other.
  vec2 dx = dFdx(vPlane);
  vec2 dy = dFdy(vPlane);
  float wr = length(vec2(dot(radial, dx), dot(radial, dy)));
  float wa = length(vec2(dot(around, dx), dot(around, dy)));

  float angle = atan(vPlane.x, vPlane.y); // 0 at the front, ±PI at the back
  float drawn = 1.0 - smoothstep(uDraw - 0.04, uDraw, abs(angle) / PI);

  float ring = hair(r - uRadius, wr);

  // Ticks inside the ring every 10 degrees, longer every 30.
  float stepAngle = PI / 18.0;
  float index = floor(angle / stepAngle + 0.5);
  float major = 1.0 - min(1.0, mod(abs(index), 3.0));
  float fromTick = (angle - index * stepAngle) * r;
  float inner = uRadius - mix(0.022, 0.044, major);
  float outer = uRadius - 0.008;
  float span = smoothstep(inner - wr, inner + wr, r) * (1.0 - smoothstep(outer - wr, outer + wr, r));
  float tick = hair(fromTick, wa) * span;

  // The mark that shows which way the figure faces.
  float heading = hair(angle * r, wa * 1.6) * smoothstep(uRadius - 0.085 - wr, uRadius - 0.085 + wr, r) * (1.0 - smoothstep(outer - wr, outer + wr, r));
  heading *= step(abs(index), 0.5);

  // A faint pool of light under the feet.
  float pool = exp(-r * r / 0.07) * 0.045;

  float lines = max(ring * 0.24, tick * mix(0.2, 0.42, major)) * (1.0 - heading);
  vec3 color = uLine * lines + uAccent * (heading * 0.95 + pool);
  float alpha = max(lines, max(heading * 0.95, pool));
  float fade = drawn * uOpacity;
  outColor = vec4(color * fade, alpha * fade);
}
`
