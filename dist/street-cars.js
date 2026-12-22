// Each slot owns its fitted garage mesh and a small set of views of that
// exact build. A new race never inherits paint or parts from a previous one.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const separation = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
const startingAngle = -Math.PI / 2 - .235;

function renderView(slot, angle, tilt, size, rotation = 0, steer = 0) {
  const { model, views } = slot;
  // Reuse the least recently used buffer. The studio render target itself
  // must be copied immediately since it also serves the five other cars.
  const image = views.length === slot.limit ? views.pop().image : document.createElement("canvas");
  if (image.width !== size || image.height !== size) image.width = image.height = size;
  const context = image.getContext("2d");
  context.clearRect(0, 0, size, size);
  context.drawImage(model.render(angle, tilt, size, rotation, steer), 0, 0);
  const view = { angle, tilt, rotation, steer, image };
  views.unshift(view);
  slot.current = view;
}

export function streetCars(configs) {
  const slots = [];
  let closed = false, timer;
  function dispose() {
    closed = true;
    clearTimeout(timer);
    for (const slot of slots) {
      if (!slot) continue;
      slot.model.dispose();
      for (const { image } of slot.views) image.width = image.height = 0;
    }
    slots.length = 0;
  }
  async function prepare() {
    const { streetModel } = await import("./studio.js");
    if (closed) return;
    // Fetch in parallel. Draw one starting view per frame so the player can
    // still pause or leave while a large car is being prepared.
    await Promise.all(configs.map(async (config, id) => {
      const model = await streetModel(config);
      if (closed) return model.dispose();
      slots[id] = { model, views: [], limit: id === 0 ? 15 : 9 };
    }));
    for (const slot of slots) {
      await nextFrame();
      if (closed) return;
      renderView(slot, startingAngle, .645, 192);
    }
  }
  const ready = Promise.race([
    prepare(),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("Car download timed out")), 45000);
    }),
  ]).finally(() => clearTimeout(timer));

  // Refresh the view that has deviated furthest. Limit work to a single
  // 3D render per displayed frame, including on software-rendered devices.
  function update(entries, tilt, close, distance) {
    let target, worst = 1;
    for (const { v, yaw, steer: slipSteer=0 } of entries) {
      const id = v.r.id, slot = slots[id];
      const detail = id === 0 && close > .6;
      const size = detail ? 448 : close > .65 ? 320 : 192;
      // Rotate the actual fitted wheels. At close range cache eleven phases
      // to show spoke motion on a straight without drawing a full mesh at
      // every tick. The other cameras see only a few pixels of each tyre.
      const step = Math.PI * 2 / 11;
      const rotation = detail ? Math.round(distance / slot.model.radius / step) * step : 0;
      // Cache a handful of actual countersteered front-wheel poses.
      const steer = Math.round(slipSteer/.10)*.10;
      let best = Infinity, index = 0;
      for (let j = 0; j < slot.views.length; j++) {
        const view = slot.views[j];
        const error = Math.abs(separation(yaw, view.angle)) / (detail ? .042 : .089)
          + Math.abs(tilt - view.tilt) * (detail ? 24 : 13)
          + Math.abs(steer - view.steer) * (detail ? 11 : 6)
          + (view.image.width < size ? 3 : 0)
          + (detail && Math.abs(separation(rotation, view.rotation)) > .01 ? .74 : 0);
        if (error < best) { best = error; index = j; }
      }
      if (index) slot.views.unshift(slot.views.splice(index, 1)[0]);
      slot.current = slot.views[0];
      const priority = best * (id === 0 ? 1.5 : 1);
      if (priority > worst) {
        worst = priority;
        target = { slot, yaw, size, rotation, steer };
      }
    }
    if (target) renderView(target.slot, target.yaw, tilt, target.size, target.rotation, target.steer);
  }
  function draw(ctx, id, opts) {
    drawModel(ctx, slots[id], opts);
  }
  return { ready, update, draw, dispose };
}

let beams;
function headlights() {
  if (beams) return beams;
  beams = document.createElement("canvas");
  const n = beams.width = beams.height = 96;
  const ctx = beams.getContext("2d"), pixels = ctx.createImageData(n,n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const t = i/n, w = .18 + 1.26*t, y = (j/n-.5)*5;
    const l = (y - .63 - .14*t) / w, r = (y + .63 + .14*t) / w;
    const light = Math.exp(-l*l) + Math.exp(-r*r);
    const idx = (j*n+i)*4;
    pixels.data[idx] = 176;
    pixels.data[idx+1] = 225;
    pixels.data[idx+2] = 255;
    pixels.data[idx+3] = 170 * light * (1-t)**2 * Math.min(1, t*14);
  }
  ctx.putImageData(pixels,0,0);
  return beams;
}

function drawModel(ctx, {model, current}, {x, y, angle, scale, tilt, speed, brake}) {
  const {length, width, height, span} = model;
  const c = Math.cos(angle), s = Math.sin(angle);
  const lamp = length * .49;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.save();
  ctx.scale(1, tilt);
  ctx.rotate(angle);
  // Contact shadow and pools of light stay on the road, outside the mesh.
  const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shadow.addColorStop(0, "#070919dc");
  shadow.addColorStop(.72, "#070918a8");
  shadow.addColorStop(1, "#080b1800");
  ctx.save();
  ctx.scale(length * .75, width * .88);
  ctx.fillStyle = shadow;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
  ctx.drawImage(headlights(), lamp - .35, -2.5, 4 + clamp(speed / 100, 0, 1) * 1.5, 5);
  ctx.restore();

  // Match sub-frame changes in heading and elevation about the mid-body
  // until the next camera view has been rendered. The tyres follow the road.
  const delta = separation(angle, current.angle);
  const u = Math.cos(delta), v = Math.sin(delta), k = current.tilt;
  const pivot = height * .46;
  ctx.save();
  ctx.imageSmoothingQuality = "high";
  ctx.translate(0, -Math.sqrt(1 - tilt * tilt) * pivot);
  ctx.transform(u, v * tilt, -v / k, u * tilt / k, 0, 0);
  ctx.drawImage(current.image, -span / 2, -span / 2 + Math.sqrt(1 - k*k) * pivot, span, span);
  ctx.restore();
  if (brake && s < -.22) {
    for (const side of [-1, 1]) {
      const lateral = side * width * .32;
      const rx = -lamp * c - lateral * s;
      const ry = (-lamp * s + lateral * c) * tilt - Math.sqrt(1 - tilt * tilt) * height * .47;
      const glow = ctx.createRadialGradient(rx, ry, 0, rx, ry, .59);
      glow.addColorStop(0, "#ff745aee");
      glow.addColorStop(.4, "#ff18337c");
      glow.addColorStop(1, "#ff141400");
      ctx.fillStyle = glow;
      ctx.fillRect(rx - .59, ry - .59, 1.18, 1.18);
    }
  }
  ctx.restore();
}
