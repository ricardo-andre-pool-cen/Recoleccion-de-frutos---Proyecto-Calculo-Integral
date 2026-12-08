/**
 * Módulo [7/7]: Controlador Principal de Interfaz
 * Orquesta:
 *  - Escala del árbol .glb, tasas independientes (aparición, crecimiento, caída) y clima/viento.
 *  - Medición estricta dentro de la Canasta (llenado 0-100%, peso real, calibre promedio y cosecha).
 *  - Monitoreo de retención y pudrición en la red cuando hay baja pendiente o canasta llena.
 *  - Cálculo Integral (Riemann, Trapecio, Simpson 1/3), Teorema Fundamental y exportación CSV.
 */
window.App = window.App || {};

window.App.Controller = (function () {
  const MAX_FEED_ITEMS = 16;

  const state = {
    frutoId: "mamey",
    redActiva: true,
    pausado: false,
    timeScale: 1.0,
    treeScale: 1.0,
    spawnRate: 1.6,      // Brotes nuevos por segundo en leaves_Leaves_0
    growthRate: 0.14,    // Velocidad de crecimiento y maduración
    dropRate: 0.35,      // Tasa base de desprendimiento al madurar
    capacidadCanastaL: 38,
    tfcX: 7.0,
    entorno: {
      alturaCopa: 3.9,
      alturaRedCentro: 1.30,
      alturaRedBorde: 2.65,
      radioRed: 2.8,
      anguloCono: 32,
      rigidezRed: 180,
      amortiguamiento: 0.88,
      temperatura: 31,
      humedad: 78,
      velocidadViento: 1.4
    },
    integracion: {
      a: 0,
      b: 14,
      n: 14,
      metodo: "riemann_med"
    }
  };

  let cosechasRealizadas = 0;

  function actualizarAlturaBordeEntorno() {
    const rad = (state.entorno.anguloCono * Math.PI) / 180;
    const dr = Math.max(0.1, state.entorno.radioRed - App.Cloth3D.R_TRONCO);
    state.entorno.alturaRedBorde = state.entorno.alturaRedCentro + dr * Math.tan(rad);
  }
  document.addEventListener("DOMContentLoaded", () => {
    const btnOcultar = document.getElementById("btnToggleAllUi");
    const btnMostrar = document.getElementById("btnShowUiFloating");

    const aplicarEstadoUi = (ocultar) => {
      document.body.classList.toggle("ui-hidden", ocultar);
      if (btnMostrar) btnMostrar.classList.toggle("hidden", !ocultar);
    };

    if (btnOcultar) {
      btnOcultar.addEventListener("click", (e) => {
        e.preventDefault();
        aplicarEstadoUi(true);
      });
    }
    if (btnMostrar) {
      btnMostrar.addEventListener("click", (e) => {
        e.preventDefault();
        aplicarEstadoUi(false);
      });
    }
  });
  /* =========================================================
     1. ETIQUETAS DEL MONITOR DE CANASTA EN EL CELULAR IoT
     ========================================================= */
  function inicializarEtiquetasCanasta() {
    const heroLbl = document.querySelector(".app-hero-lbl");
    if (heroLbl) {
      heroLbl.textContent = "Canasta · Peso Neto Medido";
    }

    const kpiSpans = document.querySelectorAll(".app-kpis .kpi-box span");
    if (kpiSpans.length >= 3) {
      kpiSpans[0].textContent = "Sanos";
      kpiSpans[1].textContent = "Magullados";
      kpiSpans[2].textContent = "Podridos";
    }

    const specLabels = document.querySelectorAll(".app-specs li span");
    if (specLabels.length >= 4) {
      specLabels[0].textContent = "Cultivo / Calibre Ø:";
      specLabels[1].textContent = "Llenado Canasta:";
      specLabels[2].textContent = "En Red (tránsito):";
      specLabels[3].textContent = "Histórico Cosechado:";
    }
  }

  /* =========================================================
     2. SELECTOR DE ESPECIES Y SLIDERS
     ========================================================= */
  function poblarSelectorFrutos() {
    const selectEl = document.getElementById("selectFruto");
    if (!selectEl) return;

    const catalogo = App.Config.obtenerTodos();
    selectEl.innerHTML = "";
    Object.values(catalogo).forEach((fruto) => {
      const opt = document.createElement("option");
      opt.value = fruto.id;
      opt.textContent = `${fruto.nombre} (${fruto.cientifico})`;
      if (fruto.id === state.frutoId) opt.selected = true;
      selectEl.appendChild(opt);
    });
  }

  function sincronizarSlidersFruto(fruto) {
    document.getElementById("frutoNotaCientifica").textContent =
      `Cosecha pico: ${fruto.cosechaPico}. ${fruto.notas}`;

    document.getElementById("inputMasa").value = fruto.masaPromedioKg;
    document.getElementById("valMasa").textContent = Number(fruto.masaPromedioKg).toFixed(2);

    document.getElementById("inputPulpa").value = fruto.pulpaPorcentaje;
    document.getElementById("valPulpa").textContent = fruto.pulpaPorcentaje;

    document.getElementById("inputAbscision").value = fruto.tasaAbscisionBase;
    document.getElementById("valAbscision").textContent = fruto.tasaAbscisionBase;

    document.getElementById("inputEnergiaCrit").value = fruto.energiaCriticaImpactoJ;
    document.getElementById("valEnergiaCrit").textContent = Number(fruto.energiaCriticaImpactoJ).toFixed(1);

    document.getElementById("inputKPudricion").value = fruto.kPudricionBase;
    document.getElementById("valKPudricion").textContent = Number(fruto.kPudricionBase).toFixed(2);

    document.getElementById("inputPrecio").value = fruto.precioKgMXN;
    document.getElementById("valPrecio").textContent = fruto.precioKgMXN;
  }

  function agregarEventoFeed(evento) {
    const feed = document.getElementById("appEventFeed");
    if (!feed) return;

    const ahora = new Date();
    const hora = ahora.toTimeString().slice(0, 5);
    const item = document.createElement("div");
    item.className = `feed-item ${evento.tipo}`;
    item.textContent = `[${hora}] ${evento.texto}`;

    feed.prepend(item);
    while (feed.children.length > MAX_FEED_ITEMS) {
      feed.removeChild(feed.lastChild);
    }
  }

  /* =========================================================
     3. GRÁFICA DE CÁLCULO INTEGRAL EN SLIDE 3
     ========================================================= */
  function dibujarGraficaIntegral(resultadosMath) {
    const canvas = document.getElementById("integralCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;

    const padL = 36;
    const padR = 12;
    const padT = 22;
    const padB = 24;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    ctx.clearRect(0, 0, W, H);

    const a = state.integracion.a;
    const b = Math.max(a + 1, state.integracion.b);
    const fruto = App.Config.obtenerFruto(state.frutoId);
    const fisica = App.Math.calcularFisicaRed(fruto, state.entorno);

    let maxY = 1;
    const muestras = 90;
    for (let i = 0; i <= muestras; i++) {
      const t = a + (i / muestras) * (b - a);
      const val = App.Math.tasaCaidaR(t, fruto, state.entorno);
      if (val > maxY) maxY = val;
    }
    maxY *= 1.18;

    const toX = (t) => padL + ((t - a) / (b - a)) * plotW;
    const toY = (y) => padT + plotH - (y / maxY) * plotH;

    ctx.strokeStyle = "rgba(51, 65, 85, 0.55)";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#94a3b8";
    ctx.font = "10px sans-serif";

    for (let g = 0; g <= 3; g++) {
      const yVal = (g / 3) * maxY;
      const py = toY(yVal);
      ctx.beginPath();
      ctx.moveTo(padL, py);
      ctx.lineTo(W - padR, py);
      ctx.stroke();
      ctx.fillText(yVal.toFixed(1), 4, py + 3);
    }

    const ticksX = Math.min(7, b - a);
    for (let k = 0; k <= ticksX; k++) {
      const tVal = a + (k / ticksX) * (b - a);
      const px = toX(tVal);
      ctx.fillText(`d${tVal.toFixed(0)}`, px - 7, H - 7);
    }

    const particiones = resultadosMath.intRescatada.particiones;
    ctx.fillStyle = "rgba(16, 185, 129, 0.24)";
    ctx.strokeStyle = "rgba(16, 185, 129, 0.72)";
    ctx.lineWidth = 1;

    particiones.forEach((p) => {
      const x0 = toX(p.t0);
      const x1 = toX(p.t1);
      const y0 = toY(p.h0);
      const y1 = toY(p.h1);
      const yBase = toY(0);

      ctx.beginPath();
      ctx.moveTo(x0, yBase);
      ctx.lineTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1, yBase);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    function trazarCurva(fn, color, dash = []) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.setLineDash(dash);
      ctx.beginPath();
      for (let i = 0; i <= muestras; i++) {
        const t = a + (i / muestras) * (b - a);
        const px = toX(t);
        const py = toY(fn(t));
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    trazarCurva((t) => App.Math.tasaCaidaR(t, fruto, state.entorno), "#38bdf8");
    trazarCurva((t) => App.Math.tasaRescatadaConRed(t, fruto, state.entorno, fisica), "#10b981");
    trazarCurva((t) => App.Math.tasaAprovechableSinRed(t, fruto, state.entorno, fisica), "#ef4444", [4, 3]);

    const xTfc = Math.min(b, Math.max(a, state.tfcX));
    const pxTfc = toX(xTfc);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(pxTfc, padT);
    ctx.lineTo(pxTfc, padT + plotH);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = "9.5px sans-serif";
    ctx.fillStyle = "#38bdf8";
    ctx.fillText("— r(t) Total", padL + 4, 13);
    ctx.fillStyle = "#34d399";
    ctx.fillText("— s(t) Con Red", padL + 78, 13);
    ctx.fillStyle = "#f87171";
    ctx.fillText("-- Sin Red", padL + 162, 13);
    ctx.fillStyle = "#fbbf24";
    ctx.fillText("| x (TFC)", padL + 225, 13);
  }

  /* =========================================================
     4. TELEMETRÍA VIVA (MEDICIÓN ESTRICTA EN CANASTA)
     ========================================================= */
  function actualizarTelemetriaViva(fisicaTeorica) {
    const fruto = App.Config.obtenerFruto(state.frutoId);
    const stats = App.Scene3D.obtenerEstadisticas();
    const deflViva = App.Cloth3D.obtenerDeflexionMaximaCm();

    // Píldora inferior de física 3D
    document.getElementById("physVelSuelo").textContent = `${fisicaTeorica.velocidadSuelo.toFixed(2)} m/s`;
    document.getElementById("physEkSuelo").textContent = `${fisicaTeorica.energiaCineticaSuelo.toFixed(2)} J`;
    document.getElementById("physEkRed").textContent = `${fisicaTeorica.energiaResidualRed.toFixed(2)} J`;
    document.getElementById("physDeflexion").textContent =
      `${deflViva.toFixed(1)} cm (máx ${fisicaTeorica.deflexionMaxCm.toFixed(1)})`;
    document.getElementById("physAmort").textContent =
      `${(fisicaTeorica.eficienciaAmortiguamiento * 100).toFixed(0)}%`;

    // Contadores de botones de cosecha de canasta
    const countCanasta = stats.canastaTotal || 0;
    const hudEl = document.getElementById("hudCountCanasta");
    const slideEl = document.getElementById("slideCountCanasta");
    if (hudEl) hudEl.textContent = countCanasta;
    if (slideEl) slideEl.textContent = countCanasta;

    // Pantalla del Celular IoT: SOLO lo medido dentro de la CANASTA
    const kgNeto = stats.kgCanastaNeto || 0;
    const kgAprov = stats.kgCanastaAprovechable || 0;
    const valorCanastaMXN = kgAprov * fruto.precioKgMXN;
    const pctLlenado = Math.round(stats.porcentajeLlenado || 0);

    document.getElementById("appKgSalvados").textContent = `${kgNeto.toFixed(2)} kg`;
    document.getElementById("appAhorroMXN").textContent =
      `${countCanasta} frutos · Valor útil: $${valorCanastaMXN.toFixed(2)} MXN`;

    // KPIs exclusivos de la canasta
    document.getElementById("appConteoSanos").textContent = stats.sanos || 0;
    document.getElementById("appConteoDanados").textContent = stats.magullados || 0;
    document.getElementById("appConteoPodridos").textContent = stats.podridos || 0;

    // Especificaciones de la canasta y estado de la red
    const calStr = countCanasta > 0 ? ` · Ø ${stats.calibrePromedioCm.toFixed(1)} cm` : "";
    document.getElementById("appEspecie").textContent = `${fruto.nombre}${calStr}`;
    document.getElementById("appEnMallaAhora").textContent =
      `${pctLlenado}% (${stats.volumenCanastaLitros.toFixed(1)} / ${state.capacidadCanastaL} L)`;
    document.getElementById("appCobertura").textContent =
      `${stats.enRedActual || 0} frutos (${stats.podridosEnRed || 0} podridos)`;
    document.getElementById("appRiesgo").textContent =
      `${(stats.cosechadoHistoricoKg || 0).toFixed(2)} kg`;

    // Diagnóstico operativo en tiempo real
    const alertText = document.getElementById("appAlertText");
    if (pctLlenado >= 100) {
      alertText.textContent =
        `¡CANASTA LLENA AL 100% (${kgNeto.toFixed(2)} kg)! Los frutos se están represando y pudriendo en la red. Presiona "Cosechar Canasta".`;
    } else if ((stats.podridosEnRed || 0) > 0) {
      alertText.textContent =
        `Alerta de merma en red: ${stats.podridosEnRed} frutos podridos (${stats.kgPerdidosEnRed.toFixed(2)} kg) por retención. Aumenta el ángulo θ de la red.`;
    } else if (!state.redActiva) {
      alertText.textContent =
        "Red plegada: solo entran a canasta los frutos que caen directamente en su boca.";
    } else {
      alertText.textContent =
        `Canasta al ${pctLlenado}% · Árbol: ${stats.enArbolActual} frutos · T=${state.entorno.temperatura}°C, H=${state.entorno.humedad}%.`;
    }
  }

  function recalcularTodo() {
    actualizarAlturaBordeEntorno();
    const fruto = App.Config.obtenerFruto(state.frutoId);
    const fisica = App.Math.calcularFisicaRed(fruto, state.entorno);

    const a = state.integracion.a;
    const b = Math.max(a + 1, state.integracion.b);
    const n = state.integracion.n;
    const metodo = state.integracion.metodo;

    const fnR = (t) => App.Math.tasaCaidaR(t, fruto, state.entorno);
    const fnS = (t) => App.Math.tasaRescatadaConRed(t, fruto, state.entorno, fisica);
    const fnSin = (t) => App.Math.tasaAprovechableSinRed(t, fruto, state.entorno, fisica);

    const intTotal = App.Math.integrar(fnR, a, b, n, metodo);
    const intRescatada = App.Math.integrar(fnS, a, b, n, metodo);
    const intSinRed = App.Math.integrar(fnSin, a, b, n, metodo);

    const compIzq = App.Math.integrar(fnR, a, b, n, "riemann_izq").valor;
    const compDer = App.Math.integrar(fnR, a, b, n, "riemann_der").valor;
    const compSimp = App.Math.integrar(fnR, a, b, n, "simpson").valor;

    const tfc = App.Math.evaluarTFC(state.tfcX, a, b, fruto, state.entorno);

    document.getElementById("geoSummary").innerHTML =
      `Cobertura de copa: <strong>${(fisica.cobertura * 100).toFixed(0)}%</strong> · ` +
      `Altura cono: <strong>${fisica.hCono.toFixed(2)} m</strong> · ` +
      `Malla: <strong>${fisica.areaMallaM2.toFixed(2)} m²</strong> · ` +
      `Deflexión pico: <strong>${fisica.deflexionMaxCm.toFixed(1)} cm</strong>`;

    const totalKg = intTotal.valor;
    const rescatadaKg = intRescatada.valor;
    const sinRedKg = intSinRed.valor;
    const mermaEvitadaKg = Math.max(0, rescatadaKg - sinRedKg);
    const pulpaNetaKg = rescatadaKg * (fruto.pulpaPorcentaje / 100);
    const pctExtra = sinRedKg > 0 ? ((rescatadaKg - sinRedKg) / sinRedKg) * 100 : 0;

    document.getElementById("badgeDeltaT").textContent = `Δt = ${intRescatada.dt.toFixed(2)} d`;
    document.getElementById("resTotalCaida").textContent = `${totalKg.toFixed(2)} kg`;
    document.getElementById("resRiemannComp").textContent =
      `Izq: ${compIzq.toFixed(1)} | Der: ${compDer.toFixed(1)} | Simp: ${compSimp.toFixed(1)} kg`;

    document.getElementById("resRescatada").textContent = `${rescatadaKg.toFixed(2)} kg`;
    document.getElementById("resPulpaRescatada").textContent =
      `Pulpa neta (${fruto.pulpaPorcentaje}%): ${pulpaNetaKg.toFixed(2)} kg`;

    document.getElementById("resMermaEvitada").textContent = `${mermaEvitadaKg.toFixed(2)} kg`;
    document.getElementById("resPorcentajeEvitado").textContent =
      `+${pctExtra.toFixed(1)}% vs. recolección en suelo`;

    document.getElementById("valTfcX").textContent = tfc.x.toFixed(1);
    document.getElementById("tfcValues").innerHTML =
      `<span>Acumulado <i>F</i>(${tfc.x.toFixed(1)}) = ∫<sub>${a}</sub><sup>${tfc.x.toFixed(1)}</sup> <i>r</i>(<i>t</i>) d<i>t</i> = <strong>${tfc.Fx.toFixed(2)} kg</strong></span>` +
      `<span>Derivada <i>F</i>'(${tfc.x.toFixed(1)}) = <strong>${tfc.derivadaF.toFixed(3)} kg/día</strong></span>` +
      `<span>Tasa <i>r</i>(${tfc.x.toFixed(1)}) = <strong>${tfc.rx.toFixed(3)} kg/día</strong> (Error: ${(tfc.errorRelativo * 100).toFixed(4)}%)</span>`;

    dibujarGraficaIntegral({
      intTotal,
      intRescatada,
      intSinRed,
      compIzq,
      compDer,
      compSimp,
      tfc
    });

    actualizarTelemetriaViva(fisica);
    return fisica;
  }

  /* =========================================================
     5. EXPORTACIÓN CSV
     ========================================================= */
  function exportarCSV() {
    const fruto = App.Config.obtenerFruto(state.frutoId);
    const fisica = App.Math.calcularFisicaRed(fruto, state.entorno);
    const a = state.integracion.a;
    const b = Math.max(a + 1, state.integracion.b);

    let csv = "Dia_t,Tasa_Captura_Red_s(t)_kg_dia,Acumulado_Red_kg,Temperatura_C,Humedad_HR\n";
    let acumulado = 0;
    for (let t = a; t <= b; t += 1) {
      const s = App.Math.tasaRescatadaConRed(t, fruto, state.entorno, fisica);
      acumulado += s;
      csv += `${t},${s.toFixed(4)},${acumulado.toFixed(4)},${state.entorno.temperatura},${state.entorno.humedad}\n`;
    }

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cosecha_canasta_${fruto.id}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  /* =========================================================
     6. ACCIONES DE COSECHA Y ENLACE DE CONTROLES UI
     ========================================================= */
  function ejecutarCosechaCanasta() {
    const res = App.Scene3D.cosecharCanasta();
    if (res.retirados > 0) {
      cosechasRealizadas += 1;
      agregarEventoFeed({
        tipo: "ok",
        texto: `Cosecha #${cosechasRealizadas}: ${res.retirados} frutos (${res.kgCosechados.toFixed(2)} kg útiles) retirados de la canasta.`
      });
    } else {
      agregarEventoFeed({
        tipo: "warn",
        texto: "Canasta vacía: aún no han ingresado frutos desde la boca de la red."
      });
    }
    recalcularTodo();
  }

  function enlazarEventos() {
    

    const tabs = document.querySelectorAll(".slide-tab");
    const panes = document.querySelectorAll(".slide-pane");

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        tabs.forEach((t) => t.classList.remove("active"));
        panes.forEach((p) => p.classList.remove("active"));

        tab.classList.add("active");
        const targetPane = document.getElementById(tab.dataset.target);
        if (targetPane) targetPane.classList.add("active");

        if (tab.dataset.target === "slideCalculo") {
          recalcularTodo();
        }
      });
    });

    const drawer = document.getElementById("slideDrawer");
    document.getElementById("btnToggleDrawer").addEventListener("click", () => {
      drawer.classList.toggle("open");
    });

    const phone = document.getElementById("phoneSimulator");
    document.getElementById("btnTogglePhone").addEventListener("click", () => {
      phone.classList.toggle("hidden");
    });

    // Velocidad de simulación
    document.getElementById("inputTimeScale").addEventListener("input", (e) => {
      state.timeScale = parseFloat(e.target.value);
      document.getElementById("valTimeScale").textContent = `${state.timeScale.toFixed(1)}x`;
    });

    // Escala del modelo .glb del árbol
    const treeScaleEl = document.getElementById("inputTreeScale");
    if (treeScaleEl) {
      treeScaleEl.addEventListener("input", (e) => {
        state.treeScale = parseFloat(e.target.value);
        document.getElementById("valTreeScale").textContent = `${state.treeScale.toFixed(2)}x`;
        App.Scene3D.setTreeScale(state.treeScale, state.entorno);
        recalcularTodo();
      });
    }

    // Tasa independiente de aparición de brotes (spawnRate)
    document.getElementById("inputSpawnRate").addEventListener("input", (e) => {
      state.spawnRate = parseFloat(e.target.value);
      document.getElementById("valSpawnRate").textContent = `${state.spawnRate.toFixed(2)} brotes/s`;
    });

    // Tasa independiente de crecimiento y maduración (growthRate)
    const growthEl = document.getElementById("inputGrowthRate");
    if (growthEl) {
      growthEl.addEventListener("input", (e) => {
        state.growthRate = parseFloat(e.target.value);
        document.getElementById("valGrowthRate").textContent = `${state.growthRate.toFixed(2)} /s`;
      });
    }

    // Tasa independiente de caída por madurez/abscisión (dropRate)
    const dropEl = document.getElementById("inputDropRate");
    if (dropEl) {
      dropEl.addEventListener("input", (e) => {
        state.dropRate = parseFloat(e.target.value);
        document.getElementById("valDropRate").textContent = `${state.dropRate.toFixed(2)} /s`;
      });
    }

    // Viento ambiental
    const windEl = document.getElementById("inputViento");
    if (windEl) {
      windEl.addEventListener("input", (e) => {
        state.entorno.velocidadViento = parseFloat(e.target.value);
        document.getElementById("valViento").textContent = `${state.entorno.velocidadViento.toFixed(1)} m/s`;
      });
    }

    // Capacidad de la canasta (Litros)
    const capEl = document.getElementById("inputCapacidadCanasta");
    if (capEl) {
      capEl.addEventListener("change", (e) => {
        state.capacidadCanastaL = Math.max(10, Math.min(200, parseInt(e.target.value, 10) || 38));
        e.target.value = state.capacidadCanastaL;
        App.Scene3D.setCapacidadCanasta(state.capacidadCanastaL);
        recalcularTodo();
      });
    }

    // Botones de cosechar/vaciar canasta y limpiar atascos de red
    document.getElementById("btnCosecharCanasta").addEventListener("click", ejecutarCosechaCanasta);
    document.getElementById("btnCosecharCanastaSlide").addEventListener("click", ejecutarCosechaCanasta);

    const btnLimpiarRed = document.getElementById("btnLimpiarMermaRed");
    if (btnLimpiarRed) {
      btnLimpiarRed.addEventListener("click", () => {
        const retirados = App.Scene3D.vaciarRed();
        agregarEventoFeed({
          tipo: "warn",
          texto: `Limpieza de red: ${retirados} frutos retenidos/podridos retirados de la malla.`
        });
        recalcularTodo();
      });
    }

    // Selector de fruto
    const selectFruto = document.getElementById("selectFruto");
    selectFruto.addEventListener("change", (e) => {
      state.frutoId = e.target.value;
      sincronizarSlidersFruto(App.Config.obtenerFruto(state.frutoId));
      recalcularTodo();
    });

    const mapSlidersFruto = [
      { id: "inputMasa", key: "masaPromedioKg", valId: "valMasa", dec: 2 },
      { id: "inputPulpa", key: "pulpaPorcentaje", valId: "valPulpa", dec: 0 },
      { id: "inputAbscision", key: "tasaAbscisionBase", valId: "valAbscision", dec: 0 },
      { id: "inputEnergiaCrit", key: "energiaCriticaImpactoJ", valId: "valEnergiaCrit", dec: 1 },
      { id: "inputKPudricion", key: "kPudricionBase", valId: "valKPudricion", dec: 2 },
      { id: "inputPrecio", key: "precioKgMXN", valId: "valPrecio", dec: 0 }
    ];

    mapSlidersFruto.forEach((item) => {
      document.getElementById(item.id).addEventListener("input", (e) => {
        const val = parseFloat(e.target.value);
        document.getElementById(item.valId).textContent = val.toFixed(item.dec);
        App.Config.actualizarParametro(state.frutoId, item.key, val);
        recalcularTodo();
      });
    });

    document.getElementById("btnAddFruto").addEventListener("click", () => {
      const nombre = document.getElementById("newFrutoNombre").value;
      const cientifico = document.getElementById("newFrutoCientifico").value;
      const masa = document.getElementById("newFrutoMasa").value;
      const precio = document.getElementById("newFrutoPrecio").value;
      if (!nombre.trim()) return;

      const nuevoId = App.Config.agregarEspecie({
        nombre,
        cientifico,
        masaPromedioKg: masa,
        precioKgMXN: precio
      });
      state.frutoId = nuevoId;
      poblarSelectorFrutos();
      sincronizarSlidersFruto(App.Config.obtenerFruto(state.frutoId));
      recalcularTodo();
    });

    // Sliders de geometría 3D, elasticidad y clima
    document.getElementById("inputRadioRed").addEventListener("input", (e) => {
      state.entorno.radioRed = parseFloat(e.target.value);
      document.getElementById("valRadioRed").textContent = state.entorno.radioRed.toFixed(1);
      actualizarAlturaBordeEntorno();
      App.Scene3D.reconstruirRed(state.entorno);
      recalcularTodo();
    });

    document.getElementById("inputAnguloCono").addEventListener("input", (e) => {
      state.entorno.anguloCono = parseFloat(e.target.value);
      document.getElementById("valAnguloCono").textContent = state.entorno.anguloCono;
      actualizarAlturaBordeEntorno();
      App.Scene3D.reconstruirRed(state.entorno);
      recalcularTodo();
    });

    document.getElementById("inputRigidezRed").addEventListener("input", (e) => {
      state.entorno.rigidezRed = parseFloat(e.target.value);
      document.getElementById("valRigidezRed").textContent = state.entorno.rigidezRed;
      recalcularTodo();
    });

    document.getElementById("inputAmortiguamiento").addEventListener("input", (e) => {
      state.entorno.amortiguamiento = parseFloat(e.target.value);
      document.getElementById("valAmortiguamiento").textContent = state.entorno.amortiguamiento.toFixed(2);
      recalcularTodo();
    });

    document.getElementById("inputTemp").addEventListener("input", (e) => {
      state.entorno.temperatura = parseFloat(e.target.value);
      document.getElementById("valTemp").textContent = state.entorno.temperatura;
      recalcularTodo();
    });

    document.getElementById("inputHumedad").addEventListener("input", (e) => {
      state.entorno.humedad = parseFloat(e.target.value);
      document.getElementById("valHumedad").textContent = state.entorno.humedad;
      recalcularTodo();
    });

    // Cálculo Integral
    document.getElementById("inputLimiteA").addEventListener("change", (e) => {
      state.integracion.a = Math.max(0, parseInt(e.target.value, 10) || 0);
      const tfcSlider = document.getElementById("inputTfcX");
      tfcSlider.min = state.integracion.a + 0.5;
      if (state.tfcX < state.integracion.a + 0.5) state.tfcX = state.integracion.a + 0.5;
      recalcularTodo();
    });

    document.getElementById("inputLimiteB").addEventListener("change", (e) => {
      state.integracion.b = Math.max(state.integracion.a + 1, parseInt(e.target.value, 10) || 14);
      const tfcSlider = document.getElementById("inputTfcX");
      tfcSlider.max = state.integracion.b;
      if (state.tfcX > state.integracion.b) state.tfcX = state.integracion.b;
      recalcularTodo();
    });

    document.getElementById("inputSubintervalos").addEventListener("input", (e) => {
      state.integracion.n = parseInt(e.target.value, 10);
      document.getElementById("valSubintervalos").textContent = state.integracion.n;
      recalcularTodo();
    });

    document.getElementById("selectMetodo").addEventListener("change", (e) => {
      state.integracion.metodo = e.target.value;
      recalcularTodo();
    });

    document.getElementById("inputTfcX").addEventListener("input", (e) => {
      state.tfcX = parseFloat(e.target.value);
      recalcularTodo();
    });
    
    // Botones superiores
    const btnToggleRed = document.getElementById("btnToggleRed");
    const sensorBadge = document.getElementById("sensorStatusBadge");
    btnToggleRed.addEventListener("click", () => {
      state.redActiva = !state.redActiva;
      App.Scene3D.setRedVisible(state.redActiva);

      if (state.redActiva) {
        btnToggleRed.textContent = "🟢 Red Cónica: ACTIVA";
        btnToggleRed.classList.remove("off");
        sensorBadge.textContent = "● ACTIVO";
        sensorBadge.classList.remove("offline");
        agregarEventoFeed({
          tipo: "ok",
          texto: "Red cónica desplegada: canalizando frutos hacia la canasta."
        });
      } else {
        btnToggleRed.textContent = "🔴 Red Cónica: DESACTIVADA";
        btnToggleRed.classList.add("off");
        sensorBadge.textContent = "● SIN RED";
        sensorBadge.classList.add("offline");
        agregarEventoFeed({
          tipo: "warn",
          texto: "Red desactivada: los frutos caen fuera de la canasta y se descartan."
        });
      }
      recalcularTodo();
    });

    document.getElementById("btnCamReset").addEventListener("click", () => {
      App.Scene3D.centrarCamara();
    });

    const btnPause = document.getElementById("btnPauseSim");
    btnPause.addEventListener("click", () => {
      state.pausado = !state.pausado;
      btnPause.textContent = state.pausado ? "▶ Reanudar" : "⏸ Pausar";
    });

    document.getElementById("btnResetSim").addEventListener("click", () => {
      App.Scene3D.resetear();
      cosechasRealizadas = 0;
      document.getElementById("appEventFeed").innerHTML = "";
      recalcularTodo();
    });

    document.getElementById("btnExportCSV").addEventListener("click", exportarCSV);
  }

  /* =========================================================
     7. ARRANQUE DEL SISTEMA Y BUCLE DE RENDERIZADO
     ========================================================= */
  async function iniciar() {

    function enlazarToggleInterfaz() {
    const btnToggleAllUi = document.getElementById("btnToggleAllUi");
    const btnShowUiFloating = document.getElementById("btnShowUiFloating");

    function setUiVisible(visible) {
      document.body.classList.toggle("ui-hidden", !visible);
      if (btnShowUiFloating) {
        btnShowUiFloating.classList.toggle("hidden", visible);
      }
    }

    if (btnToggleAllUi) {
      btnToggleAllUi.onclick = () => setUiVisible(false);
    }
    if (btnShowUiFloating) {
      btnShowUiFloating.onclick = () => setUiVisible(true);
    }
  }
    actualizarAlturaBordeEntorno();
    inicializarEtiquetasCanasta();
    poblarSelectorFrutos();
    sincronizarSlidersFruto(App.Config.obtenerFruto(state.frutoId));

    const container3D = document.getElementById("canvas3dContainer");
    await App.Scene3D.iniciar(container3D, state);

    enlazarEventos();
    let fisicaActual = recalcularTodo();

    let lastTime = performance.now();
    let telemetryTimer = 0;

    function loop(now) {
      const dtReal = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      App.Scene3D.actualizar(dtReal, state, {
        onEventoCaida: (evento) => {
          agregarEventoFeed(evento);
        },
        onCanastaLlena: (stats) => {
          agregarEventoFeed({
            tipo: "bad",
            texto: `¡Canasta llena al 100% (${stats.kgCanastaNeto.toFixed(2)} kg)! Presiona Cosechar Canasta para evitar atasco en red.`
          });
        }
      });

      App.Scene3D.renderizar();

      telemetryTimer += dtReal;
      if (telemetryTimer >= 0.12) {
        telemetryTimer = 0;
        const fruto = App.Config.obtenerFruto(state.frutoId);
        fisicaActual = App.Math.calcularFisicaRed(fruto, state.entorno);
        actualizarTelemetriaViva(fisicaActual);
      }

      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  document.addEventListener("DOMContentLoaded", iniciar);

  return { state, recalcularTodo };
})();