import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { reportesAPI } from '../services/api';
import ThemeSwitch from '../components/ThemeSwitch';

const fmtPeso = (n) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 2 }).format(n || 0);

const fmtNum = (n) => new Intl.NumberFormat('es-AR').format(n || 0);

const hoy = () => new Date();

const fechaLocal = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
};

const TIPOS = [
  {
    key: 'ventas-por-vendedor',
    label: 'Ventas por Vendedor',
    icon: 'support_agent',
    tone: 'blue',
    desc: 'Facturación agregada por operador de caja en el período seleccionado.',
    importe: (r) => Number(r.totalVentas) || 0,
    unidades: (r) => Number(r.cantidadVentas) || 0,
    nombre: (r) => r.vendedor,
    cols: [
      { h: 'Vendedor', left: true, f: (r) => r.vendedor || 'Sistema' },
      { h: 'Cant. Ventas', f: (r) => fmtNum(r.cantidadVentas) },
      { h: 'Total Facturado', strong: true, f: (r) => fmtPeso(r.totalVentas) },
      { h: 'Promedio / Venta', f: (r) => fmtPeso(r.promedioVenta) },
    ],
  },
  {
    key: 'ventas-por-usuario',
    label: 'Ventas por Comprador',
    icon: 'shopping_cart',
    tone: 'green',
    desc: 'Resumen de compras realizadas en el punto de venta durante el período.',
    importe: (r) => Number(r.totalVentas) || 0,
    unidades: (r) => Number(r.cantidadCompras) || 0,
    nombre: (r) => r.usuario,
    cols: [
      { h: 'Usuario', left: true, f: (r) => r.usuario || 'Cliente Genérico' },
      { h: 'Cant. Compras', f: (r) => fmtNum(r.cantidadCompras) },
      { h: 'Total Comprado', strong: true, f: (r) => fmtPeso(r.totalVentas) },
      { h: 'Promedio / Compra', f: (r) => fmtPeso(r.promedioCompra) },
    ],
  },
  {
    key: 'productos-mas-vendidos',
    label: 'Productos Más Vendidos',
    icon: 'local_fire_department',
    tone: 'amber',
    desc: 'Top 20 de artículos por unidades vendidas en el período seleccionado.',
    importe: (r) => Number(r.totalVendido) || 0,
    unidades: (r) => Number(r.cantidadVendida) || 0,
    nombre: (r) => r.producto,
    cols: [
      { h: 'Producto', left: true, f: (r) => r.producto },
      { h: 'Código', mono: true, f: (r) => r.codigo_barras },
      { h: 'Unidades', f: (r) => fmtNum(r.cantidadVendida) },
      { h: 'Total Vendido', strong: true, f: (r) => fmtPeso(r.totalVendido) },
      { h: 'P. Promedio', f: (r) => fmtPeso(r.precioPromedio) },
    ],
  },
  {
    key: 'ventas-por-rubro',
    label: 'Ventas por Rubro',
    icon: 'category',
    tone: 'red',
    desc: 'Distribución de facturación y unidades agrupadas por categoría comercial.',
    importe: (r) => Number(r.totalVendido) || 0,
    unidades: (r) => Number(r.unidadesVendidas) || 0,
    nombre: (r) => r.rubro,
    cols: [
      { h: 'Rubro', left: true, f: (r) => r.rubro || 'Sin rubro' },
      { h: 'Líneas Vendidas', f: (r) => fmtNum(r.cantidadProductos) },
      { h: 'Unidades', f: (r) => fmtNum(r.unidadesVendidas) },
      { h: 'Total Vendido', strong: true, f: (r) => fmtPeso(r.totalVendido) },
    ],
  },
];

const Reportes = () => {
  const navigate = useNavigate();
  const [reporteSeleccionado, setReporteSeleccionado] = useState(null);
  const [datosReporte, setDatosReporte] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [rango, setRango] = useState('30');
  const [customDesde, setCustomDesde] = useState('');
  const [customHasta, setCustomHasta] = useState('');

  const token = localStorage.getItem('authToken');
  let user = null;
  try { if (token) user = jwtDecode(token); } catch {}

  const fechas = useMemo(() => {
    const d = hoy();
    if (rango === 'hoy') return { fechaInicio: fechaLocal(d), fechaFin: fechaLocal(d) };
    if (rango === '7') return { fechaInicio: fechaLocal(new Date(d.getTime() - 6 * 86400000)), fechaFin: fechaLocal(d) };
    if (rango === '30') return { fechaInicio: fechaLocal(new Date(d.getTime() - 29 * 86400000)), fechaFin: fechaLocal(d) };
    if (customDesde && customHasta) return { fechaInicio: customDesde, fechaFin: customHasta };
    return {};
  }, [rango, customDesde, customHasta]);

  const obtenerDatos = async (tipo, fechasAplicar) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await reportesAPI.get(tipo, fechasAplicar);
      setDatosReporte(Array.isArray(data) ? data : data?.reporte || []);
      setReporteSeleccionado(tipo);
    } catch (err) {
      setError(err?.response?.data?.error || 'Error al obtener el reporte');
    } finally {
      setLoading(false);
    }
  };

  const aplicar = () => {
    if (reporteSeleccionado) obtenerDatos(reporteSeleccionado, fechas);
  };

  const config = reporteSeleccionado ? TIPOS.find((t) => t.key === reporteSeleccionado) : null;

  const resumen = useMemo(() => {
    if (!config || datosReporte.length === 0) return null;
    const totalIngresos = datosReporte.reduce((acc, r) => acc + config.importe(r), 0);
    const totalUnidades = datosReporte.reduce((acc, r) => acc + config.unidades(r), 0);
    const top = datosReporte.reduce((a, b) => (config.importe(b) > config.importe(a) ? b : a), datosReporte[0]);
    return { totalIngresos, totalUnidades, lineas: datosReporte.length, topNombre: config.nombre(top), topImporte: config.importe(top) };
  }, [config, datosReporte]);

  const exportarCSV = () => {
    if (!config || datosReporte.length === 0) return;
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = config.cols.map((c) => esc(c.h)).join(';');
    const rows = datosReporte.map((r) => config.cols.map((c) => esc(c.f(r))).join(';'));
    const csv = '\uFEFF' + [header, ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-${reporteSeleccionado}-${fechaLocal(hoy())}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'F1') { e.preventDefault(); if (config) aplicar(); }
      if (e.key === 'F5') { e.preventDefault(); exportarCSV(); }
      if (e.key === 'F9') { e.preventDefault(); obtenerDatos('ventas-por-vendedor', fechas); }
      if (e.key === 'Escape') navigate('/registrar-ventas');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reporteSeleccionado, rango, customDesde, customHasta]);

  const iniciales = (user?.nombre || 'MM').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const irCaja = () => navigate('/registrar-ventas');
  const toneColor = (tone) =>
    tone === 'blue' ? 'var(--primary)' : tone === 'green' ? 'var(--success)' : tone === 'amber' ? 'var(--warning)' : 'var(--error)';
  const toneBg = (tone) =>
    tone === 'blue' ? 'var(--primary-tint-08)' : tone === 'green' ? 'var(--success-bg)' : tone === 'amber' ? 'var(--warning-bg)' : 'var(--error-bg)';

  return (
    <div style={styles.root} className="gestion-root">
      {/* ===== TOP BAR ===== */}
      <header style={styles.topbar} className="gp-topBar">
        <div style={styles.topLeft}>
          <button style={styles.brand} onClick={() => navigate('/panel')}>
            <span style={styles.brandIcon}>S</span>
            <span style={styles.brandTexts}>
              <span style={styles.brandTitle}>Super Mitre POS</span>
              <span style={styles.brandSub}>Caja #04 • Central</span>
            </span>
          </button>
          <nav style={styles.nav} className="gp-nav">
            <button style={styles.navItem} onClick={() => navigate('/panel')}>Panel</button>
            <button style={styles.navItem} onClick={irCaja}>Caja (F1)</button>
            <button style={styles.navItem} onClick={() => navigate('/cuentas-corrientes')}>Movimientos</button>
            <button style={styles.navItem} onClick={() => navigate('/reportes')}>Cierre Turno</button>
            <span style={styles.navItemActive}>Historial</span>
          </nav>
        </div>
        <div style={styles.topRight} className="gp-topRight">
          <span style={styles.statusOnline}><span style={styles.statusDot} /> Online • Sincronizado</span>
          <div style={styles.icons}>
            <span className="material-symbols-outlined" style={styles.icon}>sync</span>
            <span className="material-symbols-outlined" style={styles.icon}>notifications</span>
          </div>
          <ThemeSwitch />
          <div style={styles.user}>
            <span style={styles.userAvatar}>{iniciales}</span>
            <div style={styles.userTexts} className="gp-userTexts">
              <span style={styles.userName}>{user?.nombre || 'Martín Marcos'}</span>
              <span style={styles.userRole}>Turno Activo</span>
            </div>
          </div>
        </div>
      </header>

      {/* ===== SECONDARY BAR ===== */}
      <div style={styles.secondBar} className="gp-secondBar">
        <div style={styles.secondLeft}>
          <span className="material-symbols-outlined" style={styles.secondBrandIcon}>storefront</span>
          <span style={styles.secondBrand}>Super Mitre</span>
          <span style={styles.secondDivider}>|</span>
          <span style={styles.secondBranch}>Caja #04 • Central</span>
          <nav style={styles.secondNav} className="gp-secondNav">
            <button style={styles.secondNavItem} onClick={irCaja}><span className="material-symbols-outlined" style={styles.secondNavIcon}>point_of_sale</span>Terminal</button>
            <button style={styles.secondNavItem} onClick={irCaja}><span className="material-symbols-outlined" style={styles.secondNavIcon}>receipt</span>Ventas</button>
            <button style={styles.secondNavItem} onClick={() => navigate('/cuentas-corrientes')}><span className="material-symbols-outlined" style={styles.secondNavIcon}>group</span>Clientes CC</button>
            <button style={styles.secondNavItem} onClick={() => navigate('/gestion-productos')}><span className="material-symbols-outlined" style={styles.secondNavIcon}>inventory_2</span>Stock & Precios</button>
            <button style={styles.secondNavItemActive} onClick={() => navigate('/panel')}><span className="material-symbols-outlined" style={styles.secondNavIcon}>settings</span>Ajustes</button>
          </nav>
        </div>
        <div style={styles.secondRight}>
          <button style={styles.secondAction} onClick={() => navigate('/ventas')}><span className="material-symbols-outlined" style={styles.secondActionIcon}>print</span>Reimprimir (F5)</button>
          <button style={styles.secondAction} onClick={() => alert('Cierre de caja: se confecciona el arqueo y totalización del puesto.')}><span className="material-symbols-outlined" style={styles.secondActionIcon}>lock</span>Cerrar Caja</button>
          <button style={styles.secondAction} onClick={() => alert('Ayuda: F1 Refrescar · F5 Exportar CSV · F9 Ventas por Vendedor · ESC Volver')}><span className="material-symbols-outlined" style={styles.secondActionIcon}>help_outline</span>Ayuda F12</button>
        </div>
      </div>

      {/* ===== CONTENT ===== */}
      <main style={styles.main} className="gp-main">
        <div style={styles.head} className="gp-head">
          <div>
            <div style={styles.titleRow}>
              <h1 style={styles.title}>Reportes & Analítica</h1>
              <span style={styles.countBadge}>4 módulos</span>
            </div>
            <p style={styles.subtitle}>
              Consultá la facturación del negocio por operador, comprador, categoría o catálogo. Indicadores calculados sobre ventas del período.
            </p>
          </div>
          <div style={styles.headActions}>
            <button style={styles.headBtn} onClick={() => exportarCSV()}><span className="material-symbols-outlined" style={styles.headBtnIcon}>file_download</span>Exportar CSV</button>
            <button style={styles.primaryBtn} onClick={() => obtenerDatos('ventas-por-vendedor', fechas)}><span className="material-symbols-outlined" style={styles.headBtnIcon}>summarize</span>Generar Reporte</button>
          </div>
        </div>

        {/* Filtro de fechas */}
        <div style={styles.filterRow} className="rep-filterRow">
          <div style={styles.filterGroup}>
            <span className="material-symbols-outlined" style={styles.filterIcon}>date_range</span>
            <span style={styles.filterLabel}>Período</span>
            {[
              { k: 'hoy', l: 'Hoy' },
              { k: '7', l: '7 días' },
              { k: '30', l: '30 días' },
            ].map((r) => (
              <button
                key={r.k}
                onClick={() => setRango(r.k)}
                style={rango === r.k ? styles.filterPillActive : styles.filterPill}
              >
                {r.l}
              </button>
            ))}
            {rango === 'custom' && (
              <div style={styles.customRange}>
                <input type="date" value={customDesde} onChange={(e) => setCustomDesde(e.target.value)} style={styles.dateInput} />
                <span style={styles.dateSep}>→</span>
                <input type="date" value={customHasta} onChange={(e) => setCustomHasta(e.target.value)} style={styles.dateInput} />
              </div>
            )}
            <button onClick={() => setRango('custom')} style={rango === 'custom' ? styles.filterPillActive : styles.filterPill}>Personalizado</button>
          </div>
          <button style={styles.applyBtn} onClick={aplicar}><span className="material-symbols-outlined" style={styles.applyIcon}>refresh</span>Actualizar</button>
        </div>

        {/* Tarjetas de reportes */}
        <div style={styles.grid} className="rep-grid">
          {TIPOS.map((t) => (
            <button
              key={t.key}
              onClick={() => obtenerDatos(t.key, fechas)}
              style={{
                ...styles.reportCard,
                ...(reporteSeleccionado === t.key ? { ...styles.reportActive, borderColor: toneColor(t.tone) } : {}),
              }}
            >
              <div style={{ ...styles.reportIconWrap, background: toneBg(t.tone), color: toneColor(t.tone) }}>
                <span className="material-symbols-outlined" style={styles.reportIcon}>{t.icon}</span>
              </div>
              <div style={styles.reportTexts}>
                <span style={styles.reportLabel}>{t.label}</span>
                <span style={styles.reportDesc}>{t.desc}</span>
              </div>
              <span className="material-symbols-outlined" style={styles.reportArrow}>arrow_forward</span>
            </button>
          ))}
        </div>

        {/* Resultado */}
        {error && (
          <div style={styles.errorBanner}>
            <span className="material-symbols-outlined" style={styles.errorIcon}>error</span>
            <div>
              <div style={styles.errorTitle}>No se pudo generar el reporte</div>
              <div style={styles.errorBody}>{error}</div>
            </div>
            <button onClick={() => setError('')} style={styles.errorClose}>×</button>
          </div>
        )}

        {loading && (
          <div style={styles.loading}>
            <span className="material-symbols-outlined" style={styles.loadingIcon}>progress_activity</span>
            Consultando el servidor de ventas…
          </div>
        )}

        {reporteSeleccionado && !loading && !error && config && (
          <div style={styles.resultCard} className="rep-result">
            <div style={styles.resultHead}>
              <div>
                <div style={styles.resultTitleRow}>
                  <span className="material-symbols-outlined" style={{ ...styles.resultIcon, color: toneColor(config.tone) }}>{config.icon}</span>
                  <h3 style={styles.resultTitle}>{config.label}</h3>
                </div>
                <p style={styles.resultSub}>
                  {fechas.fechaInicio && fechas.fechaFin
                    ? `Período: ${fechas.fechaInicio} → ${fechas.fechaFin}`
                    : 'Sin filtro de fechas (últimos 30 días del servidor)'}
                </p>
              </div>
              <button style={styles.resultExport} onClick={exportarCSV}><span className="material-symbols-outlined" style={styles.resultExportIcon}>download</span>CSV</button>
            </div>

            {resumen && (
              <div style={styles.kpiGrid} className="gp-kpiGrid">
                <div style={styles.kpiCard}>
                  <div style={styles.kpiTop}><span style={styles.kpiIconGreen} className="material-symbols-outlined">payments</span></div>
                  <div style={styles.kpiValue}>{fmtPeso(resumen.totalIngresos)}</div>
                  <div style={styles.kpiLabel}>Total del Período</div>
                </div>
                <div style={styles.kpiCard}>
                  <div style={styles.kpiTop}><span style={styles.kpiIconBlue} className="material-symbols-outlined">deployed_code</span></div>
                  <div style={styles.kpiValue}>{fmtNum(resumen.totalUnidades)}</div>
                  <div style={styles.kpiLabel}>Unidades Vendidas</div>
                </div>
                <div style={styles.kpiCard}>
                  <div style={styles.kpiTop}><span style={styles.kpiIconAmber} className="material-symbols-outlined">leaderboard</span></div>
                  <div style={styles.kpiValue}>{fmtNum(resumen.lineas)}</div>
                  <div style={styles.kpiLabel}>Líneas del Reporte</div>
                </div>
                <div style={styles.kpiCard}>
                  <div style={styles.kpiTop}><span style={styles.kpiIconRed} className="material-symbols-outlined">trending_up</span></div>
                  <div style={styles.kpiValueTop}>{resumen.topNombre}</div>
                  <div style={styles.kpiLabel}>Líder · {fmtPeso(resumen.topImporte)}</div>
                </div>
              </div>
            )}

            {datosReporte.length === 0 ? (
              <div style={styles.empty}>
                <span className="material-symbols-outlined" style={styles.emptyIcon}>inbox</span>
                No hay datos para este reporte en el período seleccionado.
              </div>
            ) : (
              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      {config.cols.map((c) => (
                        <th key={c.h} style={c.left ? styles.th : { ...styles.th, textAlign: 'right' }}>
                          {c.h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {datosReporte.map((r, i) => (
                      <tr key={i} style={styles.tr}>
                        {config.cols.map((c) => (
                          <td
                            key={c.h}
                            style={
                              c.left
                                ? { ...styles.tdName, padding: '0.625rem 0.875rem' }
                                : c.mono
                                  ? { ...styles.tdMono, textAlign: 'right' }
                                  : c.strong
                                    ? { ...styles.tdStrong, textAlign: 'right' }
                                    : { ...styles.td, textAlign: 'right' }
                            }
                          >
                            {c.f(r)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ===== FOOTER BAR ===== */}
      <footer style={styles.footbar}>
        <div style={styles.footKbdRow}>
          <span style={styles.footKbd}><b>F1</b> Refrescar Datos</span>
          <span style={styles.footKbd}><b>F5</b> Exportar CSV</span>
          <span style={styles.footKbd}><b>F9</b> Ventas por Vendedor</span>
          <span style={styles.footKbd}><b>ESC</b> Volver a Terminal</span>
        </div>
        <span style={styles.footStatus}>Terminal Conectada • Servidor Local OK</span>
      </footer>
    </div>
  );
};

const styles = {
  root: { display: 'flex', flexDirection: 'column', minHeight: '100vh', background: 'var(--bg)', fontFamily: 'var(--font-sans)', color: 'var(--text)' },
  /* TOP BAR */
  topbar: {
    position: 'sticky', top: 0, zIndex: 30, height: '56px',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '0 1rem', background: 'var(--nav-grad)', borderBottom: '1px solid var(--border)',
  },
  topLeft: { display: 'flex', alignItems: 'center', gap: '1.5rem', minWidth: 0 },
  brand: { display: 'flex', alignItems: 'center', gap: '0.625rem', background: 'transparent', border: 'none', cursor: 'pointer', padding: 0 },
  brandIcon: {
    width: '34px', height: '34px', fontSize: '1rem', fontWeight: 800,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'var(--primary-grad)', color: '#fff', borderRadius: '0.625rem',
  },
  brandTexts: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.1 },
  brandTitle: { fontWeight: 700, fontSize: '0.9375rem', color: '#fff' },
  brandSub: { fontSize: '0.6875rem', color: 'rgba(255,255,255,0.55)' },
  nav: { display: 'flex', alignItems: 'center', gap: '0.125rem' },
  navItem: {
    padding: '0.375rem 0.625rem', borderRadius: '0.375rem', fontSize: '0.8125rem',
    fontWeight: 500, color: 'rgba(255,255,255,0.65)', background: 'transparent',
    border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
  },
  navItemActive: {
    padding: '0.375rem 0.625rem', borderRadius: '0.375rem', fontSize: '0.8125rem',
    fontWeight: 600, color: 'var(--primary)', background: 'rgba(2, 132, 199, 0.14)', whiteSpace: 'nowrap',
  },
  topRight: { display: 'flex', alignItems: 'center', gap: '1rem' },
  statusOnline: { display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.75rem', color: 'rgba(255,255,255,0.6)', whiteSpace: 'nowrap' },
  statusDot: { width: '7px', height: '7px', borderRadius: '50%', background: 'var(--success)', boxShadow: '0 0 8px var(--success)' },
  icons: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  icon: { fontSize: '1.125rem', color: 'rgba(255,255,255,0.55)' },
  user: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  userAvatar: {
    width: '30px', height: '30px', borderRadius: '999px', background: 'var(--primary-grad)',
    color: '#fff', fontSize: '0.6875rem', fontWeight: 700,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  userTexts: { display: 'flex', flexDirection: 'column', lineHeight: 1.15 },
  userName: { fontSize: '0.75rem', fontWeight: 600, color: '#fff' },
  userRole: { fontSize: '0.625rem', color: 'rgba(255,255,255,0.5)' },

  /* SECOND BAR */
  secondBar: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '0 1rem', height: '46px', background: 'var(--card)',
    borderBottom: '1px solid var(--border)', flexWrap: 'wrap', gap: '0.5rem',
  },
  secondLeft: { display: 'flex', alignItems: 'center', gap: '0.625rem', minWidth: 0, flexWrap: 'wrap' },
  secondBrandIcon: { fontSize: '1.125rem', color: 'var(--primary)' },
  secondBrand: { fontWeight: 700, fontSize: '0.875rem', color: 'var(--text)' },
  secondDivider: { color: 'var(--border-strong)' },
  secondBranch: { fontSize: '0.75rem', color: 'var(--text-light)' },
  secondNav: { display: 'flex', alignItems: 'center', gap: '0.125rem', marginLeft: '0.75rem' },
  secondNavItem: {
    display: 'inline-flex', alignItems: 'center', gap: '0.3125rem',
    padding: '0.3125rem 0.625rem', borderRadius: '0.375rem', fontSize: '0.75rem', fontWeight: 600,
    color: 'var(--text-light)', background: 'transparent', border: 'none', cursor: 'pointer',
  },
  secondNavItemActive: {
    display: 'inline-flex', alignItems: 'center', gap: '0.3125rem',
    padding: '0.3125rem 0.625rem', borderRadius: '0.375rem', fontSize: '0.75rem', fontWeight: 700,
    color: 'var(--primary)', background: 'rgba(2,132,199,0.1)', border: 'none', cursor: 'pointer',
  },
  secondNavIcon: { fontSize: '0.9375rem' },
  secondRight: { display: 'flex', alignItems: 'center', gap: '0.375rem' },
  secondAction: {
    display: 'inline-flex', alignItems: 'center', gap: '0.3125rem',
    padding: '0.3125rem 0.625rem', borderRadius: '0.375rem', fontSize: '0.6875rem', fontWeight: 600,
    color: 'var(--text-light)', background: 'transparent', border: '1px solid var(--border)', cursor: 'pointer',
  },
  secondActionIcon: { fontSize: '0.9375rem' },

  /* CONTENT */
  main: { flex: 1, padding: '1.5rem', maxWidth: '1280px', width: '100%', margin: '0 auto' },
  head: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', marginBottom: '1.25rem', flexWrap: 'wrap' },
  titleRow: { display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' },
  title: { fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.02em', margin: 0, color: 'var(--text)' },
  countBadge: {
    fontSize: '0.6875rem', fontWeight: 600, color: 'var(--primary)',
    background: 'var(--info-bg)', border: '1px solid var(--info-border)', padding: '0.25rem 0.625rem', borderRadius: '999px',
  },
  subtitle: { fontSize: '0.8125rem', color: 'var(--text-light)', marginTop: '0.375rem', marginBottom: 0, maxWidth: '720px', lineHeight: 1.5 },
  headActions: { display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' },
  headBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    padding: '0.5rem 0.875rem', background: 'var(--card)', color: 'var(--text)',
    border: '1px solid var(--border)', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
  },
  headBtnIcon: { fontSize: '1rem' },
  primaryBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    padding: '0.5rem 0.875rem', background: 'var(--primary-grad)', color: '#fff',
    border: 'none', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
    boxShadow: '0 2px 8px var(--shadow-input)',
  },

  /* FILTER */
  filterRow: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem',
    flexWrap: 'wrap', background: 'var(--card)', border: '1px solid var(--border)',
    borderRadius: '0.875rem', padding: '0.625rem 0.875rem', marginBottom: '1rem',
  },
  filterGroup: { display: 'flex', alignItems: 'center', gap: '0.375rem', flexWrap: 'wrap' },
  filterIcon: { fontSize: '1rem', color: 'var(--primary)' },
  filterLabel: { fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-light)', marginRight: '0.25rem' },
  filterPill: {
    padding: '0.3125rem 0.625rem', borderRadius: '0.375rem', border: '1px solid var(--border)',
    background: 'var(--bg-soft)', color: 'var(--text-light)', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
  },
  filterPillActive: {
    padding: '0.3125rem 0.625rem', borderRadius: '0.375rem', border: '1px solid var(--primary)',
    background: 'var(--primary-tint-08)', color: 'var(--primary)', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer',
  },
  customRange: { display: 'inline-flex', alignItems: 'center', gap: '0.375rem', marginLeft: '0.25rem' },
  dateInput: {
    padding: '0.3125rem 0.5rem', border: '1px solid var(--border)', borderRadius: '0.375rem',
    background: 'var(--bg-input)', color: 'var(--text)', fontSize: '0.75rem', fontFamily: 'var(--font-mono)', outline: 'none',
  },
  dateSep: { fontSize: '0.75rem', color: 'var(--text-muted)' },
  applyBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '0.3125rem',
    padding: '0.375rem 0.75rem', background: 'var(--card)', color: 'var(--primary)',
    border: '1px solid var(--primary)', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer',
  },
  applyIcon: { fontSize: '0.9375rem' },

  /* CARDS */
  grid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.875rem', marginBottom: '1.25rem' },
  reportCard: {
    display: 'flex', alignItems: 'flex-start', gap: '0.75rem', textAlign: 'left',
    padding: '1rem', background: 'var(--card)', border: '1px solid var(--border)',
    borderRadius: '0.875rem', cursor: 'pointer', transition: 'border-color .15s ease, box-shadow .15s ease',
    position: 'relative',
  },
  reportActive: {
    boxShadow: '0 0 0 1px var(--primary-tint-08), 0 4px 16px var(--shadow-soft)',
  },
  reportIconWrap: {
    width: '38px', height: '38px', borderRadius: '0.5rem', flexShrink: 0,
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  },
  reportIcon: { fontSize: '1.25rem' },
  reportTexts: { display: 'flex', flexDirection: 'column', gap: '0.1875rem', minWidth: 0 },
  reportLabel: { fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text)', lineHeight: 1.2 },
  reportDesc: { fontSize: '0.6875rem', color: 'var(--text-light)', lineHeight: 1.35 },
  reportArrow: { position: 'absolute', top: '0.625rem', right: '0.625rem', fontSize: '0.9375rem', color: 'var(--text-muted)' },

  /* ERROR / LOADING / EMPTY */
  errorBanner: {
    display: 'flex', alignItems: 'center', gap: '0.625rem', marginBottom: '1rem',
    background: 'var(--error-bg)', border: '1px solid var(--error-border)', borderRadius: '0.75rem',
    padding: '0.75rem 1rem',
  },
  errorIcon: { fontSize: '1.375rem', color: 'var(--error)', flexShrink: 0 },
  errorTitle: { fontSize: '0.8125rem', fontWeight: 700, color: 'var(--error)' },
  errorBody: { fontSize: '0.75rem', color: 'var(--text-light)' },
  errorClose: { marginLeft: 'auto', background: 'transparent', border: 'none', color: 'var(--text-muted)', fontSize: '1.25rem', cursor: 'pointer' },
  loading: {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
    padding: '2.5rem 1rem', fontSize: '0.8125rem', color: 'var(--text-light)',
  },
  loadingIcon: { fontSize: '1.25rem', color: 'var(--primary)', animation: 'spin 1s linear infinite' },
  empty: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem',
    padding: '2.5rem 1rem', fontSize: '0.8125rem', color: 'var(--text-muted)', textAlign: 'center',
  },
  emptyIcon: { fontSize: '2rem', color: 'var(--text-muted)', opacity: 0.5 },

  /* RESULT */
  resultCard: { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.875rem', padding: '1.125rem' },
  resultHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' },
  resultTitleRow: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  resultIcon: { fontSize: '1.375rem' },
  resultTitle: { fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: 0 },
  resultSub: { fontSize: '0.75rem', color: 'var(--text-light)', marginTop: '0.25rem', marginBottom: 0, fontFamily: 'var(--font-mono)' },
  resultExport: {
    display: 'inline-flex', alignItems: 'center', gap: '0.3125rem',
    padding: '0.375rem 0.75rem', background: 'var(--success-bg)', color: 'var(--success)',
    border: '1px solid var(--border)', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer',
  },
  resultExportIcon: { fontSize: '0.9375rem' },

  /* KPI */
  kpiGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.875rem', marginBottom: '1.25rem' },
  kpiCard: { background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '0.75rem', padding: '0.875rem 1rem' },
  kpiTop: { display: 'flex', alignItems: 'center', justifyContent: 'flex-start', marginBottom: '0.4rem' },
  kpiIconBlue: { fontSize: '1.25rem', color: 'var(--primary)' },
  kpiIconAmber: { fontSize: '1.25rem', color: 'var(--warning)' },
  kpiIconRed: { fontSize: '1.25rem', color: 'var(--error)' },
  kpiIconGreen: { fontSize: '1.25rem', color: 'var(--success)' },
  kpiValue: { fontSize: '1.1875rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' },
  kpiValueTop: { fontSize: '1rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden', maxWidth: '100%' },
  kpiLabel: { fontSize: '0.6875rem', fontWeight: 600, color: 'var(--text-light)', marginTop: '0.1875rem', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' },

  /* TABLE */
  tableWrap: { overflowX: 'auto', border: '1px solid var(--border)', borderRadius: '0.625rem' },
  table: { width: '100%', borderCollapse: 'collapse', minWidth: '640px' },
  th: {
    textAlign: 'left', fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em',
    color: 'var(--text-muted)', background: 'var(--bg-soft)', padding: '0.625rem 0.875rem',
    borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap',
  },
  tr: { borderBottom: '1px solid var(--border)' },
  td: { fontSize: '0.8125rem', color: 'var(--text)', padding: '0.625rem 0.875rem', whiteSpace: 'nowrap' },
  tdName: { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text)' },
  tdMono: { fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: 'var(--text-light)', padding: '0.625rem 0.875rem', whiteSpace: 'nowrap' },
  tdStrong: { fontSize: '0.8125rem', fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text)', padding: '0.625rem 0.875rem', whiteSpace: 'nowrap' },

  /* FOOTER */
  footbar: {
    minHeight: '40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '0.375rem 1rem', background: 'var(--nav-grad)', borderTop: '1px solid var(--border)',
    gap: '0.5rem', flexWrap: 'wrap',
  },
  footKbdRow: { display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' },
  footKbd: { display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.6875rem', color: 'rgba(255,255,255,0.5)' },
  footStatus: { fontSize: '0.6875rem', color: 'rgba(255,255,255,0.4)' },
};

export default Reportes;