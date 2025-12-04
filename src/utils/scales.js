/**
 * Utilidades para escalas y paletas de color
 */

// Namespace para escalas
var Scales = window.Scales || {};
window.Scales = Scales;

/**
 * Crea una paleta de color secuencial para temperatura
 * @returns {Function} Función de escala de color
 */
Scales.createTemperatureScale = function () {
    // Escala de temperatura intuitiva: dominio ascendente [min, max]
    // y un interpolador que mapea valores bajos a colores fríos (azul)
    // y valores altos a colores cálidos (rojo). Usamos el interpolador
    // `d3.interpolateRdYlBu` invertido para obtener esta dirección.
    return d3.scaleSequential()
        .domain([-10, 40])
        .interpolator(t => d3.interpolateRdYlBu(1 - t));
}

/**
 * Crea una paleta de color divergente para cambios de temperatura
 * @returns {Function} Función de escala de color
 */
Scales.createDivergentScale = function () {
    return d3.scaleDiverging()
        .interpolator(d3.interpolateRdBu)
        .domain([-5, 0, 5]); // Negativo = frío, positivo = caliente
}

/**
 * Crea una paleta categórica para estados térmicos
 * @returns {Array} Array de colores
 */
Scales.createCategoricalColors = function () {
    return ['#2E86AB', '#A23B72', '#F18F01', '#C73E1D'];
}

/**
 * Crea una escala de color para humedad
 * @returns {Function} Función de escala de color
 */
Scales.createHumidityScale = function () {
    return d3.scaleSequential()
        .interpolator(d3.interpolateBlues)
        .domain([0, 100]);
}

/**
 * Crea una escala de color para velocidad del viento
 * @returns {Function} Función de escala de color
 */
Scales.createWindScale = function () {
    return d3.scaleSequential()
        .interpolator(d3.interpolateGreens)
        .domain([0, 50]);
};

