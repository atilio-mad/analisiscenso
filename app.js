/**
 * Dashboard Censo 2022 - Argentina
 * Lee los datos desde window.CENSO_DATA (generado desde datos_censo_2022.xlsx)
 */
(() => {
  'use strict';

  const DATA = window.CENSO_DATA;
  if (!DATA) {
    console.error('No se encontró CENSO_DATA. Verificá que data.js esté cargado.');
    return;
  }

  // ---------------------------
  // Utilidades
  // ---------------------------
  const fmtInt = (n) => {
    const num = Number(n);
    if (!isFinite(num)) return String(n ?? '');
    return num.toLocaleString('es-AR', { maximumFractionDigits: 0 });
  };
  const fmtDec = (n, digits = 1) => {
    const num = Number(n);
    if (!isFinite(num)) return String(n ?? '');
    return num.toLocaleString('es-AR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  };
  const fmtPct = (n, digits = 1) => fmtDec(n, digits) + '%';
  const fmtCompact = (n) => {
    const num = Number(n);
    if (!isFinite(num)) return String(n ?? '');
    const abs = Math.abs(num);
    if (abs >= 1000000) return fmtDec(num / 1000000, 1) + ' M';
    if (abs >= 1000) return fmtDec(num / 1000, 1) + ' mil';
    return fmtInt(num);
  };
  const shortProv = (name) => {
    const map = {
      'Ciudad Autónoma de Buenos Aires': 'CABA',
      'Buenos Aires': 'Buenos Aires',
      'Tierra del Fuego': 'Tierra del Fuego',
      'Santiago del Estero': 'Sgo. del Estero',
    };
    return map[name] || name;
  };
  const escapeHtml = (s) => String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  // Paleta (moderna, alto contraste)
  const COLORS = {
    primary: '#4f46e5',
    primary2: '#6366f1',
    primarySoft: 'rgba(79, 70, 229, 0.12)',
    primaryMid: 'rgba(79, 70, 229, 0.55)',
    teal: '#0ea5a3',
    tealSoft: 'rgba(14, 165, 163, 0.14)',
    tealMid: 'rgba(14, 165, 163, 0.65)',
    warm: '#f59e6c',
    warmSoft: 'rgba(245, 158, 108, 0.18)',
    slate: '#64748b',
    slateSoft: 'rgba(100, 116, 139, 0.18)',
    green: '#22a06a',
    rose: '#ec6f8e',
    sky: '#38bdf8',
    violet: '#8b5cf6',
    grid: '#dfe6f5',
    gridSoft: '#e9eef8',
    text: '#4f607a',
    textDark: '#172033',
  };

  const paletteSeries = [
    '#6f3d63', '#2f7d8a', '#d39a62', '#7a8ba3', '#5aa68d', '#c97b9a',
    '#9a648b', '#5fa6b1', '#e3b989', '#a3b2c7', '#8fcab6'
  ];

  // Chart.js defaults
  if (window.Chart) {
    Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
    Chart.defaults.color = '#42526a';
    Chart.defaults.scale.grid.color = COLORS.gridSoft;
    Chart.defaults.scale.ticks.color = '#52637a';
    Chart.defaults.plugins.legend.labels.usePointStyle = true;
    Chart.defaults.plugins.legend.labels.boxWidth = 8;
    Chart.defaults.plugins.legend.labels.boxHeight = 8;
    Chart.defaults.plugins.tooltip.backgroundColor = '#172033';
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.cornerRadius = 8;
    Chart.defaults.plugins.tooltip.titleFont = { weight: '600', size: 12 };
    Chart.defaults.plugins.tooltip.bodyFont = { size: 12 };
  }

  const charts = {}; // store references for updates

  function destroyChart(id) {
    if (charts[id]) {
      charts[id].destroy();
      delete charts[id];
    }
  }

  // ---------------------------
  // Navegación
  // ---------------------------
  const sectionMeta = {
    panorama: {
      title: 'Panorama general',
      sub: 'Indicadores clave y comparativa entre Argentina y Catamarca.'
    },
    provincias: {
      title: 'Provincias',
      sub: 'Servicios básicos, conectividad y condiciones de los hogares por jurisdicción.'
    },
    poblacion: {
      title: 'Población',
      sub: 'Evolución histórica, envejecimiento y estructura por edad y sexo.'
    },
    educacion: {
      title: 'Educación',
      sub: 'Trayectoria y nivel educativo alcanzado por la población.'
    },
    catamarca: {
      title: 'Catamarca',
      sub: 'Detalle territorial de la provincia: departamentos, población y variación.'
    }
  };

  function initNav() {
    const navItems = Array.from(document.querySelectorAll('.nav-item[data-target]'));
    navItems.forEach(btn => {
      btn.addEventListener('click', (e) => {
        // Si es un link a otra página, dejar navegar normalmente (sitio multi-página)
        const href = btn.getAttribute('href');
        if (href && !href.startsWith('#')) return;

        e.preventDefault();
        const target = btn.dataset.target;
        navItems.forEach(b => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.dashboard-section').forEach(sec => {
          sec.classList.toggle('active', sec.id === `section-${target}`);
        });
        const meta = sectionMeta[target];
        const titleEl = document.getElementById('sectionTitle');
        const subEl = document.getElementById('sectionSub');
        if (meta && titleEl) titleEl.textContent = meta.title;
        if (meta && subEl) subEl.textContent = meta.sub;
        // resize charts in the now-visible section
        requestAnimationFrame(() => {
          Object.values(charts).forEach(ch => {
            try { ch.resize(); } catch (e) { /* ignore */ }
          });
        });
      });
    });
  }

  // ---------------------------
  // KPIs
  // ---------------------------
  function getKPIValue(indicadorName, scope) {
    const item = DATA.totales.find(t => t.indicador === indicadorName);
    if (!item) return { value: '-', note: '' };
    if (scope === 'argentina') return { value: item.argentina, note: 'Argentina' };
    if (scope === 'catamarca') return { value: item.catamarca, note: 'Catamarca' };
    // ambos: mostrar argentina como principal y catamarca como nota
    return { value: item.argentina, note: `Catamarca: ${formatKpiByName(indicadorName, item.catamarca)}` };
  }

  function formatKpiByName(name, value) {
    if (name.includes('(%)')) return fmtPct(value, 1);
    if (name.includes('km²') || name.includes('Superficie')) return fmtDec(value, 1);
    if (name.includes('Densidad') || name.includes('Edad mediana')) return fmtDec(value, 1);
    return fmtInt(value);
  }

  function kpiUnit(name) {
    if (name.includes('(%)')) return '%';
    if (name.includes('Edad mediana')) return 'años';
    if (name.includes('Densidad')) return 'hab/km²';
    return '';
  }

  function kpiDisplayValue(name, value, scope) {
    if (value === '-' || value === null || value === undefined) return { main: '-', unit: '' };
    if (name.includes('(%)')) {
      return { main: fmtDec(value, 1), unit: '%' };
    }
    if (name.includes('Superficie')) {
      // mostrar en millones para Argentina para que entre
      if (scope === 'argentina' || (scope === 'ambos' && Number(value) > 1000000)) {
        return { main: fmtDec(Number(value) / 1000000, 2), unit: 'M km²' };
      }
      return { main: fmtInt(value), unit: 'km²' };
    }
    if (name.includes('Densidad')) {
      return { main: fmtDec(value, 1), unit: '' };
    }
    if (name.includes('Edad mediana')) {
      return { main: fmtInt(value), unit: 'años' };
    }
    // población / hogares / viviendas
    if (Number(value) >= 1000000) {
      return { main: fmtDec(Number(value) / 1000000, 2), unit: 'M' };
    }
    return { main: fmtInt(value), unit: '' };
  }

  function renderKPIs(scope) {
    const grid = document.getElementById('kpiGrid');
    const defs = [
      { key: 'Población total', label: 'Población total', icon: '◉', iconClass: 'plum', barClass: '', barPct: 100 },
      { key: 'Hogares', label: 'Hogares', icon: '⌂', iconClass: 'teal', barClass: 'teal', barPct: 72 },
      { key: 'Viviendas particulares ocupadas', label: 'Viviendas ocupadas', icon: '▣', iconClass: 'warm', barClass: 'warm', barPct: 70 },
      { key: 'Edad mediana (años)', label: 'Edad mediana', icon: '◔', iconClass: 'slate', barClass: 'slate', barPct: 45 },
      { key: 'Hogares con internet en la vivienda (%)', label: 'Hogares con internet', icon: '◌', iconClass: 'green', barClass: 'green', barPct: 76.5 },
    ];

    grid.innerHTML = defs.map(def => {
      const item = DATA.totales.find(t => t.indicador === def.key);
      if (!item) return '';
      const arg = item.argentina;
      const cat = item.catamarca;
      let mainValue = arg;
      let noteHtml = '';
      let barPct = def.barPct;

      if (scope === 'catamarca') {
        mainValue = cat;
        noteHtml = `<span class="delta neutral">Catamarca</span>`;
      } else if (scope === 'argentina') {
        mainValue = arg;
        noteHtml = `<span class="delta neutral">Argentina</span>`;
      } else {
        mainValue = arg;
        noteHtml = `<span class="delta neutral">Catamarca: ${formatKpiByName(def.key, cat)}</span>`;
      }

      // bar percent logic
      if (def.key.includes('%')) {
        barPct = Number(mainValue);
      } else if (def.key === 'Edad mediana (años)') {
        barPct = (Number(mainValue) / 80) * 100;
      } else if (scope === 'catamarca') {
        // show catamarca as proportion of argentina for count indicators
        barPct = Math.min(100, (Number(cat) / Number(arg)) * 100 * 6); // scaled for visibility
        if (def.key === 'Población total') barPct = 18;
        if (def.key === 'Hogares') barPct = 18;
        if (def.key === 'Viviendas particulares ocupadas') barPct = 18;
      } else {
        barPct = def.barPct;
      }

      const display = kpiDisplayValue(def.key, mainValue, scope === 'ambos' ? 'argentina' : scope);

      return `
        <article class="kpi-card">
          <div class="kpi-top">
            <div class="kpi-label">${escapeHtml(def.label)}</div>
            <div class="kpi-icon ${def.iconClass}" aria-hidden="true">${def.icon}</div>
          </div>
          <div class="kpi-value">${escapeHtml(display.main)}${display.unit ? `<span class="unit">${escapeHtml(display.unit)}</span>` : ''}</div>
          <div class="kpi-note">${noteHtml}</div>
          <div class="kpi-bar" aria-hidden="true">
            <div class="kpi-bar-fill ${def.barClass}" style="width:${Math.max(0, Math.min(100, barPct))}%"></div>
          </div>
        </article>
      `;
    }).join('');
  }

  // ---------------------------
  // Radar: Catamarca vs País
  // ---------------------------
  function renderRadar() {
    const labels = DATA.comparacion.map(d => {
      // acortar etiquetas largas
      return d.indicador
        .replace(' en la vivienda', '')
        .replace(' para cocinar', ' (cocina)')
        .replace('(% de personas)', '(personas)')
        .replace(' o tablet', '/tablet');
    });
    const arg = DATA.comparacion.map(d => Number(d.argentina));
    const cat = DATA.comparacion.map(d => Number(d.catamarca));

    destroyChart('chartRadar');
    const ctx = document.getElementById('chartRadar');
    charts.chartRadar = new Chart(ctx, {
      type: 'radar',
      data: {
        labels,
        datasets: [
          {
            label: 'Argentina',
            data: arg,
            borderColor: COLORS.slate,
            backgroundColor: 'rgba(122, 139, 163, 0.12)',
            pointBackgroundColor: COLORS.slate,
            pointBorderColor: '#fff',
            pointRadius: 3,
            borderWidth: 2,
            fill: true
          },
          {
            label: 'Catamarca',
            data: cat,
            borderColor: COLORS.primary,
            backgroundColor: 'rgba(111, 61, 99, 0.16)',
            pointBackgroundColor: COLORS.primary,
            pointBorderColor: '#fff',
            pointRadius: 3.5,
            borderWidth: 2.2,
            fill: true
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          r: {
            beginAtZero: true,
            suggestedMax: 100,
            ticks: {
              stepSize: 20,
              backdropColor: 'transparent',
              font: { size: 10 },
              color: '#8a96a8'
            },
            grid: { color: '#e6eaf2' },
            angleLines: { color: '#e6eaf2' },
            pointLabels: {
              font: { size: 11, weight: '500' },
              color: '#3f526b',
              padding: 8
            }
          }
        },
        plugins: {
          legend: { position: 'bottom', labels: { padding: 18 } },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${fmtPct(ctx.parsed.r, 1)}`
            }
          }
        }
      }
    });
  }  // ---------------------------
  // Dona / torta: Salud y Sexo
  // ---------------------------
  function renderSalud(scope) {
    const map = {
      'Cobertura de salud: obra social o prepaga (incluye PAMI)': 'Obra social / prepaga (incluye PAMI)',
      'Cobertura de salud: programas o planes estatales': 'Programas o planes estatales',
      'Cobertura de salud: no tiene': 'Sin cobertura'
    };
    const rows = DATA.salud_sexo.filter(d => d.categoria.startsWith('Cobertura de salud'));
    const labels = rows.map(r => map[r.categoria] || r.categoria);
    const values = rows.map(r => Number(scope === 'catamarca' ? r.catamarca : r.argentina));
    const total = values.reduce((a,b) => a + b, 0);

    destroyChart('chartSalud');
    charts.chartSalud = new Chart(document.getElementById('chartSalud'), {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: [COLORS.primary, COLORS.warm, '#cbd5e1'],
          borderColor: '#ffffff',
          borderWidth: 3,
          hoverOffset: 6,
          spacing: 2,
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: { position: 'bottom', labels: { padding: 14, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const v = ctx.parsed;
                const pct = total ? (v / total * 100) : 0;
                return ` ${ctx.label}: ${fmtInt(v)} (${fmtPct(pct, 1)})`;
              }
            }
          }
        }
      }
    });
  }

  function renderSexo(scope) {
    const rows = DATA.salud_sexo.filter(d => d.categoria.startsWith('Sexo registrado'));
    const labels = rows.map(r => r.categoria.includes('mujeres') ? 'Mujeres' : 'Varones');
    const values = rows.map(r => Number(scope === 'catamarca' ? r.catamarca : r.argentina));
    const total = values.reduce((a,b) => a + b, 0);

    destroyChart('chartSexo');
    charts.chartSexo = new Chart(document.getElementById('chartSexo'), {
      type: 'pie',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: [COLORS.primary2, COLORS.teal],
          borderColor: '#ffffff',
          borderWidth: 3,
          hoverOffset: 6,
          spacing: 2,
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { padding: 14, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const v = ctx.parsed;
                const pct = total ? (v / total * 100) : 0;
                return ` ${ctx.label}: ${fmtInt(v)} (${fmtPct(pct, 1)})`;
              }
            }
          }
        }
      }
    });
  }

  // ---------------------------
  // Provincias: barras
  // ---------------------------
  function renderProvincias(sortDir) {
    const rows = [...DATA.provincias].sort((a, b) => {
      return sortDir === 'asc' ? a.poblacion_2022 - b.poblacion_2022 : b.poblacion_2022 - a.poblacion_2022;
    });
    const labels = rows.map(r => shortProv(r.provincia));
    const values = rows.map(r => r.poblacion_2022);
    const colors = rows.map(r => r.provincia === 'Catamarca' ? COLORS.primary : 'rgba(99, 102, 241, 0.28)');
    const hoverColors = rows.map(r => r.provincia === 'Catamarca' ? '#6366f1' : 'rgba(79, 70, 229, 0.55)');

    destroyChart('chartProvincias');
    charts.chartProvincias = new Chart(document.getElementById('chartProvincias'), {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Población 2022',
          data: values,
          backgroundColor: colors,
          hoverBackgroundColor: hoverColors,
          borderRadius: 5,
          borderSkipped: false,
          maxBarThickness: 34
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y',
        scales: {
          x: {
            grid: { color: COLORS.gridSoft },
            ticks: {
              callback: (v) => fmtCompact(v)
            },
            border: { display: false }
          },
          y: {
            grid: { display: false },
            ticks: { font: { size: 11 }, color: '#4f5f74' },
            border: { display: false }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` Población 2022: ${fmtInt(ctx.parsed.x)}`}
          }
        }
      }
    });
  }

  // ---------------------------
  // Heatmap servicios
  // ---------------------------
  function lerp(a, b, t) { return a + (b - a) * t; }
  function hexToRgb(hex) {
    const h = hex.replace('#','');
    const full = h.length === 3 ? h.split('').map(c=>c+c).join('') : h;
    const n = parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  function mix(hex1, hex2, t) {
    const a = hexToRgb(hex1), b = hexToRgb(hex2);
    const r = Math.round(lerp(a.r, b.r, t));
    const g = Math.round(lerp(a.g, b.g, t));
    const bl = Math.round(lerp(a.b, b.b, t));
    return `rgb(${r}, ${g}, ${bl})`;
  }
  function heatColor(value, min, max) {
    if (!isFinite(value)) return '#f7f8fb';
    const t = max === min ? 0.5 : (value - min) / (max - min);
    // escala suave: lavanda claro -> indigo intenso
    if (t < 0.5) return mix('#eef2ff', '#a5b4fc', t / 0.5);
    return mix('#a5b4fc', '#4338ca', (t - 0.5) / 0.5);
  }
  function textColorForBg(value, min, max) {
    const t = max === min ? 0.5 : (value - min) / (max - min);
    return t > 0.58 ? '#ffffff' : '#1f2a44';
  }

  function renderHeatmap() {
    const cols = [
      { key: 'agua_red', label: 'Agua de red' },
      { key: 'cloaca', label: 'Cloaca' },
      { key: 'gas_red_cocinar', label: 'Gas de red (cocina)' },
      { key: 'internet', label: 'Internet' },
      { key: 'computadora_tablet', label: 'Computadora / tablet' }
    ];
    const rows = [...DATA.servicios].sort((a,b) => a.provincia.localeCompare(b.provincia, 'es'));

    // compute min/max per column for better contrast
    const ranges = {};
    cols.forEach(c => {
      const vals = rows.map(r => Number(r[c.key]));
      ranges[c.key] = { min: Math.min(...vals), max: Math.max(...vals) };
    });

    let html = '<table class="data-table heatmap-table"><thead><tr>';
    html += '<th>Provincia</th>';
    cols.forEach(c => { html += `<th>${escapeHtml(c.label)}</th>`; });
    html += '</tr></thead><tbody>';

    rows.forEach(r => {
      const isCat = r.provincia === 'Catamarca';
      html += `<tr${isCat ? ' class="row-highlight"' : ''}>`;
      html += `<td>${escapeHtml(shortProv(r.provincia))}${isCat ? ' <span style="color:#4f46e5;font-size:0.7em;">●</span>' : ''}</td>`;
      cols.forEach(c => {
        const v = Number(r[c.key]);
        const {min, max} = ranges[c.key];
        const bg = heatColor(v, min, max);
        const fg = textColorForBg(v, min, max);
        html += `<td class="num heat-cell" style="background:${bg};color:${fg}">${fmtPct(v, 1)}</td>`;
      });
      html += '</tr>';
    });

    html += '</tbody></table>';
    document.getElementById('heatmapWrap').innerHTML = html;
  }

  // ---------------------------
  // Scatter: densidad vs internet
  // ---------------------------
  function renderScatter(includeCaba) {
    const rows = DATA.densidad_internet.filter(r => includeCaba || r.provincia !== 'Ciudad Autónoma de Buenos Aires');
    const points = rows.map(r => ({
      x: Number(r.densidad),
      y: Number(r.internet),
      label: r.provincia,
      isCat: r.provincia === 'Catamarca'
    }));

    destroyChart('chartScatter');
    charts.chartScatter = new Chart(document.getElementById('chartScatter'), {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Provincias',
            data: points.filter(p => !p.isCat),
            backgroundColor: 'rgba(14, 165, 163, 0.60)',
            borderColor: 'rgba(14, 165, 163, 1)',
            borderWidth: 1,
            pointRadius: 5,
            pointHoverRadius: 7
          },
          {
            label: 'Catamarca',
            data: points.filter(p => p.isCat),
            backgroundColor: 'rgba(79, 70, 229, 0.88)',
            borderColor: '#4f46e5',
            borderWidth: 1,
            pointRadius: 7,
            pointHoverRadius: 9,
            pointStyle: 'rectRounded'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            type: 'logarithmic',
            title: { display: true, text: 'Densidad (hab/km², escala logarítmica)', font: { size: 11 } },
            ticks: {
              callback: (v) => {
                const allowed = [0.1,0.2,0.5,1,2,5,10,20,50,100,200,500,1000,2000,5000,10000,20000];
                if (allowed.includes(Number(v))) return fmtInt(v);
                return '';
              }
            },
            grid: { color: COLORS.gridSoft }
          },
          y: {
            min: 40,
            max: 95,
            title: { display: true, text: 'Hogares con internet (%)', font: { size: 11 } },
            ticks: { callback: (v) => v + '%' },
            grid: { color: COLORS.gridSoft }
          }
        },
        plugins: {
          legend: { position: 'bottom', labels: { padding: 14 } },
          tooltip: {
            callbacks: {
                            label: (ctx) => {
                const p = ctx.raw;
                return ` ${p.label}: ${fmtDec(p.x, 1)} hab/km² · ${fmtPct(p.y, 1)} internet`;
              }
            }
          }
        }
      }
    });
  }

  // ---------------------------
  // Cocina apilada 100%
  // ---------------------------
  function renderCocina() {
    const rows = [...DATA.cocina].sort((a,b) => a.provincia.localeCompare(b.provincia, 'es'));
    // show all provinces
    const labels = rows.map(r => shortProv(r.provincia));
    const keys = [
      { key: 'gas_red', label: 'Gas de red', color: '#4f46e5' },
      { key: 'gas_garrafa', label: 'Gas en garrafa', color: '#f59e6c' },
      { key: 'gas_tubo_granel', label: 'Gas en tubo/granel', color: '#a5b4fc' },
      { key: 'electricidad', label: 'Electricidad', color: '#0ea5a3' },
      { key: 'lena_carbon', label: 'Leña o carbón', color: '#8b7b6b' },
      { key: 'otro', label: 'Otro', color: '#cbd5e1' }
    ];

    const datasets = keys.map(k => ({
      label: k.label,
      data: rows.map(r => {
        const total = Number(r.total_hogares) || 1;
        return (Number(r[k.key]) / total) * 100;
      }),
      backgroundColor: k.color,
      borderWidth: 0,
      borderRadius: 2,
      barPercentage: 0.75,
      categoryPercentage: 0.8
    }));

    destroyChart('chartCocina');
    charts.chartCocina = new Chart(document.getElementById('chartCocina'), {
      type: 'bar',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y',
        scales: {
          x: {
            stacked: true,
            min: 0,
            max: 100,
            ticks: { callback: (v) => v + '%' },
            grid: { color: COLORS.gridSoft },
            border: { display: false }
          },
          y: {
            stacked: true,
            grid: { display: false },
            ticks: { font: { size: 10 }, color: '#3f526b', autoSkip: false },
            border: { display: false }
          }
        },
        plugins: {
          legend: { position: 'bottom', labels: { padding: 12, font: { size: 10 }, boxWidth: 8, boxHeight: 8 } },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.dataset.label}: ${fmtPct(ctx.parsed.y ?? ctx.parsed.x, 1)}`
            }
          }
        }
      }
    });
  }
  // ---------------------------
  // Histórico: línea/área
  // ---------------------------
  function renderHistorico() {
    const labels = DATA.censos_historicos.map(r => r.anio);
    const values = DATA.censos_historicos.map(r => r.poblacion);

    destroyChart('chartHistorico');
    const ctx = document.getElementById('chartHistorico').getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 320);
    grad.addColorStop(0, 'rgba(79, 70, 229, 0.30)');
    grad.addColorStop(1, 'rgba(79, 70, 229, 0.01)');

    charts.chartHistorico = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Población total',
          data: values,
          borderColor: COLORS.primary,
          backgroundColor: grad,
          fill: true,
          tension: 0.32,
          pointRadius: 3.5,
          pointHoverRadius: 5,
          pointBackgroundColor: '#fff',
          pointBorderColor: COLORS.primary,
          pointBorderWidth: 2,
          borderWidth: 2.5
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { size: 11 } },
            border: { display: false }
          },
          y: {
            grid: { color: COLORS.gridSoft },
            ticks: { callback: (v) => fmtCompact(v) },
            border: { display: false }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` Población: ${fmtInt(ctx.parsed.y)}`}
          }
        }
      }
    });
  }

  // ---------------------------
  // Mayores de 65
  // ---------------------------
  function renderMayores() {
    const labels = DATA.mayores_65.map(r => r.anio);
    destroyChart('chartMayores');
    charts.chartMayores = new Chart(document.getElementById('chartMayores'), {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Argentina',
            data: DATA.mayores_65.map(r => r.argentina),
            borderColor: COLORS.slate,
            backgroundColor: 'rgba(122,139,163,0.08)',
            tension: 0.3,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: '#fff',
            pointBorderColor: COLORS.slate,
            pointBorderWidth: 2,
            borderWidth: 2.2
          },
          {
            label: 'Catamarca',
            data: DATA.mayores_65.map(r => r.catamarca),
            borderColor: COLORS.primary,
            backgroundColor: 'rgba(111,61,99,0.08)',
            tension: 0.3,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: '#fff',
            pointBorderColor: COLORS.primary,
            pointBorderWidth: 2,
            borderWidth: 2.5
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { grid: { display: false }, border: { display: false } },
          y: {
            min: 5,
            max: 13,
            ticks: { callback: (v) => v + '%' },
            grid: { color: COLORS.gridSoft },
            border: { display: false },
            title: { display: true, text: '% de la población', font: { size: 11 } }
          }
        },
        plugins: {
          legend: { position: 'bottom', labels: { padding: 16 } },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.dataset.label}: ${fmtPct(ctx.parsed.y ?? ctx.parsed.x, 1)}`
            }
          }
        }
      }
    });
  }

  // ---------------------------
  // Pirámide poblacional
  // ---------------------------
  function renderPiramide() {
    const rows = [...DATA.edades];
    const labels = rows.map(r => r.edad);
    const mujeres = rows.map(r => -Math.abs(Number(r.mujeres)));
    const varones = rows.map(r => Number(r.varones));

    destroyChart('chartPiramide');
    charts.chartPiramide = new Chart(document.getElementById('chartPiramide'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Mujeres',
            data: mujeres,
            backgroundColor: 'rgba(236, 111, 142, 0.72)',
            hoverBackgroundColor: 'rgba(236, 111, 142, 0.95)',
            borderRadius: 4,
            borderSkipped: false,
            barPercentage: 0.75,
            categoryPercentage: 0.85
          },
          {
            label: 'Varones',
            data: varones,
            backgroundColor: 'rgba(79, 70, 229, 0.72)',
            hoverBackgroundColor: 'rgba(79, 70, 229, 0.95)',
            borderRadius: 4,
            borderSkipped: false,
            barPercentage: 0.75,
            categoryPercentage: 0.85
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y',
        scales: {
          x: {
            stacked: true,
            ticks: {
              callback: (v) => fmtCompact(Math.abs(v))
            },
            grid: { color: COLORS.gridSoft },
            border: { display: false }
          },
          y: {
            stacked: true,
            grid: { display: false },
            ticks: { font: { size: 10 }, color: '#4f5f74' },
            border: { display: false }
          }
        },
        plugins: {
          legend: { position: 'bottom', labels: { padding: 16 } },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.dataset.label}: ${fmtPct(ctx.parsed.y ?? ctx.parsed.x, 1)}`
            }
          }
        }
      }
    });
  }

  // ---------------------------
  // Educación: embudo y nivel
  // ---------------------------
  function renderEmbudo() {
    const rows = [...DATA.educacion_embudo];
    // Mostrar en orden del recorrido (ya viene así) como barras horizontales tipo embudo
    const labels = rows.map(r => r.etapa.replace('Asistió a la escuela (y ya no asiste)', 'Asistió a la escuela (ya no asiste)'));
    const values = rows.map(r => r.personas);
    const max = values[0] || 1;
    const colors = ['#4f46e5', '#6366f1', '#818cf8', '#38bdf8', '#99e6e5'];

    destroyChart('chartEmbudo');
    charts.chartEmbudo = new Chart(document.getElementById('chartEmbudo'), {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Personas',
          data: values,
          backgroundColor: labels.map((_, i) => colors[i] || colors[colors.length - 1]),
          borderRadius: 8,
          borderSkipped: false,
          barPercentage: 0.58
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y',
        scales: {
          x: {
            grid: { color: COLORS.gridSoft },
            ticks: { callback: (v) => fmtCompact(v) },
            border: { display: false },
            suggestedMax: max * 1.05
          },
          y: {
            grid: { display: false },
            ticks: { font: { size: 11 }, color: '#3f4f64' },
            border: { display: false }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
                            label: (ctx) => {
                const pct = (ctx.parsed.x / max) * 100;
                return ` ${fmtInt(ctx.parsed.x)} personas (${fmtPct(pct, 1)} del total que asistió)`;
              }
            }
          }
        }
      }
    });
  }

  function renderNivelEducativo() {
    // filtrar filas con desglose (excluir sin instrucción e ignorado para el apilado principal, mostrarlos aparte)
    const rows = DATA.nivel_educativo.filter(r => r.nivel !== 'Sin instrucción' && r.nivel !== 'Ignorado');
    const labels = rows.map(r => r.nivel);
    const incompleto = rows.map(r => Number(r.incompleto) || 0);
    const completo = rows.map(r => Number(r.completo) || 0);

    destroyChart('chartNivel');
    charts.chartNivel = new Chart(document.getElementById('chartNivel'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Incompleto',
            data: incompleto,
            backgroundColor: 'rgba(245, 158, 108, 0.78)',
            hoverBackgroundColor: 'rgba(245, 158, 108, 0.98)',
            borderRadius: 5,
            borderSkipped: false
          },
          {
            label: 'Completo',
            data: completo,
            backgroundColor: 'rgba(79, 70, 229, 0.78)',
            hoverBackgroundColor: 'rgba(79, 70, 229, 0.98)',
            borderRadius: 5,
            borderSkipped: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            stacked: true,
            grid: { display: false },
            ticks: { font: { size: 10 }, color: '#3f526b', maxRotation: 0, minRotation: 0, autoSkip: false,
              callback: function(value) {
                const label = this.getLabelForValue(value);
                // wrap long labels
                if (label === 'Terciario no universitario') return ['Terciario no', 'universitario'];
                if (label === 'Universitario de grado') return ['Universitario', 'de grado'];
                return label;
              }
            },
            border: { display: false }
          },
          y: {
            stacked: true,
            grid: { color: COLORS.gridSoft },
            ticks: { callback: (v) => fmtCompact(v) },
            border: { display: false }
          }
        },
        plugins: {
          legend: { position: 'bottom', labels: { padding: 16 } },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.dataset.label}: ${fmtPct(ctx.parsed.y ?? ctx.parsed.x, 1)}`
            },
            footer: (items) => {
              const total = items.reduce((s, it) => s + (it.parsed.y || 0), 0);
              return 'Total: ' + fmtInt(total);
            }
          }
        }
      }
    });
  }

  function renderTablaNivel() {
    const rows = DATA.nivel_educativo;
    let html = '<table class="data-table plain"><thead><tr>';
    html += '<th>Nivel</th><th>Total</th><th>Incompleto</th><th>Completo</th><th>% completo</th>';
    html += '</tr></thead><tbody>';
    rows.forEach(r => {
      const total = Number(r.total) || 0;
      const inc = Number(r.incompleto) || 0;
      const comp = Number(r.completo) || 0;
      const denom = (inc + comp) || total;
      const pct = denom > 0 ? (comp / denom) * 100 : null;
      html += '<tr>';
      html += `<td>${escapeHtml(r.nivel)}</td>`;
      html += `<td class="num">${total ? fmtInt(total) : '-'}</td>`;
      html += `<td class="num">${inc ? fmtInt(inc) : '-'}</td>`;
      html += `<td class="num">${comp ? fmtInt(comp) : '-'}</td>`;
      html += `<td class="num">${pct === null ? '-' : fmtPct(pct, 1)}</td>`;
      html += '</tr>';
    });
    html += '</tbody></table>';
    document.getElementById('tablaNivelWrap').innerHTML = html;
  }
  // ---------------------------
  // Catamarca: departamentos
  // ---------------------------
  function renderDeptos(sortDir) {
    const rows = [...DATA.deptos_catamarca].sort((a,b) => {
      return sortDir === 'asc' ? a.poblacion_2022 - b.poblacion_2022 : b.poblacion_2022 - a.poblacion_2022;
    });
    const labels = rows.map(r => r.departamento);
    const values = rows.map(r => r.poblacion_2022);
    const colors = rows.map(r => r.departamento === 'Capital' ? COLORS.primary : 'rgba(14, 165, 163, 0.45)');
    const hover = rows.map(r => r.departamento === 'Capital' ? '#6366f1' : 'rgba(14, 165, 163, 0.75)');

    destroyChart('chartDeptos');
    charts.chartDeptos = new Chart(document.getElementById('chartDeptos'), {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Población 2022',
          data: values,
          backgroundColor: colors,
          hoverBackgroundColor: hover,
          borderRadius: 6,
          borderSkipped: false,
          maxBarThickness: 42
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { size: 10 }, color: '#3f526b', maxRotation: 45, minRotation: 0 },
            border: { display: false }
          },
          y: {
            grid: { color: COLORS.gridSoft },
            ticks: { callback: (v) => fmtCompact(v) },
            border: { display: false }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` Población 2022: ${fmtInt(ctx.parsed.y)} hab.`
            }
          }
        }
      }
    });
  }

  function renderDeptosVar() {
    const rows = [...DATA.deptos_catamarca].sort((a,b) => b.variacion_pct - a.variacion_pct);
    const labels = rows.map(r => r.departamento);
    const values = rows.map(r => r.variacion_pct);
    const colors = values.map(v => v >= 20 ? 'rgba(79, 70, 229, 0.82)' : v >= 15 ? 'rgba(14, 165, 163, 0.70)' : 'rgba(148, 163, 184, 0.75)');

    destroyChart('chartDeptosVar');
    charts.chartDeptosVar = new Chart(document.getElementById('chartDeptosVar'), {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Variación % (2010-2022)',
          data: values,
          backgroundColor: colors,
          hoverBackgroundColor: '#4f46e5',
          borderRadius: 5,
          borderSkipped: false
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y',
        scales: {
          x: {
            grid: { color: COLORS.gridSoft },
            ticks: { callback: (v) => v + '%' },
            border: { display: false }
          },
          y: {
            grid: { display: false },
            ticks: { font: { size: 11 }, color: '#4f5f74' },
            border: { display: false }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` Variación: ${fmtPct(ctx.parsed.x, 1)} (${fmtInt(rows[ctx.dataIndex].variacion_abs)} personas)`
            }
          }
        }
      }
    });
  }

  function renderTablaDeptos() {
    const rows = [...DATA.deptos_catamarca].sort((a,b) => b.poblacion_2022 - a.poblacion_2022);
    let html = '<table class="data-table plain"><thead><tr>';
    html += '<th>Departamento</th><th>Población 2010</th><th>Población 2022</th><th>Variación</th><th>%</th>';
    html += '</tr></thead><tbody>';
    rows.forEach(r => {
      const pct = Number(r.variacion_pct);
      const sign = pct > 0 ? '+' : '';
      html += '<tr>';
      html += `<td>${escapeHtml(r.departamento)}</td>`;
      html += `<td class="num">${fmtInt(r.poblacion_2010)}</td>`;
      html += `<td class="num">${fmtInt(r.poblacion_2022)}</td>`;
      html += `<td class="num">${sign}${fmtInt(r.variacion_abs)}</td>`;
      html += `<td class="num" style="color:${pct >= 20 ? '#4f46e5' : '#5f6f85'};font-weight:${pct>=20?'700':'500'}">${sign}${fmtPct(pct, 1)}</td>`;
      html += '</tr>';
    });
    html += '</tbody></table>';
    document.getElementById('tablaDeptosWrap').innerHTML = html;
  }

  // ---------------------------
  // Controles
  // ---------------------------
  function bindControls() {
    // KPI scope
    const kpiScope = document.getElementById('kpiScope');
    if (kpiScope) kpiScope.addEventListener('change', () => renderKPIs(kpiScope.value));

    // Salud scope
    document.querySelectorAll('#saludScope .seg').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#saludScope .seg').forEach(b => b.classList.toggle('active', b === btn));
        renderSalud(btn.dataset.scope);
      });
    });

    // Sexo scope
    document.querySelectorAll('#sexoScope .seg').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#sexoScope .seg').forEach(b => b.classList.toggle('active', b === btn));
        renderSexo(btn.dataset.scope);
      });
    });

    // Provincias sort
    document.querySelectorAll('#provSort .seg').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#provSort .seg').forEach(b => b.classList.toggle('active', b === btn));
        renderProvincias(btn.dataset.sort);
      });
    });

    // Scatter CABA toggle
    const toggleCaba = document.getElementById('toggleCaba');
    if (toggleCaba) toggleCaba.addEventListener('change', (e) => {
      renderScatter(e.target.checked);
    });

    // Deptos sort
    document.querySelectorAll('#deptoSort .seg').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#deptoSort .seg').forEach(b => b.classList.toggle('active', b === btn));
        renderDeptos(btn.dataset.sort);
      });
    });
  }

  function has(id) { return !!document.getElementById(id); }

  function showChartFallback() {
    if (window.Chart) return;
    document.querySelectorAll('canvas').forEach(c => {
      const wrap = c.parentElement;
      if (wrap) {
        wrap.innerHTML = '<div class="chart-fallback">No se pudo cargar la librería de gráficos (Chart.js).<br><small>Probá recargar la página. Si abrís el archivo localmente sin conexión, asegurate de que <code>chart.umd.min.js</code> esté en la misma carpeta.</small></div>';
      }
    });
  }

  // ---------------------------
  // Init
  // ---------------------------
  function showErrorBanner(msg) {
    let el = document.getElementById('chart-error-banner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'chart-error-banner';
      el.style.cssText = 'margin:0 0 16px 0;padding:14px 16px;border-radius:12px;background:#fff3f3;border:1px solid #f2caca;color:#8f2f3a;font-size:0.88rem;line-height:1.5;';
      const main = document.querySelector('.main');
      const toolbar = document.querySelector('.toolbar');
      if (main) main.insertBefore(el, toolbar ? toolbar.nextSibling : main.firstChild);
    }
    el.innerHTML = '<strong>No se pudieron mostrar algunos gráficos.</strong><br><span style="color:#6b4a4f">' + escapeHtml(msg) + '</span><br><small>Tip: presioná Ctrl+F5 para recargar. Si abriste el archivo local, confirmá que <code>chart.umd.min.js</code>, <code>data.js</code> y <code>app.js</code> estén en la misma carpeta que este HTML.</small>';
  }

  function safeRender(name, fn) {
    try {
      fn();
    } catch (err) {
      console.error('Error renderizando', name, err);
      showErrorBanner((name ? name + ': ' : '') + (err && err.message ? err.message : String(err)));
      // show fallback on the related canvas if possible
      const map = {
        'KPIs':'kpiGrid','Radar':'chartRadar','Salud':'chartSalud','Sexo':'chartSexo',
        'Provincias':'chartProvincias','Heatmap':'heatmapWrap','Scatter':'chartScatter','Cocina':'chartCocina',
        'Histórico':'chartHistorico','Mayores 65':'chartMayores','Pirámide':'chartPiramide',
        'Embudo':'chartEmbudo','Nivel educativo':'chartNivel','Tabla nivel':'tablaNivelWrap',
        'Deptos':'chartDeptos','Deptos var':'chartDeptosVar','Tabla deptos':'tablaDeptosWrap'
      };
      const id = map[name];
      if (id) {
        const el = document.getElementById(id);
        if (el && el.tagName === 'CANVAS') {
          const wrap = el.parentElement;
          if (wrap) wrap.innerHTML = '<div class="chart-fallback">No se pudo renderizar este gráfico.<br><small>' + escapeHtml(err && err.message ? err.message : String(err)) + '</small></div>';
        }
      }
    }
  }

  function init() {
    try {
      initNav();
      bindControls();

      // Hero meta (asegurar formato)
      const pob = DATA.totales.find(t => t.indicador === 'Población total');
      const hog = DATA.totales.find(t => t.indicador === 'Hogares');
      const heroP = document.getElementById('heroPoblacion');
      const heroH = document.getElementById('heroHogares');
      if (pob && heroP) heroP.textContent = fmtInt(pob.argentina);
      if (hog && heroH) heroH.textContent = fmtInt(hog.argentina);

      if (!window.Chart) {
        showChartFallback();
        showErrorBanner('Chart.js no está disponible. Se cargó la página pero no la librería de gráficos.');
        // still render tables/kpis
      }

      // Render all (only when containers exist)
      if (has('kpiGrid')) safeRender('KPIs', () => renderKPIs('ambos'));
      if (window.Chart && has('chartRadar')) safeRender('Radar', () => renderRadar());
      if (window.Chart && has('chartSalud')) safeRender('Salud', () => renderSalud('argentina'));
      if (window.Chart && has('chartSexo')) safeRender('Sexo', () => renderSexo('argentina'));
      if (window.Chart && has('chartProvincias')) safeRender('Provincias', () => renderProvincias('desc'));
      if (has('heatmapWrap')) safeRender('Heatmap', () => renderHeatmap());
      if (window.Chart && has('chartScatter')) safeRender('Scatter', () => renderScatter(true));
      if (window.Chart && has('chartCocina')) safeRender('Cocina', () => renderCocina());
      if (window.Chart && has('chartHistorico')) safeRender('Histórico', () => renderHistorico());
      if (window.Chart && has('chartMayores')) safeRender('Mayores 65', () => renderMayores());
      if (window.Chart && has('chartPiramide')) safeRender('Pirámide', () => renderPiramide());
      if (window.Chart && has('chartEmbudo')) safeRender('Embudo', () => renderEmbudo());
      if (window.Chart && has('chartNivel')) safeRender('Nivel educativo', () => renderNivelEducativo());
      if (has('tablaNivelWrap')) safeRender('Tabla nivel', () => renderTablaNivel());
      if (window.Chart && has('chartDeptos')) safeRender('Deptos', () => renderDeptos('desc'));
      if (window.Chart && has('chartDeptosVar')) safeRender('Deptos var', () => renderDeptosVar());
      if (has('tablaDeptosWrap')) safeRender('Tabla deptos', () => renderTablaDeptos());
    } catch (err) {
      console.error('Error inicializando dashboard', err);
      showErrorBanner(err && err.message ? err.message : String(err));
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
