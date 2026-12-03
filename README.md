# Red cónica inteligente

*Una propuesta de solución para minimizar el desperdicio de fruto por la abscisión en árboles grandes.*

&nbsp;

**Colaboradores:**

- *Ricardo André Pool Cen.*  
- *Cesar Ernesto Molina Chay.*  
- *Salomón Jesús Balam Chuc.*  
- *Rodrigo Miguel Urbalejo Colín.*

&nbsp;

&nbsp;

---

## ÍNDICE

1. [Resumen](#resumen)

2. [Introducción](#introducción)

3. [Justificación](#justificación)

4. [Propuesta de solución](#propuesta-de-solución)

5. [Resultados esperados](#resultados-esperados)

6. [Limitaciones](#limitaciones)

7. [Conclusiones](#conclusiones)

8. [Bibliografía](#bibliografía)

&nbsp;

&nbsp;

---

## RESUMEN

Los árboles frutales representan un pilar fundamental en la costumbre diaria y el bienestar de los mexicanos, el aprovechamiento de los frutos cosechados resulta ya indispensable para la dieta y la economía de muchas familias mexicanas quienes son propietarios de estas plantaciones y disponen totalmente de sus beneficios. Sin embargo, la altura que llegan a alcanzar los árboles y por ende la cantidad de fruta proveída muchas veces rebasa la capacidad y la necesidad de consumo de estas familias, permitiendo que el exceso de oferta de fruta sea desperdiciado cada año. Ante esta situación, hemos diseñado una propuesta de solución con prototipo simulado digitalmente que representa un sistema inteligente capaz de atrapar el fruto de los árboles, contar la cantidad recolectada e informar a los respectivos propietarios de los beneficios obtenidos mediante una aplicación de teléfono móvil, de la cual también se ha construido también un prototipo no funcional. Este prototipo representa una solución para minimizar el desperdicio de fruto y entonces impulsar la economía. Se ha señalado que la implementación física de este prototipo requeriría una aplicación real del cálculo integral, así como los datos recolectados por el sistema inteligente podrían ser modelados para comprender mejor con herramientas cuantificables la acumulación del fruto producido, el efecto provocado por la pérdida de estos kilos de alimento y análogamente, el beneficio que significa la recuperación anual de la abundante cosecha proveída por los gigantes frutales. Del mismo modo hemos señalado las limitaciones y problemáticas que podría tener este sistema a la hora de su implementación real, resaltando que las pérdidas aún podrían ser existentes y que el sistema en sí conlleva un proceso de instalación costoso y una inversión objetivamente opaca.

### ABSTRACT

testestest

&nbsp;

&nbsp;

---

## INTRODUCCIÓN

&nbsp;

&nbsp;

---

## JUSTIFICACIÓN

&nbsp;
## **¿Cuándo y por qué se desprende un fruto de un árbol?**

El desprendimiento de un fruto (conocido en botánica como abscisión) es un proceso activo mediante el cual la planta separa el fruto en una zona celular especializada ubicada en su tallo o pedicelo. Esta caída ocurre en dos momentos: de forma natural, cuando el fruto madura y está listo para dispersar sus semillas; o de manera prematura (caída fisiológica), durante las semanas posteriores al cuajado (cuando la flor fecundada empieza a formar el fruto) o en etapas intermedias, cuando el árbol ajusta la cantidad de frutos a la energía que tiene disponible.

A nivel celular, el momento de la caída depende del equilibrio entre hormonas vegetales (fitohormonas) que estimulan el crecimiento y otras que lo frenan (Alcántara Cortés et al., 2019; Agrométodos, 2022). Mientras el fruto crece sano, produce altas concentraciones de auxinas (como el ácido indolacético), hormonas que mantienen el flujo de nutrientes y evitan que el tallo se desprenda (Alcántara Cortés et al., 2019). Sin embargo, al madurar o sufrir algún tipo de estrés, las auxinas disminuyen y aumenta la producción de etileno y ácido abscísico (ABA), hormonas que activan el envejecimiento del tejido (senescencia) y degradan las paredes celulares mediante enzimas como las poligalacturonasas hasta soltar el fruto (Porta y Jiménez-Nopala, 2019; Reyes Silva et al., 2013).

Este desequilibrio hormonal responde tanto a factores internos ---como la genética de cada especie y la competencia por nutrientes entre los propios frutos del árbol (Agro-tecnologia-tropical, 2019, 08:59)--- como a factores externos que disparan el etileno: falta o exceso de agua, deficiencias de nutrientes (calcio, boro, zinc y potasio), temperaturas extremas y ataque de plagas o enfermedades (Agro-tecnologia-tropical, 2019, 03:41; InfoAgrónomo, 2022).

Este comportamiento regula la caída en los árboles frutales de gran altura analizados en este proyecto: el mango Ataulfo (\*Mangifera\*\* indica\* L. 'Ataulfo'), cuyos racimos superan las 2,000 flores pero pierden la mayoría hasta conservar menos de un fruto por racimo en árboles de hasta 20 m de altura (Ballinas Díaz et al., 2013); el zapote mamey (*Pouteria** **sapota*), con frutos de 230 a 850 g en árboles altos de traspatio o sistemas agroforestales (Villegas-Monter et al., 2016); el zapote domingo (\*Mammea\*\* americana\* L.), cuyos árboles rebasan los 10 m y producen frutos de 0.3 a 2.5 kg (Flores-Trejo et al., 2026); y la naranja agria (\*Citrus \*\*aurantium\* L.), un cítrico de copa frondosa muy común en los huertos familiares de Yucatán (Pulido-Salas et al., 2020).

## **¿Qué significa cuando un fruto se magulla y por qué es un problema?**

Cuando estos frutos caen desde copas de gran altura e impactan contra el suelo, la energía acumulada durante la caída supera la resistencia de
sus tejidos y provoca una magulladura: una lesión interna por aplastamiento de la pulpa y ruptura de sus células que no siempre se nota por fuera (Ballinas Díaz et al., 2013; Flores-Trejo et al., 2026; Villegas-Monter et al., 2016). Este golpe impide aprovechar el fruto por tres razones principales:

* Al romperse las células, se liberan enzimas (como la polifenoloxidasa) que oxidan la pulpa y la tornan oscura, además de disparar la producción de etileno y enzimas que ablandan el fruto antes de tiempo (Ballinas Díaz et al., 2013). Esto hace que se deteriore internamente de manera acelerada.

* Las pequeñas grietas causadas por el golpe facilitan la infección por microorganismos (como *Colletotrichum** **gloeosporioides*, hongo causante de la antracnosis en el mango), acelerando la pudrición en climas cálidos y húmedos (Ballinas Díaz et al., 2013).

* En frutos de cáscara gruesa o áspera, como el zapote mamey, los golpes pasan desapercibidos hasta que se abre la fruta, lo que provoca el rechazo del consumidor y mermas directas para el productor debido a este daño oculto (Gómez-Jaimes et al., 2012; Villegas-Monter et al., 2016).
&nbsp;

---

## PROPUESTA DE SOLUCIÓN

&nbsp;

&nbsp;

---

## RESULTADOS ESPERADOS

&nbsp;

&nbsp;

---

## LIMITACIONES

&nbsp;

&nbsp;

---

## CONCLUSIONES

&nbsp;

&nbsp;

---

## BIBLIOGRAFÍA

Agro-tecnologia-tropical. (2019, 27 de junio). *Las causas de la caída de frutos, una explicación detallada. Curso de Fertilización en Frutales* \[Video\]. YouTube.

Agrométodos. (2022, 12 de abril). *Caída fisiológica de frutos: causas y cómo prevenirla*.

Alcántara Cortés, J. S., Acero Godoy, J., Alcántara Cortés, J. D., y Sánchez Mora, R. M. (2019). Principales reguladores hormonales y sus interacciones en el crecimiento vegetal. *NOVA*, *17*(32), 109--129.

Ballinas Díaz, E. J., Vela Gutiérrez, G., López Zúñiga, E. J., Aguilar Nájera, O. A., Caballero Roque, A., Meza Gordillo, P. I., Pérez Jácome, A., Flores Guillén, L. E., y León González, J. M. (2013). *Mango: Cultivo, tratamiento pre y postcosecha. Propiedades nutrimentales y funcionales*. Universidad de Ciencias y Artes de Chiapas.

Flores-Trejo, A., Cruz-Castillo, J. G., y Pérez Flores, J. (2026). Zapote domingo (\*Mammea\*\* americana\* L.): un fruto subutilizado con posibilidades para los mercados regionales de Veracruz, Tabasco y Chiapas. *Agraria*, *23*(3), e784.

Gómez-Jaimes, R., Nieto-Ángel, D., Téliz-Ortíz, D., Mora-Aguilera, J. A., Nava-Díaz, C., Martínez-Damián, M. T., y Vargas-Hernández, M. (2012). Manejo postcosecha de zapote mamey (*Pouteria** **sapota* (Jacq.) H. E. Moore and Stearn) y su impacto en la calidad de la fruta. *Revista Chapingo. Serie Horticultura*, *18*(2), 253--262.

InfoAgrónomo. (2022). *Por qué se caen las frutas y cómo corregirlo*.

Porta, H., y Jiménez-Nopala, G. (2019). Papel de las hormonas vegetales en la regulación de la autofagia en plantas. *TIP. Revista Especializada en Ciencias Químico-Biológicas*, *22*, e160.

Pulido-Salas, M. T., Maas M., C. R., y Chontal Ch., Y. R. (2020). *Fichas agroecológicas de especies alimenticias de la península de Yucatán y de la cultura maya* (pp. 54--55). Centro de Investigación Científica de Yucatán, A.C.

Reyes Silva, A. I., Padilla-Ramírez, J. S., Blanco-Macías, F., y Perales-Segovia, C. (2013). ADNc relacionados con la maduración del fruto de guayaba (*Psidium** **guajava* L.): Caracterización y análisis de expresión. *Revista Fitotecnia Mexicana*, *36*(2), 117--125.

Villegas-Monter, A., Escobar-Sandoval, C. M., Arrieta-Ramos, G., y Berdeja-Arbeu, R. (2016). Zapote mamey \[*Pouteria** **sapota* (Jacq.) Moore & Stearn\], diversidad y usos. *Agroproductividad*, *9*(4), 47--54.
&nbsp;

&nbsp;
