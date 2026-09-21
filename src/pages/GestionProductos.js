import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { useProducts } from '../hooks/useProducts';
import { rubrosAPI } from '../services/api';
import ThemeSwitch from '../components/ThemeSwitch';

const fmtPeso = (n) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 2 }).format(n || 0);

const GestionProductos = () => {
  const navigate = useNavigate();
  const { productos, fetchProductos, addProducto, updateProducto, deleteProducto } = useProducts();
  const [rubros, setRubros] = useState([]);
  const [form, setForm] = useState({
    codigo_barras: '',
    nombre: '',
    precio: '',
    precio_lista2: '',
    stock: '',
    id_rubro: '',
    descripcion: '',
  });
  const [editando, setEditando] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [filtroRubro, setFiltroRubro] = useState('');
  const [filtroStock, setFiltroStock] = useState('');
  const [listaVista, setListaVista] = useState('1');
  const [pagina, setPagina] = useState(1);
  const [tamPagina, setTamPagina] = useState(10);
  const codeRef = useRef(null);
  const searchRef = useRef(null);

  const token = localStorage.getItem('authToken');
  let user = null;
  try { if (token) user = jwtDecode(token); } catch {}

  useEffect(() => {
    fetchProductos();
    rubrosAPI.getAll()
      .then(({ data }) => setRubros(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, [fetchProductos]);

  const rubroNombre = useMemo(() => {
    const m = {};
    rubros.forEach((r) => { m[r.id_rubro] = r.nombre; });
    return (id) => m[id] || 'Sin rubro';
  }, [rubros]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editando) {
        await updateProducto(editando.codigo_barras, form);
        setEditando(null);
      } else {
        await addProducto(form);
      }
      setForm({ codigo_barras: '', nombre: '', precio: '', precio_lista2: '', stock: '', id_rubro: '', descripcion: '' });
      codeRef.current?.focus();
    } catch (err) {
      alert('Error al guardar: ' + err.message);
    }
  };

  const handleEdit = (producto) => {
    setForm({
      codigo_barras: producto.codigo_barras,
      nombre: producto.nombre,
      precio: String(producto.precio ?? ''),
      precio_lista2: String(producto.precio_lista2 ?? ''),
      stock: String(producto.stock ?? ''),
      id_rubro: String(producto.id_rubro ?? ''),
      descripcion: producto.descripcion || '',
    });
    setEditando(producto);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (codigo) => {
    if (window.confirm('¿Eliminar este producto?')) {
      try { await deleteProducto(codigo); } catch (err) { alert('Error al eliminar: ' + err.message); }
    }
  };

  const filtrarPrecioL2 = (precio) => {
    const p = parseFloat(precio);
    if (!p || p <= 0) return '';
    const r = Math.round(p * 1.05);
    return r % 100 < 50 ? Math.floor(r / 50) * 50 : Math.ceil(r / 100) * 100;
  };

  const productosFiltrados = useMemo(() => {
    return productos.filter((p) => {
      const matchTexto =
        !busqueda.trim() ||
        p.nombre?.toLowerCase().includes(busqueda.toLowerCase()) ||
        String(p.codigo_barras).includes(busqueda.trim());
      const matchRubro = !filtroRubro || String(p.id_rubro) === filtroRubro;
      const stock = Number(p.stock) || 0;
      const matchStock =
        filtroStock === '' ||
        (filtroStock === 'critico' && stock > 0 && stock <= 5) ||
        (filtroStock === 'agotado' && stock <= 0);
      return matchTexto && matchRubro && matchStock;
    });
  }, [productos, busqueda, filtroRubro, filtroStock]);

  const totalPaginas = Math.max(1, Math.ceil(productosFiltrados.length / tamPagina));
  const paginaSegura = Math.min(pagina, totalPaginas);
  const paginados = productosFiltrados.slice((paginaSegura - 1) * tamPagina, paginaSegura * tamPagina);

  const kpis = useMemo(() => {
    const total = productos.length;
    const critico = productos.filter((p) => { const s = Number(p.stock) || 0; return s > 0 && s <= 5; }).length;
    const agotado = productos.filter((p) => (Number(p.stock) || 0) <= 0).length;
    let margenAcum = 0, margenN = 0;
    productos.forEach((p) => {
      const p1 = parseFloat(p.precio) || 0;
      const p2 = parseFloat(p.precio_lista2) || 0;
      if (p1 > 0 && p2 > 0) { margenAcum += ((p2 - p1) / p1) * 100; margenN += 1; }
    });
    const margen = margenN ? margenAcum / margenN : 0;
    return { total, critico, agotado, margen };
  }, [productos]);

  const margenForm = useMemo(() => {
    const p1 = parseFloat(form.precio) || 0;
    const p2 = parseFloat(form.precio_lista2) || filtrarPrecioL2(form.precio) || 0;
    if (p1 > 0 && p2 > 0) return ((p2 - p1) / p1) * 100;
    return 0;
  }, [form]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'F1') { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'F9') { e.preventDefault(); codeRef.current?.focus(); }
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
          <nav style={styles.secondNav}>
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
          <button style={styles.secondAction} onClick={() => alert('Ayuda: F1 Buscar · F9 Nuevo Producto · ESC Volver')}><span className="material-symbols-outlined" style={styles.secondActionIcon}>help_outline</span>Ayuda F12</button>
        </div>
      </div>

      {/* ===== CONTENT ===== */}
      <main style={styles.main} className="gp-main">
        {/* Title */}
        <div style={styles.head} className="gp-head">
          <div>
            <div style={styles.titleRow}>
              <h1 style={styles.title}>Gestión de Productos & Inventario</h1>
              <span style={styles.countBadge}>{productos.length} productos registrados</span>
            </div>
            <p style={styles.subtitle}>
              Administración centralizada de catálogo, actualización de precios minoristas / mayoristas y control de existencias en góndola.
            </p>
          </div>
          <div style={styles.headActions}>
            <button style={styles.headBtn} onClick={() => alert('Exportar Excel disponible en Reportes')}><span className="material-symbols-outlined" style={styles.headBtnIcon}>file_download</span>Importar Excel</button>
            <button style={styles.headBtn} onClick={() => alert('Ajuste Masivo de precios: implementar en Reportes')}><span className="material-symbols-outlined" style={styles.headBtnIcon}>percent</span>Ajuste Masivo</button>
            <button style={styles.primaryBtn} onClick={() => codeRef.current?.focus()}><span className="material-symbols-outlined" style={styles.headBtnIcon}>add_box</span>Nuevo Producto</button>
          </div>
        </div>

        {/* KPIs */}
        <div style={styles.kpiGrid} className="gp-kpiGrid">
          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiIconBlue} className="material-symbols-outlined">inventory</span>
            </div>
            <div style={styles.kpiValue}>{kpis.total}</div>
            <div style={styles.kpiLabel}>Total Artículos</div>
          </div>
          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiIconAmber} className="material-symbols-outlined">warning</span>
            </div>
            <div style={styles.kpiValue}>{kpis.critico} ítems</div>
            <div style={styles.kpiLabel}>Stock Crítico (≤ 5)</div>
          </div>
          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiIconRed} className="material-symbols-outlined">remove_shopping_cart</span>
            </div>
            <div style={styles.kpiValue}>{kpis.agotado} ítems</div>
            <div style={styles.kpiLabel}>Sin Stock (Agotados)</div>
          </div>
          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiIconGreen} className="material-symbols-outlined">trending_up</span>
            </div>
            <div style={styles.kpiValue}>{kpis.margen.toFixed(1)}%</div>
            <div style={styles.kpiLabel}>Margen Promedio</div>
          </div>
        </div>

        {/* Layout */}
        <div style={styles.layout} className="gestion-layout">
          {/* FORM */}
          <div style={styles.formCard} className="gestion-form">
            <div style={styles.formHeader}>
              <span className="material-symbols-outlined" style={styles.formIcon}>add_box</span>
              <div>
                <h3 style={styles.formTitle}>{editando ? `EDITAR PRODUCTO #${editando.codigo_barras}` : 'NUEVO PRODUCTO'}</h3>
                {!editando && <span style={styles.formKbd}>F9: Rápido</span>}
              </div>
            </div>
            <form onSubmit={handleSubmit} style={styles.form} className="gestion-form-inner">
              <div style={styles.field}>
                <label style={styles.label}>Código de barras / SKU</label>
                <div style={styles.inputWithIcon}>
                  <span className="material-symbols-outlined" style={styles.inputIcon}>barcode_scanner</span>
                  <input
                    ref={codeRef}
                    type="text"
                    placeholder="EAN-13 o interno"
                    value={form.codigo_barras}
                    onChange={(e) => setForm({ ...form, codigo_barras: e.target.value })}
                    style={styles.input}
                    required
                    disabled={!!editando}
                  />
                </div>
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Nombre del Producto</label>
                <input
                  type="text"
                  placeholder="Ej: BOLSAS ZIPLOCK 25X35"
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  style={styles.input}
                  required
                />
              </div>
              <div style={styles.fieldRow}>
                <div style={styles.field}>
                  <label style={styles.label}>Precio Lista 1 (Min)</label>
                  <div style={styles.inputWithIcon}>
                    <span style={styles.prefix}>$</span>
                    <input
                      type="number" step="0.01" min="0"
                      placeholder="0,00"
                      value={form.precio}
                      onChange={(e) => {
                        const precio = e.target.value;
                        const precioL2 = form.precio_lista2 || filtrarPrecioL2(precio);
                        setForm({ ...form, precio, precio_lista2: precioL2 });
                      }}
                      style={styles.input}
                      required
                    />
                  </div>
                </div>
                <div style={styles.field}>
                  <label style={styles.label}>Precio Lista 2 (May)</label>
                  <div style={styles.inputWithIcon}>
                    <span style={styles.prefix}>$</span>
                    <input
                      type="number" step="0.01" min="0"
                      placeholder="0,00"
                      value={form.precio_lista2}
                      onChange={(e) => setForm({ ...form, precio_lista2: e.target.value })}
                      style={styles.input}
                      required
                    />
                  </div>
                </div>
              </div>
              <div style={styles.fieldRow}>
                <div style={styles.field}>
                  <label style={styles.label}>Stock Inicial</label>
                  <input
                    type="number" min="0"
                    placeholder="0"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    style={styles.input}
                    required
                  />
                </div>
                <div style={styles.field}>
                  <label style={styles.label}>Rubro / Categoría</label>
                  <select
                    value={form.id_rubro}
                    onChange={(e) => setForm({ ...form, id_rubro: e.target.value })}
                    style={styles.input}
                    required
                  >
                    <option value="">Seleccionar rubro</option>
                    {rubros.map((r) => (
                      <option key={r.id_rubro} value={r.id_rubro}>{r.nombre}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Descripción / Notas (Opcional)</label>
                <input
                  type="text"
                  placeholder="Detalle adicional"
                  value={form.descripcion}
                  onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                  style={styles.input}
                />
              </div>
              {editando && (
                <div style={styles.formBtns}>
                  <button type="button" onClick={() => { setEditando(null); setForm({ codigo_barras: '', nombre: '', precio: '', precio_lista2: '', stock: '', id_rubro: '', descripcion: '' }); }} style={styles.secondaryBtn}>
                    Cancelar
                  </button>
                </div>
              )}
              <button type="submit" style={styles.primaryBtnSubmit}>
                <span className="material-symbols-outlined" style={styles.submitIcon}>save</span>
                {editando ? 'Guardar Cambios' : 'Agregar Producto'}
              </button>
            </form>
            <div style={styles.formTip}>
              <span className="material-symbols-outlined" style={styles.tipIcon}>lightbulb</span>
              Los precios cargados se sincronizan de forma instantánea con los terminales de cobro y balanzas electrónicas en red.
            </div>
            <div style={styles.estimateRow}>
              <span style={styles.estimateChipGreen}>Margen Estimado L1: +{editando ? margenForm : (margenForm || 5).toFixed(1)}%</span>
              <span style={styles.estimateChip}>IVA Aplicable: 21% General</span>
            </div>
          </div>

          {/* TABLE */}
          <div style={styles.listCard}>
            <div style={styles.listToolbar}>
              <div style={styles.searchWrap}>
                <input
                  ref={searchRef}
                  type="text"
                  placeholder="F1 Buscar por código o nombre"
                  value={busqueda}
                  onChange={(e) => { setBusqueda(e.target.value); setPagina(1); }}
                  style={styles.searchInput}
                />
                <span className="material-symbols-outlined" style={styles.searchIcon}>search</span>
              </div>
              <div style={styles.listaSwitch}>
                <button style={listaVista === '1' ? styles.listaBtnActive : styles.listaBtn} onClick={() => setListaVista('1')}>Lista 1 <span style={styles.listaSub}>(Minorista)</span></button>
                <button style={listaVista === '2' ? styles.listaBtnActive : styles.listaBtn} onClick={() => setListaVista('2')}>Lista 2 <span style={styles.listaSub}>(Mayorista)</span></button>
              </div>
            </div>
            <div style={styles.filtersRow}>
              <select value={filtroRubro} onChange={(e) => { setFiltroRubro(e.target.value); setPagina(1); }} style={styles.filterSelect}>
                <option value="">Todos los Rubros</option>
                {rubros.map((r) => <option key={r.id_rubro} value={r.id_rubro}>{r.nombre}</option>)}
              </select>
              <select value={filtroStock} onChange={(e) => { setFiltroStock(e.target.value); setPagina(1); }} style={styles.filterSelect}>
                <option value="">Estado de Stock: Todo</option>
                <option value="critico">Stock Crítico (≤ 5)</option>
                <option value="agotado">Sin Stock (0)</option>
              </select>
              <span style={styles.mostrando}>Mostrando {paginados.length} de {productosFiltrados.length}</span>
            </div>

            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>CÓDIGO</th>
                    <th style={styles.th}>PRODUCTO / RUBRO</th>
                    {listaVista === '1' ? (
                      <>
                        <th style={styles.thActive}>P. LISTA 1</th>
                        <th style={styles.thDim}>P. LISTA 2</th>
                      </>
                    ) : (
                      <>
                        <th style={styles.thDim}>P. LISTA 1</th>
                        <th style={styles.thActive}>P. LISTA 2</th>
                      </>
                    )}
                    <th style={styles.th}>STOCK</th>
                    <th style={styles.th} align="right">ACCIONES</th>
                  </tr>
                </thead>
                <tbody>
                  {paginados.length === 0 ? (
                    <tr><td colSpan="6" style={styles.tdEmpty}>Sin productos que coincidan con los filtros.</td></tr>
                  ) : (
                    paginados.map((p) => {
                      const stock = Number(p.stock) || 0;
                      const unidad = p.es_variable ? 'kg' : 'un.';
                      const stockBadge =
                        stock <= 0 ? { text: `${stock} ${unidad} (Agotado)`, style: styles.stockAgotado } :
                        stock <= 5 ? { text: `${stock} ${unidad} (Bajo)`, style: styles.stockBajo } :
                        { text: `${stock} ${unidad}`, style: styles.stockOk };
                      return (
                        <tr key={p.codigo_barras} style={styles.tr}>
                          <td style={styles.tdCode}>{p.codigo_barras}</td>
                          <td style={styles.td}>
                            <div style={styles.tdName}>{p.nombre}</div>
                            <div style={styles.tdRubro}>
                              {rubroNombre(p.id_rubro)}{p.es_variable ? ' • Pesable' : ''}
                              <span style={styles.tdEan}> EAN: {p.codigo_barras}</span>
                            </div>
                          </td>
                          <td style={listaVista === '1' ? styles.tdPrecioActive : styles.tdPrecio}>{fmtPeso(p.precio)}</td>
                          <td style={listaVista === '2' ? styles.tdPrecioActive : styles.tdPrecio}>{fmtPeso(p.precio_lista2 || 0)}</td>
                          <td style={styles.td}><span style={stockBadge.style}>{stockBadge.text}</span></td>
                          <td align="right" style={styles.td}>
                            <div style={styles.actions}>
                              <button onClick={() => handleEdit(p)} style={styles.editBtn} title="Editar"><span className="material-symbols-outlined" style={styles.actionIcon}>edit</span></button>
                              <button onClick={() => handleDelete(p.codigo_barras)} style={styles.deleteBtn} title="Eliminar"><span className="material-symbols-outlined" style={styles.actionIcon}>delete</span></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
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
          </div>
        </div>
      </main>

      {/* ===== FOOTER BAR ===== */}
      <footer style={styles.footbar}>
        <div style={styles.footKbdRow}>
          <span style={styles.footKbd}><b>F1</b> Buscar Producto</span>
          <span style={styles.footKbd}><b>F4</b> Emitir Ticket</span>
          <span style={styles.footKbd}><b>F5</b> Reimprimir</span>
          <span style={styles.footKbd}><b>F9</b> Nuevo Producto</span>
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
  main: { flex: 1, padding: '1.5rem', maxWidth: '1500px', width: '100%', margin: '0 auto' },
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
  layout: { display: 'grid', gridTemplateColumns: '400px 1fr', gap: '1.25rem', alignItems: 'start' },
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
  form: { display: 'flex', flexDirection: 'column', gap: '0.625rem' },
  field: { display: 'flex', flexDirection: 'column', gap: '0.3125rem', minWidth: 0, flex: 1 },
  fieldRow: { display: 'flex', gap: '0.625rem' },
  label: { fontSize: '0.6875rem', fontWeight: 600, color: 'var(--text-light)', textTransform: 'uppercase', letterSpacing: '0.03em' },
  inputWithIcon: { position: 'relative', display: 'flex', alignItems: 'center' },
  inputIcon: { position: 'absolute', left: '0.625rem', fontSize: '1.0625rem', color: 'var(--text-muted)', pointerEvents: 'none' },
  prefix: { position: 'absolute', left: '0.625rem', fontSize: '0.8125rem', color: 'var(--text-muted)', pointerEvents: 'none', fontWeight: 600 },
  input: {
    width: '100%', padding: '0.5rem 0.75rem', border: '1px solid var(--border)', borderRadius: '0.5rem',
    fontSize: '0.8125rem', outline: 'none', background: 'var(--bg-input)', color: 'var(--text)',
    boxSizing: 'border-box',
  },
  primaryBtnAction: {},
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
  listaSwitch: { display: 'inline-flex', background: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: '0.5rem', padding: '0.1875rem' },
  listaBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '0.3125rem 0.625rem',
    background: 'transparent', border: 'none', borderRadius: '0.375rem', fontSize: '0.75rem', fontWeight: 600,
    color: 'var(--text-light)', cursor: 'pointer',
  },
  listaBtnActive: {
    display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '0.3125rem 0.625rem',
    background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.375rem', fontSize: '0.75rem', fontWeight: 700,
    color: 'var(--primary)', cursor: 'pointer', boxShadow: '0 1px 3px var(--shadow-soft)',
  },
  listaSub: { fontSize: '0.625rem', fontWeight: 500, opacity: 0.7 },
  filtersRow: { display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' },
  filterSelect: {
    padding: '0.375rem 0.625rem', border: '1px solid var(--border)', borderRadius: '0.5rem',
    fontSize: '0.75rem', outline: 'none', background: 'var(--bg-input)', color: 'var(--text)', cursor: 'pointer',
  },
  mostrando: { marginLeft: 'auto', fontSize: '0.6875rem', color: 'var(--text-muted)' },
  tableWrap: { overflowX: 'auto', border: '1px solid var(--border)', borderRadius: '0.625rem' },
  table: { width: '100%', borderCollapse: 'collapse', minWidth: '720px' },
  th: {
    textAlign: 'left', fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em',
    color: 'var(--text-muted)', background: 'var(--bg-soft)', padding: '0.625rem 0.875rem',
    borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap',
  },
  thActive: {
    textAlign: 'left', fontSize: '0.6875rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em',
    color: 'var(--primary)', background: 'var(--bg-soft)', padding: '0.625rem 0.875rem',
    borderBottom: '2px solid var(--primary)', whiteSpace: 'nowrap',
  },
  thDim: {
    textAlign: 'left', fontSize: '0.6875rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em',
    color: 'var(--text-muted)', background: 'var(--bg-soft)', padding: '0.625rem 0.875rem',
    borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap', opacity: 0.75,
  },
  tr: { borderBottom: '1px solid var(--border)' },
  td: { fontSize: '0.8125rem', color: 'var(--text)', padding: '0.625rem 0.875rem', whiteSpace: 'nowrap' },
  tdCode: { fontSize: '0.8125rem', fontFamily: 'var(--font-mono)', color: 'var(--text)', padding: '0.625rem 0.875rem', whiteSpace: 'nowrap' },
  tdName: { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text)' },
  tdRubro: { fontSize: '0.6875rem', color: 'var(--text-muted)', marginTop: '0.125rem' },
  tdEan: { fontFamily: 'var(--font-mono)', color: 'var(--text-light)' },
  tdPrecio: { fontSize: '0.8125rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', padding: '0.625rem 0.875rem', whiteSpace: 'nowrap' },
  tdPrecioActive: { fontSize: '0.8125rem', fontFamily: 'var(--font-mono)', color: 'var(--text)', fontWeight: 700, padding: '0.625rem 0.875rem', whiteSpace: 'nowrap', background: 'var(--card-focus)' },
  stockOk: { fontSize: '0.8125rem', color: 'var(--text)' },
  stockBajo: { fontSize: '0.75rem', fontWeight: 700, color: 'var(--warning)', background: 'var(--warning-bg)', borderRadius: '999px', padding: '0.25rem 0.625rem' },
  stockAgotado: { fontSize: '0.75rem', fontWeight: 700, color: 'var(--error)', background: 'var(--error-bg)', borderRadius: '999px', padding: '0.25rem 0.625rem' },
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

export default GestionProductos;