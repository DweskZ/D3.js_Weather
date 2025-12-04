/**
 * Histograma - Distribución de temperaturas
 * Muestra la frecuencia de diferentes rangos de temperatura
 */

// Namespace para gráficos
var Charts = window.Charts || {};

/**
 * Crea un histograma de distribución de temperaturas
 * @param {string} selector - Selector CSS del contenedor
 * @param {Array} data - Datos procesados
 * @param {Object} dimensions - Dimensiones { width, height, margin }
 */
Charts.createHistogram = function(selector, data, dimensions) {
    const { width, height, margin } = dimensions;
    const tooltip = d3.select('#tooltip');

    // Limpiar contenedor
    d3.select(selector).selectAll('*').remove();

    let currentBins = 20; // Default

    // Crear contenedor con selector de bins
    const container = d3.select(selector);
    const controlDiv = container.append('div')
        .style('margin-bottom', '10px')
        .style('font-size', '12px');

    controlDiv.append('label').text('Bins: ');
    [10, 20, 30].forEach(numBins => {
        const id = `bin-${numBins}-${Math.random()}`;
        const label = controlDiv.append('label')
            .style('margin-left', '10px')
            .style('margin-right', '5px');
        label.append('input')
            .attr('type', 'radio')
            .attr('name', `bins-${selector}`)
            .attr('value', numBins)
            .attr('checked', numBins === 20 ? true : null)
            .on('change', function() {
                currentBins = +this.value;
                redrawHistogram();
            });
        label.append('text').text(` ${numBins}`);
    });

    // Crear SVG
    const svg = container.append('svg')
        .attr('width', width + margin.left + margin.right)
        .attr('height', height + margin.top + margin.bottom);

    const g = svg.append('g')
        .attr('transform', `translate(${margin.left},${margin.top})`);

    function redrawHistogram() {
        // Limpiar gráfico anterior
        g.selectAll('*').remove();

        // Extraer temperaturas
        const temperatures = data.map(d => d.temp);

        // Crear bins
        const histogram = d3.histogram()
            .domain(d3.extent(temperatures))
            .thresholds(currentBins);

        const bins = histogram(temperatures);

        // Escalas
        const xScale = d3.scaleLinear()
            .domain([bins[0].x0, bins[bins.length - 1].x1])
            .range([0, width]);

        const yScale = d3.scaleLinear()
            .domain([0, d3.max(bins, d => d.length)])
            .nice()
            .range([height, 0]);

        // Escala de color
        const colorScale = d3.scaleSequential()
            .interpolator(d3.interpolateViridis)
            .domain([0, d3.max(bins, d => d.length)]);

        // Barras
        const bars = g.selectAll('.bar')
            .data(bins)
            .enter()
            .append('rect')
            .attr('class', 'bar')
            .attr('x', d => xScale(d.x0))
            .attr('width', d => xScale(d.x1) - xScale(d.x0) - 1)
            .attr('y', height)
            .attr('height', 0)
            .attr('fill', d => colorScale(d.length))
            .attr('stroke', '#fff')
            .attr('stroke-width', 1);

        // Animación
        bars.transition()
            .duration(800)
            .delay((d, i) => i * 30)
            .attr('y', d => yScale(d.length))
            .attr('height', d => height - yScale(d.length));

        // Interactividad
        bars
            .on('mouseover', function(event, d) {
                d3.select(this)
                    .transition()
                    .duration(200)
                    .attr('opacity', 0.7)
                    .attr('stroke-width', 2);

                tooltip
                    .style('opacity', 1)
                    .html(`
                        <strong>Rango: ${d.x0.toFixed(1)}°C - ${d.x1.toFixed(1)}°C</strong><br/>
                        Cantidad: ${d.length} registros<br/>
                        Porcentaje: ${((d.length / data.length) * 100).toFixed(1)}%
                    `)
                    .style('left', (event.pageX + 10) + 'px')
                    .style('top', (event.pageY - 10) + 'px');
            })
            .on('mouseout', function() {
                d3.select(this)
                    .transition()
                    .duration(200)
                    .attr('opacity', 1)
                    .attr('stroke-width', 1);

                tooltip.style('opacity', 0);
            });

        // Ejes
        const xAxis = d3.axisBottom(xScale)
            .ticks(8)
            .tickFormat(d => d + '°C');

        const yAxis = d3.axisLeft(yScale)
            .ticks(6)
            .tickFormat(d => d);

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
            .text('Frecuencia');

        g.append('text')
            .attr('transform', `translate(${width / 2}, ${height + margin.bottom - 10})`)
            .style('text-anchor', 'middle')
            .style('font-size', '14px')
            .style('fill', '#666')
            .text('Temperatura (°C)');
    }

    // Dibujar histograma inicial
    redrawHistogram();
};

window.Charts = Charts;

