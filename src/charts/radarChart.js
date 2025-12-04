/**
 * Radar Chart - Gráfico de radar
 * Variables: temperatura media, humedad media, viento medio por día
 */

// Namespace para gráficos
var Charts = window.Charts || {};

/**
 * Crea un gráfico de radar para variables meteorológicas por día
 * @param {string} selector - Selector CSS del contenedor
 * @param {Array} data - Datos procesados
 * @param {Object} dimensions - Dimensiones { width, height, margin }
 */
Charts.createRadarChart = function (selector, data, dimensions) {
    const { width, height, margin } = dimensions;
    const tooltip = d3.select('#tooltip');

    // Limpiar contenedor
    d3.select(selector).selectAll('*').remove();

    // Agrupar por día y usar sólo los últimos 7 días
    const groupedByDay = Helpers.groupByDay(data);
    const allDays = Object.keys(groupedByDay).sort((a, b) => a.localeCompare(b));
    const days = allDays.slice(-7);

    // Calcular promedios por día (últimos 7 días)
    const dayAverages = days.map(day => {
        const dayData = groupedByDay[day] || [];
        const avgTemp = dayData.reduce((sum, d) => sum + d.temp, 0) / (dayData.length || 1);
        const avgHumidity = dayData.reduce((sum, d) => sum + d.humidity, 0) / (dayData.length || 1);
        const avgWind = dayData.reduce((sum, d) => sum + d.wind, 0) / (dayData.length || 1);

        return {
            day,
            date: new Date(day + 'T00:00:00'),
            temp: avgTemp,
            humidity: avgHumidity,
            wind: avgWind
        };
    });

    // Variables para el radar
    const variables = [
        { name: 'Temperatura', key: 'temp', unit: '°C' },
        { name: 'Humedad', key: 'humidity', unit: '%' },
        { name: 'Viento', key: 'wind', unit: 'km/h' }
    ];

    // Normalizar valores para el radar (0-1)
    const allTemps = dayAverages.map(d => d.temp);
    const allHumidities = dayAverages.map(d => d.humidity);
    const allWinds = dayAverages.map(d => d.wind);

    const normalizedData = dayAverages.map(d => ({
        ...d,
        normalized: {
            temp: (d.temp - Math.min(...allTemps)) / (Math.max(...allTemps) - Math.min(...allTemps) || 1),
            humidity: (d.humidity - Math.min(...allHumidities)) / (Math.max(...allHumidities) - Math.min(...allHumidities) || 1),
            wind: (d.wind - Math.min(...allWinds)) / (Math.max(...allWinds) - Math.min(...allWinds) || 1)
        }
    }));

    // Crear SVG
    const svg = d3.select(selector)
        .append('svg')
        .attr('width', width + margin.left + margin.right)
        .attr('height', height + margin.top + margin.bottom);

    const g = svg.append('g')
        .attr('transform', `translate(${width / 2 + margin.left},${height / 2 + margin.top})`);

    const radius = Math.min(width, height) / 2 - 40;

    // Ángulo por variable (en radianes)
    const angleSlice = (2 * Math.PI) / variables.length;

    // Escala radial
    const radialScale = d3.scaleLinear()
        .domain([0, 1])
        .range([0, radius]);

    // Colores para cada día (con transparencia para mejor visualización)
    const colorScale = d3.scaleOrdinal()
        .domain(days)
        .range(d3.schemePaired);

    // Dibujar ejes y etiquetas
    variables.forEach((variable, i) => {
        const angle = i * angleSlice;
        const x = Math.sin(angle) * radius;
        const y = -Math.cos(angle) * radius;

        // Línea del eje
        g.append('line')
            .attr('x1', 0)
            .attr('y1', 0)
            .attr('x2', x)
            .attr('y2', y)
            .attr('stroke', '#ccc')
            .attr('stroke-width', 1);

        // Etiqueta
        g.append('text')
            .attr('x', x * 1.15)
            .attr('y', y * 1.15)
            .attr('text-anchor', 'middle')
            .attr('font-size', '14px')
            .attr('fill', '#666')
            .text(variable.name);
    });

    // Círculos concéntricos
    for (let i = 0; i <= 5; i++) {
        const r = (radius / 5) * i;
        g.append('circle')
            .attr('r', r)
            .attr('fill', 'none')
            .attr('stroke', '#e0e0e0')
            .attr('stroke-width', 1)
            .attr('stroke-dasharray', i === 0 ? 'none' : '3,3');
    }

    // Función para generar puntos del polígono
    const lineGenerator = d3.lineRadial()
        .angle((d, i) => i * angleSlice)
        .radius(d => radialScale(d))
        .curve(d3.curveLinearClosed);

    // Dibujar polígonos para cada día
    normalizedData.forEach((dayData, dayIndex) => {
        const points = variables.map(v => dayData.normalized[v.key]);

        const path = g.append('path')
            .datum(points)
            .attr('d', lineGenerator)
            .attr('fill', colorScale(dayData.day))
            .attr('opacity', 0.3)
            .attr('stroke', colorScale(dayData.day))
            .attr('stroke-width', 2)
            .attr('opacity', 0)
            .on('mouseover', function (event) {
                d3.select(this)
                    .transition()
                    .duration(200)
                    .attr('opacity', 0.6)
                    .attr('stroke-width', 3);

                tooltip
                    .style('opacity', 1)
                    .html(`
                        <strong>${Helpers.getDayName(dayData.date)} ${Helpers.formatDate(dayData.date)}</strong><br/>
                        Temp: ${dayData.temp.toFixed(1)}°C<br/>
                        Humedad: ${dayData.humidity.toFixed(1)}%<br/>
                        Viento: ${dayData.wind.toFixed(1)} km/h
                    `)
                    .style('left', (event.pageX + 10) + 'px')
                    .style('top', (event.pageY - 10) + 'px');
            })
            .on('mouseout', function () {
                d3.select(this)
                    .transition()
                    .duration(200)
                    .attr('opacity', 0.3)
                    .attr('stroke-width', 2);

                tooltip.style('opacity', 0);
            });

        // Animación
        path.transition()
            .duration(800)
            .delay(dayIndex * 100)
            .attr('opacity', 0.3);
    });

    // Leyenda interactiva
    const legend = g.append('g')
        .attr('transform', `translate(${radius + 20},${-radius})`);

    const pathsByDay = new Map();
    normalizedData.forEach((dayData, idx) => {
        pathsByDay.set(dayData.day, idx);
    });

    days.forEach((day, i) => {
        const legendItem = legend.append('g')
            .attr('transform', `translate(0,${i * 25})`)
            .style('cursor', 'pointer');

        legendItem.append('rect')
            .attr('width', 15)
            .attr('height', 15)
            .attr('fill', colorScale(day))
            .attr('opacity', 0.6);

        const date = new Date(day + 'T00:00:00');
        legendItem.append('text')
            .attr('x', 20)
            .attr('y', 12)
            .attr('font-size', '12px')
            .attr('fill', '#666')
            .text(`${Helpers.getDayName(date)} ${Helpers.formatDate(date)}`);

        // Interactividad: toggle visibilidad del polígono al hacer click
        legendItem.on('click', function () {
            const dayPath = g.selectAll('path').filter(p => {
                const pathData = d3.select(p).datum();
                return pathData && normalizedData.find(nd => nd.day === day);
            });

            const currentOpacity = +dayPath.attr('opacity');
            const newOpacity = currentOpacity === 0 ? 0.3 : 0;
            dayPath.transition().duration(300).attr('opacity', newOpacity);

            // Cambiar opacidad del rectángulo de leyenda
            d3.select(this).select('rect')
                .transition().duration(300)
                .attr('opacity', newOpacity === 0 ? 0.2 : 0.6);
        });
    });
};

window.Charts = Charts;

