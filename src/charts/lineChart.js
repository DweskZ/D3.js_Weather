/**
 * Gráfico de Línea - Temperatura por hora
 * Muestra la evolución de la temperatura a lo largo del tiempo
 */

// Namespace para gráficos
var Charts = window.Charts || {};

/**
 * Crea un gráfico de línea para temperatura
 * @param {string} selector - Selector CSS del contenedor
 * @param {Array} data - Datos procesados
 * @param {Object} dimensions - Dimensiones { width, height, margin }
 */
Charts.createLineChart = function(selector, data, dimensions) {
    const { width, height, margin } = dimensions;
    const tooltip = d3.select('#tooltip');

    // Limpiar contenedor
    d3.select(selector).selectAll('*').remove();

    // Crear SVG
    const svg = d3.select(selector)
        .append('svg')
        .attr('width', width + margin.left + margin.right)
        .attr('height', height + margin.top + margin.bottom);

    const g = svg.append('g')
        .attr('transform', `translate(${margin.left},${margin.top})`);

    // --- Preparar datos: últimos 3 días y agrupar por hour ---
    const uniqueDates = Array.from(new Set(data.map(d => d.dateStr))).sort();
    const last3Dates = uniqueDates.slice(-3);
    const subset = data.filter(d => last3Dates.includes(d.dateStr));



    // Agrupar por hora y calcular mean, min, max
    const rolledMap = d3.rollup(subset,
        v => ({
            meanTemp: d3.mean(v, d => d.temp),
            minTemp: d3.min(v, d => d.temp),
            maxTemp: d3.max(v, d => d.temp)
        }),
        d => d.hour
    );

    // Construir array para horas 0..23
    const hours = d3.range(0, 24).map(h => {
        const entry = rolledMap.get(h);
        return {
            hour: h,
            meanTemp: entry ? entry.meanTemp : NaN,
            minTemp: entry ? entry.minTemp : NaN,
            maxTemp: entry ? entry.maxTemp : NaN
        };
    });

    // Dominios Y a partir de min/minTemp y max/maxTemp
    const yMin = d3.min(hours, d => isFinite(d.minTemp) ? d.minTemp : Infinity);
    const yMax = d3.max(hours, d => isFinite(d.maxTemp) ? d.maxTemp : -Infinity);

    // Escalas
    const xScale = d3.scaleLinear()
        .domain([0, 23])
        .range([0, width]);

    const yScale = d3.scaleLinear()
        .domain([yMin, yMax])
        .nice()
        .range([height, 0]);

    // Dibujar líneas grises de cada uno de los 3 días reales
    last3Dates.forEach(dateStr => {
        const dayData = subset.filter(d => d.dateStr === dateStr).sort((a, b) => a.hour - b.hour);
        const dailyLine = d3.line()
            .defined(d => isFinite(d.temp))
            .x(d => xScale(d.hour))
            .y(d => yScale(d.temp));
        
        g.append('path')
            .datum(dayData)
            .attr('fill', 'none')
            .attr('stroke', '#ccc')
            .attr('stroke-width', 1)
            .attr('opacity', 0.4)
            .attr('d', dailyLine);
    });

    // Área entre min and max
    const area = d3.area()
        .defined(d => isFinite(d.minTemp) && isFinite(d.maxTemp))
        .x(d => xScale(d.hour))
        .y0(d => yScale(d.minTemp))
        .y1(d => yScale(d.maxTemp))
        .curve(d3.curveMonotoneX);

    // Línea de la media
    const meanLine = d3.line()
        .defined(d => isFinite(d.meanTemp))
        .x(d => xScale(d.hour))
        .y(d => yScale(d.meanTemp))
        .curve(d3.curveMonotoneX);

    // Color
    const colorScale = Scales.createTemperatureScale();
    const allTemps = subset.map(d => d.temp);
    const tempExtent = d3.extent(allTemps);
    if (isFinite(tempExtent[0]) && isFinite(tempExtent[1])) colorScale.domain(tempExtent);

    // Dibujar área
    g.append('path')
        .datum(hours)
        .attr('fill', colorScale((yMin + yMax) / 2))
        .attr('opacity', 0.25)
        .attr('d', area);

    // Dibujar línea de medias
    const path = g.append('path')
        .datum(hours)
        .attr('fill', 'none')
        .attr('stroke', colorScale(tempExtent[1] || (yMax || 0)))
        .attr('stroke-width', 2.5)
        .attr('d', meanLine);

    // Puntos para la media
    const points = g.selectAll('.point')
        .data(hours.filter(d => isFinite(d.meanTemp)))
        .enter()
        .append('circle')
        .attr('class', 'point')
        .attr('cx', d => xScale(d.hour))
        .attr('cy', d => yScale(d.meanTemp))
        .attr('r', 4)
        .attr('fill', d => colorScale(d.meanTemp))
        .attr('stroke', '#fff')
        .attr('stroke-width', 1.25);

    // Tooltip
    points
        .on('mouseover', function(event, d) {
            d3.select(this).transition().duration(120).attr('r', 7);
            tooltip.style('opacity', 1)
                .html(`<strong>${String(d.hour).padStart(2, '0')}:00</strong><br/>
                    Media: ${d.meanTemp.toFixed(1)}°C<br/>
                    Mín: ${d.minTemp.toFixed(1)}°C | Máx: ${d.maxTemp.toFixed(1)}°C`)
                .style('left', (event.pageX + 10) + 'px')
                .style('top', (event.pageY - 10) + 'px');
        })
        .on('mouseout', function() {
            d3.select(this).transition().duration(120).attr('r', 4);
            tooltip.style('opacity', 0);
        });

    // Ejes
    const xAxis = d3.axisBottom(xScale).ticks(24).tickFormat(d => d);
    const yAxis = d3.axisLeft(yScale).ticks(6).tickFormat(d => d + '°C');

    g.append('g')
        .attr('class', 'axis')
        .attr('transform', `translate(0,${height})`)
        .call(xAxis)
        .selectAll('text')
        .style('text-anchor', 'middle');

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
        .text('Hora del día (0-23)');

    // Crosshair interactivo
    const crosshairX = g.append('line')
        .attr('class', 'crosshair-x')
        .attr('stroke', '#999')
        .attr('stroke-dasharray', '3,3')
        .attr('opacity', 0);

    const crosshairY = g.append('line')
        .attr('class', 'crosshair-y')
        .attr('stroke', '#999')
        .attr('stroke-dasharray', '3,3')
        .attr('opacity', 0);

    g.append('rect')
        .attr('width', width)
        .attr('height', height)
        .attr('fill', 'transparent')
        .on('mousemove', function(event) {
            const [mouseX, mouseY] = d3.pointer(event, this);
            crosshairX.attr('x1', mouseX).attr('x2', mouseX).attr('y1', 0).attr('y2', height).attr('opacity', 0.5);
            crosshairY.attr('x1', 0).attr('x2', width).attr('y1', mouseY).attr('y2', mouseY).attr('opacity', 0.5);

            const hourVal = xScale.invert(mouseX);
            const tempVal = yScale.invert(mouseY);
            tooltip.style('opacity', 1)
                .html(`<strong>Hora: ${Math.round(hourVal)}:00</strong><br/>Temperatura: ${tempVal.toFixed(1)}°C`)
                .style('left', (event.pageX + 10) + 'px')
                .style('top', (event.pageY - 10) + 'px');
        })
        .on('mouseout', function() {
            crosshairX.attr('opacity', 0);
            crosshairY.attr('opacity', 0);
            tooltip.style('opacity', 0);
        });
};

window.Charts = Charts;

