// The same meshes and camera stay usable when the device refuses a WebGL context.
// A depth buffer and vertex lighting keep this path independent of GPU drivers.
import { Matrix4, Vector3 } from "./three.js";
const textures = new WeakMap();
function pixelsFor(map) {
  const image = map?.image;
  if (!image?.width || !image?.height) return null;
  if (!textures.has(map)) {
    const w = image.width,
      h = image.height;
    // Embedded glTF textures may arrive as an ImageBitmap or HTMLImageElement.
    const surface = image.getContext ? image : document.createElement("canvas");
    if (surface !== image) {
      surface.width = w;
      surface.height = h;
      surface.getContext("2d").drawImage(image, 0, 0);
    }
    textures.set(map, {
      fullColour:
        surface !== image || !!map.userData.decal || !!map.userData.resized,
      w,
      h,
      data: surface.getContext("2d").getImageData(0, 0, w, h).data,
    });
  }
  return textures.get(map);
}
export function softwareRenderer(canvas) {
  const ctx = canvas.getContext("2d");
  let depth, frame;
  const point = new Vector3(),
    normal = new Vector3(),
    eye = new Vector3();
  const view = new Matrix4(),
    mvp = new Matrix4(),
    inverse = new Matrix4();
  let vertices = new Float32Array(0);
  return {
    software: true,
    domElement: canvas,
    setSize(w, h) {
      if (frame?.width === w && frame.height === h) return;
      canvas.width = w;
      canvas.height = h;
      depth = new Float32Array(w * h);
      frame = ctx.createImageData(w, h);
    },
    render(scene, camera) {
      const { width: w, height: h, data: out } = frame;
      out.fill(0);
      depth.fill(2);
      camera.updateMatrixWorld();
      scene.updateMatrixWorld();
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      eye.set(0, 0, 1).applyQuaternion(camera.quaternion);
      const night = scene.environmentIntensity < 0.8;
      const transparent = [];
      let shadow = null;
      function mesh(obj) {
        const g = obj.geometry,
          m = obj.material;
        const { position: p, normal: n, uv } = g.attributes;
        if (!p || !n || !m.visible) return;
        const map = uv && pixelsFor(m.map);
        const opacity = m.opacity ?? 1;
        const gloss = 1 - (m.roughness ?? 0.56);
        const col = m.color;
        const emit = m.emissiveIntensity || 0;
        const chameleon = m.customProgramCacheKey?.() === "Chameleon";
        const stride = 8;
        if (vertices.length < p.count * stride)
          vertices = new Float32Array(p.count * stride);
        const v = vertices;
        mvp.multiplyMatrices(view, obj.matrixWorld);
        inverse.copy(obj.matrixWorld).invert().transpose();
        for (let i = 0, k = 0; i < p.count; i++, k += stride) {
          point.fromBufferAttribute(p, i).applyMatrix4(mvp);
          v[k] = w * (1 + point.x) * 0.5;
          v[k + 1] = h * (1 - point.y) * 0.5;
          v[k + 2] = point.z;
          normal.fromBufferAttribute(n, i).transformDirection(inverse);
          let facing = normal.dot(eye);
          if (facing < 0) {
            normal.multiplyScalar(-1);
            facing = -facing;
          }
          const { x, y, z } = normal;
          const sun = Math.max(0, 0.41 * x + 0.81 * y + 0.37 * z);
          const fill = Math.max(0, -0.65 * x + 0.54 * y - 0.58 * z);
          const reflection = 2 * y * facing - eye.y;
          const strip =
            Math.exp(-((reflection - 0.51) ** 2) * 95) * 0.36 +
            Math.exp(-((reflection - 0.07) ** 2) * 380) * 0.14;
          const rim = (1 - facing) ** 4;
          const shine =
            gloss *
            gloss *
            (strip + 0.23 * rim + 0.12 * Math.max(0, reflection));
          const light =
            (0.26 + 0.77 * sun + 0.34 * fill + 0.11 * y) * (night ? 0.55 : 1);
          const shift = chameleon ? rim : 0;
          v[k + 3] =
            255 *
            Math.sqrt(
              Math.max(
                0,
                col.r * light +
                  shine +
                  (m.emissive?.r || 0) * emit +
                  0.32 * shift,
              ),
            );
          v[k + 4] =
            255 *
            Math.sqrt(
              Math.max(
                0,
                col.g * light +
                  shine +
                  (m.emissive?.g || 0) * emit +
                  0.19 * shift,
              ),
            );
          v[k + 5] =
            255 *
            Math.sqrt(
              Math.max(
                0,
                col.b * light +
                  shine * 1.12 +
                  (m.emissive?.b || 0) * emit +
                  0.61 * shift,
              ),
            );
          if (map) {
            v[k + 6] = uv.getX(i);
            v[k + 7] = uv.getY(i);
          }
        }
        const idx = g.index?.array;
        const limit = idx ? idx.length : p.count;
        for (let i = 0; i < limit; i += 3) {
          const a = (idx ? idx[i] : i) * stride,
            b = (idx ? idx[i + 1] : i + 1) * stride,
            c = (idx ? idx[i + 2] : i + 2) * stride;
          const x = v[a],
            y = v[a + 1],
            dx = v[b] - x,
            dy = v[b + 1] - y,
            ex = v[c] - x,
            ey = v[c + 1] - y;
          const det = dx * ey - ex * dy;
          if (
            Math.abs(det) < 0.00001 ||
            v[a + 2] > 1 ||
            v[b + 2] > 1 ||
            v[c + 2] > 1
          )
            continue;
          const left = Math.max(0, Math.ceil(Math.min(x, v[b], v[c]))),
            right = Math.min(w - 1, Math.floor(Math.max(x, v[b], v[c]))),
            top = Math.max(0, Math.ceil(Math.min(y, v[b + 1], v[c + 1]))),
            bottom = Math.min(
              h - 1,
              Math.floor(Math.max(y, v[b + 1], v[c + 1])),
            );
          for (let row = top; row <= bottom; row++) {
            for (let j = left; j <= right; j++) {
              const u = ((j - x) * ey - (row - y) * ex) / det;
              if (u < 0 || u > 1) continue;
              const t = ((row - y) * dx - (j - x) * dy) / det,
                q = 1 - u - t;
              if (t < 0 || q < 0) continue;
              const at = row * w + j;
              const z = q * v[a + 2] + u * v[b + 2] + t * v[c + 2];
              if (z >= depth[at] || z < -1) continue;
              const k = at * 4;
              let brightness = 1,
                pixel = -1;
              if (map) {
                const basic = m.isMeshBasicMaterial;
                // Perspective-correct the large garage wall and floor textures.
                const k0 = 1 + (2 * camera.near) / (camera.far - camera.near);
                const A = basic ? (q * (k0 - v[a + 2])) / (k0 - z) : q,
                  B = basic ? (u * (k0 - v[b + 2])) / (k0 - z) : u,
                  C = 1 - A - B;
                const s = A * v[a + 6] + B * v[b + 6] + C * v[c + 6],
                  f =
                    (A * v[a + 7] + B * v[b + 7] + C * v[c + 7]) *
                    (basic && m.map.flipY ? -1 : 1);
                if (
                  m.map.userData.decal &&
                  (s < 0 || s >= 1 || f < 0 || f >= 1)
                )
                  continue;
                const r =
                  4 *
                  (Math.floor((s - Math.floor(s)) * map.w) +
                    map.w * Math.floor((f - Math.floor(f)) * map.h));
                if (map.fullColour && map.data[r + 3] / 255 < m.alphaTest)
                  continue;
                if (basic && m.transparent) {
                  const a = (opacity * map.data[r + 3]) / 255;
                  if (a < 0.005) continue;
                  if (m.depthWrite) depth[at] = z;
                  for (let l = 0; l < 3; l++) {
                    out[k + l] = map.data[r + l] * a + (1 - a) * out[k + l];
                  }
                  out[k + 3] = a * 255 + (1 - a) * out[k + 3];
                  continue;
                }
                if (basic) {
                  depth[at] = z;
                  out[k] = map.data[r];
                  out[k + 1] = map.data[r + 1];
                  out[k + 2] = map.data[r + 2];
                  out[k + 3] = 255;
                  continue;
                }
                if (map.fullColour) pixel = r;
                else brightness = 0.06 + map.data[r] / 255;
              }
              depth[at] = z;
              const alpha = out[k + 3] ? opacity : 1;
              for (let l = 0; l < 3; l++) {
                const mix =
                  q * v[a + 3 + l] + u * v[b + 3 + l] + t * v[c + 3 + l];
                out[k + l] =
                  alpha *
                    mix *
                    (pixel < 0 ? brightness : map.data[pixel + l] / 255) +
                  (1 - alpha) * out[k + l];
              }
              out[k + 3] = 255;
            }
          }
        }
      }
      scene.traverseVisible((o) => {
        if (!o.isMesh || !o.layers.test(camera.layers)) return;
        if (o.userData.shadow) shadow ||= o;
        else if (o.material.transparent) transparent.push(o);
        else mesh(o);
      });
      transparent.forEach(mesh);
      ctx.putImageData(frame, 0, 0);
      if (shadow) {
        // Project the main shadow under its own model, including a detached tyre.
        point.setFromMatrixPosition(shadow.matrixWorld).applyMatrix4(view);
        ctx.save();
        ctx.globalCompositeOperation = "destination-over";
        ctx.translate(w * (1 + point.x) * 0.5, h * (1 - point.y) * 0.5);
        ctx.scale(w * 0.49, h * (0.075 + 0.32 * Math.abs(eye.y)));
        const wash = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        wash.addColorStop(0, "#000d");
        wash.addColorStop(0.65, "#0009");
        wash.addColorStop(1, "#0000");
        ctx.fillStyle = wash;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }
    },
  };
}
