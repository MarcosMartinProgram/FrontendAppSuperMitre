import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { rubrosAPI, productosAPI } from '../services/api';
import ThemeSwitch from '../components/ThemeSwitch';

const Rubros = () => {
  const navigate = useNavigate();
  const [rubros, setRubros] = useState([]);
  const [productos, setProductos] = useState([]);
  const [nombre, setNombre] = useState('');
  const [editando, setEditando] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [cargando, setCargando] = useState(true);
  const [pagina, setPagina] = useState(1);
  const [tamPagina, setTamPagina] = useState(10);
  const nombreRef = useRef(null);
  const searchRef = useRef(null);

  const token = localStorage.getItem('authToken');
  let user = null;
  try { if (token) user = jwtDecode(token); } catch {}

  const fetchRubros = async () => {
    try {
      const { data } = await rubrosAPI.getAll();
      setRubros(Array.isArray(data) ? data : []);
    } catch {
      setError('Error al cargar los rubros');
    }
  };

  useEffect(() => {
    const cargar = async () => {
      try {
        const [r, p] = await Promise.all([rubrosAPI.getAll(), productosAPI.getAll()]);
        setRubros(Array.isArray(r.data) ? r.data : []);
        setProductos(Array.isArray(p.data) ? p.data : []);
      } catch {
        setError('Error al cargar los datos');
      } finally {
        setCargando(false);
      }
    };
    cargar();
  }, []);

  const contadorProductos = useMemo(() => {
    const m = {};
    productos.forEach((p) => {
      const id = p.id_rubro;
      m[id] = (m[id] || 0) + 1;
    });
    return m;
  }, [productos]);

  const kpis = useMemo(() => {
    const total = rubros.length;
    const conProductos = rubros.filter((r) => (contadorProductos[r.id_rubro] || 0) > 0).length;
    const vacios = total - conProductos;
    return { total, conProductos, vacios, produc: productos.length };
  }, [rubros, contadorProductos, productos]);

  const rubrosFiltrados = useMemo(() => {
    if (!busqueda.trim()) return rubros;
    const b = busqueda.toLowerCase();
    return rubros.filter((r) => r.nombre?.toLowerCase().includes(b));
  }, [rubros, busqueda]);

  const totalPaginas = Math.max(1, Math.ceil(rubrosFiltrados.length / tamPagina));
  const paginaSegura = Math.min(pagina, totalPaginas);
  const paginados = rubrosFiltrados.slice((paginaSegura - 1) * tamPagina, paginaSegura * tamPagina);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!nombre.trim()) {
      setError('El nombre es obligatorio');
      return;
    }
    try {
      if (editando) {
        await rubrosAPI.update(editando.id_rubro, { nombre: nombre.trim() });
        setSuccess('Rubro actualizado exitosamente');
        setEditando(null);
      } else {
        await rubrosAPI.create({ nombre: nombre.trim() });
        setSuccess('Rubro creado exitosamente');
      }
      setNombre('');
      await fetchRubros();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Error al guardar el rubro');
    }
  };

  const handleEdit = (r) => {
    setEditando(r);
    setNombre(r.nombre);
    setError('');
    setSuccess('');
    nombreRef.current?.focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (r) => {
    const cant = contadorProductos[r.id_rubro] || 0;
    const msg =
      cant > 0
        ? `Eliminar el rubro "${r.nombre}"?\nQuedarán ${cant} producto(s) sin rubro asignado.`
        : `¿Eliminar el rubro "${r.nombre}"?`;
    if (window.confirm(msg)) {
      try {
        await rubrosAPI.delete(r.id_rubro);
        await fetchRubros();
        setSuccess('Rubro eliminado');
        setTimeout(() => setSuccess(''), 3000);
      } catch (err) {
        setError(err.message || 'Error al eliminar el rubro');
      }
    }
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'F1') { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'F2') { e.preventDefault(); nombreRef.current?.focus(); }
      if (e.key === 'Escape') navigate('/registrar-ventas');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  const iniciales = (user?.nombre || 'MM').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const irCaja = () => navigate('/registrar-ventas');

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
            <button style={styles.navItem} onClick={() => navigate('/reportes')}>Historial</button>
            <span style={styles.navItemActive}>Artículos</span>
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
            <button style={styles.secondNavItemActive}><span className="material-symbols-outlined" style={styles.secondNavIcon}>inventory_2</span>Stock & Precios</button>
            <button style={styles.secondNavItem} onClick={() => navigate('/panel')}><span className="material-symbols-outlined" style={styles.secondNavIcon}>settings</span>Ajustes</button>
          </nav>
        </div>
        <div style={styles.secondRight}>
          <button style={styles.secondAction} onClick={() => navigate('/ventas')}><span className="material-symbols-outlined" style={styles.secondActionIcon}>print</span>Reimprimir (F5)</button>
          <button style={styles.secondAction} onClick={() => navigate('/reportes')}><span className="material-symbols-outlined" style={styles.secondActionIcon}>lock</span>Cerrar Caja</button>
          <button style={styles.secondAction} onClick={() => alert('Ayuda: F1 Buscar · F2 Nuevo Rubro · ESC Volver')}><span className="material-symbols-outlined" style={styles.secondActionIcon}>help_outline</span>Ayuda F12</button>
        </div>
      </div>

      {/* ===== CONTENT ===== */}
      <main style={styles.main} className="gp-main">
        <div style={styles.head} className="gp-head">
          <div>
            <div style={styles.titleRow}>
              <h1 style={styles.title}>Gestión de Rubros & Categorías</h1>
              <span style={styles.countBadge}>{rubros.length} categorías</span>
            </div>
            <p style={styles.subtitle}>
              Organización de la familia comercial: categorías de almacén, fiambrería, bebidas y limpieza para asignación de IVA y trazabilidad en el punto de venta.
            </p>
          </div>
          <div style={styles.headActions}>
            <button style={styles.headBtn} onClick={() => navigate('/gestion-productos')}><span className="material-symbols-outlined" style={styles.headBtnIcon}>inventory_2</span>Ver Productos</button>
            <button style={styles.primaryBtn} onClick={() => nombreRef.current?.focus()}><span className="material-symbols-outlined" style={styles.headBtnIcon}>add_box</span>Nuevo Rubro</button>
          </div>
        </div>

        {/* KPIs */}
        <div style={styles.kpiGrid} className="gp-kpiGrid">
          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiIconBlue} className="material-symbols-outlined">sell</span>
            </div>
            <div style={styles.kpiValue}>{kpis.total}</div>
            <div style={styles.kpiLabel}>Total Categorías</div>
          </div>
          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiIconGreen} className="material-symbols-outlined">inventory_2</span>
            </div>
            <div style={styles.kpiValue}>{kpis.produc}</div>
            <div style={styles.kpiLabel}>Productos en Catálogo</div>
          </div>
          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiIconAmber} className="material-symbols-outlined">category</span>
            </div>
            <div style={styles.kpiValue}>{kpis.conProductos}</div>
            <div style={styles.kpiLabel}>Con Productos</div>
          </div>
          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiIconRed} className="material-symbols-outlined">unarchive</span>
            </div>
            <div style={styles.kpiValue}>{kpis.vacios}</div>
            <div style={styles.kpiLabel}>Categorías Vacías</div>
          </div>
        </div>

        {/* Layout */}
        <div style={styles.layout} className="rubros-layout">
          {/* FORM */}
          <div style={styles.formCard} className="rubros-form">
            <div style={styles.formHeader}>
              <span className="material-symbols-outlined" style={styles.formIcon}>category</span>
              <div>
                <h3 style={styles.formTitle}>{editando ? `EDITAR RUBRO #${editando.id_rubro}` : 'NUEVO RUBRO'}</h3>
                {!editando && <span style={styles.formKbd}>F2: Rápido</span>}
              </div>
            </div>
            {error && (
              <div style={styles.alertError}>
                <span className="material-symbols-outlined" style={styles.alertIcon}>error</span>{error}
              </div>
            )}
            {success && (
              <div style={styles.alertOk}>
                <span className="material-symbols-outlined" style={styles.alertIconOk}>check_circle</span>{success}
              </div>
            )}
            <form onSubmit={handleSubmit} style={styles.form} className="rubros-form-inner">
              <div style={styles.field}>
                <label style={styles.label}>Nombre de la Categoría</label>
                <div style={styles.inputWithIcon}>
                  <span className="material-symbols-outlined" style={styles.inputIcon}>label</span>
                  <input
                    ref={nombreRef}
                    type="text"
                    placeholder="Ej: ALMACÉN, FIAMBRERÍA, BEBIDAS…"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    style={styles.input}
                    required
                  />
                </div>
              </div>
              {editando && (
                <div style={styles.formBtns}>
                  <button type="button" onClick={() => { setEditando(null); setNombre(''); }} style={styles.secondaryBtn}>
                    Cancelar
                  </button>
                </div>
              )}
              <button type="submit" style={styles.primaryBtnSubmit}>
                <span className="material-symbols-outlined" style={styles.submitIcon}>{editando ? 'save' : 'add'}</span>
                {editando ? 'Guardar Cambios' : 'Crear Rubro'}
              </button>
            </form>
            <div style={styles.formTip}>
              <span className="material-symbols-outlined" style={styles.tipIcon}>lightbulb</span>
              Las categorías se utilizan en el punto de venta, en la tienda online y en los reportes de ventas por rubro.
            </div>
            <div style={styles.estimateRow}>
              <span style={styles.estimateChipGreen}>Sincronización automática</span>
              <span style={styles.estimateChip}>{kpis.conProductos} rubros en uso</span>
            </div>
          </div>

          {/* TABLE */}
          <div style={styles.listCard}>
            <div style={styles.listToolbar}>
              <div style={styles.searchWrap}>
                <input
                  ref={searchRef}
                  type="text"
                  placeholder="F1 Buscar por nombre de rubro"
                  value={busqueda}
                  onChange={(e) => { setBusqueda(e.target.value); setPagina(1); }}
                  style={styles.searchInput}
                />
                <span className="material-symbols-outlined" style={styles.searchIcon}>search</span>
              </div>
              <div style={styles.listaSwitch}>
                <button style={styles.listaBtnActive}>Categorías</button>
                <span style={styles.filtroCant}>{rubrosFiltrados.length} total</span>
              </div>
            </div>

            {cargando ? (
              <div style={styles.cargando}><span className="material-symbols-outlined" style={styles.cargandoIcon}>progress_activity</span>Cargando categorías…</div>
            ) : (
              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>NOMBRE</th>
                      <th style={styles.th}>ID</th>
                      <th style={styles.th}>PRODUCTOS</th>
                      <th style={styles.th} align="right">ACCIONES</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginados.length === 0 ? (
                      <tr><td colSpan="4" style={styles.tdEmpty}>No hay categorías que coincidan.</td></tr>
                    ) : (
                      paginados.map((r) => {
                        const cant = contadorProductos[r.id_rubro] || 0;
                        return (
                          <tr key={r.id_rubro} style={styles.tr}>
                            <td style={styles.td}>
                              <div style={styles.rubroCell}>
                                <span style={styles.rubroAvatar}>{r.nombre?.charAt(0)?.toUpperCase() || 'R'}</span>
                                <div>
                                  <div style={styles.tdName}>{r.nombre}</div>
                                  <div style={styles.tdRubro}>{cant > 0 ? 'En producción' : 'Sin productos asignados'}</div>
                                </div>
                              </div>
                            </td>
                            <td style={styles.tdCode}>#{r.id_rubro}</td>
                            <td style={styles.td}>
                              <span style={cant > 0 ? styles.prodChipOk : styles.prodChipVacio}>
                                {cant > 0 ? cant : '—'}
                              </span>
                            </td>
                            <td align="right" style={styles.td}>
                              <div style={styles.actions}>
                                <button onClick={() => handleEdit(r)} style={styles.editBtn} title="Editar rubro"><span className="material-symbols-outlined" style={styles.actionIcon}>edit</span></button>
                                <button onClick={() => handleDelete(r)} style={styles.deleteBtn} title="Eliminar rubro"><span className="material-symbols-outlined" style={styles.actionIcon}>delete</span></button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {!cargando && rubrosFiltrados.length > 0 && (
              <div style={styles.pagination}>
                <div style={styles.pageInfo}>
                  Página {paginaSegura} de {totalPaginas}
                  <select value={tamPagina} onChange={(e) => { setTamPagina(Number(e.target.value)); setPagina(1); }} style={styles.pageSizeSelect}>
                    <option value={10}>10 filas</option>
                    <option value={25}>25 filas</option>
                    <option value={50}>50 filas</option>
                  </select>
                </div>
                <div style={styles.pageBtns}>
                  <button onClick={() => setPagina(Math.max(1, paginaSegura - 1))} disabled={paginaSegura <= 1} style={styles.pageBtn}><span className="material-symbols-outlined" style={styles.pageBtnIcon}>chevron_left</span>Anterior</button>
                  {totalPaginas <= 5 ? (
                    Array.from({ length: totalPaginas }).map((_, i) => (
                      <button key={i} onClick={() => setPagina(i + 1)} style={i + 1 === paginaSegura ? styles.pageNumActive : styles.pageNum}>{i + 1}</button>
                    ))
                  ) : (
                    <>
                      {[1, 2, 3].map((n) => (
                        <button key={n} onClick={() => setPagina(n)} style={n === paginaSegura ? styles.pageNumActive : styles.pageNum}>{n}</button>
                      ))}
                      <span style={styles.pageEllipsis}>…</span>
                      <button onClick={() => setPagina(totalPaginas)} style={totalPaginas === paginaSegura ? styles.pageNumActive : styles.pageNum}>{totalPaginas}</button>
                    </>
                  )}
                  <button onClick={() => setPagina(Math.min(totalPaginas, paginaSegura + 1))} disabled={paginaSegura >= totalPaginas} style={styles.pageBtn}>Siguiente<span className="material-symbols-outlined" style={styles.pageBtnIcon}>chevron_right</span></button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* ===== FOOTER BAR ===== */}
      <footer style={styles.footbar}>
        <div style={styles.footKbdRow}>
          <span style={styles.footKbd}><b>F1</b> Buscar Rubro</span>
          <span style={styles.footKbd}><b>F2</b> Nuevo Rubro</span>
          <span style={styles.footKbd}><b>F4</b> Caja</span>
          <span style={styles.footKbd}><b>F5</b> Reimprimir</span>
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
  main: { flex: 1, padding: '1.5rem', maxWidth: '1200px', width: '100%', margin: '0 auto' },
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

  /* KPI */
  kpiGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.875rem', marginBottom: '1.5rem' },
  kpiCard: { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.875rem', padding: '1rem 1.125rem' },
  kpiTop: { display: 'flex', alignItems: 'center', justifyContent: 'flex-start', marginBottom: '0.5rem' },
  kpiIconBlue: { fontSize: '1.375rem', color: 'var(--primary)' },
  kpiIconAmber: { fontSize: '1.375rem', color: 'var(--warning)' },
  kpiIconRed: { fontSize: '1.375rem', color: 'var(--error)' },
  kpiIconGreen: { fontSize: '1.375rem', color: 'var(--success)' },
  kpiValue: { fontSize: '1.375rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)', fontFamily: 'var(--font-mono)' },
  kpiLabel: { fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-light)', marginTop: '0.1875rem' },

  /* LAYOUT */
  layout: { display: 'grid', gridTemplateColumns: '380px 1fr', gap: '1.25rem', alignItems: 'start' },
  formCard: {
    background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.875rem',
    padding: '1.125rem', position: 'sticky', top: '112px',
  },
  formHeader: { display: 'flex', alignItems: 'center', gap: '0.625rem', marginBottom: '1rem' },
  formIcon: { fontSize: '1.5rem', color: 'var(--primary)' },
  formTitle: { fontSize: '0.875rem', fontWeight: 700, letterSpacing: '0.03em', color: 'var(--text)', margin: 0 },
  formKbd: {
    fontFamily: 'var(--font-mono)', fontSize: '0.6875rem', fontWeight: 700, color: 'var(--text-light)',
    background: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: '0.375rem', padding: '0.125rem 0.375rem', marginLeft: '0.375rem',
  },
  alertError: {
    display: 'flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.75rem', fontWeight: 600, color: 'var(--error)',
    background: 'var(--error-bg)', border: '1px solid var(--error-border)', borderRadius: '0.5rem', padding: '0.5rem 0.625rem', marginBottom: '0.625rem',
  },
  alertIcon: { fontSize: '1rem' },
  alertOk: {
    display: 'flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.75rem', fontWeight: 600, color: 'var(--success)',
    background: 'var(--success-bg)', border: '1px solid var(--border)', borderRadius: '0.5rem', padding: '0.5rem 0.625rem', marginBottom: '0.625rem',
  },
  alertIconOk: { fontSize: '1rem' },
  form: { display: 'flex', flexDirection: 'column', gap: '0.625rem' },
  field: { display: 'flex', flexDirection: 'column', gap: '0.3125rem', minWidth: 0, flex: 1 },
  label: { fontSize: '0.6875rem', fontWeight: 600, color: 'var(--text-light)', textTransform: 'uppercase', letterSpacing: '0.03em' },
  inputWithIcon: { position: 'relative', display: 'flex', alignItems: 'center' },
  inputIcon: { position: 'absolute', left: '0.625rem', fontSize: '1.0625rem', color: 'var(--text-muted)', pointerEvents: 'none' },
  input: {
    width: '100%', padding: '0.5rem 0.75rem 0.5rem 2.25rem', border: '1px solid var(--border)', borderRadius: '0.5rem',
    fontSize: '0.8125rem', outline: 'none', background: 'var(--bg-input)', color: 'var(--text)',
    boxSizing: 'border-box',
  },
  submitIcon: { fontSize: '1.0625rem' },
  formBtns: { display: 'flex', gap: '0.5rem' },
  secondaryBtn: {
    flex: 1, padding: '0.5rem', background: 'var(--card)', color: 'var(--text-light)',
    border: '1px solid var(--border)', borderRadius: '0.5rem', fontWeight: 600, fontSize: '0.8125rem', cursor: 'pointer',
  },
  primaryBtnSubmit: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.375rem',
    padding: '0.625rem', background: 'var(--primary-grad)', color: '#fff', border: 'none',
    borderRadius: '0.5rem', fontWeight: 700, fontSize: '0.8125rem', cursor: 'pointer',
    boxShadow: '0 2px 8px var(--shadow-input)',
  },
  formTip: {
    display: 'flex', alignItems: 'flex-start', gap: '0.5rem', marginTop: '0.875rem',
    background: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: '0.5rem',
    padding: '0.625rem 0.75rem',
  },
  tipIcon: { fontSize: '1.0625rem', color: 'var(--warning)', flexShrink: 0 },
  estimateRow: { display: 'flex', flexWrap: 'wrap', gap: '0.375rem', marginTop: '0.625rem' },
  estimateChip: {
    fontSize: '0.6875rem', fontWeight: 600, color: 'var(--text-light)',
    background: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: '999px', padding: '0.25rem 0.625rem',
  },
  estimateChipGreen: {
    fontSize: '0.6875rem', fontWeight: 700, color: 'var(--success)',
    background: 'var(--success-bg)', border: '1px solid var(--border)', borderRadius: '999px', padding: '0.25rem 0.625rem',
  },

  /* TABLE */
  listCard: { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.875rem', padding: '1rem', minWidth: 0 },
  listToolbar: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.75rem' },
  searchWrap: { position: 'relative', flex: 1, minWidth: '220px' },
  searchInput: {
    width: '100%', padding: '0.5rem 2.25rem 0.5rem 2.25rem', border: '1px solid var(--border)',
    borderRadius: '0.5rem', fontSize: '0.8125rem', outline: 'none', background: 'var(--bg-input)', color: 'var(--text)',
    boxSizing: 'border-box',
  },
  searchIcon: { position: 'absolute', left: '0.625rem', top: '50%', transform: 'translateY(-50%)', fontSize: '1.0625rem', color: 'var(--text-muted)' },
  listaSwitch: { display: 'inline-flex', alignItems: 'center', background: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: '0.5rem', padding: '0.1875rem' },
  listaBtnActive: {
    display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '0.3125rem 0.625rem',
    background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.375rem', fontSize: '0.75rem', fontWeight: 700,
    color: 'var(--primary)', cursor: 'pointer', boxShadow: '0 1px 3px var(--shadow-soft)',
  },
  filtroCant: { padding: '0 0.625rem', fontSize: '0.6875rem', color: 'var(--text-muted)' },
  cargando: {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
    padding: '2.5rem 1rem', fontSize: '0.8125rem', color: 'var(--text-light)',
  },
  cargandoIcon: { fontSize: '1.25rem', color: 'var(--primary)', animation: 'spin 1s linear infinite' },
  tableWrap: { overflowX: 'auto', border: '1px solid var(--border)', borderRadius: '0.625rem' },
  table: { width: '100%', borderCollapse: 'collapse', minWidth: '560px' },
  th: {
    textAlign: 'left', fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em',
    color: 'var(--text-muted)', background: 'var(--bg-soft)', padding: '0.625rem 0.875rem',
    borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap',
  },
  tr: { borderBottom: '1px solid var(--border)' },
  td: { fontSize: '0.8125rem', color: 'var(--text)', padding: '0.625rem 0.875rem', whiteSpace: 'nowrap' },
  tdCode: { fontSize: '0.8125rem', fontFamily: 'var(--font-mono)', color: 'var(--text-light)', padding: '0.625rem 0.875rem', whiteSpace: 'nowrap' },
  rubroCell: { display: 'flex', alignItems: 'center', gap: '0.625rem' },
  rubroAvatar: {
    width: '30px', height: '30px', borderRadius: '0.5rem', flexShrink: 0,
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    background: 'var(--primary-tint-08)', color: 'var(--primary)', fontWeight: 800, fontSize: '0.8125rem',
    border: '1px solid rgba(2,132,199,0.18)',
  },
  tdName: { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text)' },
  tdRubro: { fontSize: '0.6875rem', color: 'var(--text-muted)', marginTop: '0.125rem' },
  prodChipOk: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '30px',
    fontSize: '0.75rem', fontWeight: 700, color: 'var(--success)',
    background: 'var(--success-bg)', border: '1px solid var(--border)', borderRadius: '999px', padding: '0.25rem 0.625rem',
  },
  prodChipVacio: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '30px',
    fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)',
    background: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: '999px', padding: '0.25rem 0.625rem',
  },
  tdEmpty: { textAlign: 'center', padding: '2rem 1rem', fontSize: '0.8125rem', color: 'var(--text-muted)' },
  actions: { display: 'flex', gap: '0.375rem', justifyContent: 'flex-end' },
  editBtn: {
    width: '28px', height: '28px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    background: 'var(--bg-soft)', color: 'var(--primary)', border: '1px solid var(--border)', borderRadius: '0.375rem', cursor: 'pointer',
  },
  deleteBtn: {
    width: '28px', height: '28px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    background: 'var(--error-bg)', color: 'var(--error)', border: '1px solid var(--error-border)', borderRadius: '0.375rem', cursor: 'pointer',
  },
  actionIcon: { fontSize: '0.9375rem' },

  /* PAGINATION */
  pagination: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.875rem', flexWrap: 'wrap', gap: '0.5rem' },
  pageInfo: { display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-light)' },
  pageSizeSelect: {
    padding: '0.25rem 0.5rem', border: '1px solid var(--border)', borderRadius: '0.375rem',
    fontSize: '0.75rem', background: 'var(--bg-input)', color: 'var(--text)', cursor: 'pointer',
  },
  pageBtns: { display: 'flex', alignItems: 'center', gap: '0.25rem' },
  pageBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '0.3125rem 0.625rem',
    border: '1px solid var(--border)', borderRadius: '0.375rem', background: 'var(--card)',
    fontSize: '0.75rem', fontWeight: 600, color: 'var(--text)', cursor: 'pointer',
  },
  pageBtnIcon: { fontSize: '0.9375rem' },
  pageNum: {
    width: '28px', height: '28px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    border: '1px solid transparent', borderRadius: '0.375rem', background: 'transparent',
    fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-light)', cursor: 'pointer',
  },
  pageNumActive: {
    width: '28px', height: '28px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    border: '1px solid var(--primary)', borderRadius: '0.375rem', background: 'var(--primary)',
    fontSize: '0.75rem', fontWeight: 700, color: '#fff', cursor: 'pointer',
  },
  pageEllipsis: { color: 'var(--text-muted)' },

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

export default Rubros;