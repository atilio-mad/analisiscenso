# Análisis Censo 2022

Dashboard web interactivo con datos del **Censo Nacional de Población, Hogares y Viviendas 2022** (INDEC, resultados definitivos).

El tablero fue elaborado a partir de la planilla `datos_censo_2022.xlsx` incluida en este repositorio.

## Qué incluye

La página presenta distintos tableros/gráficos organizados por secciones:

- **Panorama:** KPIs principales (población, hogares, viviendas, edad mediana, internet), comparativa Catamarca vs. país (radar), cobertura de salud y composición por sexo.
- **Provincias:** mapa de calor de servicios básicos por provincia, dispersión densidad vs. internet, y composición del combustible para cocinar por provincia.
- **Población:** evolución histórica de la población (1869–2022), porcentaje de personas de 65+ años y pirámide poblacional por edad y sexo.
- **Educación:** recorrido educativo (embudo), nivel educativo alcanzado (completo/incompleto) y tabla de detalle.
- **Catamarca:** enfoque provincial con población por departamento, variación 2010–2022 y tabla departamental.

## Cómo verlo

1. Abrir `index.html` con doble clic.
2. Usar el menú lateral para navegar a las demás páginas (`Provincias`, `Población`, `Educación`, `Catamarca`).
3. No requiere instalación ni servidor: es una web estática.

> Recomendación: mantener todos los archivos `.html`, `styles.css`, `app.js`, `data.js` y `chart.umd.min.js` en la misma carpeta.

## Estructura del proyecto

```text
.
├── index.html              # Página principal (Panorama)
├── provincias.html         # Tablero de provincias y servicios
├── poblacion.html          # Tablero de evolución y estructura poblacional
├── educacion.html          # Tablero educativo
├── catamarca.html          # Enfoque provincial (Catamarca)
├── styles.css              # Estilos y diseño responsive (tema moderno)
├── app.js                  # Lógica y renderizado de gráficos
├── chart.umd.min.js        # Librería Chart.js local para los gráficos
├── data.js                 # Datos del censo (generados desde la planilla)
├── datos_censo_2022.xlsx   # Fuente de datos original
├── HISTORIAL.md            # Registro de acciones realizadas
└── README.md               # Este archivo
```

## Tecnologías

- HTML + CSS + JavaScript (sin build)
- [Chart.js](https://www.chartjs.org/) para gráficos interactivos (incluido localmente como `chart.umd.min.js`)
- Google Fonts (Inter)

## Fuente

INDEC, Censo Nacional de Población, Hogares y Viviendas 2022. Resultados definitivos.  
https://censo.gob.ar/index.php/datos_definitivos/

## Registro de trabajo

El detalle completo de cambios se guarda en [HISTORIAL.md](./HISTORIAL.md).

- **2026-12-11 19:58:44 -03:00** - Verificación de entorno (Git/Winget), clonación del repositorio y apertura de la carpeta.
- **2026-12-11 19:58:44 -03:00** - Configuración inicial de registro (`HISTORIAL.md` y sección de registro en README).
- **2026-12-11 21:38:27 -03:00** - Extracción de datos desde `datos_censo_2022.xlsx` y generación de `data.js`.
- **2026-12-11 21:38:27 -03:00** - Creación del dashboard web (HTML/CSS/JS) con gráficos y tableros interactivos del Censo 2022.
- **2026-12-11 21:53:59 -03:00** - Rediseño moderno (colores/contraste) y separación en páginas por sección del menú.
- **2026-12-11 21:59:33 -03:00** - Corrección para que los gráficos se vean localmente (Chart.js incluido en el proyecto).
- **2026-12-11 21:59:33 -03:00** - Actualización de documentación (README e historial).
- **2026-12-11 23:05:52 -03:00** - Subida de cambios al repositorio remoto en GitHub (`origin/main`).
