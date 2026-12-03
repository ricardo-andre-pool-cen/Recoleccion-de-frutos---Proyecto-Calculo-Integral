# Simulación 3D de Red Cónica y Análisis Integral de Cosecha

Aplicación web interactiva desarrollada con **HTML5, CSS3, JavaScript y Three.js** para simular el ciclo de brotación, crecimiento, maduración, caída y captura de frutos bajo un árbol (`tree_with_green_leafs.glb`). El sistema incorpora una red cónica con canasta recolectora, un monitor de control tipo smartphone y un módulo de **Cálculo Integral**.

**Enlace de prueba:** [https://softrd.net/Temporal-Folder/Simulacion-de-arboles/](https://softrd.net/Temporal-Folder/Simulacion-de-arboles/)

## 1. ¿Qué simula el sistema?

El sistema combina una escena 3D en tiempo real con modelos físicos y matemáticos:

- **Árbol y copa (`treeManager.js`):** carga el modelo `.glb`, normaliza su escala base y centra su pivote en el tronco (`Y = 0`). Además, muestrea puntos de anclaje en el follaje donde aparecen los brotes.

- **Ciclo de vida del fruto (`frutoInstancia.js`):** cada fruto aparece en la copa, crece y madura según las tasas configuradas. Al alcanzar su madurez, se desprende y cae bajo los efectos de la gravedad, el viento y la resistencia del aire.

- **Red cónica deformable (`redConicaCloth3D.js`):** construye una malla 3D de geometría cónica e inclinación ajustable que recibe los impactos y se deforma dinámicamente. Cuando está activa, canaliza los frutos hacia el centro y la canasta recolectora; su estado e inclinación también determinan si los frutos son retenidos o descartados.

- **Canasta y monitor en celular (`escena3D.js`, `appController.js`):** registra en tiempo real los frutos acumulados, su peso neto, porcentaje de llenado respecto a la capacidad en litros, calibre promedio y estado (sanos, golpeados o podridos). También incorpora un registro de eventos y exportación de resultados en formato **CSV**.

- **Cálculo integral (`calculoIntegral.js`):** aproxima integrales definidas en el intervalo \([a,b]\), utilizando \(n\) subintervalos y diferentes métodos numéricos:
  - Sumas de Riemann (izquierda, derecha y punto medio).
  - Regla del Trapecio.
  - Regla de Simpson 1/3.
  - Representación gráfica de las funciones.
  - Evaluación del Teorema Fundamental del Cálculo (\(F'(x)=r(x)\)).

## 2. Estructura del proyecto

```text
Simulacion-de-arboles/
│
├── index.html
│
├── css/
│   └── styles.css
│
└── js/
    ├── config/
    │   └── frutos.js
    │
    ├── math/
    │   └── calculoIntegral.js
    │
    ├── physics/
    │   ├── redConicaCloth3D.js
    │   └── frutoInstancia.js
    │
    ├── simulation/
    │   ├── treeManager.js
    │   └── escena3D.js
    │
    └── ui/
        └── appController.js
```

### Descripción de archivos

| Archivo | Responsabilidad |
|---|---|
| `index.html` | Interfaz principal, barra superior, panel lateral de pestañas, lecturas físicas y monitor tipo smartphone. |
| `css/styles.css` | Estilos visuales, modo sin interfaz (`ui-hidden`) y diseño responsivo. |
| `js/config/frutos.js` | Catálogo de cultivos y parámetros base: masa, porcentaje de pulpa, abscisión, energía crítica de impacto, tasa de pudrición y precio por kilogramo. |
| `js/math/calculoIntegral.js` | Funciones de tasas, métodos de integración numérica, física teórica de la red y evaluación del TFC. |
| `js/physics/redConicaCloth3D.js` | Construcción y deformación dinámica de la malla de la red cónica. |
| `js/physics/frutoInstancia.js` | Lógica individual de crecimiento, caída, colisión, daño y pudrición de cada fruto. |
| `js/simulation/treeManager.js` | Carga del modelo `.glb`, normalización, centrado del pivote del tronco y muestreo de puntos de anclaje. |
| `js/simulation/escena3D.js` | Administración de la escena Three.js, iluminación, cámara orbital, ciclo de actualización y recolección en la canasta. |
| `js/ui/appController.js` | Gestión de controles, lecturas en tiempo real, gráficas en canvas, exportación CSV y bucle principal de la aplicación. |

## 3. Guía rápida de uso

1. **Controles de la aplicación y parámetros (Pestaña 1):** permite ajustar la velocidad del tiempo, la escala del árbol, las tasas de aparición, crecimiento y caída de frutos, la capacidad de la canasta en litros y los parámetros de la red y el clima (radio, inclinación, rigidez, amortiguamiento, viento, temperatura y humedad).

2. **Datos del fruto (Pestaña 2):** permite seleccionar un cultivo del catálogo o crear uno nuevo, modificando sus propiedades: masa, pulpa útil, caída base, límite de golpe, pudrición y precio.

3. **Cálculo integral (Pestaña 3):** permite definir los límites de integración \(a\) y \(b\), el número de particiones \(n\), el método numérico y el punto \(x\) para consultar las gráficas y los resultados acumulados.

4. **Acciones rápidas (barra superior y celular):** permite activar o desactivar la red, cosechar la canasta, limpiar los frutos retenidos en la red, centrar la cámara, pausar o reiniciar la simulación, ocultar o mostrar la interfaz y descargar el reporte en formato **CSV**.

## 4. Acceso y ejecución

### En línea

La aplicación está disponible para pruebas en:

[https://softrd.net/Temporal-Folder/Simulacion-de-arboles/](https://softrd.net/Temporal-Folder/Simulacion-de-arboles/)

### Ejecución en local

Debido a que la aplicación carga un modelo 3D externo (`.glb`) mediante `GLTFLoader`, se recomienda ejecutar el proyecto utilizando un servidor HTTP local en lugar de abrir directamente `index.html` mediante el protocolo `file://`.

**Opciones recomendadas:**

- **Visual Studio Code:** utilizar la extensión Live Server y seleccionar *Open with Live Server*.
- **Python:** abrir una terminal en la carpeta raíz del proyecto y ejecutar:

```bash
python -m http.server 8000
```

Posteriormente, acceder desde el navegador a:

```text
http://localhost:8000
```

---

**Desarrollado con:** HTML5 · CSS3 · JavaScript · Three.js

**Proyecto:** Simulación 3D de Red Cónica y Análisis Integral de Cosecha.