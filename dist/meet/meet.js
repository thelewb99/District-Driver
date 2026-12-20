import { interest, sponsorTicket, sponsorChance, pickGift, rivalDriver, sponsorOutcome, complaintLevel, noiseWarning, noiseDanger, redlineFraction, policeFine, policePatrol } from "./battle.js";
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
  onReady,
  fine,
  policeBuild,
  finish,
  leave,
}) {
  const rivals = [rivalDriver(builds[1], 0), rivalDriver(builds[2], 1)];
  // A visit has one sponsor draw. Its value depends on the attention
  // earned before leaving. The demo can still preview a sponsor receipt.
  const patrol = policePatrol();
  const draw = sponsorDemo ? 0 : Math.random();
  let gift = null, reward = null, stolen = false;
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const spec = engineSpec(builds[0]),
    drive = motor(spec),
    options = settings(),
    flashes = [],
    sound = meetAudio(spec, {
      c2: true,
      rivals: rivals.map(r => r.spec),
      flash: (delay, size) => {
        if (options.particles)
          flashes.push({ at: performance.now() + delay * 1000, size });
      },
    });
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
  const lifetime = inventory.notoriety || 0;
  host.innerHTML = `<section class="panel basement">
 <div class="meetHead"><div><div class="kicker"><b class="revmark"><span>REV</span>LINE</b> &nbsp; / &nbsp; C2</div><h2>Car meet</h2></div><button id="tailcam" type="button" class="secondary" aria-label="Exhaust close-up" title="Exhaust close-up" aria-pressed="false" style="width:44px;height:44px;padding:8px;flex:none;margin-left:auto" disabled><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2Z"/><circle cx="12" cy="13" r="4"/></svg></button><button class="secondary" id="mute" aria-label="Mute engine" aria-pressed="${muted}">${muted ? "Sound off" : "Sound on"}</button></div>
 <div class="meetView"><canvas aria-label="Three cars in the underground car park"></canvas><span id="fans"></span><div id="arrival">Opening the shutters…</div></div>
 <div class="meetBody">
 <section class="handover" hidden>
   <div class="handoverHead"><span>C2 Performance</span></div>
   <div role="status" aria-live="polite" aria-atomic="true"><b id="sceneLine"></b><p id="sceneSub"></p></div>
 </section>
 <section class="c2Interest" aria-label="Attention at this meet">
   <div class="c2Numbers">
     <div><small>Notoriety</small><strong id="points">+0</strong></div>
     <div class="c2Sponsor"><small>Sponsor chance</small><strong id="sponsorChance">0%</strong></div>
   </div>
   <div id="interestMeter" role="meter" aria-label="Notoriety this visit" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
   <div class="c2Details"><span id="lifetime"></span><span id="scout"></span></div>
 </section>
 <div id="play">
 <div class="meetLine revReadout"><span><b>${spec.label}</b><small>Redline ${spec.limit.toLocaleString("en-GB")} rpm</small></span><strong id="rpm">${rpmFormat.format(spec.idle)} RPM</strong></div>
 <div class="noise" data-risk="quiet">
   <div class="noiseHeading">
     <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17v-5a7 7 0 0 1 14 0v5M3 17h18v4H3zM9 12a3 3 0 0 1 3-3M12 1v1M2 4l2 2M22 4l-2 2"/></svg>
     <span>Noise</span><strong id="noiseValue">0%</strong><b id="risk">Police risk · Low</b>
   </div>
   <div id="noiseMeter" role="meter" aria-label="Noise level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
 </div>
 <p id="call" role="status">Park up or rev. Patrols can arrive any time.</p>
 <button disabled class="primary" id="rev" aria-describedby="call" aria-label="Rev engine" aria-pressed="false">HOLD TO REV</button></div>
 <div class="meetActions"><button id="viewGift" hidden>View gift</button><button class="secondary" id="leave">Leave meet</button></div></div></section>`;
  const $ = (s) => host.querySelector(s),
    btn = $("#rev"),
    rpm = $("#rpm"),
    call = $("#call");
  const cam = $("#tailcam"), back = $("#leave"), view = $("#viewGift");
  const meter = $("#noiseMeter"), bar = meter.firstElementChild;
  const risk = $("#risk"), percentage = $("#noiseValue");
  let shownLevel = 0;
  function showNoise(force = false) {
    const level = noise >= 100 ? 100 : Math.min(99, Math.floor(noise));
    if (!force && shownLevel === level) return;
    shownLevel = level;
    meter.setAttribute("aria-valuenow", level);
    percentage.textContent = level + "%";
    bar.style.transform = "scaleX(" + level / 100 + ")";
    const severity = level >= noiseDanger ? "danger" : level >= noiseWarning ? "warning" : level ? "rising" : "quiet";
    if (meter.parentNode.dataset.risk !== severity)
      meter.parentNode.dataset.risk = severity;
    const label = "Police risk · " + (level >= noiseDanger ? "Extreme" : level >= noiseWarning ? "High" : level >= 24 ? "Raised" : "Low");
    if (risk.textContent !== label) risk.textContent = label;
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
  function announce(message) {
    if (call.textContent !== message) call.textContent = message;
  }
  const points = $("#points"), interestBar = $("#interestMeter");
  const chance = $("#sponsorChance"), scout = $("#scout");
  const formatChance = new Intl.NumberFormat("en-GB", {style:"percent", maximumFractionDigits:2});
  $("#lifetime").textContent = "Career · " + rpmFormat.format(lifetime);
  function updateHint() {
    const warning = noise >= noiseWarning;
    call.classList.toggle("policeWarning", warning);
    if (warning) {
      announce(input === null || drive.rev < redlineFraction
        ? "Let the noise drop before revving again"
        : noise >= noiseDanger ? "Lift now! Raid risk · £" + potentialFine + " fine"
        : "Lift off to lower the risk of a raid.");
    } else if (pts === ceiling) announce("Full attention · Leave to bank your notoriety.");
    else if (input !== null) announce("Lift off for exhaust pops. Watch the noise.");
    else if (pts) announce("More revs draw more sponsor interest.");
    else announce("Park up or rev. Patrols can arrive any time.");
  }
  function updateInterest() {
    pts = Math.floor(attention);
    fans = Math.min(16, openingFans + Math.floor(pts * .15));
    $("#fans").textContent = fans + (fans === 1 ? " fan" : " fans");
    points.textContent = "+" + pts;
    interestBar.setAttribute("aria-valuenow", pts);
    interestBar.firstElementChild.style.transform = "scaleX(" + pts / ceiling + ")";
    chance.textContent = formatChance.format(sponsorChance(pts, style, lifetime));
    scout.textContent = pts === ceiling ? "Maximum interest" : pts >= 60 ? "In the spotlight"
      : pts >= 20 ? "Heads turning" : pts ? "Getting noticed" : "Raid fine · £" + potentialFine;
    updateHint();
  }
  updateInterest();
  const panel = $(".basement"), story = $(".handover");
  function openMeet(now) {
    ready = true;
    stage.prepare();
    lastDrive = now;
    $("#arrival")?.remove();
    btn.disabled = cam.disabled = false;
  }

  // Save this visit exactly once, before showing any free part.
  function endMeet() {
    if (closed || ending) return;
    if (!ready || raid >= 0) return exit(false);
    cancel();
    if (raid >= 0) return; // A patrol may arrive on the last throttle tick.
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
    flashes.length = 0;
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
  }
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
    flashes.length=0;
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
    const previousNoise = noise;
    noise = complaintLevel(noise, cool, false);
    if (redlining) {
      noise = complaintLevel(noise, dt - cool, true);
    }
    showNoise();
    // Integrate through quiet moments and cooling, including after the
    // sponsor meter fills. The hidden tab and closed receipt never tick.
    if (patrol(dt, (previousNoise + noise) / 2)) return bust();
    if (pressed && attention < ceiling) {
      // The crowd reacts to throttle and load. No timing window or rev count.
      attention = Math.min(ceiling, attention + interest(dt, motion) * (1 + style / 235));
      if (Math.floor(attention) !== pts) updateInterest();
    }
    if (redlining || noise > 0 || call.classList.contains("policeWarning")) updateHint();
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
    updateHint();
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
    showNoise(true);
    updateHint();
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
    if (
      (e.code !== "Space" && !(e.key === "Enter" && e.target === btn)) ||
      (e.target.closest?.("button") && e.target !== btn)
    )
      return;
    e.preventDefault();
    if (!e.repeat) hold(e.code);
  }
  function up(e) {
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
  function cancel() {
    release(input, true);
  }
  function pause() {
    if (closed || paused) return;
    paused = true;
    cancelAnimationFrame(raf);
    cancel();
    flashes.length = 0;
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
      // Each visual pulse follows its scheduled Web Audio transient. Use
      // an envelope instead of timers so exiting C2 cannot leave a pending flash.
      let flash = 0;
      for (let i = flashes.length - 1; i >= 0; i--) {
        const event = flashes[i],
          age = now - event.at;
        if (age < 0) continue;
        // Show even a short pop on the first available rendered frame.
        if (event.seen && age > 120) flashes.splice(i, 1);
        else {
          const energy = event.seen ? Math.max(0, 1 - age / 120) : 1;
          flash = Math.max(flash, event.size * energy);
          event.seen = true;
        }
      }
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
