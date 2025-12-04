/**
 * Utilidades y funciones helper para procesamiento de datos
 */

// Namespace para helpers
var Helpers = window.Helpers || {};
window.Helpers = Helpers;

/**
 * Formatea una fecha a string "HH:mm"
 * @param {Date} date - Fecha a formatear
 * @returns {string} Hora en formato "HH:mm"
 */
Helpers.formatHour = function(date) {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
}

/**
 * Formatea una fecha a string "YYYY-MM-DD"
 * @param {Date} date - Fecha a formatear
 * @returns {string} Fecha en formato "YYYY-MM-DD"
 */
Helpers.formatDate = function(date) {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Agrupa datos por día
 * @param {Array} data - Array de objetos con propiedad 'time' (Date)
 * @returns {Object} Objeto con claves de fecha (YYYY-MM-DD) y arrays de datos
 */
Helpers.groupByDay = function(data) {
    const grouped = {};
    data.forEach(d => {
        const dayKey = Helpers.formatDate(d.time);
        if (!grouped[dayKey]) {
            grouped[dayKey] = [];
        }
        grouped[dayKey].push(d);
    });
    return grouped;
}

/**
 * Agrupa datos por semana
 * @param {Array} data - Array de objetos con propiedad 'time' (Date)
 * @returns {Object} Objeto con claves de semana y arrays de datos
 */
Helpers.groupByWeek = function(data) {
    const grouped = {};
    data.forEach(d => {
        const date = new Date(d.time);
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay()); // Domingo de la semana
        const weekKey = Helpers.formatDate(weekStart);
        if (!grouped[weekKey]) {
            grouped[weekKey] = [];
        }
        grouped[weekKey].push(d);
    });
    return grouped;
}

/**
 * Normaliza un array de valores al rango [0, 1]
 * @param {Array<number>} values - Array de valores numéricos
 * @returns {Array<number>} Array de valores normalizados
 */
Helpers.normalize = function(values) {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min;
    if (range === 0) return values.map(() => 0.5);
    return values.map(v => (v - min) / range);
}

/**
 * Calcula estadísticas descriptivas de un array numérico
 * @param {Array<number>} values - Array de valores numéricos
 * @returns {Object} Objeto con min, max, mean, median, q1, q3
 */
Helpers.calculateStats = function(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const n = sorted.length;
    
    const median = n % 2 === 0
        ? (sorted[n/2 - 1] + sorted[n/2]) / 2
        : sorted[Math.floor(n/2)];
    
    const q1Index = Math.floor(n * 0.25);
    const q3Index = Math.floor(n * 0.75);
    
    const q1 = n % 4 === 0
        ? (sorted[q1Index - 1] + sorted[q1Index]) / 2
        : sorted[q1Index];
    
    const q3 = n % 4 === 0
        ? (sorted[q3Index - 1] + sorted[q3Index]) / 2
        : sorted[q3Index];
    
    const mean = values.reduce((a, b) => a + b, 0) / n;
    
    return {
        min: sorted[0],
        max: sorted[n - 1],
        mean,
        median,
        q1,
        q3
    };
}

/**
 * Obtiene el día de la semana en español
 * @param {Date} date - Fecha
 * @returns {string} Nombre del día
 */
Helpers.getDayName = function(date) {
    const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    return days[date.getDay()];
}

/**
 * Obtiene el nombre del mes en español
 * @param {Date} date - Fecha
 * @returns {string} Nombre del mes
 */
Helpers.getMonthName = function(date) {
    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 
                    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    return months[date.getMonth()];
};

