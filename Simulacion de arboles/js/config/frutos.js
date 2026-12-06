/**
 * Módulo [3/7]: Configuración Paramétrica, Biomecánica y Variabilidad Individual de Especies Frutícolas
 * Incluye geometría 3D (radio en metros y proporción axial), masa, porcentaje de pulpa,
 * umbral crítico de impacto (J), parámetros de deterioro postcosecha y generador estocástico
 * por fruto individual para evitar clones idénticos.
 */
window.App = window.App || {};

window.App.Config = (function () {
  const CATALOGO_INICIAL = {
    mamey: {
      id: "mamey",
      nombre: "Zapote Mamey",
      cientifico: "Pouteria sapota",
      masaPromedioKg: 0.54,        // Rango agronómico: 0.23 - 0.85 kg
      pulpaPorcentaje: 71,         // Rango: 60 - 82%
      cosechaPico: "Febrero – Mayo (Yucatán) / Abril – Julio",
      energiaCriticaImpactoJ: 2.8, // Joules antes de daño interno en pulpa
      tasaAbscisionBase: 14,       // frutos/día por árbol adulto en pico
      kPudricionBase: 0.18,        // día^-1 en suelo a 25 °C y 70% HR
      factorMagulladura: 2.6,      // Multiplicador de deterioro tras impacto
      precioKgMXN: 38,
      colorInmaduro: "#4b6b32",
      colorFruto: "#8d4925",
      colorPulpa: "#e85d35",
      colorPodrido: "#2b1d14",
      radio3D: 0.085,              // Radio ecuatorial en metros para malla 3D
      escalaY: 1.38,               // Proporción elipsoidal alargada
      variacionCalibre: 0.16,      // Desviación estándar relativa de tamaño (±16%)
      deformacionAxial: 0.09,      // Variación de esfericidad/elongación por eje
      variacionDensidad: 0.08,     // Variación interna de densidad de pulpa (±8%)
      notas:
        "Peso medio 230–850 g (60–82% pulpa). Su cáscara corchosa oculta magulladuras internas por golpe contra el suelo, disparando pérdidas postcosecha."
    },
    mango: {
      id: "mango",
      nombre: "Mango Ataulfo",
      cientifico: "Mangifera indica",
      masaPromedioKg: 0.23,        // Rango: 0.18 - 0.28 kg
      pulpaPorcentaje: 69,
      cosechaPico: "Marzo – Junio",
      energiaCriticaImpactoJ: 1.6,
      tasaAbscisionBase: 26,
      kPudricionBase: 0.24,        // Pico climatérico rápido (2-5 días)
      factorMagulladura: 2.9,
      precioKgMXN: 28,
      colorInmaduro: "#3f7a34",
      colorFruto: "#f5b014",
      colorPulpa: "#ffd147",
      colorPodrido: "#362712",
      radio3D: 0.062,
      escalaY: 1.45,
      variacionCalibre: 0.14,
      deformacionAxial: 0.11,
      variacionDensidad: 0.07,
      notas:
        "Peso 180–280 g (69% pulpa). Pico climatérico postcosecha a los 2–5 días; altamente vulnerable a pudrición por humedad y antracnosis (Colletotrichum gloeosporioides)."
    },
    domingo: {
      id: "domingo",
      nombre: "Zapote Domingo",
      cientifico: "Mammea americana L.",
      masaPromedioKg: 0.85,        // Rango: 0.30 - 2.50 kg (promedio 0.60 - 1.10 kg)
      pulpaPorcentaje: 60,         // Rango: 50 - 70%
      cosechaPico: "Mayo – Agosto",
      energiaCriticaImpactoJ: 3.5,
      tasaAbscisionBase: 9,
      kPudricionBase: 0.21,
      factorMagulladura: 2.4,
      precioKgMXN: 34,
      colorInmaduro: "#496333",
      colorFruto: "#6e5233",
      colorPulpa: "#f08c28",
      colorPodrido: "#291e16",
      radio3D: 0.105,
      escalaY: 1.05,
      variacionCalibre: 0.22,      // Alta variabilidad natural (300 g a >1.5 kg)
      deformacionAxial: 0.08,
      variacionDensidad: 0.09,
      notas:
        "Peso 300–2500 g (promedio 600–1100 g; pulpa 50–70%). Su elevada masa genera alta energía potencial m·g·h al caer; fruto altamente perecedero."
    },
    naranja: {
      id: "naranja",
      nombre: "Naranja Agria",
      cientifico: "Citrus aurantium",
      masaPromedioKg: 0.19,
      pulpaPorcentaje: 52,
      cosechaPico: "Noviembre – Marzo (Yucatán)",
      energiaCriticaImpactoJ: 2.2,
      tasaAbscisionBase: 30,
      kPudricionBase: 0.14,
      factorMagulladura: 2.1,
      precioKgMXN: 16,
      colorInmaduro: "#2e6b27",
      colorFruto: "#e66c15",
      colorPulpa: "#ffa726",
      colorPodrido: "#3b321d",
      radio3D: 0.058,
      escalaY: 0.98,
      variacionCalibre: 0.12,
      deformacionAxial: 0.06,
      variacionDensidad: 0.06,
      notas:
        "Abscisión abundante en traspatios y huertos de Yucatán; el contacto prolongado con suelo húmedo favorece hongos en el exocarpio."
    }
  };

  let catalogo = JSON.parse(JSON.stringify(CATALOGO_INICIAL));

  /**
   * Generador gaussiano acotado (Box-Muller) para rasgos biológicos realistas.
   */
  function normalAcotada(media, desvRelativa, minMult = 0.65, maxMult = 1.45) {
    const u1 = Math.max(1e-6, Math.random());
    const u2 = Math.random();
    const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    const factor = 1.0 + z * desvRelativa;
    const factorSeguro = Math.max(minMult, Math.min(maxMult, factor));
    return media * factorSeguro;
  }

  function obtenerTodos() {
    return catalogo;
  }

  function obtenerFruto(id) {
    return catalogo[id] || catalogo.mamey;
  }

  function actualizarParametro(id, clave, valor) {
    if (catalogo[id] && Object.prototype.hasOwnProperty.call(catalogo[id], clave)) {
      catalogo[id][clave] = valor;
    }
  }

  /**
   * Genera los atributos físicos únicos de un fruto individual a partir de su especie:
   * - Forma triaxial (sx, sy, sz) no clonada
   * - Radio real y diámetro en cm
   * - Masa real proporcional al volumen elipsoidal (m = rho * V) + ruido de densidad
   * - Resistencia mecánica individual al impacto y a la pudrición
   */
  function generarVarianteIndividual(id) {
    const sp = obtenerFruto(id);
    const sigmaCalibre = sp.variacionCalibre ?? 0.14;
    const sigmaForma = sp.deformacionAxial ?? 0.08;
    const sigmaDens = sp.variacionDensidad ?? 0.07;

    // 1. Escala global de tamaño y deformación por eje (unos más alargados, otros más achatados)
    const escalaGlobal = normalAcotada(1.0, sigmaCalibre, 0.68, 1.42);
    const sx = normalAcotada(1.0, sigmaForma, 0.84, 1.18);
    const sy = normalAcotada(sp.escalaY || 1.0, sigmaForma, 0.82 * (sp.escalaY || 1.0), 1.22 * (sp.escalaY || 1.0));
    const sz = normalAcotada(1.0, sigmaForma, 0.84, 1.18);

    const radioObjetivo = sp.radio3D * escalaGlobal;

    // 2. Relación de volumen respecto al fruto promedio de la especie
    const volumenRelativo =
      Math.pow(escalaGlobal, 3) * (sx * (sy / (sp.escalaY || 1.0)) * sz);
    const factorDensidad = normalAcotada(1.0, sigmaDens, 0.85, 1.18);
    const masaObjetivoKg = Math.max(0.02, sp.masaPromedioKg * volumenRelativo * factorDensidad);

    // 3. Resistencia individual al golpe y al deterioro postcosecha
    const resistenciaImpactoJ = normalAcotada(sp.energiaCriticaImpactoJ, 0.12, 0.72, 1.32);
    const resistenciaPudricion = normalAcotada(1.0, 0.15, 0.70, 1.35);

    return {
      especieId: sp.id,
      radioObjetivo,
      diametroCm: radioObjetivo * 200 * ((sx + sz) * 0.5),
      formaTriaxial: { sx, sy, sz },
      masaObjetivoKg,
      resistenciaImpactoJ,
      resistenciaPudricion
    };
  }

  function agregarEspecie({ nombre, cientifico, masaPromedioKg, precioKgMXN }) {
    const cleanName = (nombre || "").trim() || "Fruto Personalizado";
    const id =
      "custom_" +
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "_")
        .slice(0, 14) +
      "_" +
      Math.floor(Math.random() * 1000);

    const masa = Math.max(0.05, Number(masaPromedioKg) || 0.45);
    const radioEstimado = Math.min(0.13, Math.max(0.05, 0.045 + Math.cbrt(masa) * 0.055));

    catalogo[id] = {
      id,
      nombre: cleanName,
      cientifico: (cientifico || "").trim() || "Species sp.",
      masaPromedioKg: masa,
      pulpaPorcentaje: 65,
      cosechaPico: "Ciclo configurable",
      energiaCriticaImpactoJ: 2.5,
      tasaAbscisionBase: 16,
      kPudricionBase: 0.19,
      factorMagulladura: 2.5,
      precioKgMXN: Math.max(1, Number(precioKgMXN) || 25),
      colorInmaduro: "#3f7a34",
      colorFruto: "#10b981",
      colorPulpa: "#6ee7b7",
      colorPodrido: "#2e241b",
      radio3D: radioEstimado,
      escalaY: 1.15,
      variacionCalibre: 0.15,
      deformacionAxial: 0.08,
      variacionDensidad: 0.07,
      notas: "Especie personalizada agregada en tiempo real para simulación paramétrica 3D."
    };

    return id;
  }

  function resetearCatalogo() {
    catalogo = JSON.parse(JSON.stringify(CATALOGO_INICIAL));
  }

  return {
    obtenerTodos,
    obtenerFruto,
    actualizarParametro,
    generarVarianteIndividual,
    agregarEspecie,
    resetearCatalogo
  };
})();