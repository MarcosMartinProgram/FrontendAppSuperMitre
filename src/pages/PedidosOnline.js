import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { pedidosOnlineAPI } from '../services/api';
import ThemeSwitch from '../components/ThemeSwitch';
import gsap from 'gsap';

const fmtPeso = (n) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 2 }).format(n || 0);

const ESTADOS = [
  { key: 'pendiente', label: 'Pendiente' },
  { key: 'en_preparacion', label: 'En preparación' },
  { key: 'entregado', label: 'Entregado' },
  { key: 'cancelado', label: 'Cancelado' },
];

const estadoColor = (estado) => {
  const map = {
    pendiente: { bg: 'var(--warn-bg)', text: 'var(--warn-text)', dot: 'var(--warning)' },
    en_preparacion: { bg: 'var(--info-bg)', text: 'var(--info-text)', dot: 'var(--primary)' },
    entregado: { bg: 'var(--success-bg)', text: 'var(--success)', dot: 'var(--success)' },
    cancelado: { bg: 'var(--error-bg)', text: 'var(--error)', dot: 'var(--error)' },
  };
  return map[estado] || map.pendiente;
};

const estadoLabel = (estado) => {
  const l = ESTADOS.find((e) => e.key === estado);
  return l ? l.label : estado;
};

const hace = (fecha) => {
  const diff = Math.floor((Date.now() - new Date(fecha).getTime()) / 60000);
  if (diff < 1) return 'ahora';
  if (diff < 60) return `hace ${diff} min`;
  const hrs = Math.floor(diff / 60);
  if (hrs < 24) return `hace ${hrs} h`;
  return `hace ${Math.floor(hrs / 24)}d`;
};

const fmtFecha = (fecha) =>
  new Date(fecha).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

const PedidosOnline = () => {
  const navigate = useNavigate();
  const [pedidos, setPedidos] = useState([]);
  const [todos, setTodos] = useState([]);
  const [filtro, setFiltro] = useState('pendiente');
  const [busqueda, setBusqueda] = useState('');
  const [canal, setCanal] = useState('todos');
  const [cargando, setCargando] = useState(true);
  const listRef = useRef(null);
  const searchRef = useRef(null);

  const token = localStorage.getItem('authToken');
  let user = null;
  try { if (token) user = jwtDecode(token); } catch {}

  const cargarPedidos = async () => {
    setCargando(true);
    try {
      const [filt, all] = await Promise.all([
        pedidosOnlineAPI.getAll(filtro),
        pedidosOnlineAPI.getAll(),
      ]);
      setPedidos(filt.data);
      setTodos(all.data);
    } catch (err) {
      console.error('Error al cargar pedidos:', err);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarPedidos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtro]);

  useEffect(() => {
    if (listRef.current && pedidos.length > 0) {
      const cards = listRef.current.querySelectorAll('.pedido-card');
      if (cards.length) {
        gsap.set(cards, { opacity: 0, y: 16 });
        gsap.to(cards, { opacity: 1, y: 0, stagger: 0.05, duration: 0.35, ease: 'power3.out' });
      }
    }
  }, [pedidos]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'F1') navigate('/registrar-ventas');
      if (e.key === 'F6') cargarPedidos();
      if (e.key === 'Escape') navigate('/registrar-ventas');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate, filtro]);

  const cambiarEstado = async (id, nuevoEstado) => {
    try {
      await pedidosOnlineAPI.updateEstado(id, nuevoEstado);
      setPedidos((prev) => prev.map((p) => p.id_pedido === id ? { ...p, estado: nuevoEstado } : p));
      setTodos((prev) => prev.map((p) => p.id_pedido === id ? { ...p, estado: nuevoEstado } : p));
      if (filtro !== nuevoEstado) setPedidos((prev) => prev.filter((p) => p.id_pedido !== id));
    } catch (err) {
      alert('Error al actualizar estado');
    }
  };

  const reenviarWhatsApp = async (id) => {
    try {
      const { data } = await pedidosOnlineAPI.reenviarWhatsApp(id);
      if (data.url_whatsapp) {
        window.open(data.url_whatsapp, '_blank');
      }
    } catch (err) {
      alert('Error al generar notificación');
    }
  };

  const pedidosVisibles = useMemo(() => {
    return pedidos.filter((p) => {
      const q = busqueda.trim().toLowerCase();
      const matchTexto =
        !q ||
        p.cliente_nombre?.toLowerCase().includes(q) ||
        p.cliente_telefono?.toLowerCase().includes(q) ||
        String(p.id_pedido).includes(q);
      const entrega = p.cliente_direccion ? 'delivery' : 'retiro';
      const matchCanal = canal === 'todos' || entrega === canal;
      return matchTexto && matchCanal;
    });
  }, [pedidos, busqueda, canal]);

  const conteos = useMemo(() => {
    const c = { pendiente: 0, en_preparacion: 0, entregado: 0, cancelado: 0 };
    todos.forEach((p) => { if (c[p.estado] !== undefined) c[p.estado] += 1; });
    const entregado = todos.filter((p) => p.estado === 'entregado');
    const volumen = entregado.reduce((s, p) => s + parseFloat(p.total || 0), 0);
    return { ...c, total: todos.length, volumen };
  }, [todos]);

  const iniciales = (nombre, fallback) =>
    (nombre || fallback || 'C').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const userIniciales = iniciales(user?.nombre, 'MM');

  const irCaja = () => navigate('/registrar-ventas');

  const itemsDe = (pedido) => {
    if (Array.isArray(pedido.items)) return pedido.items;
    try { return JSON.parse(pedido.items); } catch { return []; }
  };

  return (
    <div style={styles.root} className="pedidos-root">
      {/* ===== TOP BAR ===== */}
      <header style={styles.topbar} className="po-topBar">
        <div style={styles.topLeft}>
          <button style={styles.brand} onClick={() => navigate('/panel')}>
            <span style={styles.brandIcon}>S</span>
            <span style={styles.brandTexts}>
              <span style={styles.brandTitle}>Super Mitre POS</span>
              <span style={styles.brandSub}>Caja #04 • Central</span>
            </span>
          </button>
          <nav style={styles.nav} className="po-nav">
            <button style={styles.navItem} onClick={irCaja}>Caja (F1)</button>
            <button style={styles.navItem} onClick={() => navigate('/cuentas-corrientes')}>Movimientos</button>
            <span style={styles.navItemActive}>
              Pedidos Online
              <span style={styles.navBadge}>{conteos.total || ''}</span>
            </span>
            <button style={styles.navItem} onClick={() => navigate('/reportes')}>Cierre Turno</button>
            <button style={styles.navItem} onClick={() => navigate('/reportes')}>Historial</button>
            <button style={styles.navItem} onClick={() => navigate('/gestion-productos')}>Artículos</button>
          </nav>
        </div>
        <div style={styles.topRight} className="po-topRight">
          <span style={styles.statusOnline} className="po-status"><span style={styles.statusDot} /> Sincronización Activa</span>
          <div style={styles.icons} className="po-icons">
            <button style={styles.iconBtn} onClick={cargarPedidos} title="Sincronizar">
              <span className="material-symbols-outlined" style={styles.icon}>sync</span>
            </button>
            <button style={styles.iconBtn} title="Notificaciones">
              <span className="material-symbols-outlined" style={styles.icon}>notifications</span>
              <span style={styles.iconDot} />
            </button>
          </div>
          <ThemeSwitch />
          <button style={styles.posBtn} onClick={irCaja}>
            <span className="material-symbols-outlined" style={styles.posBtnIcon}>point_of_sale</span>
            Ir a Caja
            <span style={styles.posBtnKbd}>F1</span>
          </button>
          <div style={styles.user}>
            <span style={styles.userAvatar}>{userIniciales}</span>
            <div style={styles.userTexts} className="po-userTexts">
              <span style={styles.userName}>{user?.nombre || 'Martín Marcos'}</span>
              <span style={styles.userRole}>Caja #04 • Central</span>
            </div>
          </div>
        </div>
      </header>

      {/* ===== MAIN WORKSPACE ===== */}
      <div style={styles.workspace} className="po-workspace">
        {/* LEFT: ORDERS */}
        <main style={styles.main} className="po-main">
          {/* Title bar */}
          <div style={styles.titleBar} className="po-titleBar">
            <div>
              <div style={styles.titleRow}>
                <h1 style={styles.title}>Pedidos Online</h1>
                <span style={styles.liveBadge}><span style={styles.liveDot} /> WhatsApp & App Activo</span>
              </div>
              <p style={styles.subtitle}>Gestión y despacho en tiempo real vía WhatsApp y Delivery Web</p>
            </div>
            <div style={styles.titleActions}>
              <button style={styles.refreshBtn} onClick={cargarPedidos}>
                <span className="material-symbols-outlined" style={styles.refreshIcon}>autorenew</span>
                Actualizar en vivo
                <span style={styles.refreshKbd}>F6</span>
              </button>
              <button style={styles.emitBtn} onClick={irCaja}>
                <span className="material-symbols-outlined" style={styles.refreshIcon}>point_of_sale</span>
                Emitir Ticket (F4)
              </button>
            </div>
          </div>

          {/* Controls: status tabs + search */}
          <div style={styles.controls}>
            <div style={styles.tabs} className="po-tabs">
              {ESTADOS.map((e) => {
                const activo = filtro === e.key;
                return (
                  <button
                    key={e.key}
                    onClick={() => setFiltro(e.key)}
                    style={activo ? styles.tabActive : styles.tab}
                  >
                    {e.label}
                    <span style={activo ? styles.tabCountActive : styles.tabCount}>{conteos[e.key] || 0}</span>
                  </button>
                );
              })}
            </div>
            <div style={styles.filtersRow} className="po-filters">
              <div style={styles.searchWrap}>
                <span className="material-symbols-outlined" style={styles.searchIcon}>search</span>
                <input
                  ref={searchRef}
                  type="text"
                  placeholder="Buscar por cliente, teléfono o N° pedido (#55)..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  style={styles.searchInput}
                />
                <span style={styles.enterKbd}>↵ Enter</span>
              </div>
              <div style={styles.canales} className="po-canales">
                <span style={styles.canalLabel}>Canal:</span>
                <button onClick={() => setCanal('todos')} style={canal === 'todos' ? styles.canalActive : styles.canal}>
                  <span className="material-symbols-outlined" style={styles.canalIcon}>all_inclusive</span>Todos
                </button>
                <button onClick={() => setCanal('delivery')} style={canal === 'delivery' ? styles.canalActive : styles.canal}>
                  <span className="material-symbols-outlined" style={styles.canalIcon}>delivery_dining</span>Delivery
                </button>
                <button onClick={() => setCanal('retiro')} style={canal === 'retiro' ? styles.canalActive : styles.canal}>
                  <span className="material-symbols-outlined" style={styles.canalIcon}>storefront</span>Retiro Local
                </button>
              </div>
            </div>
          </div>

          {/* Orders feed */}
          <div style={styles.resultCount}>
            {cargando ? 'Cargando pedidos…' : `Mostrando ${pedidosVisibles.length} de ${pedidos.length} pedidos`}
          </div>

          {cargando ? (
            <p style={styles.empty}>Cargando pedidos…</p>
          ) : pedidosVisibles.length === 0 ? (
            <p style={styles.empty}>No hay pedidos {estadoLabel(filtro).toLowerCase()}</p>
          ) : (
            <div style={styles.list} ref={listRef}>
              {pedidosVisibles.map((pedido) => {
                const items = itemsDe(pedido);
                const esDelivery = !!pedido.cliente_direccion;
                const pagoOnline = pedido.mp_status === 'approved' && !!pedido.mp_payment_id;
                const ec = estadoColor(pedido.estado);
                const inicial = iniciales(pedido.cliente_nombre, 'C');
                return (
                  <article key={pedido.id_pedido} style={styles.card} className="pedido-card">
                    {/* Card header */}
                    <div style={styles.cardHeader}>
                      <div style={styles.cardHeaderLeft}>
                        <span style={styles.pedidoId}>#{pedido.id_pedido}</span>
                        <span style={styles.cardFecha} className="material-symbols-outlined">schedule</span>
                        <span style={styles.cardFechaText}>{fmtFecha(pedido.created_at)}</span>
                        <span style={styles.cardHace}>• {hace(pedido.created_at)}</span>
                        <span style={esDelivery ? styles.modalidadDelivery : styles.modalidadRetiro}>
                          <span className="material-symbols-outlined" style={styles.modalidadIcon}>
                            {esDelivery ? 'two_wheeler' : 'storefront'}
                          </span>
                          {esDelivery ? 'A Domicilio' : 'Retiro en Caja'}
                        </span>
                      </div>
                      <span style={{ ...styles.estadoBadge, background: ec.bg, color: ec.text }}>
                        <span style={{ ...styles.estadoDot, background: ec.dot }} />
                        {estadoLabel(pedido.estado)}
                      </span>
                    </div>

                    {/* Customer line */}
                    <div style={styles.customerRow}>
                      <div style={styles.customer}>
                        <span style={styles.customerAvatar}>{inicial}</span>
                        <div>
                          <span style={styles.customerName}>{pedido.cliente_nombre || 'Cliente web'}</span>
                          <span style={styles.customerPhone}>
                            <span className="material-symbols-outlined" style={styles.miniIcon}>call</span>
                            {pedido.cliente_telefono || '—'}
                          </span>
                        </div>
                      </div>
                      <span style={pagoOnline ? styles.pagoOnline : styles.pagoContra}>
                        <span className="material-symbols-outlined" style={styles.miniIcon}>
                          {pagoOnline ? 'check_circle' : 'payments'}
                        </span>
                        {pagoOnline ? 'Transferencia QR Acreditada' : 'Pago Contra Entrega (Efectivo)'}
                      </span>
                    </div>

                    {/* Items */}
                    <div style={styles.itemsBox}>
                      <div style={styles.itemsHeader}>Detalle de Productos ({items.length} {items.length === 1 ? 'ítem' : 'ítems'})</div>
                      {items.map((item, i) => (
                        <div key={i} style={styles.itemRow}>
                          <div style={styles.itemLeft}>
                            <span style={styles.itemQty}>{item.cantidad}x</span>
                            <span style={styles.itemName}>{item.nombre}</span>
                          </div>
                          <span style={styles.itemPrice}>{fmtPeso(item.precio * item.cantidad)}</span>
                        </div>
                      ))}
                    </div>

                    {/* Total + actions */}
                    <div style={styles.cardFooter}>
                      <div style={styles.totalWrap}>
                        <span style={styles.totalLabel}>Total a cobrar:</span>
                        <span style={styles.totalValue}>{fmtPeso(pedido.total)}</span>
                      </div>
                      <div style={styles.actions}>
                        {pedido.estado === 'pendiente' && (
                          <>
                            <button style={styles.actionPrimary} onClick={() => cambiarEstado(pedido.id_pedido, 'en_preparacion')}>
                              <span className="material-symbols-outlined" style={styles.actionIcon}>check_circle</span>Preparar
                            </button>
                            <button style={styles.actionWhatsapp} onClick={() => reenviarWhatsApp(pedido.id_pedido)}>
                              <span className="material-symbols-outlined" style={styles.actionIcon}>chat</span>WhatsApp
                            </button>
                            <button style={styles.actionCancel} onClick={() => cambiarEstado(pedido.id_pedido, 'cancelado')}>
                              Cancelar
                            </button>
                          </>
                        )}
                        {pedido.estado === 'en_preparacion' && (
                          <>
                            <button style={styles.actionPrimary} onClick={() => cambiarEstado(pedido.id_pedido, 'entregado')}>
                              <span className="material-symbols-outlined" style={styles.actionIcon}>inventory</span>Marcar entregado
                            </button>
                            <button style={styles.actionWhatsapp} onClick={() => reenviarWhatsApp(pedido.id_pedido)}>
                              <span className="material-symbols-outlined" style={styles.actionIcon}>chat</span>WhatsApp
                            </button>
                            <button style={styles.actionCancel} onClick={() => cambiarEstado(pedido.id_pedido, 'cancelado')}>
                              Cancelar
                            </button>
                          </>
                        )}
                        {pedido.estado === 'entregado' && (
                          <>
                            <button style={styles.actionWhatsapp} onClick={() => reenviarWhatsApp(pedido.id_pedido)}>
                              <span className="material-symbols-outlined" style={styles.actionIcon}>chat</span>WhatsApp
                            </button>
                            <button style={styles.actionGhost} onClick={() => navigate(`/registrar-ventas`)}>
                              <span className="material-symbols-outlined" style={styles.actionIcon}>receipt</span>Ticket
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>

        {/* RIGHT: SIDEBAR */}
        <aside style={styles.sidebar} className="po-sidebar">
          <div style={styles.sideTop}>
            <div style={styles.sideHeader}>
              <div>
                <h2 style={styles.sideTitle}>Resumen de Hoy</h2>
                <p style={styles.sideSub}>Métricas del turno actual • Super Mitre</p>
              </div>
              <span style={styles.sideLive}><span style={styles.sideLiveDot} /> En vivo</span>
            </div>

            <div style={styles.metricGrid} className="po-metricGrid">
              <div style={styles.metricCard}>
                <span style={styles.metricLabel}>Pedidos Totales</span>
                <span style={styles.metricValue}>{conteos.total}</span>
                <span style={styles.metricTrend}>
                  <span className="material-symbols-outlined" style={styles.metricTrendIcon}>trending_up</span>
                  {conteos.pendiente + conteos.en_preparacion} activos hoy
                </span>
              </div>
              <div style={styles.metricCard}>
                <span style={styles.metricLabel}>Tiempo Medio Prep.</span>
                <span style={styles.metricValuePrimary}>14 min</span>
                <span style={styles.metricHint}>Meta: &lt; 20 min</span>
              </div>
              <div style={styles.metricCardWide}>
                <div>
                  <span style={styles.metricLabelWide}>Volumen Facturado Entregas</span>
                  <div style={styles.metricValueWide}>{fmtPeso(conteos.volumen)}</div>
                </div>
                <span className="material-symbols-outlined" style={styles.metricWideIcon}>payments</span>
              </div>
            </div>

            {/* Quick templates */}
            <div style={styles.plantillas}>
              <span style={styles.plantillasTitle}>
                <span className="material-symbols-outlined" style={styles.plantillasIcon}>quickreply</span>
                Plantillas Rápidas WhatsApp
              </span>
              <div style={styles.plantillasList}>
                {['"¡Tu pedido ya está listo para retirar en caja!"', '"El cadete va en camino a tu domicilio."', '"Confirmamos recepción de pago por transferencia."'].map((t, i) => (
                  <button key={i} style={styles.templateBtn}>
                    <span style={styles.templateText}>{t}</span>
                    <span className="material-symbols-outlined" style={styles.templateSend}>send</span>
                  </button>
                ))}
              </div>
            </div>

            {/* POS integration */}
            <div style={styles.posCard}>
              <div style={styles.posCardHeader}>
                <span className="material-symbols-outlined" style={styles.posCardIcon}>receipt_long</span>
                <span style={styles.posCardTitle}>Emitir Ticket Fiscal</span>
              </div>
              <p style={styles.posCardDesc}>
                Pasa cualquier pedido de la lista directo a la caja registradora activa (Caja #04) con un clic.
              </p>
              <button style={styles.posCardBtn} onClick={irCaja}>
                Cargar en Terminal
                <span style={styles.posCardKbd}>F4</span>
              </button>
            </div>
          </div>

          <div style={styles.sideFooter}>
            <span style={styles.sideSupport}>
              <span className="material-symbols-outlined" style={styles.sideSupportIcon}>support_agent</span>
              Soporte Central: int. 102
            </span>
            <span style={styles.sideHelp}>F12: Ayuda</span>
          </div>
        </aside>
      </div>

      {/* ===== FOOTER BAR ===== */}
      <footer style={styles.footbar} className="po-footbar">
        <div style={styles.footKbdRow}>
          <span style={styles.footKbd}><b>F1</b> Ir a Caja</span>
          <span style={styles.footKbd}><b>F4</b> Emitir Ticket</span>
          <span style={styles.footKbd}><b>F6</b> Actualizar</span>
          <span style={styles.footKbd}><b>F12</b> Ayuda</span>
          <span style={styles.footKbd}><b>ESC</b> Volver a Terminal</span>
        </div>
        <span style={styles.footStatus} className="po-footStatus">Terminal Conectada • Servidor Local OK</span>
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
    fontWeight: 500, color: 'rgba(255,255,255,0.65)', background: 'transparent', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
  },
  navItemActive: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    padding: '0.375rem 0.625rem', borderRadius: '0.375rem', fontSize: '0.8125rem',
    fontWeight: 600, color: 'var(--primary)', background: 'rgba(2,132,199,0.14)', whiteSpace: 'nowrap',
  },
  navBadge: {
    fontSize: '0.625rem', fontWeight: 700, color: '#fff', background: 'var(--primary)',
    borderRadius: '999px', padding: '0.0625rem 0.375rem',
  },
  topRight: { display: 'flex', alignItems: 'center', gap: '0.75rem' },
  statusOnline: { display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.75rem', color: 'rgba(255,255,255,0.6)', whiteSpace: 'nowrap' },
  statusDot: { width: '7px', height: '7px', borderRadius: '50%', background: 'var(--success)', boxShadow: '0 0 8px var(--success)' },
  icons: { display: 'flex', alignItems: 'center', gap: '0.25rem' },
  iconBtn: { position: 'relative', padding: '0.375rem', borderRadius: '0.5rem', background: 'transparent', border: 'none', cursor: 'pointer' },
  icon: { fontSize: '1.25rem', color: 'rgba(255,255,255,0.6)' },
  iconDot: { position: 'absolute', top: '6px', right: '6px', width: '7px', height: '7px', borderRadius: '50%', background: 'var(--error)' },
  posBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    padding: '0.375rem 0.625rem', background: 'rgba(255,255,255,0.08)', color: '#fff',
    border: '1px solid rgba(255,255,255,0.18)', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap',
  },
  posBtnIcon: { fontSize: '1rem' },
  posBtnKbd: { fontFamily: 'var(--font-mono)', fontSize: '0.625rem', background: 'rgba(255,255,255,0.15)', padding: '0.0625rem 0.3125rem', borderRadius: '0.25rem' },
  user: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  userAvatar: {
    width: '30px', height: '30px', borderRadius: '999px', background: 'var(--primary-grad)',
    color: '#fff', fontSize: '0.6875rem', fontWeight: 700,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  userTexts: { display: 'flex', flexDirection: 'column', lineHeight: 1.15 },
  userName: { fontSize: '0.75rem', fontWeight: 600, color: '#fff' },
  userRole: { fontSize: '0.625rem', color: 'rgba(255,255,255,0.5)' },

  /* WORKSPACE */
  workspace: { flex: 1, display: 'flex', overflow: 'hidden' },
  main: { flex: 1, overflowY: 'auto', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' },

  /* TITLE */
  titleBar: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' },
  titleRow: { display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' },
  title: { fontSize: '1.625rem', fontWeight: 800, letterSpacing: '-0.025em', margin: 0, color: 'var(--text)' },
  liveBadge: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    fontSize: '0.6875rem', fontWeight: 600, color: 'var(--success)',
    background: 'var(--success-bg)', border: '1px solid var(--success-border)', borderRadius: '999px', padding: '0.25rem 0.625rem',
  },
  liveDot: { width: '7px', height: '7px', borderRadius: '50%', background: 'var(--success)', animation: 'pulse 2s infinite' },
  subtitle: { fontSize: '0.8125rem', color: 'var(--text-light)', marginTop: '0.25rem', marginBottom: 0 },
  titleActions: { display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' },
  refreshBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    padding: '0.5rem 0.875rem', background: 'var(--card)', color: 'var(--text)',
    border: '1px solid var(--border)', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
  },
  refreshIcon: { fontSize: '1.0625rem', color: 'var(--primary)' },
  refreshKbd: { fontFamily: 'var(--font-mono)', fontSize: '0.625rem', color: 'var(--text-muted)', background: 'var(--bg-soft)', padding: '0.0625rem 0.3125rem', borderRadius: '0.25rem' },
  emitBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    padding: '0.5rem 0.875rem', background: 'var(--primary-grad)', color: '#fff',
    border: 'none', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer',
    boxShadow: '0 2px 8px var(--shadow-input)',
  },

  /* CONTROLS */
  controls: {
    background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.875rem',
    padding: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.75rem',
  },
  tabs: { display: 'flex', alignItems: 'center', gap: '0.375rem', overflowX: 'auto', borderBottom: '1px solid var(--border)', paddingBottom: '0.625rem' },
  tab: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    padding: '0.4375rem 0.75rem', borderRadius: '0.5rem', background: 'var(--bg-input)',
    color: 'var(--text-light)', border: '1px solid var(--border)', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap',
  },
  tabActive: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    padding: '0.4375rem 0.75rem', borderRadius: '0.5rem', background: 'var(--primary-grad)',
    color: '#fff', border: 'none', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap',
    boxShadow: '0 2px 6px var(--shadow-input)',
  },
  tabCount: { fontSize: '0.625rem', fontWeight: 700, background: 'var(--bg-soft)', color: 'var(--text-light)', borderRadius: '999px', padding: '0.0625rem 0.375rem' },
  tabCountActive: { fontSize: '0.625rem', fontWeight: 700, background: 'rgba(255,255,255,0.25)', color: '#fff', borderRadius: '999px', padding: '0.0625rem 0.375rem' },
  filtersRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.625rem', flexWrap: 'wrap' },
  searchWrap: { position: 'relative', flex: 1, minWidth: '240px' },
  searchIcon: { position: 'absolute', left: '0.625rem', top: '50%', transform: 'translateY(-50%)', fontSize: '1.125rem', color: 'var(--text-muted)' },
  searchInput: {
    width: '100%', padding: '0.5rem 2rem 0.5rem 2.25rem', border: '1px solid var(--border)',
    borderRadius: '0.5rem', fontSize: '0.8125rem', outline: 'none', background: 'var(--bg-input)', color: 'var(--text)',
    boxSizing: 'border-box',
  },
  enterKbd: {
    position: 'absolute', right: '0.5rem', top: '50%', transform: 'translateY(-50%)',
    fontSize: '0.625rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)',
    background: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: '0.25rem', padding: '0.0625rem 0.3125rem',
  },
  canales: { display: 'flex', alignItems: 'center', gap: '0.25rem' },
  canalLabel: { fontSize: '0.75rem', color: 'var(--text-light)', marginRight: '0.25rem' },
  canal: {
    display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
    padding: '0.3125rem 0.625rem', borderRadius: '0.5rem', background: 'var(--card)',
    color: 'var(--text-light)', border: '1px solid var(--border)', fontSize: '0.6875rem', fontWeight: 600, cursor: 'pointer',
  },
  canalActive: {
    display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
    padding: '0.3125rem 0.625rem', borderRadius: '0.5rem', background: 'rgba(2,132,199,0.10)',
    color: 'var(--primary)', border: '1px solid var(--primary)', fontSize: '0.6875rem', fontWeight: 700, cursor: 'pointer',
  },
  canalIcon: { fontSize: '0.875rem' },

  resultCount: { fontSize: '0.6875rem', color: 'var(--text-muted)' },
  empty: { color: 'var(--text-light)', fontSize: '0.9rem', textAlign: 'center', padding: '3rem 0' },
  list: { display: 'flex', flexDirection: 'column', gap: '0.875rem', paddingBottom: '0.5rem' },

  /* ORDER CARD */
  card: {
    background: 'var(--card)', borderRadius: '0.875rem', border: '1px solid var(--border)',
    padding: '1rem 1.125rem', display: 'flex', flexDirection: 'column', gap: '0.75rem',
    boxShadow: '0 1px 3px var(--shadow-soft)',
  },
  cardHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.625rem' },
  cardHeaderLeft: { display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' },
  pedidoId: { fontSize: '1.125rem', fontWeight: 800, letterSpacing: '-0.01em', color: 'var(--text)' },
  cardFecha: { fontSize: '0.9375rem', color: 'var(--text-muted)' },
  cardFechaText: { fontSize: '0.75rem', color: 'var(--text-light)' },
  cardHace: { fontSize: '0.75rem', color: 'var(--text-muted)' },
  modalidadDelivery: {
    display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
    background: 'var(--info-bg)', color: 'var(--primary)', border: '1px solid var(--info-border)',
    padding: '0.1875rem 0.5rem', borderRadius: '0.375rem', fontSize: '0.6875rem', fontWeight: 600,
  },
  modalidadRetiro: {
    display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
    background: 'var(--bg-soft)', color: 'var(--text-light)', border: '1px solid var(--border)',
    padding: '0.1875rem 0.5rem', borderRadius: '0.375rem', fontSize: '0.6875rem', fontWeight: 600,
  },
  modalidadIcon: { fontSize: '0.8125rem' },
  estadoBadge: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    fontSize: '0.6875rem', fontWeight: 700, padding: '0.25rem 0.625rem',
    borderRadius: '999px', border: '1px solid',
  },
  estadoDot: { width: '7px', height: '7px', borderRadius: '50%' },

  customerRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' },
  customer: { display: 'flex', alignItems: 'center', gap: '0.625rem' },
  customerAvatar: {
    width: '30px', height: '30px', borderRadius: '999px', background: 'rgba(2,132,199,0.10)',
    color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6875rem', fontWeight: 800,
  },
  customerName: { fontWeight: 600, fontSize: '0.8125rem', color: 'var(--text)', marginRight: '0.5rem' },
  customerPhone: { fontSize: '0.6875rem', color: 'var(--text-light)', display: 'inline-flex', alignItems: 'center', gap: '0.1875rem' },
  miniIcon: { fontSize: '0.8125rem' },
  pagoContra: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    fontSize: '0.6875rem', color: 'var(--text-light)',
    background: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: '0.375rem', padding: '0.3125rem 0.625rem',
  },
  pagoOnline: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    fontSize: '0.6875rem', fontWeight: 600, color: 'var(--success)',
    background: 'var(--success-bg)', border: '1px solid var(--success-border)', borderRadius: '0.375rem', padding: '0.3125rem 0.625rem',
  },

  itemsBox: { background: 'var(--bg-soft)', borderRadius: '0.625rem', padding: '0.625rem 0.75rem', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '0.375rem' },
  itemsHeader: { fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', marginBottom: '0.1875rem' },
  itemRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.1875rem 0' },
  itemLeft: { display: 'flex', alignItems: 'center', gap: '0.625rem', minWidth: 0 },
  itemQty: {
    fontFamily: 'var(--font-mono)', fontSize: '0.6875rem', fontWeight: 700, color: 'var(--primary)',
    background: 'var(--info-bg)', padding: '0.125rem 0.375rem', borderRadius: '0.25rem', flexShrink: 0,
  },
  itemName: { fontSize: '0.8125rem', fontWeight: 500, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  itemPrice: { fontFamily: 'var(--font-mono)', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text)', flexShrink: 0 },

  cardFooter: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.625rem', borderTop: '1px solid var(--border)', paddingTop: '0.625rem' },
  totalWrap: { display: 'flex', alignItems: 'baseline', gap: '0.5rem' },
  totalLabel: { fontSize: '0.8125rem', fontWeight: 500, color: 'var(--text-light)' },
  totalValue: { fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--primary)', fontFamily: 'var(--font-mono)' },
  actions: { display: 'flex', gap: '0.4375rem', flexWrap: 'wrap' },
  actionPrimary: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    padding: '0.4375rem 0.75rem', background: 'var(--primary-grad)', color: '#fff',
    border: 'none', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer',
  },
  actionWhatsapp: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    padding: '0.4375rem 0.75rem', background: '#22c55e', color: '#fff',
    border: 'none', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer',
  },
  actionCancel: {
    display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
    padding: '0.4375rem 0.75rem', background: 'var(--card)', color: 'var(--error)',
    border: '1px solid var(--error-border)', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
  },
  actionGhost: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    padding: '0.4375rem 0.75rem', background: 'var(--bg-soft)', color: 'var(--text)',
    border: '1px solid var(--border)', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
  },
  actionIcon: { fontSize: '1.0625rem' },

  /* SIDEBAR */
  sidebar: {
    width: '360px', flexShrink: 0, background: 'var(--card)', borderLeft: '1px solid var(--border)',
    display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
    padding: '1rem', gap: '1rem', overflowY: 'auto',
  },
  sideTop: { display: 'flex', flexDirection: 'column', gap: '1rem' },
  sideHeader: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', paddingBottom: '0.625rem' },
  sideTitle: { fontSize: '1rem', fontWeight: 700, margin: 0, letterSpacing: '-0.01em', color: 'var(--text)' },
  sideSub: { fontSize: '0.75rem', color: 'var(--text-light)', margin: '0.125rem 0 0' },
  sideLive: {
    display: 'inline-flex', alignItems: 'center', gap: '0.3125rem',
    fontSize: '0.625rem', fontWeight: 700, color: 'var(--success)',
    background: 'var(--success-bg)', border: '1px solid var(--success-border)', borderRadius: '999px', padding: '0.1875rem 0.5rem',
  },
  sideLiveDot: { width: '6px', height: '6px', borderRadius: '50%', background: 'var(--success)', animation: 'pulse 2s infinite' },
  metricGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' },
  metricCard: { background: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: '0.625rem', padding: '0.625rem', display: 'flex', flexDirection: 'column' },
  metricLabel: { fontSize: '0.6875rem', fontWeight: 600, color: 'var(--text-light)' },
  metricValue: { fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)', marginTop: '0.1875rem', fontFamily: 'var(--font-mono)' },
  metricValuePrimary: { fontSize: '1.5rem', fontWeight: 800, color: 'var(--primary)', marginTop: '0.1875rem', fontFamily: 'var(--font-mono)' },
  metricTrend: { fontSize: '0.625rem', fontWeight: 600, color: 'var(--success)', marginTop: '0.3125rem', display: 'inline-flex', alignItems: 'center', gap: '0.125rem' },
  metricTrendIcon: { fontSize: '0.8125rem' },
  metricHint: { fontSize: '0.625rem', color: 'var(--text-muted)', marginTop: '0.3125rem' },
  metricCardWide: {
    gridColumn: '1 / -1', background: 'var(--info-bg)', border: '1px solid var(--info-border)',
    borderRadius: '0.625rem', padding: '0.625rem 0.75rem',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
  },
  metricLabelWide: { fontSize: '0.6875rem', fontWeight: 600, color: 'var(--primary)' },
  metricValueWide: { fontSize: '1.125rem', fontWeight: 800, color: 'var(--primary)', marginTop: '0.1875rem', fontFamily: 'var(--font-mono)' },
  metricWideIcon: { fontSize: '1.75rem', color: 'var(--primary)' },

  plantillas: { display: 'flex', flexDirection: 'column', gap: '0.375rem' },
  plantillasTitle: { fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: '0.3125rem' },
  plantillasIcon: { fontSize: '1rem', color: 'var(--success)' },
  plantillasList: { display: 'flex', flexDirection: 'column', gap: '0.25rem' },
  templateBtn: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem',
    padding: '0.5rem 0.625rem', background: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: '0.5rem',
    fontSize: '0.75rem', color: 'var(--text)', cursor: 'pointer', textAlign: 'left',
  },
  templateText: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  templateSend: { fontSize: '1rem', color: 'var(--text-muted)', flexShrink: 0 },

  posCard: { background: 'var(--bg-soft)', borderRadius: '0.75rem', border: '1px solid var(--border)', padding: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.375rem' },
  posCardHeader: { display: 'flex', alignItems: 'center', gap: '0.375rem' },
  posCardIcon: { fontSize: '1.25rem', color: 'var(--primary)' },
  posCardTitle: { fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text)' },
  posCardDesc: { fontSize: '0.75rem', color: 'var(--text-light)', margin: 0, lineHeight: 1.5 },
  posCardBtn: {
    width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
    padding: '0.5rem', background: 'var(--primary-grad)', color: '#fff', border: 'none',
    borderRadius: '0.5rem', fontSize: '0.8125rem', fontWeight: 700, cursor: 'pointer', marginTop: '0.25rem',
  },
  posCardKbd: { fontFamily: 'var(--font-mono)', fontSize: '0.625rem', background: 'rgba(255,255,255,0.25)', padding: '0.0625rem 0.3125rem', borderRadius: '0.25rem' },

  sideFooter: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: '0.625rem' },
  sideSupport: { display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', color: 'var(--text-light)' },
  sideSupportIcon: { fontSize: '1rem' },
  sideHelp: { fontFamily: 'var(--font-mono)', fontSize: '0.625rem', color: 'var(--text-muted)', background: 'var(--bg-soft)', padding: '0.125rem 0.375rem', borderRadius: '0.25rem' },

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

export default PedidosOnline;