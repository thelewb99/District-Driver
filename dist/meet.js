import { interest, sponsorTicket, pickGift, rivalDriver, sponsorOutcome, complaintLevel, complaintLimit, redlineFraction, policeFine } from "./battle.js";
import { settings } from "./settings.js";
import { resaleValue } from "./career.js";
import { engineSpec, motor, meetAudio } from "./engine.js";
export function styleScore(car, stock) {
  const parts = Object.keys(stock.parts).filter(
    (k) => car.parts[k] !== stock.parts[k],
  ).length;
  const paint = Object.keys(stock.paint).filter(
    (k) =>
      car.paint[k] !== stock.paint[k] ||
      (car.finish?.[k] && car.finish[k] !== "Gloss"),
  ).length;
  return Math.round(125 * (1 - Math.exp(-(parts + paint * 0.65) / 10)));
}
export function startMeet({
  host,
  builds,
  style,
  inventory,
  catalogue,
  sponsorDemo = false,
  flameKit = false,
  burnFlame,
  flameEmpty = () => false,
  onReady,
  fine,
  policeBuild,
  finish,
  leave,
}) {
  const rivals = [rivalDriver(builds[1], 0), rivalDriver(builds[2], 1)];
  // A visit has one sponsor draw. Its value depends on the attention
  // earned before leaving. The demo can still preview a sponsor receipt.
  const draw = sponsorDemo ? 0 : Math.random();
  let gift = null, reward = null, stolen = false;
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const spec = engineSpec(builds[0]),
    drive = motor(spec),
    options = settings(),
    sound = meetAudio(spec, {
      c2: true,
      rivals: rivals.map(r => r.spec),
    });
  // Pops on a lift are still audible. Only a paid burst lights the pipes.
  const hasKit = flameKit && typeof burnFlame === "function" && !spec.electric;
  const burstLength = .65;
  let flameInput = null, burstLeft = 0, flameTimer;
  if (options.sound && !document.hidden) sound.resume();
  let pts = 0,
    fans = 0,
    attention = 0,
    input = null,
    ready = false,
    closed = false,
    muted = !options.sound,
    paused = document.hidden,
    blipTimer,
    rear = false,
    lastRPM,
    elapsed = 0,
    skipEntry = !!reduced,
    stage,
    raf,
    last,
    lastDrive,
    raid = -1,
    noise = 0,
    ending = false,
    penalty;
  const rpmFormat = new Intl.NumberFormat("en-GB");
  const potentialFine = Math.min(policeFine, Math.max(0,inventory.cash));
  const ceiling = 100;
  const openingFans = Math.min(10, 1 + Math.floor(style / 11));
  host.innerHTML = `<section class="panel basement">
 <div class="meetHead"><div><div class="kicker"><b class="revmark"><span>REV</span>LINE</b> &nbsp; / &nbsp; C2</div><h2>Car meet</h2></div><button id="tailcam" type="button" class="secondary" aria-label="Exhaust close-up" title="Exhaust close-up" aria-pressed="false" style="width:44px;height:44px;padding:8px;flex:none;margin-left:auto" disabled><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2Z"/><circle cx="12" cy="13" r="4"/></svg></button><button class="secondary" id="mute" aria-label="Mute engine" aria-pressed="${muted}">${muted ? "Sound off" : "Sound on"}</button></div>
 <div class="meetView"><canvas aria-label="Three cars in the underground car park"></canvas><div id="arrival">Opening the shutters…</div></div>
 <div class="meetBody">
 <section class="handover" hidden>
   <div class="handoverHead"><span>C2 Performance</span></div>
   <div role="status" aria-live="polite" aria-atomic="true"><b id="sceneLine"></b><p id="sceneSub"></p></div>
 </section>
 <div id="play">
   <div class="meetLine revReadout"><span><b>${spec.label}</b><small>Redline ${rpmFormat.format(spec.limit)} rpm</small></span><strong id="rpm">${rpmFormat.format(spec.idle)} RPM</strong></div>
   <div class="c2Tach" aria-hidden="true"><i></i></div>
   <div class="c2Pedals">
     <button disabled class="primary" id="rev" aria-label="Rev engine" aria-pressed="false" aria-keyshortcuts="Space">HOLD TO REV</button>
     ${hasKit ? `<button disabled id="flame" aria-label="Hold for flames" aria-pressed="false" aria-keyshortcuts="F">
       <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path fill-rule="evenodd" d="M13 1c1 5-5 8-5 12-1-1-2-3-1-5-7 7-3 15 5 15s12-9 5-16c0 3-1 4-2 5 2-5 0-9-2-11ZM12 20c-3 0-4-3-2-5l1 1 2-4c0 3 4 5 1 7-1 1-1 1-2 1Z"/></svg>
       <span>FLAMES</span></button>` : ""}
   </div>
 </div>
 <div class="meetActions"><button id="viewGift" hidden>View gift</button><button class="secondary" id="leave">Leave meet</button></div></div></section>`;
  const $ = (s) => host.querySelector(s),
    btn = $("#rev"),
    rpm = $("#rpm"),
    tach = $(".c2Tach i"),
    flame = $("#flame");
  const cam = $("#tailcam"), back = $("#leave"), view = $("#viewGift");
  function stopFlames(key) {
    if (!flame || key !== flameInput) return;
    clearTimeout(flameTimer);
    flameInput = null;
    flame.setAttribute("aria-pressed","false");
  }
  function dryTank() {
    stopFlames(flameInput);
    flame.disabled = true;
    flame.querySelector("span").textContent = "REFUEL";
    flame.setAttribute("aria-label","Refuel in the garage to use flames");
  }
  function ignite(overrun = 0) {
    if (!burnFlame()) {
      dryTank();
      return false;
    }
    burstLeft = burstLength - overrun;
    if (!muted) sound.flame();
    if (flameEmpty()) dryTank();
    return true;
  }
  function light(key) {
    if (!flame || flame.disabled || !ready || ending || closed || raid>=0 ||
        flameInput !== null || document.hidden) return;
    if (paused) resume();
    tick(performance.now());
    if (raid>=0) return;
    skipEntry = true;
    if (!muted) sound.resume();
    flameInput = key;
    flame.setAttribute("aria-pressed","true");
    if (burstLeft <= 0) ignite();
  }
  const screen = $("canvas");
  function describeView() {
    const label = raid >= 0 ? "Meet shut down by police" :
      rear ? "Rear view of the exhaust" :
      skipEntry || elapsed >= 3.6 ? "Three cars in the underground car park" :
      elapsed < 2 ? "Front view of your car driving into C2" :
      "Your car pulling into the centre bay";
    if (screen.getAttribute("aria-label") !== label) screen.setAttribute("aria-label", label);
  }
  cam.onclick = () => {
    skipEntry = true;
    rear = !rear;
    cam.setAttribute("aria-pressed", String(rear));
    cam.style.color = rear ? "var(--lime)" : "";
    describeView();
    cam.blur();
  };
  function updateInterest() {
    pts = Math.floor(attention);
    fans = Math.min(16, openingFans + Math.floor(pts * .15));
  }
  updateInterest();
  const panel = $(".basement"), story = $(".handover");
  function openMeet(now) {
    ready = true;
    stage.prepare();
    lastDrive = now;
    $("#arrival")?.remove();
    btn.disabled = cam.disabled = false;
    if (flame) {
      if (flameEmpty()) dryTank();
      else flame.disabled = false;
    }
  }

  // Save this visit exactly once, before showing any free part.
  function endMeet() {
    if (closed || ending) return;
    if (!ready || raid >= 0) return exit(false);
    cancel();
    if (raid >= 0) return; // The last throttle tick can cross the noise limit.
    skipEntry = true;
    ending = true;
    if (pts || sponsorDemo) {
      gift = pickGift(catalogue, inventory, sponsorDemo ? 0 : sponsorTicket(draw, pts, style, inventory.notoriety));
      ({stolen, reward} = sponsorOutcome(gift, sponsorDemo));
    }
    finish(pts, reward);
    if (!gift) return exit(false);
    rear = false;
    btn.disabled = cam.disabled = true;
    cam.setAttribute("aria-pressed", "false");
    cam.style.color = "";
    panel.classList.add("showingGift");
    story.hidden = false;
    back.hidden = true;
    burstLeft = 0;
    for (const [i, rival] of rivals.entries()) {
      rival.drive.reset();
      if (!muted) sound.rival(i, rival.drive, false, 0);
    }
    last = performance.now();
    if (!muted) sound.reward(stolen);
    story.dataset.shot = stolen ? "stolen" : "received";
    panel.querySelector("h2").textContent = "Meet complete";
    $(".handoverHead span").textContent = "C2 Performance · +" + pts + " notoriety";
    $("#sceneLine").textContent = stolen ? "Sponsor gift stolen" : gift.name;
    $("#sceneSub").textContent = stolen
      ? "Someone took the " + gift.name + ". You keep your notoriety."
      : "Sponsor gift · Worth £" + rpmFormat.format(gift.cost) +
        " · Fit free or get £" + rpmFormat.format(resaleValue(gift.cost)) + " in Garage → Sell.";
    back.hidden = false;
    back.textContent = "Back to garage";
    view.hidden = stolen;
    if (!stolen) view.setAttribute("aria-label", "Preview " + gift.name + " for free");
    (stolen ? back : view).focus({preventScroll:true});
  }
  function showRPM() {
    if (lastRPM === drive.rpm) return;
    lastRPM = drive.rpm;
    rpm.textContent = rpmFormat.format(lastRPM) + " RPM";
    rpm.classList.toggle("redline", drive.rev >= redlineFraction);
    tach.style.transform = "scaleX(" + lastRPM / spec.limit + ")";
  }
  showRPM();
  function bust() {
    if (raid>=0 || closed) return;
    raid=0;
    penalty=potentialFine;
    fine(penalty);
    clearTimeout(blipTimer);
    input=null;
    cam.disabled = btn.disabled = true;
    btn.setAttribute("aria-pressed", "false");
    btn.textContent = "HOLD TO REV";
    cam.setAttribute("aria-pressed", "false");
    cam.style.color = "";
    $("canvas").setAttribute("aria-label", "Meet shut down by police");
    rear = false;
    drive.reset();
    showRPM();
    stopFlames(flameInput);
    burstLeft = 0;
    panel.classList.add("showingGift","busted");
    panel.querySelector("h2").textContent="Meet shut down";
    story.hidden=false;
    story.querySelector(".handoverHead span").textContent="Police · C2 closed";
    $("#sceneLine").textContent="£"+penalty+" fine";
    $("#sceneSub").textContent="No notoriety or sponsor part this visit. Balance £"+rpmFormat.format(inventory.cash)+".";
    $("#viewGift").hidden=true;
    $("#leave").textContent="Back to garage";
    sound.shutdown(muted);
    if (muted) $("#mute").disabled=true;
    $("#leave").focus({preventScroll:true});
  }
  function tick(now) {
    if (!ready || ending || closed || paused || document.hidden || raid>=0) return;
    const dt = Math.min(0.25, Math.max(0, (now - lastDrive) / 1000));
    lastDrive = Math.max(now, lastDrive);
    const pressed = input !== null;
    for (const [side, rival] of rivals.entries()) {
      rival.advance(dt, rev => {
        if (!muted) sound.rivalLift(side, rev);
      });
      if (!muted) sound.rival(side, rival.drive, rival.pressed, drive.rev);
    }
    const before = drive.rev;
    const motion = drive.advance(dt, pressed);
    const redlining = pressed && drive.rev >= redlineFraction;
    // Split a crossing frame between cooling and redline exposure.
    const cool = !redlining ? dt : before >= redlineFraction ? 0
      : dt * (redlineFraction - before) / (drive.rev - before);
    // A lit flame kit also makes noise. Count overlapping noise only once.
    const hot = Math.min(dt, burstLeft);
    burstLeft -= hot;
    noise = complaintLevel(noise, hot, true);
    if (noise >= complaintLimit) return bust();
    // Preserve the fraction of a frame after a burst ends. Otherwise a
    // 30 Hz device would use less fuel than a 60 Hz device for the same hold.
    const relit = flameInput !== null && burstLeft <= 1e-9 && ignite(dt - hot);
    const quiet = relit ? 0 : Math.max(0, cool - hot);
    noise = complaintLevel(noise, quiet, false);
    noise = complaintLevel(noise, dt - hot - quiet, true);
    if (noise >= complaintLimit) return bust();
    if (pressed && attention < ceiling) {
      // The crowd reacts to throttle and load. No timing window or rev count.
      attention = Math.min(ceiling, attention + interest(dt, motion) * (1 + style / 235));
      if (Math.floor(attention) !== pts) updateInterest();
    }
    showRPM();
    sound.update(drive.rpm, drive.rev, pressed, drive.cut, muted);
  }
  function hold(key) {
    if (!ready || ending || closed || raid>=0 || input !== null || document.hidden) return;
    if (paused) resume();
    tick(performance.now());
    if (raid >= 0) return;
    if (!muted) sound.resume();
    skipEntry = true;
    input = key;
    sound.update(drive.rpm, drive.rev, true, drive.cut, muted);
    btn.setAttribute("aria-pressed", "true");
    btn.textContent = "REVVING";
  }
  function release(key, interrupted = false) {
    if (input === null || key !== input) return;
    tick(performance.now());
    if (raid>=0) return;
    clearTimeout(blipTimer);
    input = null;
    btn.setAttribute("aria-pressed", "false");
    btn.textContent = "HOLD TO REV";
    if (!interrupted && !paused && !document.hidden) {
      sound.lift(drive.rev);
    }
    sound.update(
      drive.rpm,
      drive.rev,
      false,
      false,
      paused || muted || document.hidden,
    );
  }
  function down(e) {
    if (ending || raid >= 0) return;
    if (flame && (e.code === "KeyF" || (e.target === flame && (e.key === "Enter" || e.code === "Space")))) {
      e.preventDefault();
      if (!e.repeat) light(e.code);
      return;
    }
    if (
      (e.code !== "Space" && !(e.key === "Enter" && e.target === btn)) ||
      (e.target.closest?.("button") && e.target !== btn)
    )
      return;
    e.preventDefault();
    if (!e.repeat) hold(e.code);
  }
  function up(e) {
    stopFlames(e.code);
    release(e.code);
  }
  btn.onpointerdown = (e) => {
    if (e.button !== 0 || input !== null) return;
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    hold(e.pointerId);
  };
  btn.onpointerup = (e) => release(e.pointerId);
  btn.onpointercancel = btn.onlostpointercapture = (e) =>
    release(e.pointerId, true);
  btn.oncontextmenu = (e) => e.preventDefault();
  btn.onclick = (e) => {
    if (e.detail !== 0 || !ready || closed || input !== null) return;
    hold("blip");
    blipTimer = setTimeout(() => release("blip"), 370);
  };
  if (flame) {
    flame.onpointerdown = e => {
      if (e.button !== 0 || flameInput !== null || flame.disabled) return;
      e.preventDefault();
      flame.setPointerCapture(e.pointerId);
      light(e.pointerId);
    };
    flame.onpointerup = flame.onpointercancel = flame.onlostpointercapture = e => stopFlames(e.pointerId);
    flame.oncontextmenu = e => e.preventDefault();
    flame.onclick = e => {
      if (e.detail !== 0 || flameInput !== null) return;
      light("tap");
      flameTimer = setTimeout(() => stopFlames("tap"), 250);
    };
  }
  function cancel() {
    stopFlames(flameInput);
    release(input, true);
  }
  function pause() {
    if (closed || paused) return;
    paused = true;
    cancelAnimationFrame(raf);
    cancel();
    burstLeft = 0;
    drive.reset();
    showRPM();
    sound.pause();
  }
  function resume() {
    if (closed || !paused || document.hidden) return;
    paused = false;
    lastDrive = last = performance.now();
    if (stage) raf = requestAnimationFrame(frame);
    if (!muted) sound.resume();
  }
  function visibility() {
    if (document.hidden) pause();
    else resume();
  }
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", pause);
  window.addEventListener("pagehide", pause);
  window.addEventListener("focus", resume);
  window.addEventListener("pageshow", resume);
  document.addEventListener("visibilitychange", visibility);
  $("#mute").onclick = () => {
    if (raid>=0 && muted && $("#mute").disabled) return;
    muted = !muted;
    if (muted) sound.pause();
    else {
      if (paused) resume();
      else sound.resume();
    }
    sound.update(
      drive.rpm,
      drive.rev,
      input !== null,
      drive.cut,
      muted || paused,
    );
    $("#mute").setAttribute("aria-pressed", String(muted));
    $("#mute").textContent = muted ? "Sound off" : "Sound on";
    $("#mute").blur();
  };
  function exit(viewGift) {
    if (closed) return;
    cancel();
    closed = true;
    cancelAnimationFrame(raf);
    sound.close();
    stage?.dispose();
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", pause);
    window.removeEventListener("pagehide", pause);
    window.removeEventListener("focus", resume);
    window.removeEventListener("pageshow", resume);
    document.removeEventListener("visibilitychange", visibility);
    leave(ending ? reward : null, viewGift && ending, ending && stolen ? gift : null, penalty, ending ? pts : 0);
  }
  back.onclick = () => ending ? exit(false) : endMeet();
  view.onclick = () => { if (ending && reward) exit(true); };
  function frame(now) {
    if (closed || paused) return;
    // Keep the parked cars and lights alive at a lower cost behind results.
    if ((ending || raid >= 0) && now - last < 100) {
      raf = requestAnimationFrame(frame);
      return;
    }
    const dt = Math.max(0, Math.min(0.25, (now - last) / 1000));
    last = now;
    if (!paused && !document.hidden) {
      elapsed += dt;
      if (raid>=0) {
        raid+=dt;
      } else if (ending) {
        drive.advance(dt, false);
        sound.update(drive.rpm, drive.rev, false, false, muted);
      } else if (ready) tick(now);
      if (!muted && raid < 0) sound.audience(fans, attention/ceiling, drive.rev, !ready || ending);
      const rev = drive.rev;
      // This plume is part of the paid kit even with particles or audio
      // turned off. Fade smoothly at the tail of each metered burst.
      const flash = Math.min(1, burstLeft * 4) *
        (reduced ? .9 : .94 + .06 * Math.sin(elapsed * 31));
      describeView();
      stage.draw(
        elapsed,
        fans,
        Math.max(rev, Math.min(0.28, style / 350)),
        flash,
        rear,
        rivals[0].drive.rev, rivals[1].drive.rev, drive.rev, raid, skipEntry,
      );
    }
    raf = requestAnimationFrame(frame);
  }
  // Resume audio synchronously on the user gesture, then load the scene.
  Promise.all([import("./studio.js"), import("./carpark.js"), import("./crowd.js")])
    .then(([{meetStage},{carpark},{addCrowd}]) => {
      if (closed) return null;
      return meetStage($("canvas"),builds,carpark,addCrowd,policeBuild,reduced);
    })
    .then((result) => {
      if (closed) {
        result?.dispose();
        return;
      }
      stage = result;
      describeView();
      stage.draw(elapsed, fans, 0);
      // Consume only after the scene loads. Reload cannot reroll the invite.
      onReady();
      last = performance.now();
      openMeet(last);
      if (!paused) raf = requestAnimationFrame(frame);
    })
    .catch((err) => {
      if (closed) return;
      sound.close();
      console.error(err);
      $("#arrival").textContent =
        "Couldn’t load the car park. Leave and retry.";
    });
}
