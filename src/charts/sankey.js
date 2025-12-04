/**
 * Sankey Diagram - Diagrama de flujo
 * Flujo: "Hora (rangos)" → "Estado térmico" (frío, templado, caliente)
 */

// Namespace para gráficos
var Charts = window.Charts || {};

/**
 * Crea un diagrama Sankey simplificado
 * @param {string} selector - Selector CSS del contenedor
 * @param {Array} data - Datos procesados
 * @param {Object} dimensions - Dimensiones { width, height, margin }
 */
Charts.createSankey = function (selector, data, dimensions) {
    const { width, height, margin } = dimensions;
    const tooltip = d3.select('#tooltip');

    // Limpiar contenedor
    d3.select(selector).selectAll('*').remove();

    // Definir rangos de hora (coincide con rangeLabel generado en transformData)
    const hourRanges = ['Madrugada', 'Mañana', 'Tarde', 'Noche'];
    const thermalStates = ['Frío', 'Templado', 'Caliente'];

    // Calcular umbrales dinámicos (terciles) para asegurar distribución balanceada
    const allTemps = data.map(d => d.temp).sort(d3.ascending);
    const p33 = d3.quantile(allTemps, 0.33);
    const p66 = d3.quantile(allTemps, 0.66);

    // Contar combinaciones rangeLabel x thermalClass a partir de data completa
    const flowMatrix = {};
    hourRanges.forEach(r => flowMatrix[r] = { 'Frío': 0, 'Templado': 0, 'Caliente': 0 });

    data.forEach(d => {
        const rangeLabel = d.rangeLabel || (function (h) {
            if (h >= 0 && h <= 5) return 'Madrugada';
            if (h >= 6 && h <= 11) return 'Mañana';
            if (h >= 12 && h <= 17) return 'Tarde';
            return 'Noche';
        })(d.hour);

        // Usar umbrales dinámicos en lugar de fijos (22/27) o la clase pre-calculada
        const thermal = d.temp < p33 ? 'Frío' : (d.temp <= p66 ? 'Templado' : 'Caliente');

        if (flowMatrix[rangeLabel]) {
            flowMatrix[rangeLabel][thermal] = (flowMatrix[rangeLabel][thermal] || 0) + 1;
        }
    });

    // Crear nodos (izquierda: rangos horarios, derecha: estados térmicos)
    const nodes = [
        ...hourRanges.map(r => ({ name: r, type: 'hour', id: r })),
        ...thermalStates.map(s => ({ name: s, type: 'thermal', id: s }))
    ];

    // Crear enlaces a partir de flowMatrix
    const links = [];
    hourRanges.forEach(hr => {
        thermalStates.forEach(ts => {
            const value = flowMatrix[hr][ts] || 0;
            if (value > 0) {
                links.push({ source: hr, target: ts, value });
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

    // Posicionar nodos
    const nodeWidth = 120;
    const nodeHeight = 30;
    const leftColumnX = 50;
    const rightColumnX = width - 200;
    const verticalSpacing = (height - (Math.max(hourRanges.length, thermalStates.length) * nodeHeight)) /
        (Math.max(hourRanges.length, thermalStates.length) + 1);

    nodes.forEach((node, i) => {
        if (node.type === 'hour') {
            node.x = leftColumnX;
            node.y = verticalSpacing + i * (nodeHeight + verticalSpacing);
        } else {
            const thermalIndex = thermalStates.findIndex(s => s === node.name);
            node.x = rightColumnX;
            node.y = verticalSpacing + thermalIndex * (nodeHeight + verticalSpacing);
        }
        node.width = nodeWidth;
        node.height = nodeHeight;
    });

    // Escala de grosor de enlaces
    const maxFlow = d3.max(links, d => d.value);
    const linkScale = d3.scaleLinear()
        .domain([0, maxFlow])
        .range([2, 20]);

    // Colores
    const hourColors = d3.scaleOrdinal()
        .domain(hourRanges.map(r => r.name))
        .range(['#2E86AB', '#A23B72', '#F18F01', '#C73E1D']);

    const thermalColors = d3.scaleOrdinal()
        .domain(thermalStates.map(s => s.name))
        .range(['#4A90E2', '#F5A623', '#D0021B']);

    // Función para dibujar enlace curvo
    const drawLink = (source, target, value) => {
        const path = d3.path();
        const startX = source.x + source.width;
        const startY = source.y + source.height / 2;
        const endX = target.x;
        const endY = target.y + target.height / 2;

        const controlX1 = startX + (endX - startX) * 0.5;
        const controlX2 = startX + (endX - startX) * 0.5;

        path.moveTo(startX, startY);
        path.bezierCurveTo(controlX1, startY, controlX2, endY, endX, endY);

        return path.toString();
    };

    // Dibujar enlaces
    const totalCount = d3.sum(links, d => d.value);

    links.forEach(link => {
        const sourceNode = nodes.find(n => n.id === link.source);
        const targetNode = nodes.find(n => n.id === link.target);

        g.append('path')
            .attr('d', drawLink(sourceNode, targetNode, link.value))
            .attr('fill', 'none')
            .attr('stroke', hourColors(link.source))
            .attr('stroke-width', linkScale(link.value))
            .attr('opacity', 0.4)
            .on('mouseover', function (event) {
                d3.select(this)
                    .transition()
                    .duration(200)
                    .attr('opacity', 0.8)
                    .attr('stroke-width', linkScale(link.value) + 2);

                const percentage = ((link.value / totalCount) * 100).toFixed(1);
                tooltip
                    .style('opacity', 1)
                    .html(`
                        <strong>${link.source} → ${link.target}</strong><br/>
                        Horas: ${link.value} registros<br/>
                        Porcentaje: ${percentage}%
                    `)
                    .style('left', (event.pageX + 10) + 'px')
                    .style('top', (event.pageY - 10) + 'px');
            })
            .on('mouseout', function () {
                d3.select(this)
                    .transition()
                    .duration(200)
                    .attr('opacity', 0.4)
                    .attr('stroke-width', linkScale(link.value));

                tooltip.style('opacity', 0);
            });
    });

    // Dibujar nodos
    nodes.forEach(node => {
        const nodeGroup = g.append('g')
            .attr('class', 'node')
            .attr('transform', `translate(${node.x},${node.y})`);

        const color = node.type === 'hour' ? hourColors(node.name) : thermalColors(node.name);

        nodeGroup.append('rect')
            .attr('width', node.width)
            .attr('height', node.height)
            .attr('fill', color)
            .attr('stroke', '#333')
            .attr('stroke-width', 2)
            .attr('rx', 5)
            .on('mouseover', function (event) {
                d3.select(this)
                    .transition()
                    .duration(200)
                    .attr('opacity', 0.8)
                    .attr('stroke-width', 3);

                const nodeLinks = links.filter(l =>
                    l.source === node.id || l.target === node.id
                );
                const totalFlow = nodeLinks.reduce((sum, l) => sum + l.value, 0);
                const percentage = ((totalFlow / totalCount) * 100).toFixed(1);

                tooltip
                    .style('opacity', 1)
                    .html(`
                        <strong>${node.name}</strong><br/>
                        Tipo: ${node.type === 'hour' ? 'Rango horario' : 'Estado térmico'}<br/>
                        Total: ${totalFlow} horas<br/>
                        Porcentaje: ${percentage}%
                    `)
                    .style('left', (event.pageX + 10) + 'px')
                    .style('top', (event.pageY - 10) + 'px');
            })
            .on('mouseout', function () {
                d3.select(this)
                    .transition()
                    .duration(200)
                    .attr('opacity', 1)
                    .attr('stroke-width', 2);

                tooltip.style('opacity', 0);
            });

        nodeGroup.append('text')
            .attr('x', node.width / 2)
            .attr('y', node.height / 2)
            .attr('text-anchor', 'middle')
            .attr('dy', '.35em')
            .attr('font-size', '12px')
            .attr('font-weight', 'bold')
            .attr('fill', '#fff')
            .text(node.name);
    });

    // Títulos de columnas
    g.append('text')
        .attr('x', leftColumnX + nodeWidth / 2)
        .attr('y', 20)
        .attr('text-anchor', 'middle')
        .attr('font-size', '14px')
        .attr('font-weight', 'bold')
        .attr('fill', '#666')
        .text('Rango Horario');

    g.append('text')
        .attr('x', rightColumnX + nodeWidth / 2)
        .attr('y', 20)
        .attr('text-anchor', 'middle')
        .attr('font-size', '14px')
        .attr('font-weight', 'bold')
        .attr('fill', '#666')
        .text('Estado Térmico');
};

window.Charts = Charts;

