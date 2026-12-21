// The fuel rail is a tuning grade. Petrol left in the tank belongs to the
// individual chassis, even when the flame kit is taken off or sold.
const burst = 10, burstCost = 6;
export function fuelLevel(car) {
  const n = car.fuelPct;
  if (!Number.isInteger(n)) return 100;
  return Math.min(100, Math.max(0, n));
}

export function flameControls(car, save) {
  return {
    flameKit: car.parts.flameKit === 1,
    flameEmpty: () => fuelLevel(car) < burst,
    burnFlame() {
      if (car.parts.flameKit !== 1 || fuelLevel(car) < burst) return false;
      car.fuelPct = fuelLevel(car) - burst;
      // Persist once per burst. An interrupted meet still costs petrol.
      save();
      return true;
    },
  };
}

// Entry requires a full tank. Normal revs and race fuel are covered by
// the event. A driver unable to pay can still get back to the free races.
export function fuelQuote(car) {
  const due = Math.ceil((100 - fuelLevel(car)) / burst) * burstCost;
  return car.cash < due ? 0 : due;
}
export function refuel(car, price) {
  if (fuelLevel(car) === 100 || fuelQuote(car) !== price) return false;
  car.cash -= price;
  car.fuelPct = 100;
  return true;
}

export function fuelButton(car, money, done, fee = 0) {
  const price = fuelQuote(car), level = fuelLevel(car);
  const short = price + fee - car.cash;
  const note = !price ? "Emergency fuel from the crew"
    : fee && short > 0 ? money(short) + " short of entry after refill"
    : "Full tank needed to race";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "fuelStop";
  button.dataset.refuel = "";
  button.innerHTML = `<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3 21h12M5 21V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v17M5 10h8m0 3h2c3 0 0 6 3.5 6 1.5 0 1.5-1.5 1.5-2V8l-4-4M18 6v3a1 1 0 0 0 2 0"/></svg>
    <span><b>Fuel · ${level}%</b><small>${note}</small></span>
    <strong>Refuel · ${price ? money(price) : "Free"}</strong>`;
  button.onclick = () => {
    if (!button.isConnected) return;
    // Offline earnings can change the quote while a tab is suspended.
    if (!refuel(car, price)) return button.replaceWith(fuelButton(car, money, done, fee));
    button.disabled = true;
    done(price);
  };
  return button;
}

// Both garage editors and the Drag ladder use the same fuel stop.
export function showFuelStop(car, money, tab, done) {
  if (fuelLevel(car) === 100) return;
  if (tab === "garage") {
    document.querySelector(".shopList")?.prepend(fuelButton(car, money, done));
  } else if (tab === "opponents") {
    document.querySelector(".oppgrid")?.before(fuelButton(car, money, done));
    document.querySelectorAll("[data-rival]").forEach(button => {
      button.disabled = true;
      button.textContent = "Refuel";
      button.removeAttribute("aria-label");
    });
  }
}
