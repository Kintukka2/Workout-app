/**
 * The handful of 4×4 matrices the hologram needs. A matrix is 16 numbers,
 * column by column, the way WebGL takes them. Every function writes into
 * `out` and returns it, so no frame allocates.
 */
export type Mat4 = Float32Array

/** Perspective projection. `fovY` is the full vertical angle in radians. */
export function perspective(out: Mat4, fovY: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovY / 2)
  out.fill(0)
  out[0] = f / aspect
  out[5] = f
  out[10] = (far + near) / (near - far)
  out[11] = -1
  out[14] = (2 * far * near) / (near - far)
  return out
}

/** View matrix of a camera at `eye` looking at `target`, with +y up. The camera must not look straight up or down. */
export function lookAt(out: Mat4, ex: number, ey: number, ez: number, tx: number, ty: number, tz: number): Mat4 {
  // The camera looks along its own -z, so +z points from the target back to the eye.
  let zx = ex - tx
  let zy = ey - ty
  let zz = ez - tz
  const zl = Math.hypot(zx, zy, zz)
  zx /= zl
  zy /= zl
  zz /= zl
  // x = up × z, with up = (0, 1, 0)
  let xx = zz
  let xz = -zx
  const xl = Math.hypot(xx, xz)
  xx /= xl
  xz /= xl
  // y = z × x
  const yx = zy * xz
  const yy = zz * xx - zx * xz
  const yz = -zy * xx
  out[0] = xx
  out[1] = yx
  out[2] = zx
  out[3] = 0
  out[4] = 0
  out[5] = yy
  out[6] = zy
  out[7] = 0
  out[8] = xz
  out[9] = yz
  out[10] = zz
  out[11] = 0
  out[12] = -(xx * ex + xz * ez)
  out[13] = -(yx * ex + yy * ey + yz * ez)
  out[14] = -(zx * ex + zy * ey + zz * ez)
  out[15] = 1
  return out
}

const product = new Float32Array(16)

/** `out = a × b`: `b` is applied first. `out` may be `a` or `b`. */
export function multiply(out: Mat4, a: Mat4, b: Mat4): Mat4 {
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      product[column * 4 + row] = a[row] * b[column * 4] + a[4 + row] * b[column * 4 + 1] + a[8 + row] * b[column * 4 + 2] + a[12 + row] * b[column * 4 + 3]
    }
  }
  out.set(product)
  return out
}

/**
 * The figure on its turntable: turned by `yaw` about the vertical axis
 * (positive turns its front towards the viewer's right), then tipped by
 * `tilt` about a horizontal axis at height `pivot` (positive brings the head
 * towards the viewer).
 */
export function turntable(out: Mat4, yaw: number, tilt: number, pivot: number): Mat4 {
  const cy = Math.cos(yaw)
  const sy = Math.sin(yaw)
  const ct = Math.cos(tilt)
  const st = Math.sin(tilt)
  out[0] = cy
  out[1] = st * sy
  out[2] = -ct * sy
  out[3] = 0
  out[4] = 0
  out[5] = ct
  out[6] = st
  out[7] = 0
  out[8] = sy
  out[9] = -st * cy
  out[10] = ct * cy
  out[11] = 0
  out[12] = 0
  out[13] = pivot * (1 - ct)
  out[14] = -pivot * st
  out[15] = 1
  return out
}

/**
 * Where a point lands on screen: writes x and y in normalised device
 * coordinates (-1 to 1, y up) and the depth along the view into `out`.
 */
export function project(matrix: Mat4, x: number, y: number, z: number, out: Float32Array | number[]): void {
  const w = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15]
  out[0] = (matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]) / w
  out[1] = (matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]) / w
  out[2] = w
}
