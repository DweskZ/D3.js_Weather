/**
 * Boxplot - Caja y Bigotes
 * Compara la distribución de temperatura por día
 */

// Namespace para gráficos
var Charts = window.Charts || {};

/**
 * Crea un boxplot de temperatura por día
 * @param {string} selector - Selector CSS del contenedor
 * @param {Array} data - Datos procesados
 * @param {Object} dimensions - Dimensiones { width, height, margin }
 */
Charts.createBoxplot = function(selector, data, dimensions) {
    const { width, height, margin } = dimensions;
    const tooltip = d3.select('#tooltip');

    // Limpiar contenedor
    d3.select(selector).selectAll('*').remove();

    // Agrupar por día y seleccionar últimos 14 días
    const groupedByDay = Helpers.groupByDay(data);
    const allDays = Object.keys(groupedByDay).sort();
    const last14Days = allDays.slice(-14);

    // Calcular estadísticas por día (sólo últimos 14 días)
    const dayStats = last14Days.map(day => {
        const dayData = groupedByDay[day] || [];
        const temps = dayData.map(d => d.temp);
        const stats = Helpers.calculateStats(temps);
        return {
            day,
            date: new Date(day + 'T00:00:00'),
            ...stats,
            values: temps
        };
    });

    // Crear SVG
    const svg = d3.select(selector)
        .append('svg')
        .attr('width', width + margin.left + margin.right)
        .attr('height', height + margin.top + margin.bottom);

    const g = svg.append('g')
        .attr('transform', `translate(${margin.left},${margin.top})`);

    // Escalas
    const xScale = d3.scaleBand()
        .domain(last14Days)
        .range([0, width])
        .padding(0.2);

    const yScale = d3.scaleLinear()
        .domain([
            d3.min(dayStats, d => d.min) - 2,
            d3.max(dayStats, d => d.max) + 2
        ])
        .nice()
        .range([height, 0]);

    // Calcular mediana global de todas las temperaturas
    const allTemps = dayStats.flatMap(d => d.values);
    const globalMedian = Helpers.calculateStats(allTemps).median;

    // Escala de color para temperatura (para mejor interpretación)
    const colorScale = Scales.createTemperatureScale();
    colorScale.domain([
        d3.min(dayStats, d => d.min) - 2,
        d3.max(dayStats, d => d.max) + 2
    ]);

    // Línea de mediana global
    g.append('line')
        .attr('x1', 0)
        .attr('x2', width)
        .attr('y1', yScale(globalMedian))
        .attr('y2', yScale(globalMedian))
        .attr('stroke', '#E91E63')
        .attr('stroke-width', 2)
        .attr('stroke-dasharray', '5,5')
        .attr('opacity', 0.6);

    g.append('text')
        .attr('x', width + 5)
        .attr('y', yScale(globalMedian))
        .attr('font-size', '11px')
        .attr('fill', '#E91E63')
        .text(`Med. Global: ${globalMedian.toFixed(1)}°C`);

    // Dibujar boxplots
    dayStats.forEach((stats, i) => {
        const x = xScale(stats.day);
        const boxWidth = xScale.bandwidth();
        
        // Detectar si es fin de semana (0 = domingo, 6 = sábado)
        const date = new Date(stats.day + 'T00:00:00');
        const dayOfWeek = date.getDay();
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

        // IQR
        const q1Y = yScale(stats.q1);
        const q3Y = yScale(stats.q3);
        const medianY = yScale(stats.median);
        const minY = yScale(stats.min);
        const maxY = yScale(stats.max);

        // Caja con color especial para fines de semana
        const boxColor = isWeekend ? '#FFB300' : colorScale(stats.median);
        const box = g.append('rect')
            .attr('x', x)
            .attr('y', q3Y)
            .attr('width', boxWidth)
            .attr('height', q1Y - q3Y)
            .attr('fill', boxColor) // Color según temperatura mediana O fin de semana
            .attr('opacity', isWeekend ? 0.8 : 0.6)
            .attr('stroke', isWeekend ? '#FF8C00' : '#333')
            .attr('stroke-width', isWeekend ? 2.5 : 1.5);

        // Mediana (línea)
        g.append('line')
            .attr('x1', x)
            .attr('x2', x + boxWidth)
            .attr('y1', medianY)
            .attr('y2', medianY)
            .attr('stroke', '#fff')
            .attr('stroke-width', 2);

        // Bigotes (whiskers)
        const whiskerWidth = boxWidth * 0.3;
        
        // Bigote superior
        g.append('line')
            .attr('x1', x + boxWidth / 2)
            .attr('x2', x + boxWidth / 2)
            .attr('y1', q3Y)
            .attr('y2', maxY)
            .attr('stroke', '#333')
            .attr('stroke-width', 1.5);

        g.append('line')
            .attr('x1', x + boxWidth / 2 - whiskerWidth / 2)
            .attr('x2', x + boxWidth / 2 + whiskerWidth / 2)
            .attr('y1', maxY)
            .attr('y2', maxY)
            .attr('stroke', '#333')
            .attr('stroke-width', 1.5);

        // Bigote inferior
        g.append('line')
            .attr('x1', x + boxWidth / 2)
            .attr('x2', x + boxWidth / 2)
            .attr('y1', q1Y)
            .attr('y2', minY)
            .attr('stroke', '#333')
            .attr('stroke-width', 1.5);

        g.append('line')
            .attr('x1', x + boxWidth / 2 - whiskerWidth / 2)
            .attr('x2', x + boxWidth / 2 + whiskerWidth / 2)
            .attr('y1', minY)
            .attr('y2', minY)
            .attr('stroke', '#333')
            .attr('stroke-width', 1.5);

        // No se dibujan outliers individuales según especificación (se omiten puntos aislados)

        // Interactividad
        box
            .on('mouseover', function(event) {
                d3.select(this)
                    .transition()
                    .duration(200)
                    .attr('opacity', 0.9)
                    .attr('stroke-width', 2);

                tooltip
                    .style('opacity', 1)
                    .html(`
                        <strong>${Helpers.getDayName(stats.date)} ${Helpers.formatDate(stats.date)}</strong><br/>
                        Mín: ${stats.min.toFixed(1)}°C<br/>
                        Q1: ${stats.q1.toFixed(1)}°C<br/>
                        Mediana: ${stats.median.toFixed(1)}°C<br/>
                        Q3: ${stats.q3.toFixed(1)}°C<br/>
                        Máx: ${stats.max.toFixed(1)}°C<br/>
                        Media: ${stats.mean.toFixed(1)}°C
                    `)
                    .style('left', (event.pageX + 10) + 'px')
                    .style('top', (event.pageY - 10) + 'px');
            })
            .on('mouseout', function() {
                d3.select(this)
                    .transition()
                    .duration(200)
                    .attr('opacity', 0.6)
                    .attr('stroke-width', 1.5);

                tooltip.style('opacity', 0);
            });
    });

    // Ejes
    const xAxis = d3.axisBottom(xScale)
        .tickFormat(d => {
            const date = new Date(d + 'T00:00:00');
            return Helpers.getDayName(date);
        });

    const yAxis = d3.axisLeft(yScale)
        .ticks(8)
        .tickFormat(d => d + '°C');

    g.append('g')
        .attr('class', 'axis')
        .attr('transform', `translate(0,${height})`)
        .call(xAxis)
        .selectAll('text')
        .style('text-anchor', 'end')
        .attr('dx', '-.8em')
        .attr('dy', '.15em')
        .attr('transform', 'rotate(-45)');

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
        .text('Temperatura (°C)');

    g.append('text')
        .attr('transform', `translate(${width / 2}, ${height + margin.bottom - 10})`)
        .style('text-anchor', 'middle')
        .style('font-size', '14px')
        .style('fill', '#666')
        .text('Día');
};

window.Charts = Charts;

