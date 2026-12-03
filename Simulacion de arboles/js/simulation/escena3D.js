/**
 * Módulo [6/7]: Motor de Escena 3D Realista (Three.js + Red Recolectora Centrada + Física Continua)
 * - Aro interno amplio que rodea el tronco con holgura uniforme, aro exterior, patas y malla de red continua.
 * - Detección continua de cruce de plano de red chica para que los frutos no se pasen de largo.
 * - Colisión esférica 3D con hitbox propia y asentamiento firme en la red chica.
 */
window.App = window.App || {};

window.App.Scene3D = (function () {
  const MAX_FRUITS = 260;

  let scene = null;
  let camera = null;
  let renderer = null;
  let controls = null;
  let container = null;

  let grupoNubes = null;
  let anilloCopa = null;
  let luzSensorIoT = null;
  let ledsSensoresRedChica = [];
  let meshRedChica = null;
  let meshWireRedChica = null;
  let baseVertsRedChica = null;
  let deformacionRedChica = 0;

  const geoFrutoUnitaria = crearGeometriaFrutoDetallada();
  const texturaRelieveFruto = crearTexturaDetalleFruto();
  const cacheMateriales = new Map();

  const tempColor = new THREE.Color();
  const tempColorA = new THREE.Color();
  const tempColorB = new THREE.Color();
  const tempScale = new THREE.Vector3();

  let grupoRedRecolectora = null;
  let aroRedRecolectora = null;
  const canastaConfig = {
    centro: new THREE.Vector3(0.0, 0.28, 0.0),
    radio: 0.68,
    radioHuecoInterno: 0.28,
    radioTroncoHitbox: 0.13,
    altura: 0.12,
    capacidadMaxLitros: 18.0,
    capacidadMaxKg: 12.0,
    fraccionLlenado: 0.0
  };

  let frutos = [];
  let nextFruitId = 1;
  let spawnAccumulator = 0;
  let efectosVisuales = [];

  let camAnim = null;
  const CAM_POS_DEFAULT = new THREE.Vector3(6.2, 4.2, 6.8);
  const CAM_TARGET_DEFAULT = new THREE.Vector3(0, 1.85, 0.0);

  let estadisticasVivo = {
    canastaTotal: 0,
    sanos: 0,
    magullados: 0,
    podridos: 0,
    noSirvenSuelo: 0,
    rebosados: 0,
    kgCanastaNeto: 0,
    kgCanastaAprovechable: 0,
    volumenCanastaLitros: 0,
    porcentajeLlenado: 0,
    calibrePromedioCm: 0,
    pesoPromedioG: 0,
    cosechadoHistoricoKg: 0,
    enArbolActual: 0,
    enRedActual: 0,
    podridosEnRed: 0,
    kgPerdidosEnRed: 0
  };

  function crearGeometriaFrutoDetallada() {
    const geo = new THREE.SphereGeometry(1, 20, 18);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const onda =
        1.0 +
        0.045 * Math.sin(v.x * 5.0 + v.y * 3.0) +
        0.035 * Math.cos(v.z * 5.5 - v.y * 2.5);

      v.x *= onda;
      v.z *= onda;

      if (v.y > 0.86) {
        const tCab = (v.y - 0.86) / 0.14;
        v.y += tCab * 0.24;
        v.x *= Math.max(0.18, 1.0 - tCab * 0.72);
        v.z *= Math.max(0.18, 1.0 - tCab * 0.72);
      } else if (v.y < -0.88) {
        const tBase = (-0.88 - v.y) / 0.12;
        v.y += tBase * 0.05;
      }

      pos.setXYZ(i, v.x, v.y, v.z);
    }

    geo.computeVertexNormals();
    return geo;
  }

  function crearTexturaDetalleFruto() {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#c8c8c8";
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 0.6 + Math.random() * 1.4;
      const oscuro = Math.random() > 0.45;
      ctx.fillStyle = oscuro ? "rgba(45, 45, 45, 0.22)" : "rgba(255, 255, 255, 0.18)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let j = 0; j < 45; j++) {
      ctx.strokeStyle = "rgba(60, 50, 40, 0.12)";
      ctx.lineWidth = 0.8 + Math.random() * 1.0;
      ctx.beginPath();
      const x0 = Math.random() * 256;
      const y0 = Math.random() * 256;
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(
        x0 + (Math.random() - 0.5) * 30,
        y0 + 18,
        x0 + (Math.random() - 0.5) * 24,
        y0 + 36
      );
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  function obtenerMaterialFruto(fruto) {
    fruto.obtenerColorActual(tempColor, tempColorA, tempColorB);
    const rQ = Math.round(tempColor.r * 12) / 12;
    const gQ = Math.round(tempColor.g * 12) / 12;
    const bQ = Math.round(tempColor.b * 12) / 12;
    const key = `${rQ.toFixed(2)}_${gQ.toFixed(2)}_${bQ.toFixed(2)}`;

    let mat = cacheMateriales.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(rQ, gQ, bQ),
        bumpMap: texturaRelieveFruto,
        bumpScale: 0.014,
        roughness: 0.54,
        metalness: 0.03
      });
      cacheMateriales.set(key, mat);
    }
    return mat;
  }

  function aplicarVariacionFruto(fruto) {
    const factorTamano = 0.34 + Math.random() * 0.20;
    fruto.genetica.radioObjetivo = (fruto.genetica.radioObjetivo || 0.06) * factorTamano;

    const sx = 0.9 + Math.random() * 0.18;
    const sy = 0.88 + Math.random() * 0.22;
    const sz = 0.9 + Math.random() * 0.18;
    fruto.genetica.formaTriaxial = { sx, sy, sz };

    const factorPeso = Math.pow(factorTamano / 0.52, 2.4) * (0.82 + Math.random() * 0.42);
    fruto.genetica.masaObjetivoKg = Math.max(0.02, (fruto.genetica.masaObjetivoKg || 0.12) * factorPeso);
  }

  function crearFrutoMesh(fruto) {
    const mesh = new THREE.Mesh(geoFrutoUnitaria, obtenerMaterialFruto(fruto));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.copy(fruto.posicion);
    mesh.rotation.copy(fruto.rotacion);
    fruto.obtenerEscala3D(tempScale);
    mesh.scale.copy(tempScale);
    scene.add(mesh);
    return mesh;
  }

  /* =========================================================
     1. TEXTURAS PROCEDURALES Y ESCENARIO DIURNO
     ========================================================= */
  function crearTexturaCesped() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#2f6b27";
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 14000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const tone = Math.random();
      if (tone < 0.36) ctx.fillStyle = "rgba(36, 84, 30, 0.55)";
      else if (tone < 0.72) ctx.fillStyle = "rgba(63, 131, 48, 0.52)";
      else if (tone < 0.92) ctx.fillStyle = "rgba(92, 163, 62, 0.42)";
      else if (tone < 0.98) ctx.fillStyle = "rgba(74, 58, 36, 0.26)";
      else ctx.fillStyle = "rgba(250, 240, 137, 0.35)";

      ctx.fillRect(x, y, 1.5 + Math.random() * 2.2, 2.5 + Math.random() * 4.5);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(9, 9);
    return tex;
  }

  function construirCieloDiurno() {
    scene.background = new THREE.Color(0x7dd3fc);
    scene.fog = new THREE.FogExp2(0xcbeafe, 0.013);

    const skyCanvas = document.createElement("canvas");
    skyCanvas.width = 32;
    skyCanvas.height = 256;
    const sCtx = skyCanvas.getContext("2d");
    const grad = sCtx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, "#0284c7");
    grad.addColorStop(0.42, "#38bdf8");
    grad.addColorStop(0.75, "#bae6fd");
    grad.addColorStop(1.0, "#e0f2fe");
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 32, 256);

    const skyTex = new THREE.CanvasTexture(skyCanvas);
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(52, 32, 24),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    scene.add(skyDome);

    const solMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, fog: false })
    );
    solMesh.position.set(18, 26, 14);
    scene.add(solMesh);

    grupoNubes = new THREE.Group();
    const matNube = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.0
    });

    const posicionesNubes = [
      { x: -14, y: 16, z: -18, s: 1.3 },
      { x: 10, y: 18, z: -22, s: 1.5 },
      { x: -20, y: 15, z: 8, s: 1.1 },
      { x: 19, y: 17, z: 6, s: 1.25 },
      { x: 0, y: 19, z: -26, s: 1.6 }
    ];

    posicionesNubes.forEach((n) => {
      const nube = new THREE.Group();
      for (let p = 0; p < 5; p++) {
        const puff = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.1 + (p % 3) * 0.35, 1),
          matNube
        );
        puff.position.set((p - 2) * 0.95, (p % 2) * 0.35, ((p * 7) % 3 - 1) * 0.55);
        puff.scale.set(1.2, 0.72, 1.0);
        nube.add(puff);
      }
      nube.position.set(n.x, n.y, n.z);
      nube.scale.setScalar(n.s);
      grupoNubes.add(nube);
    });
    scene.add(grupoNubes);
  }

  function construirSueloCesped() {
    const texCesped = crearTexturaCesped();
    const cespedMaterial = new THREE.MeshStandardMaterial({
      map: texCesped,
      bumpMap: texCesped,
      bumpScale: 0.025,
      roughness: 0.85,
      metalness: 0.02
    });

    const sueloMesh = new THREE.Mesh(new THREE.CircleGeometry(34, 64), cespedMaterial);
    sueloMesh.rotation.x = -Math.PI / 2;
    sueloMesh.receiveShadow = true;
    scene.add(sueloMesh);

    const numBriznas = 2800;
    const geoBrizna = new THREE.ConeGeometry(0.016, 0.13, 3);
    geoBrizna.translate(0, 0.065, 0);
    const matBrizna = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      roughness: 0.8
    });

    const instCesped = new THREE.InstancedMesh(geoBrizna, matBrizna, numBriznas);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < numBriznas; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.32 + Math.sqrt(Math.random()) * 8.2;
      dummy.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
      dummy.rotation.set(
        (Math.random() - 0.5) * 0.32,
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 0.32
      );
      dummy.scale.set(1, 0.65 + Math.random() * 0.95, 1);
      dummy.updateMatrix();
      instCesped.setMatrixAt(i, dummy.matrix);

      color.setHSL(0.27 + (Math.random() - 0.5) * 0.05, 0.58, 0.28 + Math.random() * 0.16);
      instCesped.setColorAt(i, color);
    }
    instCesped.instanceMatrix.needsUpdate = true;
    if (instCesped.instanceColor) instCesped.instanceColor.needsUpdate = true;
    instCesped.receiveShadow = true;
    scene.add(instCesped);

    anilloCopa = new THREE.Mesh(
      new THREE.RingGeometry(2.78, 2.83, 64),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide
      })
    );
    anilloCopa.rotation.x = -Math.PI / 2;
    anilloCopa.position.y = 0.008;
    scene.add(anilloCopa);
  }

  /**
   * Calcula el centro del tronco en su base y centra la red recolectora alrededor de él.
   */
  function sincronizarCentroConTronco() {
    const root = App.TreeManager && App.TreeManager.getTreeRoot ? App.TreeManager.getTreeRoot() : null;
    if (!root) return;

    root.updateWorldMatrix(true, true);
    const boxTronco = new THREE.Box3();
    let encontroTronco = false;

    root.traverse((child) => {
      if (child.isMesh && child.geometry) {
        const b = new THREE.Box3().setFromObject(child);
        const h = b.max.y - b.min.y;
        const w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
        if (b.min.y < 0.7 && h > 0.7 && w < 1.6) {
          boxTronco.union(b);
          encontroTronco = true;
        }
      }
    });

    if (encontroTronco && !boxTronco.isEmpty()) {
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      boxTronco.getCenter(center);
      boxTronco.getSize(size);
      canastaConfig.centro.x = center.x;
      canastaConfig.centro.z = center.z;
      canastaConfig.radioTroncoHitbox = Math.max(0.08, Math.min(size.x, size.z) * 0.38);
    } else {
      canastaConfig.centro.x = 0;
      canastaConfig.centro.z = 0;
      canastaConfig.radioTroncoHitbox = 0.13;
    }

    if (grupoRedRecolectora) {
      grupoRedRecolectora.position.x = canastaConfig.centro.x;
      grupoRedRecolectora.position.z = canastaConfig.centro.z;
    }
    if (anilloCopa) {
      anilloCopa.position.x = canastaConfig.centro.x;
      anilloCopa.position.z = canastaConfig.centro.z;
    }
  }

  function alturaRedChicaLocal(r) {
    const { radio, radioHuecoInterno, altura } = canastaConfig;
    const span = Math.max(0.05, radio - radioHuecoInterno);
    const u = Math.min(1, Math.max(0, (r - radioHuecoInterno) / span));
    // Perfil en canaleta suave: baja ligeramente en el centro del anillo y sube hacia el aro exterior
    const perfilCanaleta = Math.pow(u, 1.35) * altura - 0.03 * Math.sin(u * Math.PI);
    return perfilCanaleta - deformacionRedChica * (1 - u * 0.5);
  }

  function obtenerAlturaYRedChica(x, z) {
    const dist = Math.hypot(x - canastaConfig.centro.x, z - canastaConfig.centro.z);
    return canastaConfig.centro.y + alturaRedChicaLocal(dist);
  }

  function actualizarMallaRedChica() {
    if (!meshRedChica || !baseVertsRedChica) return;
    const pos = meshRedChica.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const bx = baseVertsRedChica[i * 3];
      const bz = baseVertsRedChica[i * 3 + 2];
      const r = Math.hypot(bx, bz);
      pos.setXYZ(i, bx, alturaRedChicaLocal(r), bz);
    }
    pos.needsUpdate = true;
    meshRedChica.geometry.computeVertexNormals();
  }

  /**
   * Construye la red chica: aro exterior, aro interior amplio alrededor del tronco,
   * 4 patas hasta el suelo y malla continua de red.
   */
  function construirCanastaCosecha() {
    grupoRedRecolectora = new THREE.Group();
    grupoRedRecolectora.position.copy(canastaConfig.centro);
    ledsSensoresRedChica = [];

    const { radio, radioHuecoInterno, altura } = canastaConfig;
    const yBasePatas = -canastaConfig.centro.y;

    // Aro exterior
    const aroGeo = new THREE.TorusGeometry(radio, 0.018, 12, 48);
    const aroMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.35,
      metalness: 0.25
    });
    aroRedRecolectora = new THREE.Mesh(aroGeo, aroMat);
    aroRedRecolectora.rotation.x = Math.PI / 2;
    aroRedRecolectora.position.y = altura;
    grupoRedRecolectora.add(aroRedRecolectora);

    // Aro interior alrededor del tronco
    const aroInterno = new THREE.Mesh(
      new THREE.TorusGeometry(radioHuecoInterno, 0.014, 10, 36),
      new THREE.MeshStandardMaterial({
        color: 0x0369a1,
        roughness: 0.4,
        metalness: 0.2
      })
    );
    aroInterno.rotation.x = Math.PI / 2;
    aroInterno.position.y = 0.0;
    grupoRedRecolectora.add(aroInterno);

    // 4 patas verticales hasta el suelo
    const alturaPata = Math.max(0.08, altura - yBasePatas);
    const geoPata = new THREE.CylinderGeometry(0.014, 0.016, alturaPata, 10);
    const matPata = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.45,
      metalness: 0.2
    });

    for (let p = 0; p < 4; p++) {
      const ang = (p / 4) * Math.PI * 2 + Math.PI / 4;
      const pata = new THREE.Mesh(geoPata, matPata);
      pata.position.set(
        Math.cos(ang) * radio,
        yBasePatas + alturaPata * 0.5,
        Math.sin(ang) * radio
      );
      pata.castShadow = true;
      grupoRedRecolectora.add(pata);
    }

    // Malla de red continua en anillo entre el aro interno y el aro exterior
    const segAng = 44;
    const segRad = 10;
    const verts = [];
    const idxs = [];

    for (let r = 0; r <= segRad; r++) {
      const tr = r / segRad;
      const radAct = radioHuecoInterno + tr * (radio - radioHuecoInterno);
      const yAct = alturaRedChicaLocal(radAct);
      for (let a = 0; a <= segAng; a++) {
        const ang = (a / segAng) * Math.PI * 2;
        verts.push(Math.cos(ang) * radAct, yAct, Math.sin(ang) * radAct);
      }
    }

    baseVertsRedChica = new Float32Array(verts);
    const stride = segAng + 1;

    for (let r = 0; r < segRad; r++) {
      for (let a = 0; a < segAng; a++) {
        const i0 = r * stride + a;
        const i1 = i0 + 1;
        const i2 = (r + 1) * stride + a;
        const i3 = i2 + 1;
        idxs.push(i0, i2, i1, i1, i2, i3);
      }
    }

    const geoRed = new THREE.BufferGeometry();
    geoRed.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    geoRed.setIndex(idxs);
    geoRed.computeVertexNormals();

    meshRedChica = new THREE.Mesh(
      geoRed,
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.28,
        roughness: 0.5,
        side: THREE.DoubleSide
      })
    );
    meshRedChica.receiveShadow = true;
    grupoRedRecolectora.add(meshRedChica);

    meshWireRedChica = new THREE.Mesh(
      geoRed,
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        wireframe: true,
        transparent: true,
        opacity: 0.52
      })
    );
    grupoRedRecolectora.add(meshWireRedChica);

    // 4 módulos sensor LED en el aro exterior
    const matCajaSensor = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.5
    });
    const geoCajaSensor = new THREE.BoxGeometry(0.048, 0.034, 0.058);
    const geoLed = new THREE.SphereGeometry(0.013, 10, 10);

    for (let s = 0; s < 4; s++) {
      const ang = (s / 4) * Math.PI * 2;
      const sx = Math.cos(ang) * radio;
      const sz = Math.sin(ang) * radio;

      const modulo = new THREE.Group();
      modulo.position.set(sx, altura + 0.015, sz);
      modulo.lookAt(0, altura + 0.015, 0);

      modulo.add(new THREE.Mesh(geoCajaSensor, matCajaSensor));

      const matLed = new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0.85,
        roughness: 0.2
      });
      const led = new THREE.Mesh(geoLed, matLed);
      led.position.set(0, 0.024, 0.012);
      modulo.add(led);

      grupoRedRecolectora.add(modulo);
      ledsSensoresRedChica.push(matLed);
    }

    scene.add(grupoRedRecolectora);
  }

  function construirEscenario(entorno) {
    construirCieloDiurno();

    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x3f6212, 1.0);
    hemiLight.position.set(0, 16, 0);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.38);
    dirLight.position.set(8.0, 14.0, 7.0);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 32;
    const d = 6.5;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    luzSensorIoT = new THREE.PointLight(0x0284c7, 0.9, 3.0);
    luzSensorIoT.position.set(0, (entorno.alturaRedCentro || 1.3) + 0.14, 0);
    scene.add(luzSensorIoT);

    construirSueloCesped();
    construirCanastaCosecha();
  }

  function crearOndaImpactoRed(x, y, z, colorHex = 0x10b981) {
    const geo = new THREE.RingGeometry(0.04, 0.09, 24);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.position.set(x, y + 0.015, z);
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);

    efectosVisuales.push({ mesh: ring, mat, vida: 0, maxVida: 0.55 });
  }

  function aplicarPudricionGradual(f, multBiologico, tasaBase, h, esEnMovimiento) {
    const factorMovimiento = esEnMovimiento ? 0.12 : 0.45;
    const factorMachucado = 1.0 + f.magulladura * 1.4;
    const pudLenta =
      (tasaBase * 0.032 * multBiologico.pudricion * factorMovimiento * factorMachucado) /
      f.genetica.resistenciaPudricion;
    f.pudricion = Math.min(1.0, f.pudricion + pudLenta * h);
  }

  /**
   * Mantiene al fruto apoyado en la red chica si está dentro de su anillo y arriba de ella,
   * o en el suelo si ya cayó abajo, sin atravesar el tronco.
   */
  function respetarTroncoYSuperficies(f, radioActual, canasta, estadoFruto) {
    const dx = f.posicion.x - canasta.centro.x;
    const dz = f.posicion.z - canasta.centro.z;
    const dist = Math.hypot(dx, dz);

    // Hitbox ligera del tronco
    const minTronco = canasta.radioTroncoHitbox + radioActual * 0.45;
    if (dist < minTronco && dist > 0.0001) {
      f.posicion.x = canasta.centro.x + (dx / dist) * minTronco;
      f.posicion.z = canasta.centro.z + (dz / dist) * minTronco;
    }

    // Si pertenece a la red chica y está dentro del radio exterior
    if (estadoFruto === "EN_CANASTA" && dist <= canasta.radio + radioActual * 0.5) {
      const yRed = obtenerAlturaYRedChica(f.posicion.x, f.posicion.z) + radioActual;
      if (f.posicion.y <= yRed) {
        f.posicion.y = yRed;
        if (f.velocidad.y < -0.4) {
          f.velocidad.y = -f.velocidad.y * 0.15;
        } else {
          f.velocidad.y = 0;
        }
      }
      // Contener suavemente dentro del aro exterior de la red chica
      const maxR = canasta.radio - radioActual * 0.45;
      if (dist > maxR && dist > 0.0001) {
        f.posicion.x = canasta.centro.x + (dx / dist) * maxR;
        f.posicion.z = canasta.centro.z + (dz / dist) * maxR;
        f.velocidad.x *= -0.25;
        f.velocidad.z *= -0.25;
      }
    }

    // Suelo
    if (f.posicion.y < radioActual) {
      f.posicion.y = radioActual;
      if (f.velocidad.y < -0.6) {
        f.velocidad.y = -f.velocidad.y * 0.2;
      } else {
        f.velocidad.y = 0;
      }
    }
  }

  function actualizarFrutoItem(item, h, ctx, onEventoCaida, step) {
    const f = item.data;
    const mesh = item.mesh;
    const { entorno, tasas, treeScale, multBiologico, canasta, cloth3D } = ctx;
    const ESTADOS = App.FrutoInstancia.ESTADOS;
    const radioActual = f.genetica.radioObjetivo * f.crecimiento;

    if (f.estado === ESTADOS.EN_ARBOL) {
      f.posicion.copy(f.localAnchor).multiplyScalar(treeScale);

      const pasoCrec = tasas.tasaCrecimiento * multBiologico.crecimiento * h;
      if (f.crecimiento < 1.0) {
        f.crecimiento = Math.min(1.0, f.crecimiento + pasoCrec);
      }
      f.madurez += pasoCrec * 1.25;

      const viento = entorno.velocidadViento || 0;
      if (viento > 0.05) {
        const t = performance.now() * 0.004 + f.id * 1.3;
        f.posicion.x += Math.sin(t) * 0.015 * viento;
        f.posicion.z += Math.cos(t * 0.85) * 0.015 * viento;
      }

      const madurezLista = Math.max(0, (f.madurez - 0.65) * 2.6);
      const factorViento = 1.0 + Math.pow(viento / 3.2, 1.5) * 0.9;
      const probCaida = 1 - Math.exp(-tasas.tasaCaida * madurezLista * factorViento * h);

      if (f.madurez >= 0.65 && Math.random() < probCaida) {
        f.estado = ESTADOS.CAYENDO;
        const ang = Math.random() * Math.PI * 2;
        f.velocidad.set(
          viento * 0.35 + Math.cos(ang) * 0.25 * viento,
          -0.25,
          Math.sin(ang) * 0.25 * viento
        );
      }
      return;
    }

    if (f.estado === ESTADOS.CAYENDO) {
      const prevY = f.posicion.y;
      const g = 9.81;
      const viento = entorno.velocidadViento || 0;
      const tWave = performance.now() * 0.005 + f.id;

      f.velocidad.y -= g * h;
      f.velocidad.x += (viento * 0.25 + Math.sin(tWave) * viento * 0.25 - f.velocidad.x * 0.2) * h;
      f.velocidad.z += (Math.cos(tWave * 0.9) * viento * 0.25 - f.velocidad.z * 0.2) * h;

      f.posicion.addScaledVector(f.velocidad, h);
      mesh.rotation.x += 3.2 * h;
      mesh.rotation.z += 2.6 * h;

      // 1) Red principal superior
      if (cloth3D && cloth3D.estaDentroDeRed(f.posicion.x, f.posicion.z)) {
        const yRed = cloth3D.obtenerAlturaY(f.posicion.x, f.posicion.z);
        if (prevY - radioActual >= yRed - 0.04 && f.posicion.y - radioActual <= yRed + 0.02) {
          const velImpacto = Math.abs(f.velocidad.y);
          const resImpacto = cloth3D.aplicarImpacto(
            f.posicion.x,
            f.posicion.z,
            f.masaActualKg,
            velImpacto,
            entorno
          );

          if (resImpacto.energiaResidual > f.genetica.resistenciaImpactoJ) {
            const exceso =
              (resImpacto.energiaResidual - f.genetica.resistenciaImpactoJ) /
              f.genetica.resistenciaImpactoJ;
            f.magulladura = Math.min(1.0, f.magulladura + 0.25 + exceso * 0.35);
          }

          const toBasketX = canasta.centro.x - f.posicion.x;
          const toBasketZ = canasta.centro.z - f.posicion.z;
          const dBasket = Math.max(0.05, Math.hypot(toBasketX, toBasketZ));

          f.posicion.y = yRed + radioActual;
          f.velocidad.x = (toBasketX / dBasket) * 1.15;
          f.velocidad.y = 0;
          f.velocidad.z = (toBasketZ / dBasket) * 1.15;
          f.estado = ESTADOS.EN_RED;

          crearOndaImpactoRed(
            f.posicion.x,
            yRed,
            f.posicion.z,
            f.magulladura >= 0.3 ? 0xf59e0b : 0x10b981
          );
          return;
        }
      }

      // 2) Red recolectora inferior (detección continua por cruce de altura para no pasarse de largo)
      const dxC = f.posicion.x - canasta.centro.x;
      const dzC = f.posicion.z - canasta.centro.z;
      const distC = Math.hypot(dxC, dzC);
      const yChica = obtenerAlturaYRedChica(f.posicion.x, f.posicion.z);

      if (
        distC <= canasta.radio + radioActual * 0.35 &&
        f.velocidad.y <= 0 &&
        prevY - radioActual >= yChica - 0.06 &&
        f.posicion.y - radioActual <= yChica + 0.03
      ) {
        // Si cae justo en el hueco interno estrecho, empujarla suavemente hacia el anillo de la red chica
        const minAnillo = canasta.radioHuecoInterno + radioActual * 0.6;
        if (distC < minAnillo && distC > 0.0001) {
          f.posicion.x = canasta.centro.x + (dxC / distC) * minAnillo;
          f.posicion.z = canasta.centro.z + (dzC / distC) * minAnillo;
        }

        const yApoyo = obtenerAlturaYRedChica(f.posicion.x, f.posicion.z) + radioActual;
        f.posicion.y = yApoyo;
        f.velocidad.y = 0;
        f.velocidad.x *= 0.35;
        f.velocidad.z *= 0.35;
        deformacionRedChica = Math.min(0.025, deformacionRedChica + 0.0012);
        f.estado = ESTADOS.EN_CANASTA;

        crearOndaImpactoRed(f.posicion.x, yApoyo - radioActual, f.posicion.z, 0x38bdf8);
        if (onEventoCaida && step === 0) {
          onEventoCaida({
            tipo: f.estadoSanitario === "sano" ? "ok" : "warn",
            texto: `Atrapado en red recolectora: ${f.especie.nombre} (${(f.masaActualKg * 1000).toFixed(0)} g · ${f.estadoSanitario.toUpperCase()})`
          });
        }
        return;
      }

      // 3) Suelo
      if (f.posicion.y <= radioActual) {
        const velSuelo = Math.abs(f.velocidad.y);
        f.posicion.y = radioActual;
        f.velocidad.y = velSuelo > 1.0 ? -velSuelo * 0.2 : 0;
        f.velocidad.x *= 0.65;
        f.velocidad.z *= 0.65;

        if (!item.noSirveSuelo) {
          item.noSirveSuelo = true;
          if (velSuelo >= 4.2) {
            f.magulladura = 1.0;
            f.pudricion = Math.max(f.pudricion, 0.35);
            if (onEventoCaida && step === 0) {
              onEventoCaida({
                tipo: "bad",
                texto: `Caída fuerte al suelo (${velSuelo.toFixed(1)} m/s): ${f.especie.nombre} machucado · NO SIRVE`
              });
            }
          } else {
            f.magulladura = Math.min(1.0, f.magulladura + 0.4);
            if (onEventoCaida && step === 0) {
              onEventoCaida({
                tipo: "warn",
                texto: `Cayó al suelo: ${f.especie.nombre} golpeado · no entra a cosecha`
              });
            }
          }
        }
        f.estado = "EN_SUELO_DANADO";
      }
      return;
    }

    if (f.estado === ESTADOS.EN_RED) {
      f.tiempoEnRed += h;

      const dx = canasta.centro.x - f.posicion.x;
      const dz = canasta.centro.z - f.posicion.z;
      const dist = Math.hypot(dx, dz);

      if (dist <= canasta.radio * 0.85) {
        f.estado = ESTADOS.EN_CANASTA;
        f.velocidad.y = -0.8;
        return;
      }

      const dirX = dx / Math.max(0.01, dist);
      const dirZ = dz / Math.max(0.01, dist);
      const pendiente = cloth3D
        ? cloth3D.obtenerPendienteRadial(f.posicion.x, f.posicion.z)
        : { senAlpha: 0.35 };

      const acel = 9.81 * Math.max(0.35, pendiente.senAlpha) * 1.65;
      f.velocidad.x = (f.velocidad.x + dirX * acel * h) * 0.94;
      f.velocidad.z = (f.velocidad.z + dirZ * acel * h) * 0.94;

      f.posicion.x += f.velocidad.x * h;
      f.posicion.z += f.velocidad.z * h;

      if (cloth3D) {
        cloth3D.aplicarPesoContinuo(f.posicion.x, f.posicion.z, f.masaActualKg, h);
        f.posicion.y = cloth3D.obtenerAlturaY(f.posicion.x, f.posicion.z) + radioActual;
      }

      const vHoriz = Math.hypot(f.velocidad.x, f.velocidad.z);
      if (vHoriz > 0.005) {
        const eje = new THREE.Vector3(f.velocidad.z, 0, -f.velocidad.x).normalize();
        mesh.rotateOnWorldAxis(eje, (vHoriz * h) / Math.max(0.025, radioActual));
      }

      aplicarPudricionGradual(f, multBiologico, tasas.tasaPudricion, h, vHoriz > 0.05);
      return;
    }

    // En red chica o en suelo: gravedad, rodadura y apoyo firme
    f.tiempoEnCanasta += h;
    f.velocidad.y -= 9.81 * h;
    f.posicion.x += f.velocidad.x * h;
    f.posicion.z += f.velocidad.z * h;
    f.posicion.y += f.velocidad.y * h;

    respetarTroncoYSuperficies(f, radioActual, canasta, f.estado);

    f.velocidad.x *= Math.pow(0.22, h);
    f.velocidad.z *= Math.pow(0.22, h);

    const vHoriz = Math.hypot(f.velocidad.x, f.velocidad.z);
    if (vHoriz > 0.004) {
      const eje = new THREE.Vector3(f.velocidad.z, 0, -f.velocidad.x).normalize();
      mesh.rotateOnWorldAxis(eje, (vHoriz * h) / Math.max(0.025, radioActual));
    }

    const factorPud = f.estado === "EN_SUELO_DANADO" ? tasas.tasaPudricion * 1.15 : tasas.tasaPudricion;
    aplicarPudricionGradual(f, multBiologico, factorPud, h, vHoriz > 0.04);
  }

  function actualizar(dtReal, state, callbacks) {
    const onEventoCaida = callbacks && callbacks.onEventoCaida;
    const onCanastaLlena = callbacks && callbacks.onCanastaLlena;

    const timeScale = state.pausado ? 0 : (state.timeScale || 1.0);
    const dtSim = dtReal * timeScale;

    if (grupoNubes && !state.pausado) {
      grupoNubes.children.forEach((nube, idx) => {
        nube.position.x += dtReal * (0.14 + idx * 0.02);
        if (nube.position.x > 28) nube.position.x = -28;
      });
    }

    for (let e = efectosVisuales.length - 1; e >= 0; e--) {
      const ef = efectosVisuales[e];
      ef.vida += dtReal;
      const prog = ef.vida / ef.maxVida;
      const s = 1 + prog * 5.5;
      ef.mesh.scale.set(s, s, 1);
      ef.mat.opacity = Math.max(0, 0.85 * (1 - prog));

      if (ef.vida >= ef.maxVida) {
        scene.remove(ef.mesh);
        ef.mesh.geometry.dispose();
        ef.mat.dispose();
        efectosVisuales.splice(e, 1);
      }
    }

    if (state.pausado || dtSim <= 0) {
      sincronizarMeshes();
      return;
    }

    sincronizarCentroConTronco();

    const frutoCfg = App.Config.obtenerFruto(state.frutoId);
    const treeScale = App.TreeManager.getTreeScale();
    const maxCapCopa = App.TreeManager.getMaxCanopyCapacity();

    const temp = state.entorno.temperatura || 30;
    const hum = state.entorno.humedad || 75;
    const multCrecimiento = Math.max(0.4, Math.pow(1.65, (temp - 22) / 10));
    const multHum = hum > 65 ? 1.0 + Math.pow((hum - 65) / 18, 1.3) : 0.85;
    const multPudricion = Math.max(0.35, multCrecimiento * multHum * 0.55);

    const tasas = {
      tasaAparicion: Math.max(0.1, state.spawnRate || 2.4),
      tasaCrecimiento: Math.max(0.05, state.growthRate || 0.30),
      tasaCaida: Math.max(0.1, state.dropRate || 0.85),
      tasaPudricion: Math.max(0.02, frutoCfg.kPudricionBase || 0.18)
    };

    const maxStep = 0.025;
    const numSteps = Math.min(20, Math.max(1, Math.ceil(dtSim / maxStep)));
    const h = dtSim / numSteps;

    const ESTADOS = App.FrutoInstancia.ESTADOS;

    for (let step = 0; step < numSteps; step++) {
      if (state.redActiva) {
        App.Cloth3D.actualizar(h, state.entorno);
      }

      let enArbolCount = 0;
      for (let i = 0; i < frutos.length; i++) {
        if (frutos[i].data.estado === ESTADOS.EN_ARBOL) enArbolCount++;
      }

      if (enArbolCount < maxCapCopa && frutos.length < MAX_FRUITS) {
        spawnAccumulator += tasas.tasaAparicion * h;
        while (spawnAccumulator >= 1.0 && enArbolCount < maxCapCopa && frutos.length < MAX_FRUITS) {
          spawnAccumulator -= 1.0;
          const anclaje = App.TreeManager.sampleCanopyAnchor();
          const data = new App.FrutoInstancia.Fruto(nextFruitId++, state.frutoId, anclaje);
          aplicarVariacionFruto(data);
          const mesh = crearFrutoMesh(data);
          frutos.push({ data, mesh, noSirveSuelo: false, esRebosado: false });
          enArbolCount++;
        }
      }

      const ctx = {
        entorno: state.entorno,
        tasas,
        treeScale,
        multBiologico: { crecimiento: multCrecimiento, pudricion: multPudricion },
        canasta: canastaConfig,
        cloth3D: state.redActiva ? App.Cloth3D : null
      };

      for (let i = frutos.length - 1; i >= 0; i--) {
        const item = frutos[i];
        actualizarFrutoItem(item, h, ctx, onEventoCaida, step);
        if (item.data.estado === ESTADOS.DESCARTADO) {
          scene.remove(item.mesh);
          frutos.splice(i, 1);
        }
      }

      resolverColisionesEsfericasConHitbox();
    }

    actualizarMallaRedChica();
    recalcularMetricasCanastaYRed(onCanastaLlena);
    sincronizarMeshes();

    if (camAnim && camera && controls) {
      camAnim.t = Math.min(1, camAnim.t + dtReal * 2.4);
      const ease = 1 - Math.pow(1 - camAnim.t, 3);
      camera.position.lerpVectors(camAnim.startPos, CAM_POS_DEFAULT, ease);
      controls.target.lerpVectors(camAnim.startTarget, CAM_TARGET_DEFAULT, ease);
      controls.update();
      if (camAnim.t >= 1) camAnim = null;
    }
  }

  function resolverColisionesEsfericasConHitbox() {
    const ESTADOS = App.FrutoInstancia.ESTADOS;
    const esferas = [];

    for (let i = 0; i < frutos.length; i++) {
      const item = frutos[i];
      const f = item.data;
      if (f.estado !== ESTADOS.EN_ARBOL && f.estado !== ESTADOS.DESCARTADO) {
        esferas.push({ data: f, estado: f.estado });
      }
    }

    const n = esferas.length;
    if (n < 2) return;

    for (let iter = 0; iter < 3; iter++) {
      for (let i = 0; i < n; i++) {
        const a = esferas[i].data;
        const ra = a.genetica.radioObjetivo * a.crecimiento;
        const ma = Math.max(0.02, a.masaActualKg || 0.1);

        for (let j = i + 1; j < n; j++) {
          const b = esferas[j].data;
          const rb = b.genetica.radioObjetivo * b.crecimiento;
          const mb = Math.max(0.02, b.masaActualKg || 0.1);

          const dx = b.posicion.x - a.posicion.x;
          const dy = b.posicion.y - a.posicion.y;
          const dz = b.posicion.z - a.posicion.z;
          const dist = Math.hypot(dx, dy, dz);
          const minDist = ra + rb;

          if (dist < minDist && dist > 0.00001) {
            const overlap = minDist - dist;
            const nx = dx / dist;
            const ny = dy / dist;
            const nz = dz / dist;

            const totalM = ma + mb;
            const ratioA = mb / totalM;
            const ratioB = ma / totalM;

            a.posicion.x -= nx * overlap * ratioA * 0.5;
            a.posicion.y -= ny * overlap * ratioA * 0.25;
            a.posicion.z -= nz * overlap * ratioA * 0.5;

            b.posicion.x += nx * overlap * ratioB * 0.5;
            b.posicion.y += ny * overlap * ratioB * 0.25;
            b.posicion.z += nz * overlap * ratioB * 0.5;

            const rvx = b.velocidad.x - a.velocidad.x;
            const rvy = b.velocidad.y - a.velocidad.y;
            const rvz = b.velocidad.z - a.velocidad.z;
            const velNormal = rvx * nx + rvy * ny + rvz * nz;

            if (velNormal < 0) {
              const restitucion = 0.22;
              const jImp = (-(1 + restitucion) * velNormal) / (1 / ma + 1 / mb);
              a.velocidad.x -= (jImp / ma) * nx * 0.7;
              a.velocidad.y -= (jImp / ma) * ny * 0.25;
              a.velocidad.z -= (jImp / ma) * nz * 0.7;

              b.velocidad.x += (jImp / mb) * nx * 0.7;
              b.velocidad.y += (jImp / mb) * ny * 0.25;
              b.velocidad.z += (jImp / mb) * nz * 0.7;
            }
          }
        }
      }

      for (let k = 0; k < n; k++) {
        const entry = esferas[k];
        const fk = entry.data;
        const rk = fk.genetica.radioObjetivo * fk.crecimiento;
        respetarTroncoYSuperficies(fk, rk, canastaConfig, entry.estado);
      }
    }
  }

  function recalcularMetricasCanastaYRed(onCanastaLlena) {
    const ESTADOS = App.FrutoInstancia.ESTADOS;
    const estabaLlena = estadisticasVivo.porcentajeLlenado >= 100;

    let canastaTotal = 0;
    let sanos = 0;
    let magullados = 0;
    let podridos = 0;
    let noSirvenSuelo = 0;
    let rebosados = 0;
    let kgCanastaNeto = 0;
    let kgCanastaAprovechable = 0;
    let volumenCanastaLitros = 0;
    let sumaDiametroCm = 0;

    let enArbolActual = 0;
    let enRedActual = 0;
    let podridosEnRed = 0;
    let kgPerdidosEnRed = 0;

    for (let i = 0; i < frutos.length; i++) {
      const item = frutos[i];
      const f = item.data;

      if (f.estado === ESTADOS.EN_ARBOL) {
        enArbolActual++;
      } else if (f.estado === ESTADOS.EN_RED) {
        enRedActual++;
        if (f.pudricion >= 0.65) {
          podridosEnRed++;
          kgPerdidosEnRed += f.masaActualKg;
        }
      } else if (f.estado === "EN_SUELO_DANADO") {
        noSirvenSuelo++;
      } else if (
        f.estado === ESTADOS.EN_CANASTA ||
        f.estado === "CAYENDO_CANASTA" ||
        f.estado === "REBOSANDO_CANASTA"
      ) {
        canastaTotal++;

        const masa = f.masaActualKg;
        kgCanastaNeto += masa;

        f.obtenerEscala3D(tempScale);
        const volM3 = (4 / 3) * Math.PI * tempScale.x * tempScale.y * tempScale.z * 1.38;
        volumenCanastaLitros += volM3 * 1000;
        sumaDiametroCm += (tempScale.x + tempScale.z) * 100;

        const estadoSan = f.estadoSanitario;
        if (estadoSan === "podrido") {
          podridos++;
        } else if (estadoSan === "magullado") {
          magullados++;
          kgCanastaAprovechable += masa * 0.7;
        } else {
          sanos++;
          kgCanastaAprovechable += masa;
        }
      }
    }

    const pctVol = (volumenCanastaLitros / canastaConfig.capacidadMaxLitros) * 100;
    const pctPeso = (kgCanastaNeto / canastaConfig.capacidadMaxKg) * 100;
    const porcentajeLlenado = Math.min(100, Math.max(pctVol, pctPeso));

    rebosados = Math.max(0, Math.round((Math.max(pctVol, pctPeso) - 100) / 3.5));
    canastaConfig.fraccionLlenado = porcentajeLlenado / 100;

    estadisticasVivo.canastaTotal = canastaTotal;
    estadisticasVivo.sanos = sanos;
    estadisticasVivo.magullados = magullados;
    estadisticasVivo.podridos = podridos;
    estadisticasVivo.noSirvenSuelo = noSirvenSuelo;
    estadisticasVivo.rebosados = rebosados;
    estadisticasVivo.kgCanastaNeto = kgCanastaNeto;
    estadisticasVivo.kgCanastaAprovechable = kgCanastaAprovechable;
    estadisticasVivo.volumenCanastaLitros = volumenCanastaLitros;
    estadisticasVivo.porcentajeLlenado = porcentajeLlenado;
    estadisticasVivo.calibrePromedioCm = canastaTotal > 0 ? sumaDiametroCm / canastaTotal : 0;
    estadisticasVivo.pesoPromedioG = canastaTotal > 0 ? (kgCanastaNeto * 1000) / canastaTotal : 0;

    estadisticasVivo.enArbolActual = enArbolActual;
    estadisticasVivo.enRedActual = enRedActual;
    estadisticasVivo.podridosEnRed = podridosEnRed;
    estadisticasVivo.kgPerdidosEnRed = kgPerdidosEnRed;

    let hexColor = 0x10b981;
    if (porcentajeLlenado >= 100) hexColor = 0xef4444;
    else if (porcentajeLlenado >= 75) hexColor = 0xf59e0b;

    if (aroRedRecolectora) {
      aroRedRecolectora.material.color.setHex(hexColor);
    }
    for (let i = 0; i < ledsSensoresRedChica.length; i++) {
      ledsSensoresRedChica[i].color.setHex(hexColor);
      ledsSensoresRedChica[i].emissive.setHex(hexColor);
    }

    if (!estabaLlena && porcentajeLlenado >= 100 && onCanastaLlena) {
      onCanastaLlena(estadisticasVivo);
    }
  }

  function sincronizarMeshes() {
    for (let i = 0; i < frutos.length; i++) {
      const item = frutos[i];
      const f = item.data;
      const mesh = item.mesh;

      mesh.position.copy(f.posicion);
      f.obtenerEscala3D(tempScale);
      mesh.scale.copy(tempScale);
      mesh.material = obtenerMaterialFruto(f);
    }
  }

  function cosecharCanasta() {
    const ESTADOS = App.FrutoInstancia.ESTADOS;
    let retirados = 0;
    let kgCosechados = 0;

    for (let i = frutos.length - 1; i >= 0; i--) {
      const st = frutos[i].data.estado;
      if (st === ESTADOS.EN_CANASTA || st === "CAYENDO_CANASTA" || st === "REBOSANDO_CANASTA") {
        if (frutos[i].data.estadoSanitario !== "podrido") {
          kgCosechados += frutos[i].data.masaActualKg;
        }
        scene.remove(frutos[i].mesh);
        frutos.splice(i, 1);
        retirados++;
      }
    }

    estadisticasVivo.cosechadoHistoricoKg += kgCosechados;
    deformacionRedChica = 0;
    actualizarMallaRedChica();
    recalcularMetricasCanastaYRed(null);
    sincronizarMeshes();

    if (retirados > 0) {
      crearOndaImpactoRed(
        canastaConfig.centro.x,
        canastaConfig.centro.y + canastaConfig.altura,
        canastaConfig.centro.z,
        0x38bdf8
      );
    }
    return { retirados, kgCosechados };
  }

  function vaciarRed() {
    const ESTADOS = App.FrutoInstancia.ESTADOS;
    let retirados = 0;
    for (let i = frutos.length - 1; i >= 0; i--) {
      if (frutos[i].data.estado === ESTADOS.EN_RED) {
        scene.remove(frutos[i].mesh);
        frutos.splice(i, 1);
        retirados++;
      }
    }
    recalcularMetricasCanastaYRed(null);
    sincronizarMeshes();
    return retirados;
  }

  function setTreeScale(scale, entorno) {
    App.TreeManager.setTreeScale(scale);
    sincronizarCentroConTronco();
    const radioCopa = App.TreeManager.getCanopyRadius();
    if (anilloCopa) {
      const rNorm = Math.max(0.5, radioCopa);
      anilloCopa.scale.set(rNorm / 2.8, rNorm / 2.8, 1);
    }
    if (entorno) {
      entorno.alturaCopa = App.TreeManager.getCanopyHeight();
    }
  }

  function setCapacidadCanasta(litrosMax) {
    canastaConfig.capacidadMaxLitros = Math.max(10, Number(litrosMax) || 18);
    canastaConfig.capacidadMaxKg = canastaConfig.capacidadMaxLitros * 0.66;
    recalcularMetricasCanastaYRed(null);
  }

  async function iniciar(containerEl, initialState) {
    container = containerEl;
    scene = new THREE.Scene();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 140);
    camera.position.copy(CAM_POS_DEFAULT);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.target.copy(CAM_TARGET_DEFAULT);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.4;
    controls.maxDistance = 22.0;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.update();

    construirEscenario(initialState.entorno);

    App.TreeManager.init(scene, initialState.treeScale || 1.0);
    await App.TreeManager.load("./assets/models/tree_with_green_leafs.glb");
    setTreeScale(initialState.treeScale || 1.0, initialState.entorno);

    App.Cloth3D.crearMalla(scene, initialState.entorno);
    App.Cloth3D.setVisible(initialState.redActiva);

    window.addEventListener("resize", () => {
      if (!container || !camera || !renderer) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
  }

  function renderizar() {
    if (!renderer || !scene || !camera) return;
    if (controls) controls.update();
    renderer.render(scene, camera);
  }

  function reconstruirRed(entorno) {
    App.Cloth3D.reconstruirGeometria(entorno);
    if (luzSensorIoT) {
      luzSensorIoT.position.y = (entorno.alturaRedCentro || 1.3) + 0.14;
    }
  }

  function setRedVisible(visible) {
    App.Cloth3D.setVisible(visible);
  }

  function centrarCamara() {
    if (!camera || !controls) return;
    camAnim = {
      t: 0,
      startPos: camera.position.clone(),
      startTarget: controls.target.clone()
    };
  }

  function resetear() {
    for (let i = frutos.length - 1; i >= 0; i--) {
      scene.remove(frutos[i].mesh);
    }
    frutos = [];
    nextFruitId = 1;
    spawnAccumulator = 0;
    deformacionRedChica = 0;
    actualizarMallaRedChica();
    estadisticasVivo.cosechadoHistoricoKg = 0;
    recalcularMetricasCanastaYRed(null);
    App.Cloth3D.resetear();
  }

  function obtenerEstadisticas() {
    return estadisticasVivo;
  }

  return {
    iniciar,
    actualizar,
    renderizar,
    reconstruirRed,
    setRedVisible,
    setTreeScale,
    setCapacidadCanasta,
    cosecharCanasta,
    vaciarRed,
    centrarCamara,
    resetear,
    obtenerEstadisticas
  };
})();