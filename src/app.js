/**
 * Aplicación principal - Orquestador de visualizaciones
 * Consume datos de Open-Meteo API y genera múltiples gráficos con D3.js
 */

// Estado global
let processedData = null;
let rawData = null;

// Configuración de la API - Histórico (últimos 30 días)
const API_URL = 'https://archive-api.open-meteo.com/v1/archive?latitude=-0.95&longitude=-80.72&start_date=2024-11-02&end_date=2024-12-02&hourly=temperature_2m,relativehumidity_2m,windspeed_10m&timezone=America%2FGuayaquil';

/**
 * Transforma los datos de la API al formato requerido
 * @param {Object} apiData - Datos crudos de la API
 * @returns {Array} Array de objetos transformados
 */
function transformData(apiData) {
    const { hourly } = apiData;

    const data = hourly.time.map((t, i) => {
        const date = new Date(t); // t = "2025-02-09T18:00"

        return {
            time: date,
            hour: date.getHours(), // Hora como número (0-23)
            hourStr: Helpers.formatHour(date), // Ej: "18:00"
            temp: Number.parseFloat(hourly.temperature_2m[i]) || 0,
            humidity: Number.parseFloat(hourly.relativehumidity_2m[i]) || 0,
            wind: Number.parseFloat(hourly.windspeed_10m[i]) || 0,

            // Campos derivados reutilizables por todos los gráficos
            dateStr: Helpers.formatDate(date), // "YYYY-MM-DD"
            dayOfWeek: date.getDay(), // 0 = Domingo
            dayName: Helpers.getDayName(date), // "Lun", "Mar", ...
            rangeLabel: (function (h) {
                if (h >= 0 && h <= 5) return 'Madrugada';
                if (h >= 6 && h <= 11) return 'Mañana';
                if (h >= 12 && h <= 17) return 'Tarde';
                return 'Noche';
            })(date.getHours()),
            thermalClass: (function (t) {
                if (t < 22) return 'Frío';
                if (t <= 27) return 'Templado';
                return 'Caliente';
            })(Number.parseFloat(hourly.temperature_2m[i]) || 0)
        };
    });

    // Ordenar por tiempo por si acaso
    return data.sort((a, b) => a.time - b.time);
}


/**
 * Obtiene datos de la API
 * @returns {Promise<Array>} Datos transformados
 */
async function fetchData() {
    try {
        const response = await fetch(API_URL);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const jsonData = await response.json();
        rawData = jsonData;
        processedData = transformData(jsonData);
        return processedData;
    } catch (error) {
        console.error('Error fetching data:', error);
        throw error;
    }
}

/**
 * Actualiza todos los gráficos con los datos actuales
 */
function updateCharts() {
    if (!processedData || processedData.length === 0) {
        console.warn('No hay datos para visualizar');
        return;
    }

    // Usar window.Charts para asegurar que esté disponible globalmente
    const Charts = globalThis.Charts || {};

    // Verificar que Charts esté disponible
    if (!Charts.createLineChart) {
        console.error('Charts no está disponible. Asegúrate de que todos los scripts se hayan cargado.');
        const statusEl = document.getElementById('status');
        if (statusEl) {
            statusEl.textContent = '❌ Error: Charts no está disponible. Recarga la página.';
        }
        return;
    }

    // Márgenes y tamaño responsivo
    const margin = { top: 30, right: 30, bottom: 80, left: 70 };
    // Calcular ancho disponible desde el contenedor principal para hacerlo responsivo
    const containerEl = document.querySelector('.container') || document.body;
    const baseWidth = Math.max(800, Math.min(1200, containerEl.clientWidth - 120));
    const width = baseWidth - margin.left - margin.right;
    // Altura más generosa para mejorar visibilidad
    const height = 520 - margin.top - margin.bottom;

    // Limpiar contenedores
    d3.selectAll('.chart svg').remove();

    // Crear todos los gráficos
    Charts.createLineChart('#lineChart', processedData, { width, height, margin });
    Charts.createHistogram('#histogram', processedData, { width, height, margin });
    Charts.createBoxplot('#boxplot', processedData, { width, height, margin });
    Charts.createHeatmap('#heatmap', processedData, { width, height, margin });
    Charts.createKDE('#kde', processedData, { width, height, margin });
    Charts.createRadarChart('#radarChart', processedData, { width, height, margin });
    Charts.createWaterfall('#waterfall', processedData, { width, height, margin });
    Charts.createSankey('#sankey', processedData, { width: width + 100, height: height + 100, margin });

    updateLegends(processedData);
}

/**
 * Actualiza las leyendas explicativas de cada gráfico
 * @param {Array} data - Datos procesados
 */
function updateLegends(data) {
    if (!data || data.length === 0) return;

    const startDate = data[0].dateStr;
    const endDate = data[data.length - 1].dateStr;
    const totalRecords = data.length;
    const days = [...new Set(data.map(d => d.dateStr))];
    const totalDays = days.length;

    // Line Chart
    const lineLegend = document.getElementById('lineChart-legend');
    if (lineLegend) {
        lineLegend.innerHTML = `
            <strong>Datos visualizados:</strong> Serie temporal completa de temperatura (${totalRecords} registros horarios).<br>
            <strong>Periodo:</strong> Del ${startDate} al ${endDate} (${totalDays} días).<br>
            <strong>Interpretación:</strong> Permite observar la tendencia general, ciclos diarios (día/noche) y eventos extremos de temperatura a lo largo del mes.
        `;
    }

    // Histogram
    const histogramLegend = document.getElementById('histogram-legend');
    if (histogramLegend) {
        const temps = data.map(d => d.temp);
        const minTemp = Math.min(...temps).toFixed(1);
        const maxTemp = Math.max(...temps).toFixed(1);
        histogramLegend.innerHTML = `
            <strong>Datos visualizados:</strong> Distribución de frecuencia de todas las lecturas de temperatura.<br>
            <strong>Rango:</strong> Mínima de ${minTemp}°C y máxima de ${maxTemp}°C.<br>
            <strong>Interpretación:</strong> Muestra qué temperaturas son más comunes. Una forma de campana indica una distribución normal, mientras que sesgos indican predominancia de frío o calor.
        `;
    }

    // Boxplot
    const boxplotLegend = document.getElementById('boxplot-legend');
    if (boxplotLegend) {
        boxplotLegend.innerHTML = `
            <strong>Datos visualizados:</strong> Distribución estadística diaria de la temperatura.<br>
            <strong>Estructura:</strong> Cada caja representa un día. La línea central es la mediana, la caja abarca el 50% central de datos (rango intercuartil), y los "bigotes" muestran el rango total (excluyendo atípicos).<br>
            <strong>Interpretación:</strong> Ideal para comparar la variabilidad térmica entre días y detectar días inusualmente fríos o calientes.
        `;
    }

    // Heatmap
    const heatmapLegend = document.getElementById('heatmap-legend');
    if (heatmapLegend) {
        heatmapLegend.innerHTML = `
            <strong>Datos visualizados:</strong> Matriz de ${totalDays} días x 24 horas.<br>
            <strong>Código de color:</strong> Colores más oscuros/intensos indican temperaturas más altas.<br>
            <strong>Interpretación:</strong> Permite identificar patrones visuales rápidos, como olas de calor (franjas verticales oscuras) o el calentamiento diario (franjas horizontales centrales).
        `;
    }

    // KDE
    const kdeLegend = document.getElementById('kde-legend');
    if (kdeLegend) {
        kdeLegend.innerHTML = `
            <strong>Datos visualizados:</strong> Estimación de la densidad de probabilidad de la temperatura.<br>
            <strong>Metodología:</strong> Suavizado de la distribución (histograma) usando un kernel gaussiano.<br>
            <strong>Interpretación:</strong> Ofrece una visión más suave y continua de la distribución de temperaturas que el histograma, facilitando ver la "forma" de los datos climáticos.
        `;
    }

    // Radar
    const radarLegend = document.getElementById('radarChart-legend');
    if (radarLegend) {
        radarLegend.innerHTML = `
            <strong>Datos visualizados:</strong> Promedios diarios de Temperatura, Humedad y Viento de los <strong>últimos 7 días</strong>.<br>
            <strong>Escala:</strong> Los valores están normalizados (0-1) para poder comparar variables con diferentes unidades en el mismo gráfico.<br>
            <strong>Interpretación:</strong> Permite ver el "perfil climático" de cada día. Un polígono amplio indica valores altos en todas las variables.
        `;
    }

    // Waterfall
    const waterfallLegend = document.getElementById('waterfall-legend');
    if (waterfallLegend) {
        waterfallLegend.innerHTML = `
            <strong>Datos visualizados:</strong> Cambio neto de la temperatura media de un día al siguiente.<br>
            <strong>Colores:</strong> Verde indica aumento de temperatura media respecto al día anterior; Rojo indica disminución.<br>
            <strong>Interpretación:</strong> Ayuda a visualizar la tendencia de calentamiento o enfriamiento acumulado a lo largo del mes.
        `;
    }

    // Sankey
    const sankeyLegend = document.getElementById('sankey-legend');
    if (sankeyLegend) {
        sankeyLegend.innerHTML = `
            <strong>Datos visualizados:</strong> Flujo de relaciones entre el momento del día (Madrugada, Mañana, Tarde, Noche) y la sensación térmica (Frío, Templado, Caliente).<br>
            <strong>Volumen:</strong> El grosor de las líneas es proporcional a la cantidad de horas que cumplen esa condición.<br>
            <strong>Interpretación:</strong> Muestra qué momentos del día tienden a ser más fríos o calientes. Por ejemplo, conexiones gruesas de "Madrugada" a "Frío".
        `;
    }
}

/**
 * Maneja el evento de carga de datos
 */
async function handleFetchData() {
    const statusEl = document.getElementById('status');
    const loadingEl = document.getElementById('loading');
    const chartsEl = document.getElementById('charts');
    const fetchBtn = document.getElementById('fetchBtn');
    const updateBtn = document.getElementById('updateBtn');

    try {
        fetchBtn.disabled = true;
        loadingEl.style.display = 'block';
        chartsEl.style.display = 'none';
        statusEl.textContent = 'Cargando datos desde la API...';

        const data = await fetchData();

        statusEl.textContent = `✅ Datos cargados: ${data.length} registros | Última actualización: ${new Date().toLocaleTimeString()}`;
        loadingEl.style.display = 'none';
        chartsEl.style.display = 'block';
        updateBtn.disabled = false;

        updateCharts();
    } catch (error) {
        statusEl.textContent = `❌ Error: ${error.message}`;
        loadingEl.style.display = 'none';
        fetchBtn.disabled = false;
    }
}

/**
 * Inicializa la aplicación
 */
function init() {
    // Event listeners
    document.getElementById('fetchBtn').addEventListener('click', handleFetchData);
    document.getElementById('updateBtn').addEventListener('click', updateCharts);

    // Cargar datos automáticamente al iniciar
    handleFetchData();

    // Opcional: Actualizar cada 60 segundos (comentado por defecto)
    // setInterval(async () => {
    //     try {
    //         await fetchData();
    //         updateCharts();
    //         document.getElementById('status').textContent = 
    //             `🔄 Actualizado automáticamente: ${new Date().toLocaleTimeString()}`;
    //     } catch (error) {
    //         console.error('Error en actualización automática:', error);
    //     }
    // }, 60000);
}

// Inicializar cuando el DOM esté listo y todos los scripts se hayan cargado
let initAttempts = 0;
const maxInitAttempts = 50; // Máximo 5 segundos de espera

function startApp() {
    initAttempts++;

    // Verificar que Charts esté disponible
    if (typeof window.Charts === 'undefined' || !window.Charts.createLineChart) {
        if (initAttempts < maxInitAttempts) {
            setTimeout(startApp, 100);
            return;
        } else {
            console.error('Charts no se cargó después de varios intentos. Verifica que todos los scripts se hayan cargado correctamente.');
            const statusEl = document.getElementById('status');
            if (statusEl) {
                statusEl.textContent = '❌ Error: No se pudieron cargar los módulos de gráficos. Recarga la página.';
            }
            return;
        }
    }

    // Charts está disponible, inicializar la app
    init();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startApp);
} else {
    startApp();
}
