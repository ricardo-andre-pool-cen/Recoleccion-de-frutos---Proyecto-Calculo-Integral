# Red Cónica 3D | Simulación de Cosecha Frutal, Física Masa-Resorte y Análisis Integral

Aplicación web interactiva desarrollada en **Three.js (r128)** y **JavaScript modular (ES6+)** que modela en tiempo real la abscisión natural de frutos desde un árbol tridimensional, su impacto y amortiguación sobre una **red cónica deformable**, su canalización hacia una **canasta recolectora con telemetría en vivo** y la evaluación cuantitativa de aprovechamiento mediante **Cálculo Integral** y el **Teorema Fundamental del Cálculo (TFC)**.

🔗 **Demostración en vivo:** <https://softrd.net/Temporal-Folder/Simulacion-de-arboles/>

---

## Tabla de Contenidos

1. [Descripción General y Propósito](#1-descripción-general-y-propósito)
2. [Arquitectura y Estructura del Proyecto](#2-arquitectura-y-estructura-del-proyecto)
3. [Desglose Detallado de Módulos](#3-desglose-detallado-de-módulos)
4. [Modelo Físico, Cinemático y Masa-Resorte](#4-modelo-físico-cinemático-y-masa-resorte)
5. [Modelo Biológico y Catálogo Agronómico](#5-modelo-biológico-y-catálogo-agronómico)
6. [Modelo Matemático de Cálculo Integral y TFC](#6-modelo-matemático-de-cálculo-integral-y-tfc)
7. [Interfaz de Usuario y Telemetría](#7-interfaz-de-usuario-y-telemetría)
8. [Requisitos, Instalación y Ejecución Local](#8-requisitos-instalación-y-ejecución-local)
9. [Autoría y Licencia](#9-autoría-y-licencia)

---

## 1. Descripción General y Propósito

En huertos frutícolas tropicales y de traspatio (como en la península de Yucatán), la caída libre de frutos maduros provoca impactos contra el suelo cuya energía cinética supera con frecuencia el umbral de resistencia mecánica de la pulpa y el exocarpio. Esto ocasiona magulladuras internas ocultas y acelera exponencialmente la pudrición postcosecha.

**Red Cónica 3D** permite simular, visualizar y cuantificar el desempeño geométrico, mecánico y económico de un sistema de captura en forma de **tronco de cono invertido** instalado alrededor del tronco del árbol, contrastando el escenario **con red cónica activa** frente a la **recolección tradicional en suelo** tanto en la escena 3D en tiempo real como en el módulo analítico de integración numérica.

---

## 2. Arquitectura y Estructura del Proyecto

El proyecto opera bajo una arquitectura **zero-build** (sin empaquetadores ni transpiladores externos), encapsulando cada responsabilidad dentro del espacio de nombres global `window.App` y cargando Three.js, `OrbitControls` y `GLTFLoader` vía CDN:

```text
├── index.html                        # Estructura del HUD, panel lateral de 3 pestañas, píldora física y vista móvil
├── css/
│   └── styles.css                    # Diseño glassmorphism, modo sin interfaz (ui-hidden) y responsividad
├── assets/
│   └── models/
│       └── tree_with_green_leafs.glb # Modelo 3D del árbol con mallas de tronco y follaje
└── js/
    ├── config/
    │   └── frutos.js                 # [Módulo 1/7] Catálogo agronómico y generador estocástico individual
    ├── math/
    │   └── calculoIntegral.js        # [Módulo 2/7] Cinemática, deterioro Q10, cuadraturas numéricas y TFC
    ├── physics/
    │   ├── redConicaCloth3D.js       # [Módulo 3/7] Simulación física masa-resorte 3D de la malla cónica
    │   └── frutoInstancia.js         # [Módulo 4/7] Máquina de estados física y biológica por fruto
    ├── simulation/
    │   ├── treeManager.js            # [Módulo 5/7] Normalización del .glb, centrado de tronco y anclajes en copa
    │   └── escena3D.js               # [Módulo 6/7] Motor Three.js, colisiones esféricas y red recolectora
    └── ui/
        └── appController.js          # [Módulo 7/7] Orquestador de eventos, gráficas 2D, telemetría y CSV
```

### Flujo de Ejecución del Sistema

1. **Inicialización (`appController.js`):** enlaza los controles de interfaz (incluido el modo `Ocultar UI`), configura las etiquetas de telemetría, puebla el selector de especies e inicializa la escena 3D.
2. **Carga del Modelo 3D (`treeManager.js`):** importa `tree_with_green_leafs.glb`, normaliza su altura a $6.0\text{ m}$ base, centra el pivote exactamente en la sección inferior del tronco $(X=0, Z=0)$ apoyado en $Y=0$, optimiza el `alphaTest` de las hojas y muestrea cientos de puntos de anclaje en las mallas `leaves_Leaves_0`.
3. **Construcción del Entorno (`escena3D.js` y `redConicaCloth3D.js`):** crea el cielo diurno, iluminación hemisférica y direccional con sombras (`PCFSoftShadowMap`), césped instanciado (`InstancedMesh`), la red cónica deformable superior y la red recolectora inferior con sensores LED.
4. **Bucle Principal (`requestAnimationFrame`):** avanza la física en sub-pasos estables, actualiza el crecimiento, caída, impacto, rodamiento y pudrición de cada fruto, resuelve colisiones esféricas 3D y actualiza las métricas en pantalla cada $0.12\text{ s}$.

---

## 3. Desglose Detallado de Módulos

### `js/config/frutos.js` — Configuración Agronómica y Variabilidad Biológica
* Almacena los parámetros biomecánicos, fenológicos y económicos de cada cultivo: masa promedio ($\text{kg}$), porcentaje de pulpa útil ($\%$), época de cosecha pico, energía crítica de impacto ($\text{J}$), tasa de abscisión base ($\text{frutos/día}$), constante de pudrición $k_{\text{base}}$ ($\text{día}^{-1}$), factor de magulladura, precio ($\text{MXN/kg}$), escala triaxial y paleta de colores por etapa de madurez.
* Implementa un **generador gaussiano acotado mediante transformación de Box-Muller** (`normalAcotada`) para dotar a cada fruto individual de calibre único, deformación elipsoidal triaxial $(s_x, s_y, s_z)$, masa proporcional al volumen ($m = \rho \cdot V$) y resistencia individual al impacto y al deterioro, evitando clones idénticos.
* Permite registrar especies personalizadas en tiempo real desde la interfaz.

### `js/math/calculoIntegral.js` — Motor Matemático y Cuadraturas Numéricas
* Calcula la cinemática de impacto en suelo vs. red, la eficiencia de amortiguamiento, la deflexión elástica máxima y el área lateral del tronco de cono.
* Evalúa las funciones de tasa instantánea en $\text{kg/día}$: caída total $r(t)$, captura aprovechable con red $s(t)$ y aprovechamiento sin red $m_{\text{sin}}(t)$.
* Ejecuta la integración numérica definida sobre $[a, b]$ con $n$ subintervalos mediante **Suma de Riemann por la izquierda**, **Suma de Riemann por la derecha**, **Suma de Riemann por punto medio**, **Regla del Trapecio** y **Regla de Simpson 1/3**.
* Verifica numéricamente el **Teorema Fundamental del Cálculo (TFC)** mediante derivación centrada de $F(x) = \int_a^x r(t)\,dt$.

### `js/physics/redConicaCloth3D.js` — Malla Cónica Deformable Masa-Resorte
* Construye una topología polar de $15\text{ anillos radiales} \times 40\text{ sectores angulares}$ ($600\text{ nodos}$) entre el collar central ($r_0 = 0.24\text{ m}$) y el perímetro exterior soportado por $6\text{ postes}$.
* Conecta los nodos mediante **resortes estructurales radiales**, **resortes circunferenciales** y **resortes diagonales de corte** para distribuir las ondas elásticas producidas por cada impacto.
* Integra las ecuaciones de movimiento vertical mediante **Euler simpléctico con $5\text{ sub-pasos}$ por cuadro**, actualiza las normales de la geometría en tiempo real y colorea dinámicamente los vértices según la tensión elástica (esmeralda $\rightarrow$ cian $\rightarrow$ ámbar).
* Provee interpolación bilineal de altura $Y(x, z)$ y cálculo del gradiente de pendiente radial $\sin(\alpha)$ para guiar el rodamiento de los frutos hacia el centro.

### `js/physics/frutoInstancia.js` — Máquina de Estados por Fruto
* Gestiona el ciclo de vida completo de cada instancia de fruto a través de sus estados:
  1. `EN_ARBOL`: permanece anclado a su vértice de follaje, incrementa su calibre y madurez según temperatura y tasa de crecimiento, oscila con el viento y calcula su probabilidad exponencial de desprendimiento al superar una madurez de $0.65$.
  2. `CAYENDO`: desciende bajo gravedad ($g = 9.81\text{ m/s}^2$) y deriva horizontal por ráfagas de viento mientras rota en el aire.
  3. `EN_RED`: tras impactar la red cónica, absorbe energía residual (incrementando su índice de magulladura si supera su resistencia crítica en Joules) y rueda por la pendiente hacia la canasta central.
  4. `EN_CANASTA`: ingresa a la red recolectora inferior, acumula volumen y peso, y experimenta maduración/pudrición gradual según las condiciones ambientales.
  5. `EN_SUELO_DANADO` / `DESCARTADO`: cuando la red está desactivada o el fruto cae fuera de cobertura, impacta el césped, sufre daño mecánico y queda excluido de la cosecha útil.

### `js/simulation/treeManager.js` — Gestor del Modelo `.glb`
* Escala el modelo `tree_with_green_leafs.glb` a una altura estándar de $6.0\text{ m}$ (multiplicada por `treeScale`).
* Promedia los vértices inferiores de las mallas de madera ($0 \le y \le 0.22 \cdot H_{\text{base}}$) para alinear el eje del tronco con el centro de la red cónica y apoyar la base en $Y = 0$.
* Configura `alphaTest = 0.35` y `DoubleSide` en los materiales de follaje para evitar artefactos de transparencia y recolecta coordenadas válidas para el nacimiento de brotes.

### `js/simulation/escena3D.js` — Escena 3D, Colisiones y Recolección
* Genera proceduralmente texturas de relieve para la cáscara de los frutos, textura de césped con $2,800$ briznas instanciadas, domo celeste y nubes animadas.
* Construye la **red recolectora inferior** con aro exterior, aro interior alrededor del tronco, $4\text{ patas}$, malla deformable y $4\text{ módulos sensores LED}$ que cambian de color según el porcentaje de llenado (verde $<75\%$, ámbar $75\%\text{–}99\%$, rojo $\ge 100\%$).
* Implementa **detección continua de cruce de plano** para evitar efecto túnel a altas velocidades de simulación y ejecuta un solucionador iterativo de **colisiones esféricas 3D** con conservación de momento entre frutos.

### `js/ui/appController.js` — Controlador de Interfaz y Analítica
* Sincroniza los controles deslizantes de simulación, cultivo e integración con el estado global.
* Renderiza en `<canvas>` las particiones de Riemann/Trapecio junto con las curvas $r(t)$, $s(t)$, $m_{\text{sin}}(t)$ y el marcador vertical $x$ del TFC.
* Actualiza la vista tipo smartphone con peso neto, valor económico en MXN, conteo sanitario, porcentaje de llenado, alertas operativas y descarga de reportes `.csv`.

---

## 4. Modelo Físico, Cinemático y Masa-Resorte

### 4.1 Cinemática de Impacto y Amortiguación
Para un fruto de masa $m$ que cae desde una altura efectiva $h$ bajo aceleración gravitacional $g = 9.81\text{ m/s}^2$:

$$v = \sqrt{2gh}, \qquad E_k = \frac{1}{2}mv^2$$

Al impactar la red cónica con ángulo de inclinación $\theta$ y coeficiente de amortiguamiento $c$, la eficiencia de disipación energética $\eta_{\text{amort}}$ determina la energía residual transferida al fruto:

$$E_{\text{res}} = E_{\text{imp}}\,(1 - \eta_{\text{amort}})$$

Si $E_{\text{res}} > E_{\text{crítica}}$, el fruto sufre magulladura interna. La deflexión elástica máxima $\Delta y_{\max}$ de la malla de rigidez $k$ se obtiene resolviendo el balance energético $\frac{1}{2}k\,\Delta y^2 - mg\,\Delta y - E_{\text{imp}} = 0$:

$$\Delta y_{\max} = \frac{-mg + \sqrt{(mg)^2 + 2kE_{\text{imp}}}}{k}\,(1.15 - 0.25c)$$

### 4.2 Geometría del Tronco de Cono
Dado el radio exterior de la red $R$, el radio del collar central $r_0 = 0.24\text{ m}$ y el ángulo de inclinación $\theta$:

$$h_{\text{cono}} = (R - r_0)\tan(\theta), \qquad g_{\text{cono}} = \sqrt{(R - r_0)^2 + h_{\text{cono}}^2}, \qquad A_{\text{malla}} = \pi (R + r_0)\,g_{\text{cono}}$$

---

## 5. Modelo Biológico y Catálogo Agronómico

### 5.1 Cinética de Deterioro Postcosecha ($Q_{10}$)
La tasa efectiva de pudrición $k_{\text{eff}}$ ($\text{día}^{-1}$) responde a la temperatura ambiental $T$ ($^\circ\text{C}$), la humedad relativa $H$ ($\%$) y el factor de daño mecánico por impacto $f_{\text{golpe}}$:

$$k_{\text{eff}} = k_{\text{base}} \cdot 1.85^{\frac{T - 25}{10}} \cdot \left(1 + 1.45\left(\frac{H}{100}\right)^2\right) \cdot f_{\text{golpe}}$$

### 5.2 Parámetros de Cultivos Integrados

| Cultivo | Nombre Científico | Masa Media | Pulpa Útil | Límite Golpe | Caída Base | $k_{\text{pudrición}}$ | Precio Ref. |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Zapote Mamey** | *Pouteria sapota* | $0.54\text{ kg}$ | $71\%$ | $2.8\text{ J}$ | $14\text{ frutos/día}$ | $0.18\text{ día}^{-1}$ | $\$38\text{ MXN/kg}$ |
| **Mango Ataulfo** | *Mangifera indica* | $0.23\text{ kg}$ | $69\%$ | $1.6\text{ J}$ | $26\text{ frutos/día}$ | $0.24\text{ día}^{-1}$ | $\$28\text{ MXN/kg}$ |
| **Zapote Domingo** | *Mammea americana L.* | $0.85\text{ kg}$ | $60\%$ | $3.5\text{ J}$ | $9\text{ frutos/día}$ | $0.21\text{ día}^{-1}$ | $\$34\text{ MXN/kg}$ |
| **Naranja Agria** | *Citrus aurantium* | $0.19\text{ kg}$ | $52\%$ | $2.2\text{ J}$ | $30\text{ frutos/día}$ | $0.14\text{ día}^{-1}$ | $\$16\text{ MXN/kg}$ |

---

## 6. Modelo Matemático de Cálculo Integral y TFC

### 6.1 Funciones de Tasa Instantánea ($\text{kg/día}$)
1. **Tasa total de abscisión $r(t)$:** modela la caída diaria considerando masa promedio, abscisión base, factor térmico y modulación fenológica semanal:
   $$r(t) = \lambda_{\text{abs}} \cdot m \cdot \left[1 + 0.32\sin\left(\frac{2\pi t}{7}\right) + 0.22\,e^{-0.18(t - 6.5)^2}\right] \cdot \max\left(0.5,\, 1 + 0.015(T - 26)\right)$$
2. **Tasa aprovechable sin red $m_{\text{sin}}(t)$:** aplica decaimiento exponencial por exposición al suelo húmedo y golpe:
   $$m_{\text{sin}}(t) = r(t) \cdot e^{-k_{\text{eff}}\,\tau_{\text{suelo}}(t)}$$
3. **Tasa rescatada con red cónica $s(t)$:** combina la fracción interceptada por la cobertura de copa $C = \min\left(1, (R / R_{\text{copa}})^2\right)$ con la fracción remanente fuera de la red:
   $$s(t) = r(t)\,C\,\eta_{\text{calidad}} + r(t)\,(1 - C)\,e^{-1.6\,k_{\text{eff}}}$$

### 6.2 Integrales Definidas y Merma Evitada
Sobre el periodo de cosecha $[a, b]$ con paso $\Delta t = \frac{b - a}{n}$:

* **Biomasa total caída:** $M_{\text{total}} = \int_a^b r(t)\,dt$
* **Biomasa rescatada con red:** $M_{\text{red}} = \int_a^b s(t)\,dt$
* **Biomasa aprovechable sin red:** $M_{\text{sin}} = \int_a^b m_{\text{sin}}(t)\,dt$
* **Merma evitada:** $\Delta M = \max\left(0,\, M_{\text{red}} - M_{\text{sin}}\right)$

### 6.3 Métodos de Integración Numérica Implementados
* **Suma de Riemann (Izquierda, Derecha y Punto Medio):** aproximación rectangular de orden $\mathcal{O}(\Delta t)$ y $\mathcal{O}(\Delta t^2)$.
* **Regla del Trapecio:** aproximación lineal por tramos $\sum_{i=0}^{n-1} \frac{f(t_i) + f(t_{i+1})}{2}\Delta t$ de orden $\mathcal{O}(\Delta t^2)$.
* **Regla de Simpson 1/3:** interpolación cuadrática $\frac{h}{3}\left[f(a) + 4\sum_{i\text{ impar}} f(t_i) + 2\sum_{i\text{ par}} f(t_i) + f(b)\right]$ de orden $\mathcal{O}(\Delta t^4)$.

### 6.4 Verificación del Teorema Fundamental del Cálculo (TFC)
Para la función de acumulación $F(x) = \int_a^x r(t)\,dt$, el sistema comprueba numéricamente que la derivada instantánea coincide con la tasa de caída $r(x)$:

$$F'(x) \approx \frac{F(x + \varepsilon) - F(x - \varepsilon)}{2\varepsilon} = r(x), \qquad \varepsilon = 0.001$$

---

## 7. Interfaz de Usuario y Telemetría

* **Barra Superior (HUD):**
  * `☰ Panel`: despliega u oculta el panel lateral de configuración.
  * `🟢 Red: ACTIVA / 🔴 DESACTIVADA`: despliega o pliega la red cónica 3D para comparar escenarios.
  * `🧺 Cosechar`: vacía la canasta recolectora, acumula los kilogramos útiles en el histórico y libera volumen.
  * `🎥 Centrar` / `⏸ Pausar` / `↺ Reiniciar`: controla la cámara orbital y el ciclo de simulación.
  * `📱 Celular` / `Ocultar UI`: muestra u oculta el monitor móvil o limpia toda la interfaz para observar únicamente la escena 3D.
* **Panel Lateral (3 Pestañas):**
  * **1. App y Entorno:** velocidad de simulación ($0.1\times\text{–}25\times$), escala del árbol ($0.5\times\text{–}2.0\times$), tasas independientes de brote, crecimiento y caída, capacidad de canasta ($\text{L}$), geometría de red ($R$, $\theta$, rigidez $k$, amortiguamiento) y variables climáticas (viento, temperatura, humedad).
  * **2. Fruto:** selector de cultivo, ajuste en vivo de parámetros biomecánicos y alta de nuevos cultivos.
  * **3. Integral:** configuración de $[a, b]$, particiones $n$, método numérico, gráfica comparativa en `<canvas>`, tarjetas de resultados y evaluador interactivo $x$ del TFC.
* **Monitor Móvil y Píldora Física:** muestra velocidad terminal, energía de impacto en suelo vs. residual en red, deflexión viva en centímetros, peso neto en canasta, valor en MXN, estado sanitario y exportación a `.csv`.

---

## 8. Requisitos, Instalación y Ejecución Local

Dado que `THREE.GLTFLoader` realiza peticiones HTTP para cargar `./assets/models/tree_with_green_leafs.glb`, **el proyecto debe servirse mediante un servidor web local** (no abriendo `index.html` con el protocolo `file://`) y requiere conexión a Internet para cargar Three.js desde CDN.

1. **Clonar o descargar el proyecto:**
   ```bash
   git clone <url-del-repositorio>
   cd red-conica-3d
   ```
2. **Verificar el modelo 3D:**
   Confirmar que el archivo `tree_with_green_leafs.glb` esté ubicado en `assets/models/tree_with_green_leafs.glb`.
3. **Iniciar un servidor HTTP local:**
   * **Con Python:**
     ```bash
     python -m http.server 8080
     ```
   * **Con Node.js:**
     ```bash
     npx serve .
     ```
   * **Con VS Code:** abrir la carpeta y pulsar **Go Live** con la extensión *Live Server*.
4. **Acceder desde el navegador:**
   Abrir `http://localhost:8080` o probar la versión desplegada en <https://softrd.net/Temporal-Folder/Simulacion-de-arboles/>.

---

## 9. Autoría y Licencia

Desarrollado por **Salomón Jesús Balam Chuc** (**SoftRD** — `softrd.net`), Facultad de Matemáticas (FMAT), Universidad Autónoma de Yucatán (UADY).

Distribuido bajo licencia **MIT** para fines académicos, de investigación agronómica y demostración educativa.