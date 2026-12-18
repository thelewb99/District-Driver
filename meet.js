import { interest, leader, pickGift, rivalDriver, sponsorOutcome, complaintLevel, noiseWarning, noiseDanger, redlineFraction, policeFine } from "./battle.js";
import { settings } from "./settings.js";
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
  name,
  style,
  tier,
  inventory,
  catalogue,
  sponsorDemo = false,
  onReady,
  fine,
  policeBuild,
  finish,
  leave,
}) {
  const target = 125 + tier * 4 + Math.floor(Math.random() * 17);
  const rivals = [
    rivalDriver(builds[1], 0, target),
    rivalDriver(builds[2], 1, target - 8 - Math.floor(Math.random() * 15)),
  ];
  const gift = pickGift(catalogue, inventory, sponsorDemo ? 0 : Math.random());
  const {stolen, reward} = sponsorOutcome(gift, sponsorDemo);
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const showScene = gift && !reduced;
  const spec = engineSpec(builds[0]),
    drive = motor(spec),
    options = settings(),
    flashes = [],
    sound = meetAudio(spec, {
      rivals: rivals.map(r => r.spec),
      flash: (delay, size) => {
        if (options.particles)
          flashes.push({ at: performance.now() + delay * 1000, size });
      },
    });
  if (options.sound && !document.hidden) sound.resume();
  let pts = style,
    cash = 0,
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
    stage,
    raf,
    last,
    lastDrive,
    film,
    cut = -1,
    raid = -1,
    noise = 0,
    ending = false,
    penalty,
    line = -1,
    settled = false;
  const rpmFormat = new Intl.NumberFormat("en-GB");
  const potentialFine = Math.min(policeFine, Math.max(0,inventory.cash));
  const ceiling = 135 + Math.min(15, Math.floor(style / 4));
  const openingFans = Math.min(10, 1 + Math.floor(style / 11));
  const scores = () => [rivals[0].points, pts, rivals[1].points];
  const tags = [name, "You", "Local crew"];
  const maximum = Math.max(target, style + ceiling);
  const lanes = tags.map((_, i) => `<div class="hypeLane">
    <b class="hypeTag"></b>
    <strong${i === 1 ? ' id="points"' : ''}></strong>
    <div class="hypeRail" role="meter" aria-valuemin="0" aria-valuemax="${maximum}"><i></i></div>
    <small class="bayRPM"></small>
  </div>`).join("");
  host.innerHTML = `<section class="panel basement">
 <div class="meetHead"><div><div class="kicker"><b class="revmark"><span>REV</span>LINE</b> &nbsp; / &nbsp; C2</div><h2>Rev battle</h2></div><button id="tailcam" type="button" class="secondary" aria-label="Rear camera" aria-pressed="false" style="width:44px;height:44px;padding:8px;flex:none;margin-left:auto" disabled><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2Z"/><circle cx="12" cy="13" r="4"/></svg></button><button class="secondary" id="mute" aria-label="Mute engine" aria-pressed="${muted}">${muted ? "Sound off" : "Sound on"}</button></div>
 <div class="meetView"><canvas aria-label="Three cars in the underground car park"></canvas><div id="arrival">Opening the shutters…</div></div>
 <div class="meetBody">
 <section class="handover" hidden>
   <div class="handoverHead"><span>C2 Performance</span><button class="secondary" id="skipGift" type="button">Skip scene »</button></div>
   <div role="status" aria-live="polite" aria-atomic="true"><b id="sceneLine"></b><p id="sceneSub"></p></div>
   <div class="sceneProgress"><i></i></div>
 </section>
 <div class="hypeTitle"><b>Crowd hype</b><span id="hypeLead" role="status"></span></div>
 <div class="board" aria-label="Crowd hype by car">${lanes}</div>
 <div class="meetLine"><span>Build <b>+${style}</b></span><span id="fans"></span><span id="tips"></span></div>
 <div id="play">
 <div class="meetLine revReadout"><span><b>${spec.label}</b><small>Redline ${spec.limit.toLocaleString("en-GB")} rpm</small></span><strong id="rpm">${rpmFormat.format(spec.idle)} RPM</strong></div>
 <div class="noise" data-risk="quiet">
   <div class="noiseHeading">
     <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17v-5a7 7 0 0 1 14 0v5M3 17h18v4H3zM9 12a3 3 0 0 1 3-3M12 1v1M2 4l2 2M22 4l-2 2"/></svg>
     <span>Noise complaints</span><b id="risk">Quiet</b><strong id="noiseValue">0%</strong>
   </div>
   <div id="noiseMeter" role="meter" aria-label="Noise complaints" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
 </div>
 <p id="call" role="status">Blip the throttle. Lift before the meter fills.</p>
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
    const label = !level ? "Quiet" : input === null || drive.rev < redlineFraction
      ? "Cooling" : level >= noiseDanger ? "Danger" : level >= noiseWarning ? "Warning" : "Rising";
    if (risk.textContent !== label) risk.textContent = label;
  }
  cam.onclick = () => {
    rear = !rear;
    cam.setAttribute("aria-pressed", String(rear));
    cam.style.color = rear ? "var(--lime)" : "";
    $("canvas").setAttribute(
      "aria-label",
      rear
        ? "Rear view of the exhaust"
        : "Three cars in the underground car park",
    );
    cam.blur();
  };
  function announce(message) {
    if (call.textContent !== message) call.textContent = message;
  }
  const gauges = [...host.querySelectorAll(".hypeLane")].map((el, index) => {
    const bar = el.querySelector(".hypeRail");
    el.querySelector(".hypeTag").textContent = tags[index];
    bar.setAttribute("aria-label", tags[index] + " hype");
    return { el, bar, rpm: el.querySelector("small"), pts: el.querySelector("strong") };
  });
  const drives = [rivals[0].drive, drive, rivals[1].drive];
  let lastLeader, nextGauge = 0;
  function updateBoard() {
    const totals = scores(), first = leader(totals);
    for (const [i, g] of gauges.entries()) {
      if (totals[i] !== g.value) {
        g.value = totals[i];
        g.pts.textContent = g.value + " pts";
        g.bar.setAttribute("aria-valuenow", g.value);
        g.bar.firstElementChild.style.transform = "scaleX(" + g.value / maximum + ")";
      }
      if (first !== lastLeader) g.el.classList.toggle("leading", first === i);
      const reading = Math.round(drives[i].rpm / 10) * 10;
      if (reading !== g.reading) {
        g.reading = reading;
        g.rpm.textContent = rpmFormat.format(reading) + " rpm";
        g.el.classList.toggle("onGas", drives[i].rev > 0.24);
      }
    }
    const message = first < 0 ? "Tied for first" :
      tags[first] + (settled ? " won" : first === 1 ? " lead" : " leads");
    const label = $("#hypeLead");
    if (label.textContent !== message) label.textContent = message;
    lastLeader = first;
    const warning = noise >= noiseWarning;
    call.classList.toggle("policeWarning", warning);
    if (warning) {
      announce(input === null || drive.rev < redlineFraction
        ? "Let the noise drop before revving again"
        : noise >= noiseDanger ? "Lift now! Police at 100% · £" + potentialFine + " fine"
        : "Lift off · Police at 100%");
      return;
    }
    if (settled) announce(first === 1
      ? "You won · Leave to claim £30 and +5%"
      : "Leave to collect your £30 tips");
    else if (attention > 0) announce(first === 1
      ? "You’re ahead · Finish first for +5% next race"
      : "Rev for hype · Beat " + Math.max(...totals) + " pts");
  }
  function score() {
    pts = style + Math.floor(attention);
    fans = Math.min(16, openingFans + Math.floor(attention / 10));
    const tips = Math.floor((30 * attention) / ceiling);
    cash = tips;
    $("#fans").textContent = fans + (fans === 1 ? " fan" : " fans");
    $("#tips").textContent = "+£" + cash;
    if (attention >= ceiling) settled = true;
    updateBoard();
  }
  score();
  const panel = $(".basement"), story = $(".handover"), skip = $("#skipGift");
  function startBattle(now) {
    ready = true;
    lastDrive = now;
    $("#arrival")?.remove();
    btn.disabled = cam.disabled = false;
  }

  // Results are saved exactly once when the driver ends the battle.
  // The handover is a skippable outro, never another round of judging.
  function endMeet() {
    if (closed || ending) return;
    if (!ready || raid >= 0) return exit(false);
    cancel();
    if (raid >= 0) return; // Releasing exactly at 100% still incurs the fine.
    ending = true;
    settled = true;
    finish(leader(scores()) === 1, pts, cash, reward);
    if (!gift) return exit(false);
    rear = false;
    btn.disabled = cam.disabled = true;
    cam.setAttribute("aria-pressed", "false");
    cam.style.color = "";
    $("canvas").setAttribute("aria-label", "Sponsor handover in the underground car park");
    panel.classList.add("showingGift");
    panel.querySelector("h2").textContent = "Sponsor visit";
    story.hidden = false;
    back.hidden = true;
    flashes.length = 0;
    for (const [i, rival] of rivals.entries()) {
      rival.drive.reset();
      if (!muted) sound.rival(i, rival.drive, false, 0);
    }
    last = performance.now();
    if (!film) return showResult();
    cut = 0;
    sceneFrame(0);
    skip.focus({preventScroll:true});
  }
  function showResult() {
    const refocus = document.activeElement === skip || back.hidden;
    cut = -1;
    story.dataset.shot = stolen ? "stolen" : "received";
    skip.hidden = true;
    $(".sceneProgress").hidden = true;
    panel.querySelector("h2").textContent = "Meet complete";
    $(".handoverHead span").textContent = (leader(scores()) === 1 ? "You won · +5% boost" : "C2 results") + " · £" + cash + " tips";
    $("#sceneLine").textContent = stolen ? "Sponsor gift stolen" : gift.name;
    $("#sceneSub").textContent = stolen
      ? "Someone took the " + gift.name + ". Your tips and garage are safe."
      : "Sponsor gift · Worth £" + rpmFormat.format(gift.cost) + " · Free to fit";
    back.hidden = false;
    back.textContent = "Back to garage";
    view.hidden = stolen;
    if (!stolen) view.setAttribute("aria-label", "Preview " + gift.name + " for free");
    if (refocus) (stolen ? back : view).focus({preventScroll:true});
  }
  skip.onclick = () => { if (cut >= 0) showResult(); };
  function sceneFrame(dt) {
    cut += dt;
    if (cut >= film.duration) return showResult();
    const next = cut < 1.55 ? 0 : cut < 3.24 ? 1 : cut < film.handoff ? 2 : 3;
    $(".sceneProgress i").style.transform = "scaleX(" + cut / film.duration + ")";
    if (next === line) return;
    line = next;
    const [message, detail] = [
      ["“Got a minute?”", "C2 Performance has something for you."],
      ["“We’ve seen you race.”", "“Here, this one’s on us.”"],
      [gift.name, gift.category + " · Worth £" + rpmFormat.format(gift.cost)],
      stolen ? ["“Oi! That’s yours!”", "Someone’s grabbed the case."] :
        [gift.name, "Added to your garage · Free to fit"],
    ][line];
    story.dataset.shot = ["approach","offer","part",stolen ? "stolen" : "received"][line];
    $("#sceneLine").textContent = message;
    $("#sceneSub").textContent = detail;
    if (line === 3 && !muted) sound.reward(stolen);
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
    $("canvas").setAttribute("aria-label", "Police arriving at the underground car park");
    rear = false;
    drive.reset();
    showRPM();
    flashes.length=0;
    panel.classList.add("showingGift","busted");
    panel.querySelector("h2").textContent="Meet shut down";
    story.hidden=false;
    skip.hidden=true;
    story.querySelector(".handoverHead span").textContent="Police · Noise complaint";
    $("#sceneLine").textContent="£"+penalty+" fine";
    $("#sceneSub").textContent="No tips, boost or sponsor part. Balance £"+rpmFormat.format(inventory.cash)+".";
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
      rival.advance(dt, !settled, rev => {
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
    noise = complaintLevel(noise, cool, false);
    if (redlining) {
      noise = complaintLevel(noise, dt - cool, true);
      stage.prepare();
    }
    showNoise();
    if (noise >= 100) return bust();
    if (pressed && attention < ceiling) {
      // The crowd reacts to throttle and load. No timing window or rev count.
      attention = Math.min(ceiling, attention + interest(dt, motion) * (1 + style / 235));
      if (Math.floor(attention) + style !== pts) score();
    }
    if (now >= nextGauge) {
      nextGauge = now + 70;
      updateBoard();
    }
    showRPM();
    sound.update(drive.rpm, drive.rev, pressed, drive.cut, muted);
  }
  function hold(key) {
    if (!ready || ending || closed || raid>=0 || input !== null || document.hidden) return;
    if (paused) resume();
    tick(performance.now());
    if (!muted) sound.resume();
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
    showNoise(true);
    updateBoard();
    btn.setAttribute("aria-pressed", "false");
    btn.textContent = "HOLD TO REV";
    if (!interrupted && !paused && !document.hidden) {
      if (!muted) sound.lift(drive.rev);
      else if (options.particles && spec.overrun > 0.54 && drive.rev > 0.8)
        flashes.push({ at: performance.now() + 45, size: spec.overrun * 0.84 });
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
    if (cut >= 0 && e.code === "Escape") {
      e.preventDefault();
      showResult();
      return;
    }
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
    leave(ending ? reward : null, viewGift && ending, ending && stolen ? gift : null, penalty);
  }
  back.onclick = () => ending ? exit(false) : endMeet();
  view.onclick = () => { if (ending && cut < 0 && reward) exit(true); };
  function frame(now) {
    if (closed || paused) return;
    // Keep the parked cars and lights alive at a lower cost behind results.
    if (((ending && cut < 0) || raid > 5) && now - last < 100) {
      raf = requestAnimationFrame(frame);
      return;
    }
    const dt = Math.max(0, Math.min(0.25, (now - last) / 1000));
    last = now;
    if (!paused && !document.hidden) {
      elapsed += dt;
      if (!ready && elapsed >= 3.6) startBattle(now);
      if (raid>=0) {
        raid+=dt;
        $(".sceneProgress i").style.transform="scaleX("+Math.min(1,raid/5)+")";
      } else if (ending) {
        if (cut >= 0) sceneFrame(dt);
        drive.advance(dt, false);
        sound.update(drive.rpm, drive.rev, false, false, muted);
      } else if (ready) tick(now);
      if (!muted && raid < 0) sound.audience(fans, attention/ceiling, drive.rev, !ready || ending);
      const rev = ready ? drive.rev : 0.17 * Math.max(0, 1 - elapsed / 3.6);
      if (!ready)
        sound.update(
          spec.idle + (spec.limit - spec.idle) * rev,
          rev,
          false,
          false,
          muted,
        );
      // Each visual pulse follows its scheduled Web Audio transient. Use
      // an envelope instead of timers so exiting C2 cannot leave a pending flash.
      let flash = 0;
      for (let i = flashes.length - 1; i >= 0; i--) {
        const event = flashes[i],
          age = now - event.at;
        if (age < 0) continue;
        if (age > 107) flashes.splice(i, 1);
        else flash = Math.max(flash, event.size * (1 - age / 108));
      }
      stage.draw(
        elapsed,
        fans,
        Math.max(rev, Math.min(0.28, style / 350)),
        flash,
        rear,
        rivals[0].drive.rev, rivals[1].drive.rev, drive.rev, cut, raid,
      );
    }
    raf = requestAnimationFrame(frame);
  }
  // Resume audio synchronously on the user gesture, then load the scene.
  Promise.all([import("./studio.js"), import("./carpark.js"), import("./crowd.js"),
    showScene ? import("./sponsor.js") : null])
    .then(([{meetStage},{carpark},{addCrowd}, scene]) => {
      if (closed) return null;
      film = scene;
      return meetStage($("canvas"),builds,carpark,addCrowd,film &&
        ((park,build,tools,crowd) => film.handover(park,gift,build,tools,crowd,stolen)),policeBuild,reduced);
    })
    .then((result) => {
      if (closed) {
        result?.dispose();
        return;
      }
      stage = result;
      stage.draw(0, 0, 0);
      // Consume only after the scene loads. Reload cannot reroll the invite.
      onReady();
      $("#arrival").textContent = "Reversing into C2";
      last = performance.now();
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
