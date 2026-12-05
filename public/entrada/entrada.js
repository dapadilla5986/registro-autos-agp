/* Registro de autos · entrada. Lista de cortes rítmica (landing-src/BRIEF.md).
 *  - Firma: el tambor de la barra marca la hora del corte visible y corre 11 horas en el corte negro.
 *  - Barrido e iris se mueven con la vida del corte (sin tramos fijos). Aparición con IntersectionObserver.
 *  - Movimiento reducido: tambor fijo por corte, sin marquee, sin barridos.
 */
(function () {
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fino = matchMedia("(hover: hover) and (pointer: fine)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var cortes = $$(".corte");
  var rollos = $$(".tambor .rollo");
  // Cada rodillo: columna de dígitos 0-9 más un 0 extra, para que el 9 → 0 gire sin salto
  rollos.forEach(function (r) { r.innerHTML = "01234567890".split("").map(function (d) { return "<i>" + d + "</i>"; }).join(""); });
  var tamTxt = $(".tam-txt");
  var ahoraTxt = $(".ahora-txt");

  // ---- Cinta de pasos ----
  var pasos = cortes.map(function (c) { return c.dataset.paso; }).filter(function (p, i, a) { return p && a.indexOf(p) === i; });
  var cintaRollo = $(".cinta-rollo");
  var html = pasos.map(function (p) { return "<span data-paso=\"" + p + "\">" + p + "</span>"; }).join("");
  cintaRollo.innerHTML = html;
  var cinta = $(".cinta");
  // La cinta solo se mueve cuando cambia el corte: centra el paso actual (no hay marquee automático)
  function centrarCinta(span) {
    if (!span || !cinta) return;
    var x = cinta.clientWidth / 2 - (span.offsetLeft + span.offsetWidth / 2);
    var min = Math.min(0, cinta.clientWidth - cintaRollo.scrollWidth);
    cintaRollo.style.transform = "translateX(" + clamp(x, min, 0).toFixed(1) + "px)";
  }

  // ---- Horas ----
  function min(h) { if (h === "ahora") { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); } var p = h.split(":"); return (+p[0]) * 60 + (+p[1]); }
  function pintar(m) {
    m = ((m % 1440) + 1440) % 1440;
    var H = Math.floor(m / 60), M = m - H * 60;
    var d = [Math.floor(H / 10), H % 10, Math.floor(M / 10), M % 10];
    // el dígito de los minutos gira continuo; los demás se asientan
    var frac = M - Math.floor(M);
    d[3] = Math.floor(M) % 10 + frac;
    for (var i = 0; i < 4; i++) rollos[i].style.setProperty("--d", d[i]);
  }
  var ultimo = null;
  function marcar(c) {
    if (c === ultimo) return; ultimo = c;
    var paso = c.dataset.paso;
    var act = null;
    $$(".cinta-rollo span").forEach(function (s) { var on = s.dataset.paso === paso; s.classList.toggle("actual", on); if (on) act = s; });
    centrarCinta(act);
    if (tamTxt) tamTxt.textContent = paso;
  }
  if (ahoraTxt) { var dd = new Date(); ahoraTxt.textContent = "Ahora · " + String(dd.getHours()).padStart(2, "0") + ":" + String(dd.getMinutes()).padStart(2, "0"); }

  // ---- Aparición ----
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); contar(e.target); } });
  }, { threshold: 0.35 });
  cortes.forEach(function (c) { io.observe(c); });
  function contar(c) {
    $$("[data-cuenta]", c).forEach(function (b) {
      if (b.dataset.hecho) return; b.dataset.hecho = "1";
      var fin = +b.dataset.cuenta, t0 = performance.now(), dur = reduce ? 1 : 1400;
      (function paso(t) { var k = clamp((t - t0) / dur, 0, 1); k = 1 - Math.pow(1 - k, 3); b.textContent = Math.round(fin * k); if (k < 1) requestAnimationFrame(paso); })(t0);
    });
  }

  // ---- Bucle: corte actual, tambor, barrido, iris, deriva ----
  var vh = innerHeight;
  addEventListener("resize", function () { vh = innerHeight; }, { passive: true });
  function vida(r) { return r.top > 0 ? -r.top / vh : r.bottom < vh ? (vh - r.bottom) / vh : 0; } // -1 entra · 0 llena · 1 sale
  var hMin = cortes.map(function (c) { return min(c.dataset.hora); });
  var negro = $(".corte.negro"), salida = $(".corte.deriva");
  var raf = null;
  function tick() {
    raf = null;
    var centro = vh * 0.5, actual = cortes[0], ai = 0;
    for (var i = 0; i < cortes.length; i++) {
      var r = cortes[i].getBoundingClientRect();
      if (r.top <= centro && r.bottom > centro) { actual = cortes[i]; ai = i; }
      var v = vida(r);
      if (cortes[i].classList.contains("barrido") || cortes[i].classList.contains("iris")) {
        // 0 cuando el corte empieza a entrar por abajo, 1 cuando llena la pantalla; movimiento reducido: todo visto
        cortes[i].style.setProperty("--rev", reduce ? 1 : clamp(1 + v * 1.15, 0, 1).toFixed(3));
      }
    }
    marcar(actual);
    // Tambor: hora del corte; en el negro corre de "desde" a "hora" con el avance
    var m;
    if (actual === negro && !reduce) {
      var rn = negro.getBoundingClientRect(), span = rn.height + vh;
      var p = clamp((vh - rn.top) / span, 0, 1);
      var ease = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      m = min(negro.dataset.desde) + (min(negro.dataset.hora) - min(negro.dataset.desde)) * ease;
    } else {
      m = hMin[ai];
      if (!reduce && ai + 1 < cortes.length) { // dentro del corte, los minutos avanzan suavemente hacia el siguiente
        var ra = actual.getBoundingClientRect(), q = clamp((centro - ra.top) / ra.height, 0, 1);
        var sig = hMin[ai + 1], dif = sig - m;
        if (dif > 0 && dif <= 30) m += dif * Math.max(0, q - .6) / .4;
      }
    }
    pintar(m);
    // Deriva de color al salir del corte "Salida"
    if (salida) { var vs = vida(salida.getBoundingClientRect()); document.documentElement.style.setProperty("--k", clamp(vs * 1.4, 0, 1).toFixed(3)); }
  }
  function pedir() { if (!raf) raf = requestAnimationFrame(tick); }
  addEventListener("scroll", pedir, { passive: true });
  addEventListener("resize", pedir, { passive: true });
  tick();

  // ---- Imán en el CTA final (solo escritorio) ----
  var cta = $("[data-iman]");
  if (cta && fino && !reduce) {
    cta.addEventListener("pointermove", function (e) {
      var r = cta.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      cta.style.transform = "translate(" + (dx * .25).toFixed(1) + "px," + (dy * .25).toFixed(1) + "px)";
    });
    cta.addEventListener("pointerleave", function () { cta.style.transform = ""; });
  }
})();
