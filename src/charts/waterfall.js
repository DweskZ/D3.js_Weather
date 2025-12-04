/**
 * Waterfall Chart - Gráfico de cascada
 * Muestra el cambio acumulado de temperatura hora por hora
 */

// Namespace para gráficos
var Charts = window.Charts || {};

/**
 * Crea un gráfico de cascada para cambios de temperatura
 * @param {string} selector - Selector CSS del contenedor
 * @param {Array} data - Datos procesados
 * @param {Object} dimensions - Dimensiones { width, height, margin }
 */
Charts.createWaterfall = function(selector, data, dimensions) {
    const { width, height, margin } = dimensions;
    const tooltip = d3.select('#tooltip');

    // Limpiar contenedor
    d3.select(selector).selectAll('*').remove();

    // Agrupar por día y calcular meanTemp diario
    const groupedByDay = Helpers.groupByDay(data);
    const days = Object.keys(groupedByDay).sort();
    
    if (!days || days.length === 0) {
        console.warn('No hay datos para waterfall');
        return;
    }

    const dayStats = days.map(day => {
        const dayData = groupedByDay[day] || [];
        const temps = dayData.map(d => d.temp);
        const meanTemp = temps.length ? (temps.reduce((a, b) => a + b, 0) / temps.length) : 0;
        return {
            day,
            date: new Date(day + 'T00:00:00'),
            meanTemp
        };
    });

    // Calcular deltas y acumulados
    const waterfallData = [];
    let cumulative = dayStats.length ? dayStats[0].meanTemp : 0;

    for (let i = 0; i < dayStats.length; i++) {
        const d = dayStats[i];
        if (i === 0) {
            waterfallData.push({
                day: d.day,
                date: d.date,
                meanTemp: d.meanTemp,
                delta: 0,
                start: cumulative,
                end: cumulative,
                cumulative
            });
        } else {
            const prev = dayStats[i - 1];
            const delta = d.meanTemp - prev.meanTemp;
            const start = cumulative;
            cumulative = cumulative + delta;
            const end = cumulative;
            waterfallData.push({
                day: d.day,
                date: d.date,
                meanTemp: d.meanTemp,
                delta,
                start,
                end,
                cumulative
            });
        }
    }

    // Crear SVG
    const svg = d3.select(selector)
        .append('svg')
        .attr('width', width + margin.left + margin.right)
        .attr('height', height + margin.top + margin.bottom);

    const g = svg.append('g')
        .attr('transform', `translate(${margin.left},${margin.top})`);

    // Escalas: x por día (categoría), y por valores acumulados
    const xScale = d3.scaleBand()
        .domain(waterfallData.map(d => d.day))
        .range([0, width])
        .padding(0.2);

    const yMin = d3.min(waterfallData, d => Math.min(d.start, d.end));
    const yMax = d3.max(waterfallData, d => Math.max(d.start, d.end));
    const yScale = d3.scaleLinear()
        .domain([Math.min(yMin, waterfallData[0]?.cumulative || 0) - 1, (yMax || 0) + 1])
        .nice()
        .range([height, 0]);

    // Línea de referencia en el primer valor (base)
    const baseY = yScale(waterfallData[0]?.cumulative || 0);
    g.append('line')
        .attr('x1', 0)
        .attr('x2', width)
        .attr('y1', baseY)
        .attr('y2', baseY)
        .attr('stroke', '#999')
        .attr('stroke-width', 1)
        .attr('stroke-dasharray', '3,3');

    // Dibujar barras por día
    for (let i = 0; i < waterfallData.length; i++) {
        const d = waterfallData[i];
        const x = xScale(d.day);
        const barWidth = xScale.bandwidth();
        const isPositive = d.delta >= 0;
        const color = isPositive ? '#4caf50' : '#f44336';

        const yTop = yScale(Math.max(d.start, d.end));
        const yBottom = yScale(Math.min(d.start, d.end));
        const barHeight = Math.abs(yBottom - yTop);

        const bar = g.append('rect')
            .attr('x', x)
            .attr('y', yTop)
            .attr('width', barWidth)
            .attr('height', 0)
            .attr('fill', color)
            .attr('opacity', 0.8)
            .attr('stroke', color)
            .attr('stroke-width', 1);

        bar.transition()
            .duration(400)
            .delay(i * 50)
            .attr('height', barHeight);

        // Etiqueta de delta encima de la barra
        if (d.delta !== 0) {
            const labelY = isPositive ? yTop - 5 : yBottom + 15;
            g.append('text')
                .attr('x', x + barWidth / 2)
                .attr('y', labelY)
                .attr('text-anchor', 'middle')
                .attr('font-size', '11px')
                .attr('font-weight', 'bold')
                .attr('fill', color)
                .text(`${d.delta >= 0 ? '+' : ''}${d.delta.toFixed(1)}°C`);
        }

        // Conectores entre barras
        if (i > 0) {
            const prevX = xScale(waterfallData[i - 1].day) + xScale.bandwidth() / 2;
            const curX = x + xScale.bandwidth() / 2;
            g.append('line')
                .attr('x1', prevX)
                .attr('x2', curX)
                .attr('y1', yScale(waterfallData[i - 1].end))
                .attr('y2', yScale(d.start))
                .attr('stroke', '#666')
                .attr('stroke-width', 1)
                .attr('stroke-dasharray', '2,2')
                .attr('opacity', 0)
                .transition()
                .duration(400)
                .delay(i * 50)
                .attr('opacity', 0.6);
        }

        // Tooltip
        bar.on('mouseover', function(event) {
            d3.select(this).transition().duration(120).attr('opacity', 1).attr('stroke-width', 2);
            tooltip.style('opacity', 1)
                .html(`
                    <strong>${Helpers.getDayName(d.date)} ${d.day}</strong><br/>
                    Media diaria: ${d.meanTemp.toFixed(2)}°C<br/>
                    Delta: ${d.delta >= 0 ? '+' : ''}${d.delta.toFixed(2)}°C
                `)
                .style('left', (event.pageX + 10) + 'px')
                .style('top', (event.pageY - 10) + 'px');
        }).on('mouseout', function() {
            d3.select(this).transition().duration(120).attr('opacity', 0.8).attr('stroke-width', 1);
            tooltip.style('opacity', 0);
        });
    }

    // Línea de tendencia acumulativa
    const getXPos = (d) => {
        return xScale(d.day) + xScale.bandwidth() / 2;
    };
    const getYPos = (d) => {
        return yScale(d.cumulative);
    };
    
    const line = d3.line()
        .x(getXPos)
        .y(getYPos)
        .curve(d3.curveMonotoneX);

    const path = g.append('path')
        .datum(waterfallData)
        .attr('fill', 'none')
        .attr('stroke', '#667eea')
        .attr('stroke-width', 2)
        .attr('d', line)
        .attr('opacity', 0);

    const totalLength = path.node().getTotalLength();
    path
        .attr('stroke-dasharray', totalLength + ' ' + totalLength)
        .attr('stroke-dashoffset', totalLength)
        .transition()
        .duration(1500)
        .delay(waterfallData.length * 20)
        .ease(d3.easeLinear)
        .attr('stroke-dashoffset', 0)
        .attr('opacity', 0.9);

    // Ejes
    const xAxis = d3.axisBottom(xScale)
        .tickFormat(d => {
            const date = new Date(d + 'T00:00:00');
            return Helpers.getDayName(date);
        });

    const yAxis = d3.axisLeft(yScale)
        .ticks(6)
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
        .text('Tiempo');

    // Leyenda
    const legend = g.append('g')
        .attr('transform', `translate(${width - 150}, 20)`);

    const legendItems = [
        { label: 'Incremento', color: '#4caf50' },
        { label: 'Decremento', color: '#f44336' },
        { label: 'Tendencia', color: '#667eea' }
    ];

    for (let i = 0; i < legendItems.length; i++) {
        const item = legendItems[i];
        const itemGroup = legend.append('g')
            .attr('transform', `translate(0,${i * 25})`);

        if (item.label === 'Tendencia') {
            itemGroup.append('line')
                .attr('x1', 0)
                .attr('x2', 20)
                .attr('y1', 10)
                .attr('y2', 10)
                .attr('stroke', item.color)
                .attr('stroke-width', 2);
        } else {
            itemGroup.append('rect')
                .attr('width', 15)
                .attr('height', 15)
                .attr('fill', item.color)
                .attr('opacity', 0.7);
        }

        itemGroup.append('text')
            .attr('x', 25)
            .attr('y', 12)
            .attr('font-size', '12px')
            .attr('fill', '#666')
            .text(item.label);
    }
};

window.Charts = Charts;

