function orbit(c) {
  const ctx = c.getContext("2d"),
    tau = 2 * Math.PI;
  c.width = 1450;
  c.height = 1280;
  ctx.translate(725, 640);
  let seed = 37;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let i = 0; i < 1250; i++) {
    let x = rand() * 1440 - 720,
      y = rand() * 1250 - 625,
      r = rand() ** 5 * 2 + 0.35;
    ctx.fillStyle = "rgba(206,184,255," + rand() * 0.8 + ")";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
  }
  ctx.rotate(-0.48);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 604 + i * 16, 159 + i * 9, i * 0.036, 0, tau);
    ctx.strokeStyle = "rgba(169,125,255,.26)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (let j = 0; j < 162; j++) {
    let v = (j / 162) * tau;
    ctx.beginPath();
    for (let i = 0; i <= 490; i++) {
      let t = (i / 490) * tau,
        r = 335 + 113 * Math.cos(v + 2 * t) + 46 * Math.sin(3 * t + v * 0.0),
        z = 143 * Math.sin(v + 2 * t) + 107 * Math.sin(2 * t + 0.6);
      let x = r * Math.cos(t),
        y = r * Math.sin(t) * 0.75 + z * 0.78;
      ctx.lineTo(x, y);
      if (rand() < 0.38) {
        let s = rand() ** 3 * 2.2 + 0.5;
        ctx.fillStyle = "rgba(156,104,255," + (0.15 + rand() * 0.46) + ")";
        ctx.fillRect(x, y, s, s);
      }
    }
    ctx.strokeStyle =
      "rgba(116,65,236," + (0.07 + 0.12 * (0.5 + 0.5 * Math.cos(v * 3))) + ")";
    ctx.lineWidth = 1.45;
    ctx.stroke();
  }
  for (let [x, y, r] of [
    [-552, 68, 9],
    [485, -95, 6],
    [223, -430, 5],
    [64, 46, 12],
    [-292, 418, 4],
    [530, 180, 5],
  ]) {
    let g = ctx.createRadialGradient(x, y, 0, x, y, r * 7);
    g.addColorStop(0, "white");
    g.addColorStop(0.11, "#dfc7ff");
    g.addColorStop(0.22, "#8b50fd88");
    g.addColorStop(1, "#773aff00");
    ctx.fillStyle = g;
    ctx.fillRect(x - r * 7, y - r * 7, r * 14, r * 14);
  }
}
