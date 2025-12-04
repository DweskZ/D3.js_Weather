/**
 * KDE - Kernel Density Estimation
 * Estimación de densidad para las temperaturas usando kernel gaussiano
 */

// Namespace para gráficos
var Charts = window.Charts || {};

/**
 * Calcula KDE usando kernel gaussiano
 * @param {Array<number>} data - Array de valores
 * @param {number} bandwidth - Ancho de banda
 * @param {number} numPoints - Número de puntos para evaluar
 * @returns {Array} Array de {x, y} con la densidad estimada
 */
function kdeEstimate(data, bandwidth, numPoints = 100) {
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min;
    const step = range / numPoints;
    
    const xValues = Array.from({ length: numPoints }, (_, i) => min + i * step);
    
    // Kernel gaussiano
    const gaussianKernel = (u) => (1 / Math.sqrt(2 * Math.PI)) * Math.exp(-0.5 * u * u);
    
    const density = xValues.map(x => {
        let sum = 0;
        data.forEach(d => {
            const u = (x - d) / bandwidth;
            sum += gaussianKernel(u);
        });
        const y = sum / (data.length * bandwidth);
        return { x, y };
    });
    
    return density;
}

/**
 * Calcula el ancho de banda óptimo usando la regla de Silverman
 * @param {Array<number>} data - Array de valores
 * @returns {number} Ancho de banda
 */
function calculateBandwidth(data) {
    const n = data.length;
    if (n < 2) return 1.0; // fallback
    const mean = data.reduce((a, b) => a + b, 0) / n;
    const variance = data.reduce((sum, d) => sum + Math.pow(d - mean, 2), 0) / n;
    const stdDev = Math.sqrt(variance) || 1.0;
    
    // Regla de Silverman
    const h = 1.06 * stdDev * Math.pow(n, -0.2);
    return h || 1.0;
}

/**
 * Crea un gráfico KDE de densidad de temperaturas
 * @param {string} selector - Selector CSS del contenedor
 * @param {Array} data - Datos procesados
 * @param {Object} dimensions - Dimensiones { width, height, margin }
 */
Charts.createKDE = function(selector, data, dimensions) {
    const { width, height, margin } = dimensions;
    const tooltip = d3.select('#tooltip');

    // Limpiar contenedor
    d3.select(selector).selectAll('*').remove();

    // Extraer temperaturas
    const temperatures = data.map(d => d.temp);

    // Calcular KDE
    const bandwidth = calculateBandwidth(temperatures);
    const kdeData = kdeEstimate(temperatures, bandwidth);

    // Crear SVG
    const svg = d3.select(selector)
        .append('svg')
        .attr('width', width + margin.left + margin.right)
        .attr('height', height + margin.top + margin.bottom);

    const g = svg.append('g')
        .attr('transform', `translate(${margin.left},${margin.top})`);

    // Escalas
    const xScale = d3.scaleLinear()
        .domain(d3.extent(temperatures))
        .nice()
        .range([0, width]);

    const yScale = d3.scaleLinear()
        .domain([0, d3.max(kdeData, d => d.y)])
        .nice()
        .range([height, 0]);

    // Escala de color para temperatura (contexto visual)
    const colorScale = Scales.createTemperatureScale();
    colorScale.domain(d3.extent(temperatures));

    // Área bajo la curva KDE
    const area = d3.area()
        .x(d => xScale(d.x))
        .y0(height)
        .y1(d => yScale(d.y))
        .curve(d3.curveBasis);

    // Línea KDE
    const line = d3.line()
        .x(d => xScale(d.x))
        .y(d => yScale(d.y))
        .curve(d3.curveBasis);

    // Agregar área
    g.append('path')
        .datum(kdeData)
        .attr('fill', 'url(#kdeGradient)')
        .attr('opacity', 0.6)
        .attr('d', area);

    // Agregar línea
    const path = g.append('path')
        .datum(kdeData)
        .attr('fill', 'none')
        .attr('stroke', colorScale(d3.max(temperatures)))
        .attr('stroke-width', 3)
        .attr('d', line)
        .attr('opacity', 0);

    // Animación
    const totalLength = path.node().getTotalLength();
    path
        .attr('stroke-dasharray', totalLength + ' ' + totalLength)
        .attr('stroke-dashoffset', totalLength)
        .transition()
        .duration(1500)
        .ease(d3.easeLinear)
        .attr('stroke-dashoffset', 0)
        .attr('opacity', 1);

    // Marcar la moda (punto de máxima densidad)
    const maxDensityIdx = d3.maxIndex(kdeData, d => d.y);
    const modePoint = kdeData[maxDensityIdx];
    const modeX = xScale(modePoint.x);
    const modeY = yScale(modePoint.y);

    // Línea vertical en la moda
    g.append('line')
        .attr('x1', modeX)
        .attr('x2', modeX)
        .attr('y1', height)
        .attr('y2', modeY)
        .attr('stroke', '#E91E63')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '3,3')
        .attr('opacity', 0.8);

    // Etiqueta de moda
    g.append('text')
        .attr('x', modeX + 5)
        .attr('y', modeY - 10)
        .attr('font-size', '12px')
        .attr('fill', '#E91E63')
        .attr('font-weight', 'bold')
        .text(`Moda: ${modePoint.x.toFixed(1)}°C`);

    // Puntos de datos originales (rug plot)
    const rug = g.selectAll('.rug')
        .data(temperatures)
        .enter()
        .append('line')
        .attr('class', 'rug')
        .attr('x1', d => xScale(d))
        .attr('x2', d => xScale(d))
        .attr('y1', height)
        .attr('y2', height + 5)
        .attr('stroke', d => colorScale(d))
        .attr('stroke-width', 1)
        .attr('opacity', 0.3);

    // Interactividad en la línea
    const bisector = d3.bisector(d => d.x).left;
    
    g.append('rect')
        .attr('width', width)
        .attr('height', height)
        .attr('fill', 'transparent')
        .on('mousemove', function(event) {
            const [mouseX] = d3.pointer(event, this);
            const x0 = xScale.invert(mouseX);
            const i = bisector(kdeData, x0, 1);
            const d0 = kdeData[i - 1];
            const d1 = kdeData[i];
            const d = x0 - d0.x > d1.x - x0 ? d1 : d0;

            tooltip
                .style('opacity', 1)
                .html(`
                    <strong>Temperatura: ${d.x.toFixed(1)}°C</strong><br/>
                    Densidad: ${d.y.toFixed(4)}<br/>
                    Bandwidth: ${bandwidth.toFixed(2)}
                `)
                .style('left', (event.pageX + 10) + 'px')
                .style('top', (event.pageY - 10) + 'px');
        })
        .on('mouseout', function() {
            tooltip.style('opacity', 0);
        });

    // Ejes
    const xAxis = d3.axisBottom(xScale)
        .ticks(8)
        .tickFormat(d => d + '°C');

    const yAxis = d3.axisLeft(yScale)
        .ticks(6)
        .tickFormat(d3.format('.3f'));

    g.append('g')
        .attr('class', 'axis')
        .attr('transform', `translate(0,${height})`)
        .call(xAxis);

    g.append('g')
        .attr('class', 'axis')
        .call(yAxis);

    // Etiquetas
    g.append('text')
        .attr('transform', 'rotate(-90)')
        .attr('y', 0 - margin.left)
        .attr('x', 0 - (height / 2))
        .attr('dy', '1em')
        .style('text-anchor', 'middle')
        .style('font-size', '14px')
        .style('fill', '#666')
        .text('Densidad');

    g.append('text')
        .attr('transform', `translate(${width / 2}, ${height + margin.bottom - 10})`)
        .style('text-anchor', 'middle')
        .style('font-size', '14px')
        .style('fill', '#666')
        .text('Temperatura (°C)');

    // Gradiente (usando escala de temperatura)
    const defs = svg.append('defs');
    const gradient = defs.append('linearGradient')
        .attr('id', 'kdeGradient')
        .attr('x1', '0%')
        .attr('y1', '0%')
        .attr('x2', '0%')
        .attr('y2', '100%');

    gradient.append('stop')
        .attr('offset', '0%')
        .attr('stop-color', colorScale(d3.max(temperatures)))
        .attr('stop-opacity', 0.8);

    gradient.append('stop')
        .attr('offset', '100%')
        .attr('stop-color', colorScale(d3.max(temperatures)))
        .attr('stop-opacity', 0.1);
};

window.Charts = Charts;

