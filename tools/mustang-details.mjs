// New Edge GT decklid and rear hardware. All distances are relative to the
// same curved fascia used by sculpt.js, before fitting the shell to its axles.
// The rear camera sees increasing X to the left, so draw detail paths in
// licence-plate coordinates. No textures or fonts are required at runtime.
export function mustangDetails({ patch, band, end }) {
  function stroke(k, path, width, depth, skew = 0) {
    for (let i = 1; i < path.length; i++) {
      const [x, y] = path[i - 1];
      const [X, Y] = path[i];
      const dx = X - x + skew * (Y - y), dy = Y - y;
      const length = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx), c = Math.cos(angle), s = Math.sin(angle);
      patch(k, Math.max(1, Math.ceil(length / .024)), 2, (u, v) => {
        const across = width * (v - .5);
        const along = (u - .5) * .44 * width;
        const xx = x + dx * u + across * s + along * c;
        const yy = y + dy * u - across * c + along * s;
        return end(-xx, yy, depth + .0014 * Math.sin(Math.PI * v));
      });
    }
  }
  function oval(k, x, y, width, height, depth, bulge = .001) {
    patch(k, width > .02 ? 28 : 12, 2, (u, v) => {
      const a = 2 * Math.PI * u;
      return end(-x - v * width * Math.cos(a), y + v * height * Math.sin(a),
        depth + (1 - v * v) * bulge);
    });
  }

  // The GT script and the blue oval sit to either side of a mechanical lock.
  // Chrome reveals project slightly beyond the separate inset surfaces.
  const word = [
    [[-.218,.885],[-.269,.885],[-.276,.877],[-.276,.847],[-.27,.841],[-.22,.841],[-.22,.863],[-.248,.863]],
    [[-.207,.885],[-.145,.885]],
    [[-.176,.885],[-.183,.842]],
  ];
  for (const curve of word) {
    stroke("black", curve, .018, .014);
    stroke("alloy", curve, .013, .018);
  }
  oval("black",.214,.861,.069,.032,.012);
  oval("chrome",.214,.861,.066,.029,.016);
  oval("anodised",.214,.861,.059,.024,.018,.002);
  stroke("alloy",[[.176,.865],[.193,.873],[.218,.872],[.192,.867],[.188,.853],[.196,.856],[.206,.863],[.209,.854],[.22,.864],[.231,.861],[.235,.855],[.245,.868]],.0035,.022);
  oval("rubber",0,.858,.017,.018,.013);
  oval("alloy",0,.858,.014,.015,.017);
  stroke("rubber",[[0,.851],[0,.865]],.004,.02);

  // High-mounted stop-light lens with a dark rubber gasket at the boot lip.
  band("rubber", 0, .215, .218, .927, .969, .007, 4);
  band("red", 0, .209, .211, .931, .964, .012, 4);
  for (let i = -7; i <= 7; i++) {
    patch("red", 3, 2, (u,v) => end(i * .026 + (u-.5)*.022,
      .936 + .023*v, .014+.002*Math.sin(Math.PI*v)));
  }

  // Thin angled cast frame, recessed screws and a period-sized USA plate.
  band("graphite", 0, .212, .215, .563, .779, .028, 9);
  band("paper", 0, .198, .198, .574, .768, .033, 12);
  band("anodised", 0, .195, .195, .735, .763, .035, 12);
  const letters = {
    D: [[0,0],[0,1],[.75,1],[1,.82],[1,.18],[.75,0],[0,0]],
    0: [[0,.18],[0,.82],[.2,1],[.8,1],[1,.82],[1,.18],[.8,0],[.2,0],[0,.18]],
    4: [[.84,0],[.84,1],[0,.3],[1,.3]],
  };
  for(const [i,letter] of [..."DD04"].entries()) {
    const x = (i-1.5)*.077 - .025 + (i < 2 ? -.014 : .014);
    stroke("black",letters[letter].map(([u,v])=>[x+.048*u,.615+.102*v]),.011,.038);
  }
  for (const s of [-1,1]) {
    for(const y of [.591,.749]) {
      oval("black",s*.128,y,.008,.008,.038);
      oval("chrome",s*.128,y,.0045,.0045,.04);
    }
    // Reflector border, lower return and ribbed red prisms.
    const x=s*.708;
    band("rubber", x, .116,.117,.212,.258,.022,5);
    band("red", x, .108,.109,.218,.252,.026,5);
    for(let j=-5;j<=5;j++) {
      patch("red",2,1,(u,v)=> end(x+j*.017+.013*(u-.5),
        .222+.026*v, .027+.002*Math.sin(u*Math.PI)));
    }
    // The lower bumper rolls inward around the twin stock exhaust exits.
    // Keep the heat shields behind the game's swappable exhaust meshes.
    patch("black", 22, 3, (u, v) => {
      const a = Math.PI * u;
      return end(s * (.738 + .082*Math.cos(a)), .013 + (.077 + .073*Math.sin(a))*v,
        .019+.002*v);
    });
    patch("ceramic", 18, 3, (u,v) => {
      const a = Math.PI * u;
      return end(s*(.738 + (.08+.011*v)*Math.cos(a)),
        .089+(.074+.012*v)*Math.sin(a), .022+.003*Math.sin(v*Math.PI));
    });
    // Reflective ribs sit inside the clear reversing lamp at the inner
    // edge of the first of the three separate red taillamp chambers.
    for (let j=-2;j<=2;j++) {
      patch("reflector",2,1,(u,v)=>end(s*(.456+.025*j+.007*(u-.5)),
        .573+.042*v, .055+.002*Math.sin(Math.PI*u)));
    }
    for (const shift of [0, .012]) {
      patch("red",18,2,(u,v)=>end(s*(.36+.554*u),
        .88 + .027*u*u - shift + .006*v, .014 + .004*Math.sin(v*Math.PI)));
    }
    // Extend the boot release recess down to the lip above the number plate.
    stroke("black",[[s*.036,.798],[s*.113,.798]],.008,.014);
    stroke("alloy",[[s*.063,.799],[s*.099,.799]],.004,.018);
  }
}
