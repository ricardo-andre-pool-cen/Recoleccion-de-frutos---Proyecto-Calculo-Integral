/**
 * Módulo [5/7]: Simulación Física 3D Masa-Resorte de la Red Cónica Deformable
 * Implementa:
 *  - Malla cónica truncada en coordenadas polares (anillos radiales × sectores angulares).
 *  - Sistema de resortes estructurales (radiales, circunferenciales y de corte) + amortiguamiento viscoso.
 *  - Deformación local y ondas elásticas propagadas al recibir el impacto de un fruto.
 *  - Interpolación bilineal de altura Y(x, z) y gradiente de pendiente para que los frutos
 *    rueden físicamente sobre la malla deformada hacia el sensor central.
 */
window.App = window.App || {};

window.App.Cloth3D = (function () {
  const N_RINGS = 15;     // Anillos desde el collar central (i=0) hasta el borde exterior (i=N_RINGS-1)
  const N_SECTORS = 40;   // Subdivisiones angulares alrededor del tronco
  const R_TRONCO = 0.24;  // Radio del collar central IoT (metros)
  const NUM_POSTES = 6;   // Postes perimetrales de soporte

  let nodos = [];
  let resortes = [];
  let grupoRed = null;
  let mallaSuperficie = null;
  let mallaWireframe = null;
  let postesGrupo = null;
  let collarCentral = null;

  let radioActual = 2.8;
  let anguloActual = 32;
  let alturaCentroActual = 0.55;
  let alturaBordeActual = 2.15;
  let deflexionMaxCm = 0;

  /**
   * Calcula la altura Y en reposo de un nodo en el anillo i.
   */
  function calcularYReposo(radioNodo, radioRed, anguloGrados, alturaCentro) {
    const rad = (anguloGrados * Math.PI) / 180;
    return alturaCentro + Math.max(0, radioNodo - R_TRONCO) * Math.tan(rad);
  }

  /**
   * Inicializa los nodos y la topología de resortes de la red cónica.
   */
  function construirTopologia(entorno) {
    radioActual = entorno.radioRed || 2.8;
    anguloActual = entorno.anguloCono || 32;
    alturaCentroActual = entorno.alturaRedCentro || 0.55;
    alturaBordeActual = calcularYReposo(radioActual, radioActual, anguloActual, alturaCentroActual);

    nodos = [];
    resortes = [];

    for (let i = 0; i < N_RINGS; i++) {
      const fracR = i / (N_RINGS - 1);
      const r = R_TRONCO + fracR * (radioActual - R_TRONCO);
      const y0 = calcularYReposo(r, radioActual, anguloActual, alturaCentroActual);

      for (let j = 0; j < N_SECTORS; j++) {
        const theta = (j / N_SECTORS) * Math.PI * 2;
        const x0 = r * Math.cos(theta);
        const z0 = r * Math.sin(theta);

        // El anillo interior (collar IoT) y los puntos anclados a postes están fijos;
        // el resto del borde exterior tiene ligera elasticidad de cable tensor.
        const esAnilloInterior = i === 0;
        const esAnilloExterior = i === N_RINGS - 1;
        const pasoPoste = N_SECTORS / NUM_POSTES;
        const distPoste = Math.min(
          j % pasoPoste,
          pasoPoste - (j % pasoPoste)
        );
        const esAnclajePoste = esAnilloExterior && distPoste < 0.6;

        nodos.push({
          i,
          j,
          theta,
          r0: r,
          x0,
          y0,
          z0,
          x: x0,
          y: y0,
          z: z0,
          vy: 0,
          fy: 0,
          fijo: esAnilloInterior || esAnclajePoste,
          rigidezBorde: esAnilloExterior && !esAnclajePoste ? 2.4 : 0
        });
      }
    }

    const idx = (i, j) => i * N_SECTORS + ((j + N_SECTORS) % N_SECTORS);

    for (let i = 0; i < N_RINGS; i++) {
      for (let j = 0; j < N_SECTORS; j++) {
        const a = idx(i, j);

        // 1. Resorte radial hacia el anillo siguiente
        if (i < N_RINGS - 1) {
          const b = idx(i + 1, j);
          resortes.push({ a, b, factorK: 1.0 });
        }

        // 2. Resorte circunferencial (anillo concéntrico)
        const c = idx(i, j + 1);
        resortes.push({ a, b: c, factorK: 0.85 });

        // 3. Resortes diagonales de corte para distribuir ondas de impacto
        if (i < N_RINGS - 1) {
          resortes.push({ a, b: idx(i + 1, j + 1), factorK: 0.45 });
          resortes.push({ a, b: idx(i + 1, j - 1), factorK: 0.45 });
        }
      }
    }
  }

  /**
   * Construye el objeto 3D en Three.js (superficie translúcida + malla wireframe + postes + collar IoT).
   */
  function crearMalla(scene, entorno) {
    construirTopologia(entorno);

    grupoRed = new THREE.Group();

    const numVertices = N_RINGS * N_SECTORS;
    const positions = new Float32Array(numVertices * 3);
    const colors = new Float32Array(numVertices * 3);
    const indices = [];

    for (let k = 0; k < numVertices; k++) {
      positions[k * 3] = nodos[k].x;
      positions[k * 3 + 1] = nodos[k].y;
      positions[k * 3 + 2] = nodos[k].z;

      // Color base esmeralda
      colors[k * 3] = 0.06;
      colors[k * 3 + 1] = 0.73;
      colors[k * 3 + 2] = 0.51;
    }

    for (let i = 0; i < N_RINGS - 1; i++) {
      for (let j = 0; j < N_SECTORS; j++) {
        const jNext = (j + 1) % N_SECTORS;
        const a = i * N_SECTORS + j;
        const b = (i + 1) * N_SECTORS + j;
        const c = (i + 1) * N_SECTORS + jNext;
        const d = i * N_SECTORS + jNext;

        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    // Superficie polimérica translúcida amortiguadora
    const matSuperficie = new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.44,
      roughness: 0.55,
      metalness: 0.08,
      side: THREE.DoubleSide
    });
    mallaSuperficie = new THREE.Mesh(geometry, matSuperficie);
    mallaSuperficie.receiveShadow = true;
    grupoRed.add(mallaSuperficie);

    // Retícula estructural visible (hilos de polietileno de alta densidad)
    const matWire = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      wireframe: true,
      transparent: true,
      opacity: 0.34
    });
    mallaWireframe = new THREE.Mesh(geometry, matWire);
    grupoRed.add(mallaWireframe);

    // Collar recolector y sensor IoT en la base del cono
    const geoCollar = new THREE.CylinderGeometry(R_TRONCO + 0.05, R_TRONCO + 0.03, 0.16, 28, 1, true);
    const matCollar = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.6,
      side: THREE.DoubleSide
    });
    collarCentral = new THREE.Mesh(geoCollar, matCollar);
    collarCentral.position.y = alturaCentroActual - 0.04;
    grupoRed.add(collarCentral);

    // Postes perimetrales de soporte
    postesGrupo = new THREE.Group();
    grupoRed.add(postesGrupo);
    reconstruirPostes();

    scene.add(grupoRed);
    return grupoRed;
  }

  /**
   * Regenera los postes perimetrales según el radio y ángulo actuales de la red.
   */
  function reconstruirPostes() {
    if (!postesGrupo) return;
    while (postesGrupo.children.length > 0) {
      const child = postesGrupo.children[0];
      if (child.geometry) child.geometry.dispose();
      postesGrupo.remove(child);
    }

    const alturaPoste = alturaBordeActual + 0.08;
    const geoPoste = new THREE.CylinderGeometry(0.032, 0.038, alturaPoste, 10);
    const matPoste = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.45,
      metalness: 0.75
    });

    for (let p = 0; p < NUM_POSTES; p++) {
      const ang = (p / NUM_POSTES) * Math.PI * 2;
      const poste = new THREE.Mesh(geoPoste, matPoste);
      poste.position.set(
        radioActual * Math.cos(ang),
        alturaPoste * 0.5,
        radioActual * Math.sin(ang)
      );
      poste.castShadow = true;
      postesGrupo.add(poste);
    }
  }

  /**
   * Actualiza la geometría en reposo cuando cambian radioRed o anguloCono sin recrear buffers.
   */
  function reconstruirGeometria(entorno) {
    if (!mallaSuperficie) return;

    radioActual = entorno.radioRed || 2.8;
    anguloActual = entorno.anguloCono || 32;
    alturaCentroActual = entorno.alturaRedCentro || 0.55;
    alturaBordeActual = calcularYReposo(radioActual, radioActual, anguloActual, alturaCentroActual);

    for (let i = 0; i < N_RINGS; i++) {
      const fracR = i / (N_RINGS - 1);
      const r = R_TRONCO + fracR * (radioActual - R_TRONCO);
      const y0 = calcularYReposo(r, radioActual, anguloActual, alturaCentroActual);

      for (let j = 0; j < N_SECTORS; j++) {
        const nodo = nodos[i * N_SECTORS + j];
        const despActual = nodo.y - nodo.y0;
        nodo.r0 = r;
        nodo.x0 = r * Math.cos(nodo.theta);
        nodo.z0 = r * Math.sin(nodo.theta);
        nodo.y0 = y0;
        nodo.x = nodo.x0;
        nodo.z = nodo.z0;
        nodo.y = nodo.fijo ? y0 : y0 + despActual;
      }
    }

    if (collarCentral) {
      collarCentral.position.y = alturaCentroActual - 0.04;
    }
    reconstruirPostes();
    sincronizarBufferGeometria();
  }

  /**
   * Verifica si coordenadas horizontales (x, z) caen dentro del radio de captura de la red.
   */
  function estaDentroDeRed(x, z) {
    const r = Math.hypot(x, z);
    return r >= R_TRONCO * 0.9 && r <= radioActual;
  }

  /**
   * Interpola la altura Y actual de la malla deformada en el punto (x, z).
   */
  function obtenerAlturaY(x, z) {
    const r = Math.hypot(x, z);
    if (r <= R_TRONCO) return alturaCentroActual;
    if (r >= radioActual) return alturaBordeActual;

    let theta = Math.atan2(z, x);
    if (theta < 0) theta += Math.PI * 2;

    const u = ((r - R_TRONCO) / (radioActual - R_TRONCO)) * (N_RINGS - 1);
    const v = (theta / (Math.PI * 2)) * N_SECTORS;

    const i0 = Math.min(N_RINGS - 2, Math.max(0, Math.floor(u)));
    const i1 = i0 + 1;
    const fu = u - i0;

    const j0 = Math.floor(v) % N_SECTORS;
    const j1 = (j0 + 1) % N_SECTORS;
    const fv = v - Math.floor(v);

    const y00 = nodos[i0 * N_SECTORS + j0].y;
    const y10 = nodos[i1 * N_SECTORS + j0].y;
    const y01 = nodos[i0 * N_SECTORS + j1].y;
    const y11 = nodos[i1 * N_SECTORS + j1].y;

    const y0 = y00 * (1 - fu) + y10 * fu;
    const y1 = y01 * (1 - fu) + y11 * fu;
    return y0 * (1 - fv) + y1 * fv;
  }

  /**
   * Calcula la inclinación radial local (tan alpha = dy/dr) para el rodamiento hacia el centro.
   */
  function obtenerPendienteRadial(x, z) {
    const r = Math.hypot(x, z);
    if (r < 0.001) return { dirX: 0, dirZ: 0, senAlpha: 0 };

    const dr = 0.12;
    const rIn = Math.max(R_TRONCO, r - dr);
    const rOut = Math.min(radioActual, r + dr);
    const ux = x / r;
    const uz = z / r;

    const yIn = obtenerAlturaY(ux * rIn, uz * rIn);
    const yOut = obtenerAlturaY(ux * rOut, uz * rOut);
    const dy = yOut - yIn;
    const span = Math.max(0.05, rOut - rIn);
    const alpha = Math.atan2(dy, span);

    return {
      dirX: -ux,
      dirZ: -uz,
      senAlpha: Math.max(0.12, Math.sin(alpha))
    };
  }

  /**
   * Aplica un impulso físico de impacto sobre la red en (x, z) cuando cae un fruto.
   * Genera depresión elástica local y ondas que se propagan por los resortes.
   */
  function aplicarImpacto(x, z, masaKg, velocidadImpacto, entorno) {
    const energiaInicial = 0.5 * masaKg * velocidadImpacto * velocidadImpacto;
    const rigidez = entorno.rigidezRed || 180;
    const amort = entorno.amortiguamiento || 0.88;

    // Radio de influencia del impacto en la malla (metros)
    const radioInfluencia = 0.58;
    const impulsoTotal = masaKg * velocidadImpacto * (195 / Math.sqrt(rigidez));

    for (let k = 0; k < nodos.length; k++) {
      const n = nodos[k];
      if (n.fijo) continue;

      const dist = Math.hypot(n.x - x, n.z - z);
      if (dist < radioInfluencia) {
        const pesoGauss = Math.exp(-(dist * dist) / (2 * 0.22 * 0.22));
        n.vy -= impulsoTotal * pesoGauss;
      }
    }

    const factorDisipacion = Math.min(0.97, 0.76 + 0.21 * amort);
    const energiaResidual = energiaInicial * (1 - factorDisipacion);

    return {
      energiaInicial,
      energiaResidual,
      ySuperficie: obtenerAlturaY(x, z)
    };
  }

  /**
   * Ejerce una ligera carga gravitacional continua mientras un fruto rueda sobre la malla.
   */
  function aplicarPesoContinuo(x, z, masaKg, dt) {
    const radioInfluencia = 0.34;
    const fuerza = masaKg * 9.81 * 2.2 * dt;

    for (let k = 0; k < nodos.length; k++) {
      const n = nodos[k];
      if (n.fijo) continue;

      const dist = Math.hypot(n.x - x, n.z - z);
      if (dist < radioInfluencia) {
        const w = 1 - dist / radioInfluencia;
        n.vy -= fuerza * w;
      }
    }
  }

  /**
   * Avanza la integración física Masa-Resorte con sub-pasos para estabilidad numérica total.
   */
  function actualizar(dt, entorno) {
    if (!mallaSuperficie || nodos.length === 0) return;

    const dtClamped = Math.min(0.033, dt);
    const substeps = 5;
    const h = dtClamped / substeps;

    // Escalado estable de rigidez (slider 60..420 N/m -> k_sim 28..125)
    const rigidezSlider = entorno.rigidezRed || 180;
    const kResorte = 18 + (rigidezSlider / 420) * 105;
    const kAnclajeReposo = kResorte * 0.42;

    // Amortiguamiento viscoso (slider 0.50..0.98)
    const cSlider = entorno.amortiguamiento || 0.88;
    const dampingRate = 2.2 + cSlider * 7.5;

    for (let step = 0; step < substeps; step++) {
      // Reiniciar acumuladores de fuerza vertical
      for (let k = 0; k < nodos.length; k++) {
        const n = nodos[k];
        if (n.fijo) {
          n.fy = 0;
        } else {
          // Fuerza restauradora hacia la geometría cónica tensada
          const dyReposo = n.y - n.y0;
          n.fy = -(kAnclajeReposo + n.rigidezBorde * 12) * dyReposo - dampingRate * n.vy;
        }
      }

      // Fuerzas de acoplamiento elástico entre nodos vecinos (propagación de ondas)
      for (let s = 0; s < resortes.length; s++) {
        const sp = resortes[s];
        const na = nodos[sp.a];
        const nb = nodos[sp.b];

        const relDesp = (nb.y - nb.y0) - (na.y - na.y0);
        const f = kResorte * sp.factorK * relDesp;

        if (!na.fijo) na.fy += f;
        if (!nb.fijo) nb.fy -= f;
      }

      // Integración simpléctica Euler
      for (let k = 0; k < nodos.length; k++) {
        const n = nodos[k];
        if (n.fijo) continue;

        n.vy += n.fy * h;
        n.y += n.vy * h;

        // Limitar elongación extrema para evitar penetración con el suelo
        const maxHundimiento = 0.48;
        if (n.y < n.y0 - maxHundimiento) {
          n.y = n.y0 - maxHundimiento;
          if (n.vy < 0) n.vy *= -0.2;
        }
      }
    }

    sincronizarBufferGeometria();
  }

  /**
   * Vuelca las posiciones Y y colores de tensión elástica al BufferGeometry de Three.js.
   */
  function sincronizarBufferGeometria() {
    if (!mallaSuperficie) return;

    const posAttr = mallaSuperficie.geometry.attributes.position;
    const colAttr = mallaSuperficie.geometry.attributes.color;
    let maxDesp = 0;

    for (let k = 0; k < nodos.length; k++) {
      const n = nodos[k];
      posAttr.setXYZ(k, n.x, n.y, n.z);

      const hundimiento = Math.max(0, n.y0 - n.y);
      if (hundimiento > maxDesp) maxDesp = hundimiento;

      // Mapa de color por deformación elástica: Esmeralda -> Cian -> Ámbar en impacto
      const tension = Math.min(1, hundimiento / 0.16);
      const r = 0.06 + tension * 0.88;
      const g = 0.73 + tension * 0.18;
      const b = 0.51 + (1 - Math.abs(tension - 0.5) * 2) * 0.45;
      colAttr.setXYZ(k, r, g, b);
    }

    deflexionMaxCm = maxDesp * 100;
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    mallaSuperficie.geometry.computeVertexNormals();
  }

  function obtenerDeflexionMaximaCm() {
    return deflexionMaxCm;
  }

  function setVisible(visible) {
    if (grupoRed) {
      grupoRed.visible = Boolean(visible);
    }
  }

  function resetear() {
    for (let k = 0; k < nodos.length; k++) {
      nodos[k].y = nodos[k].y0;
      nodos[k].vy = 0;
      nodos[k].fy = 0;
    }
    deflexionMaxCm = 0;
    sincronizarBufferGeometria();
  }

  return {
    R_TRONCO,
    crearMalla,
    reconstruirGeometria,
    estaDentroDeRed,
    obtenerAlturaY,
    obtenerPendienteRadial,
    aplicarImpacto,
    aplicarPesoContinuo,
    actualizar,
    obtenerDeflexionMaximaCm,
    setVisible,
    resetear
  };
})();