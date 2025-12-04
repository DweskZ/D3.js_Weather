/**
 * Heatmap - Mapa de calor
 * Eje X: horas del día, Eje Y: días, Color: temperatura
 */

// Namespace para gráficos
var Charts = window.Charts || {};

/**
 * Crea un heatmap de temperatura por hora y día
 * @param {string} selector - Selector CSS del contenedor
 * @param {Array} data - Datos procesados
 * @param {Object} dimensions - Dimensiones { width, height, margin }
 */
Charts.createHeatmap = function(selector, data, dimensions) {
    const { width, height, margin } = dimensions;
    const tooltip = d3.select('#tooltip');

    // Limpiar contenedor
    d3.select(selector).selectAll('*').remove();

    // Agrupar por día y seleccionar últimos 14 días
    const groupedByDay = Helpers.groupByDay(data);
    const allDays = Object.keys(groupedByDay).sort();
    const days = allDays.slice(-14);

    // Crear matriz de datos: día x hora (sólo últimos 14 días)
    const hourRange = Array.from({ length: 24 }, (_, i) => i);
    const heatmapData = [];

    days.forEach(day => {
        const dayData = groupedByDay[day] || [];
        const tempsByHour = {};

        dayData.forEach(d => {
            const hour = d.time.getHours();
            if (!tempsByHour[hour]) {
                tempsByHour[hour] = [];
            }
            tempsByHour[hour].push(d.temp);
        });

        hourRange.forEach(hour => {
            if (tempsByHour[hour]) {
                const avgTemp = tempsByHour[hour].reduce((a, b) => a + b, 0) / tempsByHour[hour].length;
                heatmapData.push({
                    day,
                    hour,
                    temp: avgTemp,
                    date: new Date(day + 'T00:00:00')
                });
            } else {
                // Si no hay datos para esa hora, puede omitirse o marcarse como NaN (omitimos)
            }
        });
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
        .domain(hourRange)
        .range([0, width])
        .padding(0.05);

    const yScale = d3.scaleBand()
        .domain(days)
        .range([0, height])
        .padding(0.05);

    const colorScale = Scales.createTemperatureScale();
    const tempExtent = d3.extent(heatmapData, d => d.temp);
    // Aplicar el dominio detectado (min -> azul, max -> rojo) usando
    // la escala de temperatura global ya configurada en `Scales`.
    colorScale.domain(tempExtent);

    // Celdas del heatmap
    const cells = g.selectAll('.cell')
        .data(heatmapData)
        .enter()
        .append('rect')
        .attr('class', 'cell')
        .attr('x', d => xScale(d.hour))
        .attr('y', d => yScale(d.day))
        .attr('width', xScale.bandwidth())
        .attr('height', yScale.bandwidth())
        .attr('fill', d => colorScale(d.temp))
        .attr('stroke', '#fff')
        .attr('stroke-width', 0.5)
        .attr('opacity', 0)
        .on('mouseover', function(event, d) {
            const currentCell = d3.select(this);
            currentCell.transition().duration(200).attr('stroke-width', 2).attr('stroke', '#333');

            // Resaltar fila (mismo día)
            g.selectAll('.cell').filter(cell => cell.day === d.day)
                .transition().duration(200).attr('opacity', 0.8);

            // Resaltar columna (misma hora)
            g.selectAll('.cell').filter(cell => cell.hour === d.hour)
                .transition().duration(200).attr('opacity', 0.8);

            tooltip
                .style('opacity', 1)
                .html(`
                    <strong>${Helpers.getDayName(d.date)} ${d.day}</strong><br/>
                    <strong>Hora: ${String(d.hour).padStart(2, '0')}:00</strong><br/>
                    Temperatura: ${d.temp.toFixed(1)}°C
                `)
                .style('left', (event.pageX + 10) + 'px')
                .style('top', (event.pageY - 10) + 'px');
        })
        .on('mouseout', function() {
            d3.select(this).transition().duration(200).attr('stroke-width', 0.5).attr('stroke', '#fff');
            
            // Restaurar opacidad de todas las celdas
            g.selectAll('.cell').transition().duration(200).attr('opacity', 1);

            tooltip.style('opacity', 0);
        });

    // Animación
    cells.transition()
        .duration(800)
        .delay((d, i) => i * 5)
        .attr('opacity', 1);

    // Ejes
    const xAxis = d3.axisBottom(xScale)
        .tickFormat(d => d + 'h');

    const yAxis = d3.axisLeft(yScale)
        .tickFormat(d => {
            const date = new Date(d + 'T00:00:00');
            return Helpers.getDayName(date);
        });

    g.append('g')
        .attr('class', 'axis')
        .attr('transform', `translate(0,${height})`)
        .call(xAxis)
        .selectAll('text')
        .style('font-size', '10px');

    g.append('g')
        .attr('class', 'axis')
        .call(yAxis)
        .selectAll('text')
        .style('font-size', '10px');

    // Etiquetas
    g.append('text')
        .attr('transform', `translate(${width / 2}, ${height + margin.bottom - 10})`)
        .style('text-anchor', 'middle')
        .style('font-size', '14px')
        .style('fill', '#666')
        .text('Hora del día');

    g.append('text')
        .attr('transform', 'rotate(-90)')
        .attr('y', 0 - margin.left)
        .attr('x', 0 - (height / 2))
        .attr('dy', '1em')
        .style('text-anchor', 'middle')
        .style('font-size', '14px')
        .style('fill', '#666')
        .text('Día');

    // Leyenda de color
    const legendWidth = 200;
    const legendHeight = 20;
    const legendX = width - legendWidth - 20;
    const legendY = 20;

    const legendScale = d3.scaleLinear()
        .domain(tempExtent)
        .range([0, legendWidth]);

    const legendAxis = d3.axisBottom(legendScale)
        .ticks(5)
        .tickFormat(d => d.toFixed(0) + '°C');

    const legend = g.append('g')
        .attr('transform', `translate(${legendX},${legendY})`);

    const defs = svg.append('defs');
    const gradient = defs.append('linearGradient')
        .attr('id', 'heatmapGradient')
        .attr('x1', '0%')
        .attr('x2', '100%');

    const numStops = 10;
    for (let i = 0; i <= numStops; i++) {
        const offset = (i / numStops) * 100;
        const value = tempExtent[0] + (tempExtent[1] - tempExtent[0]) * (i / numStops);
        gradient.append('stop')
            .attr('offset', offset + '%')
            .attr('stop-color', colorScale(value));
    }

    legend.append('rect')
        .attr('width', legendWidth)
        .attr('height', legendHeight)
        .style('fill', 'url(#heatmapGradient)')
        .style('stroke', '#333')
        .style('stroke-width', 1);

    legend.append('g')
        .attr('transform', `translate(0,${legendHeight})`)
        .call(legendAxis)
        .selectAll('text')
        .style('font-size', '10px');
};

window.Charts = Charts;

