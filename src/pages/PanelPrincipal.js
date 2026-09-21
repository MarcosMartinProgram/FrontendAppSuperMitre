import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { ticketsAPI, pedidosOnlineAPI, clientesAPI, productosAPI, rubrosAPI } from '../services/api';
import ThemeSwitch from '../components/ThemeSwitch';
import './PanelPrincipal.css';

const fmtPeso = (n) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 2 }).format(n || 0);

const pagoLabel = (tipo) => {
  const map = {
    contado: { label: 'Contado Efectivo', icon: 'payments', tone: 'green' },
    mercadopago_qr: { label: 'Mercado Pago QR', icon: 'qr_code_2', tone: 'blue' },
    cuenta_corriente: { label: 'Cuenta Corriente', icon: 'assignment_ind', tone: 'amber' },
    cuenta_corriente_parcial: { label: 'CC Parcial', icon: 'assignment_ind', tone: 'amber' },
    contado_parcial: { label: 'Contado Parcial', icon: 'payments', tone: 'amber' },
    tarjeta: { label: 'Tarjeta Débito', icon: 'credit_card', tone: 'blue' },
  };
  return map[tipo] || { label: 'Contado', icon: 'payments', tone: 'green' };
};

const hoyLocal = (fechaIso) => {
  const d = new Date(fechaIso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

const PanelPrincipal = () => {
  const navigate = useNavigate();
  const token = localStorage.getItem('authToken');
  let user = null;
  try {
    user = jwtDecode(token);
  } catch {}

  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [productosN, setProductosN] = useState(0);
  const [rubrosN, setRubrosN] = useState(0);

  useEffect(() => {
    let mounted = true;
    Promise.allSettled([
      ticketsAPI.getAll(),
      pedidosOnlineAPI.getAll(),
      clientesAPI.getAll(),
      productosAPI.getAll(),
      rubrosAPI.getAll(),
    ]).then(([rT, rP, rC, rPr, rR]) => {
      if (!mounted) return;
      const toArr = (r) => (r.status === 'fulfilled' ? (Array.isArray(r.value?.data) ? r.value.data : []) : []);
      setTickets(toArr(rT));
      setPedidos(toArr(rP));
      setClientes(toArr(rC));
      setProductosN(Array.isArray(rPr.value?.data) ? rPr.value.data.length : rPr.value?.data?.length || 0);
      setRubrosN(Array.isArray(rR.value?.data) ? rR.value.data.length : rR.value?.data?.length || 0);
      setLoading(false);
    });
    return () => { mounted = false; };
  }, []);

  const stats = useMemo(() => {
    const hoyKey = hoyLocal(new Date());
    const ayer = new Date(); ayer.setDate(ayer.getDate() - 1);
    const ayerKey = hoyLocal(ayer);

    let hoyTotal = 0, ayerTotal = 0, hoyCount = 0;
    tickets.forEach((t) => {
      const total = parseFloat(t.total) || 0;
      const k = hoyLocal(t.fecha);
      if (k === hoyKey) { hoyTotal += total; hoyCount += 1; }
      else if (k === ayerKey) { ayerTotal += total; }
    });
    const delta = ayerTotal > 0 ? ((hoyTotal - ayerTotal) / ayerTotal) * 100 : null;
    const promedio = hoyCount > 0 ? hoyTotal / hoyCount : 0;

    const pendientes = pedidos.filter((p) => ['pendiente', 'en_preparacion'].includes(p.estado));
    const listos = pedidos.filter((p) => p.estado === 'pendiente').length;
    const prep = pedidos.filter((p) => p.estado === 'en_preparacion').length;

    const ctaCli = clientes.filter((c) => (parseFloat(c.saldo_cuenta_corriente) || 0) > 0);
    const saldoCC = ctaCli.reduce((s, c) => s + (parseFloat(c.saldo_cuenta_corriente) || 0), 0);

    const recientes = [...tickets].slice(0, 5);

    return {
      hoyTotal, delta, hoyCount, promedio,
      pendientesN: pendientes.length, listos, prep,
      saldoCC, ctaCliN: ctaCli.length,
      recientes,
    };
  }, [tickets, pedidos, clientes]);

  const modules = [
    {
      icon: 'point_of_sale', path: '/registrar-ventas', kbd: 'F1', tone: 'blue',
      title: 'Registrar Ventas', desc: 'Punto de venta directo, lector de código de barras, cobro rápido y emisión de ticket fiscal.',
      meta: ['Terminal Lista', 'Comprobante F4'],
    },
    {
      icon: 'inventory_2', path: '/gestion-productos', kbd: 'F2', tone: 'violet',
      title: 'Gestión de Productos', desc: 'Catálogo de artículos, actualización masiva de precios, stock mínimo y códigos de barra.',
      meta: [`${productosN} productos`, 'Precios Lista 1 y 2'],
    },
    {
      icon: 'local_mall', path: '/pedidos-online', kbd: '', tone: 'green',
      title: 'Pedidos Online', desc: 'Recepción de comandas por WhatsApp y tienda web. Armado de pedidos y gestión de envíos.',
      meta: [`${stats.pendientesN} pendientes`, `${stats.listos} listos`, `${stats.prep} en preparación`],
      badge: stats.pendientesN,
    },
    {
      icon: 'group', path: '/cuentas-corrientes', kbd: 'F6', tone: 'amber',
      title: 'Cuentas Corrientes', desc: 'Saldos deudores, registro de cobranzas en efectivo/transferencia y límites de crédito por cliente.',
      meta: [`${stats.ctaCliN} clientes activos`, 'Recibos & Pagos'],
    },
    {
      icon: 'sell', path: '/rubros', kbd: '', tone: 'pink',
      title: 'Gestión de Rubros', desc: 'Organización de categorías, subrubros de almacén, fiambrería, bebidas y asignación de IVA.',
      meta: [`${rubrosN} categorías`, 'Jerarquía comercial'],
    },
    {
      icon: 'bar_chart', path: '/reportes', kbd: 'F9', tone: 'cyan',
      title: 'Ver Reportes', desc: 'Estadísticas de facturación, ranking de productos más vendidos, márgenes brutos y cierres Z.',
      meta: ['Márgenes & Auditoría', 'Exportar Excel/PDF'],
    },
  ];

  const irCaja = () => navigate('/registrar-ventas');
  const handleLogout = () => {
    localStorage.removeItem('authToken');
    navigate('/');
  };

  const iniciales = (user?.nombre || 'MM')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const horaDe = (f) => {
    try { return new Date(f).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); }
    catch { return '--:--:--'; }
  };

  const itemsCount = (t) => {
    try { return JSON.parse(t.productos || '[]').length; }
    catch { return 0; }
  };

  return (
    <div className="panel-root" style={styles.root}>
      {/* ===== TOP BAR ===== */}
      <header style={styles.topbar}>
        <div style={styles.topLeft}>
          <button style={styles.brand} onClick={irCaja}>
            <span style={styles.brandIcon} className="material-symbols-outlined">point_of_sale</span>
            <span style={styles.brandTexts}>
              <span style={styles.brandTitle}>Super Mitre POS</span>
              <span style={styles.brandSub}>Caja #01 • Turno Mañana</span>
            </span>
          </button>
          <nav style={styles.nav} className="pp-nav">
            <span style={styles.navItemActive}>Panel</span>
            <button style={styles.navItem} onClick={() => navigate('/registrar-ventas')}>Caja (F1)</button>
            <button style={styles.navItem} onClick={() => navigate('/gestion-productos')}>Artículos</button>
            <button style={styles.navItem} onClick={() => navigate('/cuentas-corrientes')}>Movimientos</button>
            <button style={styles.navItem} onClick={() => navigate('/reportes')}>Cierre Turno</button>
            <button style={styles.navItem} onClick={() => navigate('/reportes')}>Historial</button>
          </nav>
        </div>
        <div style={styles.topRight}>
          <span style={styles.statusOnline}><span style={styles.statusDot} /> Online • Sincronizado</span>
          <div style={styles.icons}>
            <span className="material-symbols-outlined" style={styles.icon}>sync</span>
            <span className="material-symbols-outlined" style={styles.icon}>receipt_long</span>
            <span className="material-symbols-outlined" style={styles.icon}>point_of_sale</span>
            <span className="material-symbols-outlined" style={styles.icon}>notifications</span>
          </div>
          <ThemeSwitch />
          <div style={styles.user}>
            <span style={styles.userAvatar}>{iniciales}</span>
            <div style={styles.userTexts}>
              <span style={styles.userName}>{user?.nombre || 'Martín Marcos Pablo'}</span>
              <span style={styles.userRole}>Cajero Activo</span>
            </div>
          </div>
          <button style={styles.logout} onClick={handleLogout} title="Salir">
            <span className="material-symbols-outlined" style={styles.logoutIcon}>logout</span>
          </button>
        </div>
      </header>

      {/* ===== CONTENT ===== */}
      <main style={styles.main}>
        {/* Header */}
        <div style={styles.head}>
          <div>
            <div style={styles.titleRow}>
              <h1 style={styles.title}>Panel Principal</h1>
              <span style={styles.modoBadge}><span style={styles.modoDot} /> Modo Operativo</span>
            </div>
            <p style={styles.subtitle}>
              Bienvenido, {user?.nombre || 'Usuario'} • Último inicio de sesión: Hoy 07:45 hs • Caja Operativa #01
            </p>
          </div>
          <div style={styles.headActions}>
            <button style={styles.headBtn} onClick={() => navigate('/reportes')}>
              <span className="material-symbols-outlined" style={styles.headBtnIcon}>lock_clock</span>
              Cierre Turno
            </button>
            <button style={styles.primaryBtn} onClick={irCaja}>
              <span className="material-symbols-outlined" style={styles.headBtnIcon}>shopping_cart_checkout</span>
              Abrir Caja (F1)
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="pp-kpi-grid" style={styles.kpiGrid}>
          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiIconGreen} className="material-symbols-outlined">payments</span>
              <span style={styles.kpiTrend}><span className="material-symbols-outlined" style={styles.trendIcon}>trending_up</span>{stats.delta !== null ? `${stats.delta >= 0 ? '+' : ''}${stats.delta.toFixed(1)}%` : '—'} vs ayer</span>
            </div>
            <div style={styles.kpiValue}>{loading ? '—' : fmtPeso(stats.hoyTotal)}</div>
            <div style={styles.kpiLabel}>Ventas del Día</div>
            <div style={styles.kpiFoot}>En tiempo real</div>
          </div>

          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiIconBlue} className="material-symbols-outlined">receipt</span>
            </div>
            <div style={styles.kpiValue}>{loading ? '—' : `${stats.hoyCount} tickets`}</div>
            <div style={styles.kpiLabel}>Tickets Emitidos</div>
            <div style={styles.kpiFoot}>Ticket promedio: {loading ? '—' : fmtPeso(stats.promedio)}</div>
          </div>

          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiIconAmber} className="material-symbols-outlined">local_shipping</span>
              {stats.pendientesN > 0 && <span style={styles.pendBadge}>{stats.pendientesN}</span>}
            </div>
            <div style={styles.kpiValue}>{loading ? '—' : `${stats.pendientesN} pendientes`}</div>
            <div style={styles.kpiLabel}>Pedidos Online</div>
            <button style={styles.kpiLink} onClick={() => navigate('/pedidos-online')}>
              Vía WhatsApp / Web <span className="material-symbols-outlined" style={styles.kpiLinkIcon}>arrow_forward</span>
            </button>
          </div>

          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiIconViolet} className="material-symbols-outlined">account_balance_wallet</span>
            </div>
            <div style={styles.kpiValue}>{loading ? '—' : fmtPeso(stats.saldoCC)}</div>
            <div style={styles.kpiLabel}>Saldo en Cta. Cte.</div>
            <div style={styles.kpiFoot}>{stats.ctaCliN} clientes con saldo activo</div>
          </div>
        </div>

        {/* Módulos */}
        <section style={styles.moduleSection}>
          <div style={styles.sectionHead}>
            <div>
              <h2 style={styles.sectionTitle}>Módulos del Sistema</h2>
              <p style={styles.sectionSub}>Accesos rápidos con teclado</p>
            </div>
          </div>
          <div className="pp-module-grid" style={styles.moduleGrid}>
            {modules.map((m) => (
              <button
                key={m.title}
                className="pp-module"
                style={styles.moduleCard}
                onClick={() => navigate(m.path)}
              >
                <div style={styles.moduleCardTop}>
                  <span className="material-symbols-outlined" style={styles.moduleIcon[m.tone]}>{m.icon}</span>
                  {m.kbd && <span style={styles.kbd}>{m.kbd}</span>}
                  {m.badge > 0 && <span style={styles.badge}>{m.badge}</span>}
                </div>
                <h3 style={styles.moduleTitle}>{m.title}</h3>
                <p style={styles.moduleDesc}>{m.desc}</p>
                <div style={styles.moduleMeta}>
                  {m.meta.map((t) => (
                    <span key={t} style={styles.metaTag}>{t}</span>
                  ))}
                </div>
                <span className="material-symbols-outlined pp-module-arrow" style={styles.moduleArrow}>arrow_forward</span>
              </button>
            ))}
          </div>
        </section>

        {/* Transacciones */}
        <section style={styles.transSection}>
          <div style={styles.sectionHead}>
            <div>
              <h2 style={styles.sectionTitle}>Últimas Transacciones Registradas</h2>
              <p style={styles.sectionSub}>Actividad en vivo de Caja #01 en el turno en curso</p>
            </div>
            <div style={styles.transActions}>
              <button style={styles.filterBtn}>
                <span className="material-symbols-outlined" style={styles.filterIcon}>filter_list</span>
                Filtrar
              </button>
              <button style={styles.seeAllBtn} onClick={() => navigate('/reportes')}>
                Ver Todas <span className="material-symbols-outlined" style={styles.seeAllIcon}>open_in_new</span>
              </button>
            </div>
          </div>

          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>N° Ticket</th>
                  <th style={styles.th}>Hora</th>
                  <th style={styles.th}>Cajero</th>
                  <th style={styles.th}>Método de Pago</th>
                  <th style={styles.th}>Artículos</th>
                  <th style={styles.th} align="right">Total</th>
                  <th style={styles.th} align="right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="7" style={styles.tdEmpty}>Cargando transacciones…</td></tr>
                ) : stats.recientes.length === 0 ? (
                  <tr><td colSpan="7" style={styles.tdEmpty}>Sin transacciones registradas hoy.</td></tr>
                ) : (
                  stats.recientes.map((t) => {
                    const pago = pagoLabel(t.tipo_pago);
                    return (
                      <tr key={t.id_ticket} style={styles.tr}>
                        <td style={styles.tdCode}>#0001-{String(t.id_ticket).padStart(8, '0')}</td>
                        <td style={styles.td}>{horaDe(t.fecha)}</td>
                        <td style={styles.td}>{t.vendedor?.nombre || user?.nombre || 'Cajero'}</td>
                        <td style={styles.td}>
                          <span style={styles.pagoChip[pago.tone]}>
                            <span className="material-symbols-outlined" style={styles.pagoIcon}>{pago.icon}</span>
                            {pago.label}
                          </span>
                        </td>
                        <td style={styles.td}>{itemsCount(t)} {itemsCount(t) === 1 ? 'ítem' : 'ítems'}</td>
                        <td align="right" style={styles.tdTotal}>{fmtPeso(t.total)}</td>
                        <td align="right" style={styles.td}>
                          <button style={styles.printBtn} title="Reimprimir" onClick={irCaja}>
                            <span className="material-symbols-outlined" style={styles.printIcon}>print</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            <div style={styles.tableFoot}>
              {!loading && stats.recientes.length > 0 && (
                <span style={styles.tableFootText}>Mostrando {stats.recientes.length} de {tickets.length} tickets recientes</span>
              )}
              {!loading && <span style={styles.tableFootTotal}>Total arqueo parcial: {fmtPeso(stats.hoyTotal)}</span>}
            </div>
          </div>
        </section>
      </main>

      {/* ===== FOOTER BAR ===== */}
      <footer style={styles.footbar}>
        <div style={styles.footLeft}>
          <span style={styles.footBrand}>Super Mitre POS • Sistema Retail v4.2.0</span>
          <span style={styles.footDot}>|</span>
          <span style={styles.footSrv}>Servidor Local Conectado (192.168.1.104)</span>
        </div>
        <div style={styles.footHotkeys}>
          <span style={styles.footKbd}><b>F1</b> Caja</span>
          <span style={styles.footKbd}><b>F3</b> Cambio</span>
          <span style={styles.footKbd}><b>F4</b> Ticket</span>
          <span style={styles.footKbd}><b>F5</b> Reimprimir</span>
          <span style={styles.footKbd}><b>F12</b> Ayuda</span>
        </div>
      </footer>
    </div>
  );
};

const styles = {
  root: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100vh',
    background: 'var(--bg)',
    fontFamily: 'var(--font-sans)',
    color: 'var(--text)',
  },
  /* TOP BAR */
  topbar: {
    position: 'sticky',
    top: 0,
    zIndex: 30,
    height: '56px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 1rem',
    background: 'var(--nav-grad)',
    borderBottom: '1px solid var(--border)',
  },
  topLeft: { display: 'flex', alignItems: 'center', gap: '1.5rem', minWidth: 0 },
  brand: {
    display: 'flex', alignItems: 'center', gap: '0.625rem',
    background: 'transparent', border: 'none', cursor: 'pointer', padding: 0,
  },
  brandIcon: {
    width: '34px', height: '34px', fontSize: '1.05rem',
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
    fontWeight: 600, color: 'var(--primary)', background: 'rgba(2, 132, 199, 0.14)',
    whiteSpace: 'nowrap',
  },
  topRight: { display: 'flex', alignItems: 'center', gap: '1rem' },
  statusOnline: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    fontSize: '0.75rem', color: 'rgba(255,255,255,0.6)', whiteSpace: 'nowrap',
  },
  statusDot: {
    width: '7px', height: '7px', borderRadius: '50%',
    background: 'var(--success)', boxShadow: '0 0 8px var(--success)',
  },
  icons: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  icon: { fontSize: '1.125rem', color: 'rgba(255,255,255,0.55)' },
  user: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  userAvatar: {
    width: '30px', height: '30px', borderRadius: '999px',
    background: 'var(--primary-grad)', color: '#fff', fontSize: '0.6875rem', fontWeight: 700,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  userTexts: { display: 'flex', flexDirection: 'column', lineHeight: 1.15 },
  userName: { fontSize: '0.75rem', fontWeight: 600, color: '#fff' },
  userRole: { fontSize: '0.625rem', color: 'rgba(255,255,255,0.5)' },
  logout: {
    width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.6)',
    border: '1px solid rgba(255,255,255,0.12)', borderRadius: '0.5rem', cursor: 'pointer',
  },
  logoutIcon: { fontSize: '1rem' },

  /* CONTENT */
  main: { flex: 1, padding: '1.5rem', maxWidth: '1500px', width: '100%', margin: '0 auto' },
  head: {
    display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem',
    marginBottom: '1.5rem', flexWrap: 'wrap',
  },
  titleRow: { display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' },
  title: { fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.02em', margin: 0, color: 'var(--text)' },
  modoBadge: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    fontSize: '0.6875rem', fontWeight: 600, color: 'var(--success)',
    background: 'var(--success-bg)', border: '1px solid var(--border)',
    padding: '0.25rem 0.625rem', borderRadius: '999px',
  },
  modoDot: { width: '6px', height: '6px', borderRadius: '50%', background: 'var(--success)' },
  subtitle: { fontSize: '0.8125rem', color: 'var(--text-light)', marginTop: '0.375rem', marginBottom: 0 },
  headActions: { display: 'flex', gap: '0.625rem', alignItems: 'center' },
  headBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '0.4375rem',
    padding: '0.5rem 0.875rem', background: 'var(--card)', color: 'var(--text)',
    border: '1px solid var(--border)', borderRadius: '0.5rem', fontSize: '0.8125rem', fontWeight: 600,
    cursor: 'pointer',
  },
  headBtnIcon: { fontSize: '1.0625rem' },
  primaryBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '0.4375rem',
    padding: '0.5rem 0.875rem', background: 'var(--primary-grad)', color: '#fff',
    border: 'none', borderRadius: '0.5rem', fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer',
    boxShadow: '0 2px 8px var(--shadow-input)',
  },

  /* KPI */
  kpiGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.875rem', marginBottom: '1.75rem' },
  kpiCard: {
    background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.875rem',
    padding: '1rem 1.125rem', position: 'relative', overflow: 'hidden',
  },
  kpiTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.625rem' },
  kpiIconGreen: { fontSize: '1.375rem', color: 'var(--success)' },
  kpiIconBlue: { fontSize: '1.375rem', color: 'var(--primary)' },
  kpiIconAmber: { fontSize: '1.375rem', color: 'var(--warning)' },
  kpiIconViolet: { fontSize: '1.375rem', color: '#8B5CF6' },
  kpiTrend: {
    display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
    fontSize: '0.6875rem', fontWeight: 600, color: 'var(--success)',
    background: 'var(--success-bg)', padding: '0.1875rem 0.5rem', borderRadius: '999px',
  },
  trendIcon: { fontSize: '0.8125rem' },
  kpiValue: {
    fontSize: '1.5rem', fontWeight: 800, letterSpacing: '-0.025em', color: 'var(--text)',
    fontFamily: 'var(--font-mono)',
  },
  kpiLabel: { fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-light)', marginTop: '0.25rem' },
  kpiFoot: { fontSize: '0.6875rem', color: 'var(--text-muted)', marginTop: '0.375rem' },
  pendBadge: {
    background: 'var(--offer-grad)', color: '#fff', fontSize: '0.6875rem', fontWeight: 700,
    borderRadius: '999px', padding: '0.125rem 0.5rem',
  },
  kpiLink: {
    display: 'inline-flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.5rem',
    background: 'transparent', border: 'none', padding: 0, cursor: 'pointer',
    fontSize: '0.75rem', fontWeight: 600, color: 'var(--primary)',
  },
  kpiLinkIcon: { fontSize: '0.875rem' },

  /* MÓDULOS */
  moduleSection: { marginBottom: '1.75rem' },
  sectionHead: {
    display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
    marginBottom: '0.875rem', gap: '1rem', flexWrap: 'wrap',
  },
  sectionTitle: { fontSize: '1.125rem', fontWeight: 700, letterSpacing: '-0.01em', margin: 0, color: 'var(--text)' },
  sectionSub: { fontSize: '0.75rem', color: 'var(--text-light)', marginTop: '0.25rem', marginBottom: 0 },
  moduleGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.875rem' },
  moduleCard: {
    position: 'relative', textAlign: 'left', cursor: 'pointer',
    background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.875rem',
    padding: '1.125rem', transition: 'transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease',
  },
  moduleCardTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' },
  moduleIcon: {
    blue: { fontSize: '1.75rem', color: 'var(--primary)' },
    violet: { fontSize: '1.75rem', color: '#8B5CF6' },
    green: { fontSize: '1.75rem', color: 'var(--success)' },
    amber: { fontSize: '1.75rem', color: 'var(--warning)' },
    pink: { fontSize: '1.75rem', color: '#EC4899' },
    cyan: { fontSize: '1.75rem', color: '#06B6D4' },
  },
  kbd: {
    fontFamily: 'var(--font-mono)', fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-light)',
    background: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: '0.375rem',
    padding: '0.1875rem 0.4375rem',
  },
  badge: {
    fontFamily: 'var(--font-mono)', fontSize: '0.6875rem', fontWeight: 700, color: '#fff',
    background: 'var(--offer-grad)', borderRadius: '999px', padding: '0.125rem 0.5rem',
  },
  moduleTitle: { fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text)', margin: '0 0 0.3125rem' },
  moduleDesc: { fontSize: '0.75rem', color: 'var(--text-light)', lineHeight: 1.5, margin: '0 0 0.75rem' },
  moduleMeta: { display: 'flex', flexWrap: 'wrap', gap: '0.375rem' },
  metaTag: {
    fontSize: '0.6875rem', fontWeight: 500, color: 'var(--text-light)',
    background: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: '999px',
    padding: '0.1875rem 0.625rem',
  },
  moduleArrow: { position: 'absolute', top: '1.125rem', right: '1.125rem', fontSize: '1rem', color: 'var(--text-muted)' },

  /* TRANSACCIONES */
  transSection: { marginBottom: '2rem' },
  transActions: { display: 'flex', gap: '0.5rem' },
  filterBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    padding: '0.4375rem 0.75rem', background: 'var(--card)', color: 'var(--text)',
    border: '1px solid var(--border)', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
  },
  filterIcon: { fontSize: '1rem' },
  seeAllBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
    padding: '0.4375rem 0.75rem', background: 'transparent', color: 'var(--primary)',
    border: '1px solid var(--border)', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
  },
  seeAllIcon: { fontSize: '1rem' },
  tableWrap: { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.875rem', overflow: 'hidden' },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: {
    textAlign: 'left', fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em',
    color: 'var(--text-muted)', background: 'var(--bg-soft)', padding: '0.625rem 1rem',
    borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap',
  },
  tr: { borderBottom: '1px solid var(--border)' },
  td: { fontSize: '0.8125rem', color: 'var(--text)', padding: '0.6875rem 1rem', whiteSpace: 'nowrap' },
  tdCode: { fontSize: '0.8125rem', fontFamily: 'var(--font-mono)', color: 'var(--text)', padding: '0.6875rem 1rem', whiteSpace: 'nowrap' },
  tdTotal: { fontSize: '0.8125rem', fontWeight: 700, fontFamily: 'var(--font-mono)', padding: '0.6875rem 1rem', whiteSpace: 'nowrap' },
  tdEmpty: { textAlign: 'center', padding: '2rem 1rem', fontSize: '0.8125rem', color: 'var(--text-muted)' },
  pagoChip: {
    green: { display: 'inline-flex', alignItems: 'center', gap: '0.3125rem', fontSize: '0.75rem', fontWeight: 600, color: 'var(--success)', background: 'var(--success-bg)', borderRadius: '999px', padding: '0.25rem 0.625rem' },
    blue: { display: 'inline-flex', alignItems: 'center', gap: '0.3125rem', fontSize: '0.75rem', fontWeight: 600, color: 'var(--primary)', background: 'var(--info-bg)', borderRadius: '999px', padding: '0.25rem 0.625rem' },
    amber: { display: 'inline-flex', alignItems: 'center', gap: '0.3125rem', fontSize: '0.75rem', fontWeight: 600, color: 'var(--warning)', background: 'var(--warning-bg)', borderRadius: '999px', padding: '0.25rem 0.625rem' },
  },
  pagoIcon: { fontSize: '0.9375rem' },
  printBtn: {
    width: '28px', height: '28px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    background: 'var(--bg-soft)', color: 'var(--text-light)', border: '1px solid var(--border)',
    borderRadius: '0.375rem', cursor: 'pointer',
  },
  printIcon: { fontSize: '0.9375rem' },
  tableFoot: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem',
    padding: '0.625rem 1rem', background: 'var(--bg-soft)', borderTop: '1px solid var(--border)',
  },
  tableFootText: { fontSize: '0.6875rem', color: 'var(--text-muted)' },
  tableFootTotal: { fontSize: '0.75rem', fontWeight: 700, color: 'var(--text)', fontFamily: 'var(--font-mono)' },

  /* FOOTER BAR */
  footbar: {
    height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '0 1rem', background: 'var(--nav-grad)', borderTop: '1px solid var(--border)',
  },
  footLeft: { display: 'flex', alignItems: 'center', gap: '0.625rem' },
  footBrand: { fontSize: '0.6875rem', color: 'rgba(255,255,255,0.6)' },
  footDot: { fontSize: '0.6875rem', color: 'rgba(255,255,255,0.25)' },
  footSrv: { fontSize: '0.6875rem', color: 'rgba(255,255,255,0.4)' },
  footHotkeys: { display: 'flex', alignItems: 'center', gap: '1rem' },
  footKbd: { display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.6875rem', color: 'rgba(255,255,255,0.5)' },
};

export default PanelPrincipal;