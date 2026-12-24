/* RCD Clinic: interacciones ligeras */
(function () {
  "use strict";

  var WHATSAPP = "34684780066"; // WhatsApp de Dani (+34 684 78 00 66)
  var $ = function (id) { return document.getElementById(id); };
  var waUrl = function (text) { return "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(text); };

  document.documentElement.classList.add("js");
  $("year").textContent = new Date().getFullYear();

  /* ---------- Entradas al hacer scroll (una sola vez) ---------- */
  var reveal = document.querySelectorAll(".stairs, .tried");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -15% 0px" });
    reveal.forEach(function (el) { io.observe(el); });
  } else {
    reveal.forEach(function (el) { el.classList.add("in"); });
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
  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () { elegir(tab); });
    tab.addEventListener("keydown", function (e) {
      var paso = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!paso) return;
      e.preventDefault();
      var next = tabs[(i + paso + tabs.length) % tabs.length];
      elegir(next);
      next.focus();
    });
  });

  /* ---------- Semana: flechas del carrusel ---------- */
  var days = $("days"), prev = $("weekPrev"), next = $("weekNext");
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  function mover(dir) {
    days.scrollBy({ left: dir * days.children[1].offsetWidth, behavior: calm.matches ? "auto" : "smooth" });
  }
  prev.addEventListener("click", function () { mover(-1); });
  next.addEventListener("click", function () { mover(1); });
  if ("IntersectionObserver" in window) {
    var ends = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        (e.target === days.firstElementChild ? prev : next).disabled = e.isIntersecting;
      });
    }, { root: days, threshold: 0.95 });
    ends.observe(days.firstElementChild);
    ends.observe(days.lastElementChild);
  }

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
