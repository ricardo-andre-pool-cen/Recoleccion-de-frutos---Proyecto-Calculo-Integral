/**
 * Módulo [4/7]: Motor Matemático de Cálculo Integral, Cinemática y Postcosecha
 * Implementa:
 *  - Dinámica de impacto (E_k = 1/2 m v^2), deflexión elástica de malla y geometría de cono truncado.
 *  - Tasas instantáneas (kg/día): abscisión r(t), rescate con red s(t) y aprovechamiento sin red m_sin(t).
 *  - Integración numérica definida: Sumas de Riemann (Izquierda, Derecha, Punto Medio), Trapecio y Simpson 1/3.
 *  - Verificación numérica del Teorema Fundamental del Cálculo: F(x) = \int_a^x r(t) dt => F'(x) = r(x).
 */
window.App = window.App || {};

window.App.Math = (function () {
  const GRAVEDAD = 9.81; // m/s^2

  /**
   * Calcula las propiedades físicas de impacto, deflexión elástica y geometría del cono.
   */
  function calcularFisicaRed(fruto, entorno) {
    const alturaCopa = entorno.alturaCopa || 3.4;
    const alturaRedBorde = entorno.alturaRedBorde || 1.15;
    const alturaRedCentro = entorno.alturaRedCentro || 0.55;
    const alturaMediaImpacto = 0.5 * (alturaRedBorde + alturaRedCentro);

    const alturaCaidaSuelo = Math.max(0.8, alturaCopa - fruto.radio3D);
    const alturaCaidaRed = Math.max(0.5, alturaCopa - alturaMediaImpacto);

    const velocidadSuelo = Math.sqrt(2 * GRAVEDAD * alturaCaidaSuelo);
    const energiaCineticaSuelo = 0.5 * fruto.masaPromedioKg * velocidadSuelo * velocidadSuelo;

    const velocidadImpactoRed = Math.sqrt(2 * GRAVEDAD * alturaCaidaRed);
    const energiaImpactoRed = 0.5 * fruto.masaPromedioKg * velocidadImpactoRed * velocidadImpactoRed;

    // Cobertura geométrica respecto al radio de copa del árbol (R_copa = 3.2 m)
    const radioCopa = 3.2;
    const cobertura = Math.min(1, Math.pow(entorno.radioRed / radioCopa, 2));

    // Eficiencia de amortiguamiento combinando ángulo del cono y amortiguamiento viscoso c
    const rad = (entorno.anguloCono * Math.PI) / 180;
    const factorAngulo = 0.88 + 0.08 * Math.sin(2 * rad);
    const cViscoso = entorno.amortiguamiento || 0.88;
    const eficienciaAmortiguamiento = Math.min(0.98, Math.max(0.70, factorAngulo * (0.92 + 0.08 * cViscoso)));

    const energiaResidualRed = energiaImpactoRed * (1 - eficienciaAmortiguamiento);
    const sufreMagulladuraSuelo = energiaCineticaSuelo > fruto.energiaCriticaImpactoJ;
    const sufreMagulladuraRed = energiaResidualRed > fruto.energiaCriticaImpactoJ;

    // Deflexión máxima teórica en el punto de impacto: 1/2 k dy^2 - m g dy - E_imp = 0
    const kRed = Math.max(40, entorno.rigidezRed || 180);
    const mg = fruto.masaPromedioKg * GRAVEDAD;
    const discriminante = mg * mg + 2 * kRed * energiaImpactoRed;
    const deflexionMetros = ((-mg + Math.sqrt(discriminante)) / kRed) * (1.15 - 0.25 * cViscoso);
    const deflexionMaxCm = Math.max(0.5, deflexionMetros * 100);

    // Área lateral del tronco de cono: A = pi * (R + r) * generatriz
    const rTronco = 0.24; // m
    const dr = Math.max(0.1, entorno.radioRed - rTronco);
    const hCono = dr * Math.tan(rad);
    const generatriz = Math.sqrt(dr * dr + hCono * hCono);
    const areaMallaM2 = Math.PI * (entorno.radioRed + rTronco) * generatriz;

    return {
      alturaCaidaSuelo,
      alturaCaidaRed,
      velocidadSuelo,
      energiaCineticaSuelo,
      energiaResidualRed,
      eficienciaAmortiguamiento,
      deflexionMaxCm,
      cobertura,
      sufreMagulladuraSuelo,
      sufreMagulladuraRed,
      areaMallaM2,
      hCono
    };
  }

  /**
   * Tasa instantánea de caída de masa r(t) en kg/día.
   */
  function tasaCaidaR(t, fruto, entorno) {
    const factorTemp = 1 + 0.015 * (entorno.temperatura - 26);
    const modulacionFenologica =
      1 +
      0.32 * Math.sin((2 * Math.PI * t) / 7) +
      0.22 * Math.exp(-0.18 * Math.pow(t - 6.5, 2));
    const tasa = fruto.tasaAbscisionBase * fruto.masaPromedioKg * modulacionFenologica * Math.max(0.5, factorTemp);
    return Math.max(0, tasa);
  }

  /**
   * Tasa efectiva de deterioro k_eff (día^-1) en suelo sin red.
   * Incorpora regla térmica Q10, humedad relativa H y multiplicador por magulladura.
   */
  function calcularKEfectiva(fruto, entorno, fisica) {
    const q10 = Math.pow(1.85, (entorno.temperatura - 25) / 10);
    const factorHumedad = 1 + 1.45 * Math.pow(entorno.humedad / 100, 2);
    const factorGolpe = fisica.sufreMagulladuraSuelo ? fruto.factorMagulladura : 1.15;
    return fruto.kPudricionBase * q10 * factorHumedad * factorGolpe;
  }

  /**
   * Tasa de masa aprovechable SIN red cónica m_sin(t) en kg/día.
   */
  function tasaAprovechableSinRed(t, fruto, entorno, fisica) {
    const r = tasaCaidaR(t, fruto, entorno);
    const kEff = calcularKEfectiva(fruto, entorno, fisica);
    const exposicionSuelo = 1.6 + 0.14 * (t % 5);
    const fraccionSana = Math.exp(-kEff * exposicionSuelo);
    return r * fraccionSana;
  }

  /**
   * Tasa de masa rescatada CON red cónica inteligente s(t) en kg/día.
   */
  function tasaRescatadaConRed(t, fruto, entorno, fisica) {
    const r = tasaCaidaR(t, fruto, entorno);
    const rescatadaEnRed = r * fisica.cobertura * (fisica.sufreMagulladuraRed ? 0.85 : 0.985);
    const fueraDeRed = r * (1 - fisica.cobertura);
    const kEff = calcularKEfectiva(fruto, entorno, fisica);
    const rescatadaFuera = fueraDeRed * Math.exp(-kEff * 1.6);
    return rescatadaEnRed + rescatadaFuera;
  }

  /**
   * Integración numérica definida \int_a^b f(t) dt con n subintervalos.
   */
  function integrar(fn, a, b, n, metodo) {
    const sub = Math.max(2, Math.floor(n));
    const dt = (b - a) / sub;
    let suma = 0;
    const particiones = [];

    if (metodo === "riemann_izq") {
      for (let i = 0; i < sub; i++) {
        const t0 = a + i * dt;
        const h = fn(t0);
        suma += h * dt;
        particiones.push({ t0, t1: t0 + dt, h0: h, h1: h });
      }
    } else if (metodo === "riemann_der") {
      for (let i = 0; i < sub; i++) {
        const t0 = a + i * dt;
        const t1 = t0 + dt;
        const h = fn(t1);
        suma += h * dt;
        particiones.push({ t0, t1, h0: h, h1: h });
      }
    } else if (metodo === "riemann_med") {
      for (let i = 0; i < sub; i++) {
        const t0 = a + i * dt;
        const t1 = t0 + dt;
        const tm = 0.5 * (t0 + t1);
        const h = fn(tm);
        suma += h * dt;
        particiones.push({ t0, t1, h0: h, h1: h });
      }
    } else if (metodo === "trapecio") {
      for (let i = 0; i < sub; i++) {
        const t0 = a + i * dt;
        const t1 = t0 + dt;
        const h0 = fn(t0);
        const h1 = fn(t1);
        suma += 0.5 * (h0 + h1) * dt;
        particiones.push({ t0, t1, h0, h1 });
      }
    } else if (metodo === "simpson") {
      const nPar = sub % 2 === 0 ? sub : sub + 1;
      const hSimp = (b - a) / nPar;
      let acc = fn(a) + fn(b);
      for (let i = 1; i < nPar; i++) {
        const ti = a + i * hSimp;
        acc += (i % 2 === 0 ? 2 : 4) * fn(ti);
      }
      suma = (hSimp / 3) * acc;
      for (let i = 0; i < sub; i++) {
        const t0 = a + i * dt;
        const t1 = t0 + dt;
        particiones.push({ t0, t1, h0: fn(t0), h1: fn(t1) });
      }
    }

    return { valor: suma, dt, particiones };
  }

  /**
   * Evalúa el Teorema Fundamental del Cálculo (Partes 1 y 2):
   * F(x) = \int_a^x r(t) dt  =>  F'(x) = r(x)
   */
  function evaluarTFC(x, a, b, fruto, entorno) {
    const xClamped = Math.min(b, Math.max(a + 0.05, x));
    const fnR = (t) => tasaCaidaR(t, fruto, entorno);

    const Fx = integrar(fnR, a, xClamped, 80, "simpson").valor;
    const Fb = integrar(fnR, a, b, 100, "simpson").valor;

    const eps = 0.001;
    const Fplus = integrar(fnR, a, xClamped + eps, 80, "simpson").valor;
    const Fminus = integrar(fnR, a, Math.max(a, xClamped - eps), 80, "simpson").valor;
    const denom = xClamped - eps >= a ? 2 * eps : eps;
    const derivadaF = (Fplus - Fminus) / denom;
    const rx = fnR(xClamped);
    const errorRelativo = rx > 0 ? Math.abs(derivadaF - rx) / rx : 0;

    return {
      x: xClamped,
      Fx,
      Fb,
      derivadaF,
      rx,
      errorRelativo
    };
  }

  return {
    GRAVEDAD,
    calcularFisicaRed,
    tasaCaidaR,
    calcularKEfectiva,
    tasaAprovechableSinRed,
    tasaRescatadaConRed,
    integrar,
    evaluarTFC
  };
})();