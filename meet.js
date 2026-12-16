import { meetStage } from "./studio.js";
import { carpark } from "./carpark.js";
import { addCrowd } from "./crowd.js";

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
function engine() {
  let audio,
    gain,
    filter,
    notes = [];
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    audio.resume().catch(() => {});
    filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 2;
    gain = audio.createGain();
    gain.gain.value = 0;
    filter.connect(gain);
    gain.connect(audio.destination);
    for (const ratio of [1, 1.013, 2.01, 3.002]) {
      const o = audio.createOscillator();
      o.type = ratio < 2 ? "sawtooth" : "triangle";
      o.connect(filter);
      o.start();
      notes.push([o, ratio]);
    }
  } catch {}
  return {
    run(r, muted) {
      if (!audio || !gain) return;
      const t = audio.currentTime;
      for (const [o, k] of notes)
        o.frequency.setTargetAtTime((34 + 136 * r) * k, t, 0.038);
      gain.gain.setTargetAtTime(muted ? 0 : 0.009 + r * 0.033, t, 0.035);
      filter.frequency.setTargetAtTime(156 + r * 970, t, 0.044);
    },
    close() {
      audio?.close().catch(() => {});
    },
  };
}
export function startMeet({
  host,
  builds,
  name,
  style,
  tier,
  onReady,
  pay,
  finish,
  leave,
}) {
  const sound = engine();
  const rival = 125 + tier * 4 + Math.floor(Math.random() * 17),
    other = rival - 20 - Math.floor(Math.random() * 24);
  let pts = style,
    cash = 0,
    fans = Math.min(10, 1 + Math.floor(style / 11)),
    turn = 0,
    rpm = 0,
    held = false,
    ready = false,
    closed = false,
    started = false,
    muted = false,
    elapsed = 0,
    stage,
    raf,
    last,
    target = 0.66,
    lock = 0;
  host.innerHTML = `<section class="panel basement">
 <div class="meetHead"><div><div class="kicker">DRAG DISTRICT &nbsp; / &nbsp; C2</div><h2>Underground meet</h2></div><button class="secondary" id="mute">Sound on</button></div>
 <div class="meetView"><canvas aria-label="Three cars in the underground car park"></canvas><div id="arrival">Opening the shutters…</div></div>
 <div class="meetBody"><div class="board"><div>${name}<strong>${rival} pts</strong></div><div class="mine">You<strong id="points"></strong></div><div>Local crew<strong>${other} pts</strong></div></div>
 <div class="meetLine"><span>Build <b>+${style}</b></span><span id="fans"></span><span id="tips"></span></div>
 <div id="play"><div class="meetLine"><b id="round"></b><b id="rpm"></b></div>
 <div id="tach"><div id="zone"></div><i></i></div>
 <p id="call" role="status">Hold to rev. Release in the green to pull a crowd.</p>
 <button disabled class="primary" id="rev">HOLD TO REV</button></div>
 <button class="secondary" id="leave">Leave meet</button></div></section>`;
  const $ = (s) => host.querySelector(s),
    btn = $("#rev"),
    call = $("#call");
  const score = () => {
    $("#points").textContent = pts + " pts";
    $("#fans").textContent = fans + (fans === 1 ? " fan" : " fans");
    $("#tips").textContent = "+£" + cash;
    $("#round").textContent = "REV " + Math.min(5, turn + 1) + " / 5";
    $("#zone").style.left = (target - 0.092) * 100 + "%";
  };
  score();
  function release() {
    if (!held) return;
    held = false;
    const diff = Math.abs(rpm - target),
      grade = diff <= 0.092 ? 2 : diff <= 0.21 ? 1 : 0;
    const gained = [4, 17, 32][grade],
      tip = [1, 5, 10][grade];
    pts += gained;
    cash += tip;
    fans = Math.min(16, fans + [1, 2, 3][grade]);
    turn++;
    lock = 0.46;
    btn.disabled = true;
    pay(tip);
    call.textContent =
      ["Off target", "Good rev", "Perfect rev"][grade] +
      " · +" +
      gained +
      " pts · +£" +
      tip;
    target = 0.49 + Math.random() * 0.376;
    score();
    if (turn === 5) {
      const won = pts > rival;
      finish(won, pts);
      $("#play").innerHTML =
        `<div class="meetEnd"><b>${won ? "Meet winner" : pts === rival ? "Joint first" : pts > other ? "Second place" : "Third place"}</b><p>${won ? "Crowd boost · +5% speed next race" : "Beat " + rival + " points for the next-race boost"} · £${cash} banked</p></div>`;
      $("#leave").textContent = "Back to garage";
      $("#leave").className = "primary";
    }
  }
  function hold() {
    if (!ready || closed || held || btn.disabled || turn === 5) return;
    held = true;
    rpm = 0;
    btn.textContent = "RELEASE IN GREEN";
  }
  function down(e) {
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) hold();
    }
  }
  function up(e) {
    if (e.code === "Space") release();
  }
  function cancel() {
    if (held) {
      held = false;
      rpm = 0;
      btn.textContent = "HOLD TO REV";
    }
  }
  btn.onpointerdown = (e) => {
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    hold();
  };
  btn.onpointerup = release;
  btn.onpointercancel = cancel;
  btn.oncontextmenu = (e) => e.preventDefault();
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  function visibility() {
    cancel();
    last = performance.now();
    sound.run(0, true);
  }
  document.addEventListener("visibilitychange", visibility);
  $("#mute").onclick = () => {
    muted = !muted;
    $("#mute").textContent = muted ? "Sound off" : "Sound on";
  };
  $("#leave").onclick = () => {
    closed = true;
    cancelAnimationFrame(raf);
    sound.close();
    stage?.dispose();
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    document.removeEventListener("visibilitychange", visibility);
    leave(started);
  };
  function frame(now) {
    if (closed) return;
    const dt = Math.min(0.16, (now - last) / 1000);
    last = now;
    elapsed += dt;
    if (!ready && elapsed >= 3.6) {
      ready = true;
      $("#arrival").remove();
      btn.disabled = false;
    }
    if (held) {
      rpm = Math.min(1, rpm + dt * (0.63 + 0.052 * turn));
      if (rpm >= 1) release();
    } else rpm = Math.max(0, rpm - dt * 2.65);
    if (lock > 0 && (lock -= dt) <= 0 && turn < 5) {
      btn.disabled = false;
      btn.textContent = "HOLD TO REV";
    }
    if (turn < 5) {
      $("#tach i").style.left = rpm * 100 + "%";
      $("#rpm").textContent = Math.round(850 + rpm * 7150) + " RPM";
    }
    const rev = ready ? rpm : 0.17 * (1 - elapsed / 3.6);
    stage.draw(elapsed, fans, Math.max(rev, Math.min(0.28, style / 350)));
    sound.run(rev, muted || document.hidden || turn === 5);
    raf = requestAnimationFrame(frame);
  }
  meetStage($("canvas"), builds, carpark, addCrowd)
    .then((result) => {
      if (closed) {
        result.dispose();
        return;
      }
      stage = result;
      stage.draw(0, 0, 0);
      started = true;
      onReady();
      $("#arrival").textContent = "Reversing into C2";
      last = performance.now();
      raf = requestAnimationFrame(frame);
    })
    .catch((err) => {
      console.error(err);
      $("#arrival").textContent =
        "Couldn’t load the car park. Leave and retry.";
    });
}
