/**
 * Módulo [5.5/7]: Máquina de Estados Física y Biológica por Fruto Individual
 * Ciclo: Brote (EN_ARBOL) -> Crecimiento & Maduración -> Caída con viento (CAYENDO) ->
 *        Deslizamiento/Rodamiento en red (EN_RED) -> Ingreso y pudrición en canasta (EN_CANASTA).
 */
window.App = window.App || {};

window.App.FrutoInstancia = (function () {
  const ESTADOS = {
    EN_ARBOL: "EN_ARBOL",
    CAYENDO: "CAYENDO",
    EN_RED: "EN_RED",
    EN_CANASTA: "EN_CANASTA",
    DESCARTADO: "DESCARTADO"
  };

  class Fruto {
    constructor(id, especieId, anclaje) {
      this.id = id;
      this.especieId = especieId;
      this.especie = window.App.Config.obtenerFruto(especieId);
      this.genetica = window.App.Config.generarVarianteIndividual(especieId);

      this.localAnchor = anclaje.localAnchor.clone();
      this.posicion = anclaje.worldPosition.clone();
      this.velocidad = new THREE.Vector3(0, 0, 0);
      this.rotacion = new THREE.Euler(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      );

      // Inicia como brote visible al 22% de su calibre y color inmaduro
      this.estado = ESTADOS.EN_ARBOL;
      this.crecimiento = 0.22;
      this.madurez = 0.0;       // 0.0 (inmaduro) -> 1.0 (maduro) -> >1.0 (sobremaduro)
      this.magulladura = 0.0;   // 0.0 -> 1.0
      this.pudricion = 0.0;     // 0.0 -> 1.0
      this.tiempoEnRed = 0.0;
      this.tiempoEnCanasta = 0.0;
    }

    get masaActualKg() {
      const factorCrecimiento = 0.12 + 0.88 * Math.pow(this.crecimiento, 2.0);
      const mermaPudricion = 1.0 - 0.22 * Math.min(1.0, this.pudricion);
      return this.genetica.masaObjetivoKg * factorCrecimiento * mermaPudricion;
    }

    obtenerEscala3D(targetVec) {
      const r = this.genetica.radioObjetivo * this.crecimiento;
      const { sx, sy, sz } = this.genetica.formaTriaxial;
      return targetVec.set(r * sx, r * sy, r * sz);
    }

    get estadoSanitario() {
      if (this.pudricion >= 0.60) return "podrido";
      if (this.magulladura >= 0.30 || this.pudricion >= 0.28) return "magullado";
      return "sano";
    }

    /**
     * Interpola color sin reutilizar la misma instancia auxiliar como argumento de .lerp()
     */
    obtenerColorActual(targetColor, tempA, tempB) {
      tempA.set(this.especie.colorInmaduro || "#3f7a34");
      tempB.set(this.especie.colorFruto || "#d9534f");

      const tMad = Math.min(1.0, Math.max(0.0, this.madurez));
      targetColor.copy(tempA).lerp(tempB, tMad);

      if (this.magulladura > 0.15) {
        tempB.set("#6e3b1e");
        targetColor.lerp(tempB, Math.min(0.65, this.magulladura * 0.75));
      }

      if (this.pudricion > 0.08) {
        tempB.set(this.especie.colorPodrido || "#2b1d14");
        targetColor.lerp(tempB, Math.min(1.0, this.pudricion * 1.15));
      }

      return targetColor;
    }

    actualizar(dt, ctx) {
      const {
        entorno,
        tasas,
        treeScale,
        multBiologico,
        canasta,
        canastaLlena,
        cloth3D
      } = ctx;

      const radioActual = this.genetica.radioObjetivo * this.crecimiento;

      // -----------------------------------------------------------------------
      // 1. EN EL ÁRBOL: Crece, madura, se mece con el viento y cae al madurar
      // -----------------------------------------------------------------------
      if (this.estado === ESTADOS.EN_ARBOL) {
        this.posicion.copy(this.localAnchor).multiplyScalar(treeScale);

        const pasoCrec = tasas.tasaCrecimiento * multBiologico.crecimiento * dt;
        if (this.crecimiento < 1.0) {
          this.crecimiento = Math.min(1.0, this.crecimiento + pasoCrec);
        }
        this.madurez += pasoCrec * 1.15;

        const viento = entorno.velocidadViento || 0;
        if (viento > 0.05) {
          const t = performance.now() * 0.004 + this.id * 1.3;
          this.posicion.x += Math.sin(t) * 0.015 * viento;
          this.posicion.z += Math.cos(t * 0.85) * 0.015 * viento;
        }

        // Empieza a desprenderse cuando alcanza madurez >= 0.72, más rápido si hay viento
        const madurezLista = Math.max(0, (this.madurez - 0.72) * 2.4);
        const factorViento = 1.0 + Math.pow(viento / 3.5, 1.5) * 0.85;
        const lambdaCaida = tasas.tasaCaida * madurezLista * factorViento;
        const probCaida = 1 - Math.exp(-lambdaCaida * dt);

        if (this.madurez >= 0.72 && Math.random() < probCaida) {
          this.estado = ESTADOS.CAYENDO;
          const rafagaAng = Math.random() * Math.PI * 2;
          this.velocidad.set(
            viento * 0.35 + Math.cos(rafagaAng) * 0.18 * viento,
            -0.2,
            Math.sin(rafagaAng) * 0.22 * viento
          );
        }
        return;
      }

      // -----------------------------------------------------------------------
      // 2. CAYENDO: Gravedad + deriva de viento + llegada a canasta o red
      // -----------------------------------------------------------------------
      if (this.estado === ESTADOS.CAYENDO) {
        const g = 9.81;
        const viento = entorno.velocidadViento || 0;
        const tWave = performance.now() * 0.005 + this.id;

        this.velocidad.y -= g * dt;
        this.velocidad.x += (viento * 0.25 + Math.sin(tWave) * viento * 0.28 - this.velocidad.x * 0.25) * dt;
        this.velocidad.z += (Math.cos(tWave * 0.9) * viento * 0.28 - this.velocidad.z * 0.25) * dt;

        this.posicion.addScaledVector(this.velocidad, dt);
        this.rotacion.x += 2.6 * dt;
        this.rotacion.z += 2.1 * dt;

        if (!canastaLlena && this._intentarEntrarCanasta(canasta, radioActual)) {
          return;
        }

        if (cloth3D && cloth3D.estaDentroDeRed(this.posicion.x, this.posicion.z)) {
          const yRed = cloth3D.obtenerAlturaY(this.posicion.x, this.posicion.z);
          if (this.posicion.y - radioActual <= yRed) {
            const velImpacto = Math.abs(this.velocidad.y);
            const resImpacto = cloth3D.aplicarImpacto(
              this.posicion.x,
              this.posicion.z,
              this.masaActualKg,
              velImpacto,
              entorno
            );

            if (resImpacto.energiaResidual > this.genetica.resistenciaImpactoJ) {
              const exceso =
                (resImpacto.energiaResidual - this.genetica.resistenciaImpactoJ) /
                this.genetica.resistenciaImpactoJ;
              this.magulladura = Math.min(1.0, this.magulladura + 0.3 + exceso * 0.4);
            }

            // Impulso inicial hacia la canasta para que el flujo sea fluido y dinámico
            const toBasketX = canasta.centro.x - this.posicion.x;
            const toBasketZ = canasta.centro.z - this.posicion.z;
            const dBasket = Math.max(0.05, Math.hypot(toBasketX, toBasketZ));

            this.posicion.y = yRed + radioActual;
            this.velocidad.x = (toBasketX / dBasket) * 0.85;
            this.velocidad.y = 0;
            this.velocidad.z = (toBasketZ / dBasket) * 0.85;
            this.estado = ESTADOS.EN_RED;
            return;
          }
        }

        if (this.posicion.y <= radioActual) {
          this.estado = ESTADOS.DESCARTADO;
        }
        return;
      }

      // -----------------------------------------------------------------------
      // 3. EN LA RED: Canalización fluida hacia la canasta
      // -----------------------------------------------------------------------
      if (this.estado === ESTADOS.EN_RED) {
        this.tiempoEnRed += dt;

        if (!canastaLlena) {
          // Guía activa hacia el centro de la canasta para que todos los frutos caídos entren
          const dx = canasta.centro.x - this.posicion.x;
          const dz = canasta.centro.z - this.posicion.z;
          const dist = Math.hypot(dx, dz);

          if (dist <= canasta.radioBoca) {
            this._ingresarACanasta(canasta, radioActual);
            return;
          }

          const dirX = dx / Math.max(0.01, dist);
          const dirZ = dz / Math.max(0.01, dist);
          const pendiente = cloth3D
            ? cloth3D.obtenerPendienteRadial(this.posicion.x, this.posicion.z)
            : { senAlpha: 0.35 };

          const acel = 9.81 * Math.max(0.28, pendiente.senAlpha) * 1.45;
          this.velocidad.x = (this.velocidad.x + dirX * acel * dt) * 0.92;
          this.velocidad.z = (this.velocidad.z + dirZ * acel * dt) * 0.92;
        } else {
          // Si la canasta ya está al 100%, se acumulan y empiezan a pudrirse en la red
          this.velocidad.x *= 0.82;
          this.velocidad.z *= 0.82;

          const multMag = 1.0 + this.magulladura * (this.especie.factorMagulladura || 2.0);
          const tasaPud =
            (tasas.tasaPudricion * multBiologico.pudricion * multMag) /
            this.genetica.resistenciaPudricion;
          this.pudricion = Math.min(1.0, this.pudricion + tasaPud * dt);
        }

        this.posicion.x += this.velocidad.x * dt;
        this.posicion.z += this.velocidad.z * dt;

        if (cloth3D) {
          cloth3D.aplicarPesoContinuo(this.posicion.x, this.posicion.z, this.masaActualKg, dt);
          this.posicion.y = cloth3D.obtenerAlturaY(this.posicion.x, this.posicion.z) + radioActual;
        }

        const rSeguro = Math.max(0.02, radioActual);
        this.rotacion.z -= (this.velocidad.x * dt) / rSeguro;
        this.rotacion.x += (this.velocidad.z * dt) / rSeguro;
        return;
      }

      // -----------------------------------------------------------------------
      // 4. EN LA CANASTA: Almacenamiento + maduración/pudrición progresiva
      // -----------------------------------------------------------------------
      if (this.estado === ESTADOS.EN_CANASTA) {
        this.tiempoEnCanasta += dt;
        const factorMag = 1.0 + this.magulladura * 1.8;
        const tasaPudCanasta =
          (tasas.tasaPudricion * 1.35 * multBiologico.pudricion * factorMag) /
          this.genetica.resistenciaPudricion;
        this.pudricion = Math.min(1.0, this.pudricion + tasaPudCanasta * dt);
      }
    }

    _intentarEntrarCanasta(canasta, radioActual) {
      const dx = this.posicion.x - canasta.centro.x;
      const dz = this.posicion.z - canasta.centro.z;
      const distHorizontal = Math.hypot(dx, dz);
      const bordeSuperiorY = canasta.centro.y + canasta.altura;

      if (distHorizontal <= canasta.radio && this.posicion.y - radioActual <= bordeSuperiorY) {
        this._ingresarACanasta(canasta, radioActual);
        return true;
      }
      return false;
    }

    _ingresarACanasta(canasta, radioActual) {
      this.estado = ESTADOS.EN_CANASTA;
      this.velocidad.set(0, 0, 0);
      this.madurez = Math.max(this.madurez, 1.0);

      const nivelLlenado = Math.min(0.92, Math.max(0, canasta.fraccionLlenado || 0));
      const angulo = Math.random() * Math.PI * 2;
      const radioMax = Math.max(0.05, canasta.radio - radioActual * 1.15);
      const r = Math.sqrt(Math.random()) * radioMax;

      this.posicion.set(
        canasta.centro.x + Math.cos(angulo) * r,
        canasta.centro.y + radioActual + nivelLlenado * (canasta.altura * 0.82),
        canasta.centro.z + Math.sin(angulo) * r
      );
    }
  }

  return {
    ESTADOS,
    Fruto
  };
})();