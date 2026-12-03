/**
 * Módulo [5.2/7]: Gestor del Modelo 3D del Árbol (.glb)
 * Normaliza la escala del árbol, centra el pivote en la base del tronco (X/Z)
 * y apoya la base en Y = 0, además de muestrear anclajes en las mallas de follaje.
 */
window.App = window.App || {};

window.App.TreeManager = (function () {
  const BASE_HEIGHT = 6.0;

  let treeContainer = null;
  let rawModel = null;
  let currentScale = 1.0;
  let pivotOffset = { x: 0.02, z: 0.003 };
  let canopyAnchors = [];
  let canopyBounds = new THREE.Box3();
  let isLoaded = false;

  function init(scene, initialScale = 1.0) {
    currentScale = initialScale;
    treeContainer = new THREE.Group();
    treeContainer.name = "NormalizedTreeContainer";
    scene.add(treeContainer);
  }

  function calcularCentroTronco(model) {
    model.updateMatrixWorld(true);
    let sumX = 0;
    let sumZ = 0;
    let count = 0;
    const v = new THREE.Vector3();

    model.traverse((child) => {
      if (!child.isMesh || !child.geometry?.attributes?.position) return;
      const matName = Array.isArray(child.material)
        ? child.material.map((m) => m?.name || "").join(" ")
        : child.material?.name || "";
      const esHoja =
        /leaf|leaves/i.test(child.name) || /leaf|leaves/i.test(matName);
      if (esHoja) return;

      const pos = child.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        child.localToWorld(v);
        if (v.y >= 0 && v.y <= BASE_HEIGHT * 0.22) {
          sumX += v.x;
          sumZ += v.z;
          count++;
        }
      }
    });

    if (count > 0) {
      return { x: sumX / count, z: sumZ / count };
    }

    const fullBox = new THREE.Box3().setFromObject(model);
    const fullCenter = new THREE.Vector3();
    fullBox.getCenter(fullCenter);
    return { x: fullCenter.x, z: fullCenter.z };
  }

  function aplicarPosicionBase(model) {
    model.updateMatrixWorld(true);
    const normBox = new THREE.Box3().setFromObject(model);
    const trunkCenter = calcularCentroTronco(model);

    model.position.set(
      -trunkCenter.x + pivotOffset.x,
      -normBox.min.y,
      -trunkCenter.z + pivotOffset.z
    );
    model.updateMatrixWorld(true);
  }

  function load(glbUrl = "./assets/models/tree_with_green_leafs.glb") {
    return new Promise((resolve, reject) => {
      if (!THREE.GLTFLoader) {
        reject(new Error("THREE.GLTFLoader no está cargado en index.html"));
        return;
      }

      const loader = new THREE.GLTFLoader();
      loader.load(
        glbUrl,
        (gltf) => {
          while (treeContainer.children.length > 0) {
            treeContainer.remove(treeContainer.children[0]);
          }
          canopyAnchors = [];
          isLoaded = false;

          const model = gltf.scene;
          model.updateMatrixWorld(true);

          const rawBox = new THREE.Box3().setFromObject(model);
          const rawSize = new THREE.Vector3();
          rawBox.getSize(rawSize);

          const safeRawHeight = rawSize.y > 0.001 ? rawSize.y : 1.0;
          const normalizeFactor = BASE_HEIGHT / safeRawHeight;

          model.scale.multiplyScalar(normalizeFactor);
          aplicarPosicionBase(model);

          const tempVertex = new THREE.Vector3();
          let leafMeshesCount = 0;

          model.traverse((child) => {
            if (!child.isMesh) return;

            child.castShadow = true;
            child.receiveShadow = true;

            const materials = Array.isArray(child.material) ? child.material : [child.material];
            for (const mat of materials) {
              if (!mat) continue;
              if (mat.name === "Leaves" || child.name.includes("leaves_Leaves_0")) {
                mat.alphaTest = 0.35;
                mat.depthWrite = true;
                mat.transparent = false;
                mat.side = THREE.DoubleSide;
                mat.needsUpdate = true;
              }
            }

            if (child.name.includes("leaves_Leaves_0") && child.geometry?.attributes?.position) {
              leafMeshesCount++;
              const posAttr = child.geometry.attributes.position;
              const stride = 40;

              for (let i = 0; i < posAttr.count; i += stride) {
                tempVertex.fromBufferAttribute(posAttr, i);
                child.localToWorld(tempVertex);

                if (tempVertex.y >= BASE_HEIGHT * 0.36 && tempVertex.y <= BASE_HEIGHT * 0.92) {
                  canopyAnchors.push(tempVertex.clone());
                }
              }
            }
          });

          if (canopyAnchors.length === 0) {
            for (let i = 0; i < 200; i++) {
              const theta = Math.random() * Math.PI * 2;
              const r = 0.4 + Math.random() * 1.8;
              const y = BASE_HEIGHT * (0.45 + Math.random() * 0.42);
              canopyAnchors.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r));
            }
          }

          rawModel = model;
          treeContainer.add(model);
          isLoaded = true;
          setTreeScale(currentScale);

          console.info(
            `[TreeManager] Árbol .glb normalizado (${BASE_HEIGHT}m base). Mallas follaje: ${leafMeshesCount}, anclajes: ${canopyAnchors.length}`
          );
          resolve();
        },
        undefined,
        (err) => reject(err)
      );
    });
  }

  function setPivotOffset(x = 0, z = 0) {
    pivotOffset.x = Number(x) || 0;
    pivotOffset.z = Number(z) || 0;
    if (rawModel) {
      aplicarPosicionBase(rawModel);
      setTreeScale(currentScale);
    }
  }

  function setTreeScale(scale) {
    currentScale = Math.max(0.4, Math.min(2.5, Number(scale) || 1.0));
    if (treeContainer) {
      treeContainer.scale.setScalar(currentScale);
      treeContainer.updateMatrixWorld(true);
      canopyBounds.setFromObject(treeContainer);
    }
  }

  function getTreeScale() {
    return currentScale;
  }

  function getTreeRoot() {
    return treeContainer;
  }

  function sampleCanopyAnchor() {
    if (canopyAnchors.length === 0) {
      const local = new THREE.Vector3(0, 3.5, 0);
      return { localAnchor: local, worldPosition: local.clone().multiplyScalar(currentScale) };
    }
    const idx = Math.floor(Math.random() * canopyAnchors.length);
    const localAnchor = canopyAnchors[idx].clone();
    localAnchor.x += (Math.random() - 0.5) * 0.12;
    localAnchor.y -= Math.random() * 0.08;
    localAnchor.z += (Math.random() - 0.5) * 0.12;

    const worldPosition = localAnchor.clone().multiplyScalar(currentScale);
    return { localAnchor, worldPosition };
  }

  function getMaxCanopyCapacity() {
    return Math.max(12, Math.round(55 * Math.pow(currentScale, 2)));
  }

  function getCanopyRadius() {
    if (!isLoaded) return 2.8 * currentScale;
    const size = new THREE.Vector3();
    canopyBounds.getSize(size);
    return Math.max(size.x, size.z) * 0.5;
  }

  function getCanopyHeight() {
    return BASE_HEIGHT * 0.65 * currentScale;
  }

  return {
    BASE_HEIGHT,
    init,
    load,
    setPivotOffset,
    setTreeScale,
    getTreeScale,
    getTreeRoot,
    sampleCanopyAnchor,
    getMaxCanopyCapacity,
    getCanopyRadius,
    getCanopyHeight
  };
})();