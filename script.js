/* RCD Clinic: interacciones ligeras */
(function () {
  "use strict";

  var WHATSAPP = "34684780066"; // WhatsApp de Dani (+34 684 78 00 66)
  var $ = function (id) { return document.getElementById(id); };
  var waUrl = function (text) { return "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(text); };

  $("year").textContent = new Date().getFullYear();

  /* ---------- Movimiento ligado al scroll ----------
     Cada escena recibe un progreso de 0 a 1. Solo se calculan las que están en pantalla
     (IntersectionObserver) y el valor persigue al scroll con suavidad. Si la persona pide
     menos movimiento, no se activa .mo y todo se ve quieto y completo. */
  var root = document.documentElement;
  var MO = "IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var all = function (q, el) { return Array.prototype.slice.call((el || document).querySelectorAll(q)); };
  var clamp = function (n) { return n < 0 ? 0 : n > 1 ? 1 : n; };
  var tramo = function (p, a, b) { return clamp((p - a) / (b - a)); };
  var set = function (el, k, v) { el.style.setProperty(k, v); };
  if (MO) root.classList.add("mo");

  function partir(el, mask) {           // separa un texto en palabras sin tocar las etiquetas
    var words = [];
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 1) return walk(n);
        if (n.nodeType !== 3) return;
        var frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(function (t) {
          if (!t.trim()) { frag.appendChild(document.createTextNode(t ? " " : "")); return; }
          var s = document.createElement("span"); s.textContent = t; words.push(s);
          if (mask) { var w = document.createElement("span"); w.className = "w"; set(s, "--i", words.length - 1); w.appendChild(s); s = w; }
          frag.appendChild(s);
        });
        node.replaceChild(frag, n);
      });
    })(el);
    return words;
  }

  var escenas = [], vivas = [], corriendo = false;
  function objetivo(e) {
    var r = e.el.getBoundingClientRect(), vh = window.innerHeight;
    if (e.pin) return clamp(-r.top / Math.max(1, r.height - e.pin.offsetHeight));
    return clamp((e.de * vh - r.top) / ((e.de - e.a) * vh));
  }
  function frame() {
    vivas.forEach(function (e) {
      var t = objetivo(e), d = t - e.p;
      if (d === 0 && e.listo) return;
      e.p = Math.abs(d) < 0.0005 ? t : e.p + d * 0.16;
      e.listo = true;
      e.fn(e.p);
    });
    if (vivas.length) requestAnimationFrame(frame); else corriendo = false;
  }
  var ver = MO && new IntersectionObserver(function (es) {
    es.forEach(function (x) {
      var e = escenas.filter(function (s) { return s.el === x.target; });
      e.forEach(function (s) {
        var i = vivas.indexOf(s);
        s.p = objetivo(s); s.fn(s.p);
        if (x.isIntersecting && i < 0) vivas.push(s);
        if (!x.isIntersecting && i > -1) vivas.splice(i, 1);
      });
    });
    if (vivas.length && !corriendo) { corriendo = true; requestAnimationFrame(frame); }
  }, { rootMargin: "10% 0px" });
  function escena(el, fn, de, a) {      // con .pin dentro: escena fija. Si no: entre dos alturas de pantalla
    if (!MO) return;
    var e = { el: el, fn: fn, p: 0, pin: de === undefined && el.querySelector(".pin"), de: de, a: a };
    escenas.push(e); fn(0); ver.observe(el);
  }

  if (MO) {
    /* Barra de avance de la página */
    escena(document.querySelector("main"), function () {
      set($("progress"), "transform", "scaleX(" + clamp(window.scrollY / (root.scrollHeight - window.innerHeight)) + ")");
    }, 1, -1000);

    /* Portada: "reposo" empieza limpio, se tacha al bajar y se enciende el plan */
    var plan = all(".hero__plan span"), foto = document.querySelector(".hero__photo");
    escena($("hero"), function (p) {
      set($("reposo"), "--s", tramo(p, 0.04, 0.42));
      set($("reposo"), "color", "rgba(255,251,232," + (1 - 0.5 * tramo(p, 0.3, 0.5)) + ")");
      plan.forEach(function (w, i) { set(w, "--o", 0.2 + 0.8 * tramo(p, 0.42 + i * 0.12, 0.56 + i * 0.12)); });
      set(foto, "transform", "scale(" + (1 + p * 0.16) + ")");
    });

    /* El bucle: el aro se cierra con cada frase y se rompe al final */
    var frases = all(".loop__words p"), aro = document.querySelector(".loop__ring"), linea = document.querySelector(".loop__line");
    escena($("bucle"), function (p) {
      var n = Math.min(5, Math.floor(p * 6)), roto = tramo(p, 0.82, 1);
      frases.forEach(function (f, i) { f.classList.toggle("on", i === n); f.classList.toggle("past", i < n); });
      set(linea, "stroke-dashoffset", 1 - tramo(p, 0, 0.82));
      set(aro, "transform", "scale(" + (1 + roto * roto * 2.4) + ")");
      set(aro, "opacity", 1 - tramo(roto, 0.5, 1));
    });

    /* Fases: la de atrás se encoge cuando llega la siguiente */
    var fases = all(".phase");
    fases.forEach(function (f, i) {
      if (!i) return;
      var atras = fases[i - 1].firstElementChild;
      escena(f, function (p) {
        set(atras, "transform", "scale(" + (1 - p * 0.07) + ")");
        set(atras, "filter", p ? "brightness(" + (1 - p * 0.7) + ")" : "none");
      }, 1, 0.12);
    });

    /* Titulares gigantes que cruzan la pantalla */
    all("[data-slide]").forEach(function (el) {
      var atras = el.dataset.slide === "-1";
      escena(el, function (p) {
        var x = Math.max(0, el.scrollWidth - window.innerWidth);
        set(el, "transform", "translateX(" + -x * (atras ? 1 - p : p) + "px)");
      }, 0.95, 0.1);
    });

    /* Semana: se baja en vertical y los días pasan en horizontal */
    var semana = $("semana"), pista = $("weekTrack"), dias = all(".day"), letras = all(".week__dots span"), largo = 0;
    var medir = function () { largo = pista.scrollWidth - root.clientWidth; semana.style.height = Math.max(0, largo) * 1.15 + semana.querySelector(".pin").offsetHeight + "px"; };
    medir(); window.addEventListener("resize", medir);
    if (document.fonts) document.fonts.ready.then(medir);
    escena(semana, function (p) {
      p = tramo(p, 0.03, 0.94);
      set(pista, "transform", "translateX(" + -largo * p + "px)");
      var x = largo * p + root.clientWidth * 0.5, n = -1;
      dias.forEach(function (d, i) { if (d.offsetLeft <= x) n = i; });
      dias.forEach(function (d, i) { d.classList.toggle("on", i === n); letras[i].classList.toggle("on", i === n); });
    });

    /* Julia: la foto se abre hasta llenar la pantalla */
    var jf = document.querySelector(".julia__photo"), jt = document.querySelector(".julia__text");
    escena($("julia"), function (p) {
      var c = 1 - tramo(p, 0, 0.55), t = tramo(p, 0.4, 0.65);
      set(jf, "clip-path", "inset(" + 20 * c + "% " + 28 * c + "% round " + 16 * c + "px)");
      set(jf.firstElementChild, "transform", "scale(" + (1 + 0.2 * c) + ")");
      set(jt, "opacity", t); set(jt, "transform", "translateY(" + (1 - t) * 60 + "px)");
    });

    /* Tratamientos: se tachan uno a uno al pasar */
    all("[data-strike]").forEach(function (el) {
      escena(el, function (p) { set(el, "--s", p); set(el, "color", "rgba(255,251,232," + (1 - 0.6 * tramo(p, 0.7, 1)) + ")"); }, 0.72, 0.42);
    });
    all("[data-pop]").forEach(function (el) {
      set(el, "transform-origin", "left");
      escena(el, function (p) { set(el, "opacity", 0.15 + 0.85 * p); set(el, "transform", "scale(" + (0.8 + 0.2 * p) + ")"); }, 0.85, 0.5);
    });
    escena($("meses"), function (p) { $("meses").textContent = Math.round(p * 5); }, 0.9, 0.35);

    /* Frases que se encienden palabra a palabra */
    all("[data-fill]").forEach(function (el) {
      var w = partir(el);
      escena(el, function (p) {
        w.forEach(function (s, i) { set(s, "--o", 0.16 + 0.84 * clamp(p * (w.length + 3) / 1 - i)); });
      }, 0.82, 0.25);
    });

    /* Situaciones: se enciende la que estás leyendo */
    var foco = new IntersectionObserver(function (es) {
      es.forEach(function (x) { x.target.classList.toggle("on", x.isIntersecting); });
    }, { rootMargin: "-38% 0px -38% 0px" });
    all(".case").forEach(function (c) { foco.observe(c); });

    /* Titulares que suben palabra a palabra, una sola vez */
    var sube = new IntersectionObserver(function (es) {
      es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("in"); sube.unobserve(x.target); } });
    }, { rootMargin: "0px 0px -12% 0px" });
    all(".rise").forEach(function (t) { partir(t, true); sube.observe(t); });
  }

  /* ---------- Semáforo del tendón ----------
     Límites orientativos, revisados y aprobados por Dani (24-12-2026):
       Rojo:  dolor corriendo mayor de 5, a la mañana siguiente mayor de 5,
              o 3 puntos más que antes de correr.
       Ámbar: dolor corriendo de 3 a 5, a la mañana siguiente de 3 a 5,
              o peor que antes de correr.
       Verde: todo lo demás. */
  function leerSemaforo(antes, durante, despues) {
    if (durante > 5 || despues > 5 || despues - antes >= 3) return "rojo";
    if (durante >= 3 || despues >= 3 || despues > antes) return "ambar";
    return "verde";
  }
  var MENSAJES = {
    verde: ["Adelante", "Tu tendón está tolerando la carga. Mantén lo que haces y no subas todo a la vez."],
    ambar: ["Con cuidado", "Se está quejando. Baja un poco el ritmo o los kilómetros y mira cómo amanece mañana."],
    rojo:  ["Hoy no", "Le estás pidiendo más de lo que aguanta ahora. Deja la carrera de hoy y revisemos la carga."]
  };
  var light = $("semaforo");
  function pintarSemaforo() {
    var v = ["antes", "durante", "despues"].map(function (id) {
      $(id + "-out").textContent = $(id).value;
      return Number($(id).value);
    });
    var estado = leerSemaforo(v[0], v[1], v[2]);
    light.dataset.state = estado;
    // Solo se cambia el texto si cambia el estado, para no repetirlo en lectores de pantalla
    if ($("lightWord").textContent !== MENSAJES[estado][0]) {
      $("lightWord").textContent = MENSAJES[estado][0];
      $("lightText").textContent = MENSAJES[estado][1];
    }
    $("lightLink").href = waUrl("Hola Dani, he hecho el semáforo de tu web y me sale: " + MENSAJES[estado][0] +
      ". Dolor antes de correr: " + v[0] + ", corriendo: " + v[1] + ", a la mañana siguiente: " + v[2] + ". ¿Lo vemos?");
  }
  $("lightForm").addEventListener("input", pintarSemaforo);
  $("lightForm").addEventListener("submit", function (e) { e.preventDefault(); });
  pintarSemaforo();

  /* ---------- Pestañas de la app ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".feat"));
  function elegir(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute("aria-controls")).hidden = !on;
    });
  }
  // Con movimiento, el scroll va pasando las funciones; tocar una lleva a su punto
  var caja = $("appScroll");
  function ir(i) {
    elegir(tabs[i]);
    if (!MO) return;
    var y = caja.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: y + (caja.offsetHeight - window.innerHeight) * (i + 0.5) / tabs.length, behavior: "instant" });
  }
  escena(caja, function (p) {
    var t = tabs[Math.min(tabs.length - 1, Math.floor(p * tabs.length))];
    if (t.getAttribute("aria-selected") !== "true") elegir(t);
  });
  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () { ir(i); });
    tab.addEventListener("keydown", function (e) {
      var paso = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!paso) return;
      e.preventDefault();
      var n = (i + paso + tabs.length) % tabs.length;
      ir(n);
      tabs[n].focus({ preventScroll: true });
    });
  });

  /* ---------- Formulario: abre WhatsApp con el mensaje escrito ---------- */
  var form = $("contactForm"), hint = $("formHint");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var fields = [form.elements.name, form.elements.contact, form.elements.message];
    var vacio = null;
    fields.forEach(function (f) {
      var mal = !f.value.trim();
      f.setAttribute("aria-invalid", String(mal));
      if (mal && !vacio) vacio = f;
    });
    if (vacio) {
      hint.textContent = "Me falta algún dato. Rellena los tres campos y te contesto.";
      vacio.focus();
      return;
    }
    hint.textContent = "Te abro WhatsApp con el mensaje escrito. Solo tienes que darle a enviar.";
    window.open(waUrl("Hola Dani, soy " + fields[0].value.trim() + ". " + fields[2].value.trim() +
      " (Contacto: " + fields[1].value.trim() + ")"), "_blank", "noopener");
  });
})();
