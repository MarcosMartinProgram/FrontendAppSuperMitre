import React, { useState, useEffect, useRef, useCallback } from 'react';
import Slider from 'react-slick';
import 'slick-carousel/slick/slick.css';
import 'slick-carousel/slick/slick-theme.css';
import { rubrosAPI, productosAPI, mpAPI, pedidosOnlineAPI } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import QRModal from '../components/QRModal';
import gsap from 'gsap';

const Tienda = () => {
  const { user } = useAuth();
  const [rubros, setRubros] = useState([]);
  const [productos, setProductos] = useState([]);
  const [rubroSeleccionado, setRubroSeleccionado] = useState(null);
  const [carrito, setCarrito] = useState([]);
  const [procesando, setProcesando] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [tab, setTab] = useState('tienda');
  const [misPedidos, setMisPedidos] = useState([]);
  const [pedidosLoading, setPedidosLoading] = useState(false);
  const [pedidoDetalle, setPedidoDetalle] = useState(null);
  const containerRef = useRef(null);
  const titleRef = useRef(null);
  const carouselRef = useRef(null);
  const productsRef = useRef(null);
  const cartRef = useRef(null);
  const cartItemsRef = useRef(null);

  useEffect(() => {
    rubrosAPI.getAll().then(({ data }) => setRubros(data)).catch(console.error);
  }, []);

  useEffect(() => {
    if (rubroSeleccionado) {
      productosAPI.getByRubro(rubroSeleccionado)
        .then(({ data }) => setProductos(data))
        .catch(console.error);
    }
  }, [rubroSeleccionado]);

  useEffect(() => {
    if (productos.length > 0 && productsRef.current) {
      const cards = productsRef.current.querySelectorAll('.tienda-product-card');
      if (cards.length) {
        gsap.set(cards, { opacity: 0, y: 40, scale: 0.92 });
        gsap.to(cards, {
          opacity: 1, y: 0, scale: 1,
          stagger: 0.06, duration: 0.5, ease: 'power3.out',
        });
      }
    }
  }, [productos]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.set(titleRef.current, { opacity: 0, y: 30 });
      if (carouselRef.current) gsap.set(carouselRef.current, { opacity: 0, y: 20 });
      if (cartRef.current) gsap.set(cartRef.current, { opacity: 0, x: 30 });

      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.to(titleRef.current, { opacity: 1, y: 0, duration: 0.5 });
      if (carouselRef.current) tl.to(carouselRef.current, { opacity: 1, y: 0, duration: 0.4 }, '-=0.3');
      if (cartRef.current) tl.to(cartRef.current, { opacity: 1, x: 0, duration: 0.4 }, '-=0.2');
    }, containerRef);
    return () => ctx.revert();
  }, []);

  const total = carrito.reduce((acc, item) => acc + (parseFloat(item.precio) * (item.cantidad || 1)), 0);

  const agregarAlCarrito = useCallback((producto) => {
    setCarrito((prev) => {
      const existente = prev.find((p) => p.codigo_barras === producto.codigo_barras);
      if (existente) {
        return prev.map((p) =>
          p.codigo_barras === producto.codigo_barras
            ? { ...p, cantidad: (p.cantidad || 1) + 1 }
            : p
        );
      }
      return [...prev, { ...producto, cantidad: 1 }];
    });

    if (cartRef.current) {
      gsap.fromTo(cartRef.current, { scale: 0.97 }, { scale: 1, duration: 0.3, ease: 'back.out(1.7)' });
    }
  }, []);

  const cambiarCantidad = useCallback((codigo, delta) => {
    setCarrito((prev) =>
      prev.map((p) => {
        if (p.codigo_barras !== codigo) return p;
        const nuevaCant = (p.cantidad || 1) + delta;
        return nuevaCant > 0 ? { ...p, cantidad: nuevaCant } : p;
      }).filter((p) => (p.cantidad || 1) > 0)
    );
  }, []);

  const quitarDelCarrito = useCallback((codigo) => {
    if (cartItemsRef.current) {
      const items = cartItemsRef.current.querySelectorAll('.cart-item');
      const idx = carrito.findIndex((p) => p.codigo_barras === codigo);
      if (items[idx]) {
        gsap.to(items[idx], {
          x: -30, opacity: 0, height: 0, padding: 0, margin: 0,
          duration: 0.3, ease: 'power2.in',
          onComplete: () => setCarrito((prev) => prev.filter((p) => p.codigo_barras !== codigo)),
        });
        return;
      }
    }
    setCarrito((prev) => prev.filter((p) => p.codigo_barras !== codigo));
  }, [carrito]);

  const finalizarCompra = async () => {
    if (carrito.length === 0 || procesando) return;
    setProcesando(true);
    try {
      const { data } = await mpAPI.crearPreferencia(carrito);
      if (data.init_point) {
        window.location.href = data.init_point;
      } else {
        alert('No se pudo iniciar el pago. Intentá de nuevo.');
      }
    } catch (err) {
      console.error('Error al crear preferencia:', err);
      alert('Error al procesar el pago. Intentá más tarde.');
    } finally {
      setProcesando(false);
    }
  };

  const handlePagoAprobado = (pagoData) => {
    setShowQRModal(false);
    setCarrito([]);
    alert('¡Pago aprobado! Tu compra fue registrada.');
  };

  const handleCancelarQR = () => {
    setShowQRModal(false);
  };

  const fetchMisPedidos = useCallback(async () => {
    if (!user?.id) return;
    setPedidosLoading(true);
    try {
      const { data } = await pedidosOnlineAPI.getMisPedidos(user.id);
      setMisPedidos(data);
    } catch (err) {
      console.error('Error cargando pedidos:', err);
    } finally {
      setPedidosLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (tab === 'pedidos') fetchMisPedidos();
  }, [tab, fetchMisPedidos]);

  const productosFiltrados = busqueda.trim()
    ? productos.filter((p) => p.nombre.toLowerCase().includes(busqueda.toLowerCase()))
    : productos;

  const sliderSettings = {
    dots: true,
    infinite: rubros.length > 3,
    speed: 400,
    slidesToShow: Math.min(rubros.length, 4),
    slidesToScroll: 1,
    responsive: [
      { breakpoint: 768, settings: { slidesToShow: 2 } },
      { breakpoint: 480, settings: { slidesToShow: 1 } },
    ],
  };

  return (
    <div style={styles.page} ref={containerRef} className="tienda-layout">
      <h1 style={styles.title} ref={titleRef}>Tienda</h1>

      {/* TABS */}
      <div style={styles.tabBar}>
        <button
          onClick={() => { setTab('tienda'); setPedidoDetalle(null); }}
          style={{ ...styles.tabBtn, ...(tab === 'tienda' ? styles.tabBtnActive : {}) }}
        >
          🛍️ Productos
        </button>
        <button
          onClick={() => { setTab('pedidos'); setPedidoDetalle(null); }}
          style={{ ...styles.tabBtn, ...(tab === 'pedidos' ? styles.tabBtnActive : {}) }}
        >
          📦 Mis Pedidos
        </button>
      </div>

      {tab === 'tienda' && (
        <>
          {/* RUBROS */}
          {rubros.length > 0 && (
            <div style={styles.carouselWrap} ref={carouselRef}>
              <Slider {...sliderSettings}>
                {rubros.map((rubro) => (
                  <div key={rubro.id_rubro} style={{ padding: '0 0.5rem' }}>
                    <button
                      onClick={() => setRubroSeleccionado(rubro.id_rubro)}
                      style={{
                        ...styles.rubroCard,
                        ...(rubroSeleccionado === rubro.id_rubro ? styles.rubroActive : {}),
                      }}
                    >
                      {rubro.nombre}
                    </button>
                  </div>
                ))}
              </Slider>
            </div>
          )}

          {/* COLUMNA IZQUIERDA - Productos */}
          <div style={styles.leftCol}>
            {rubroSeleccionado ? (
          <>
            <div style={styles.searchBar}>
              <input
                type="text"
                placeholder="Buscar producto..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                style={styles.searchInput}
              />
            </div>
            <div style={styles.productGrid} ref={productsRef}>
              {productosFiltrados.length === 0 ? (
                <p style={styles.empty}>No hay productos{busqueda ? ' que coincidan' : ' en esta categoría'}</p>
              ) : (
                productosFiltrados.map((producto) => {
                  const enCarrito = carrito.find((p) => p.codigo_barras === producto.codigo_barras);
                  return (
                    <div key={producto.codigo_barras} style={styles.productCard} className="tienda-product-card">
                      {producto.imagen_url ? (
                        <img src={producto.imagen_url} alt={producto.nombre} style={styles.productImg}
                          onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }} />
                      ) : null}
                      <div style={{
                        ...styles.imgPlaceholder,
                        display: producto.imagen_url ? 'none' : 'flex',
                      }}>📦</div>
                      <div style={styles.productBody}>
                        <h3 style={styles.productName}>{producto.nombre}</h3>
                        <p style={styles.productPrice}>${parseFloat(producto.precio).toFixed(2)}</p>
                        {enCarrito ? (
                          <div style={styles.qtyControl}>
                            <button onClick={() => cambiarCantidad(producto.codigo_barras, -1)} style={styles.qtyBtn}>−</button>
                            <span style={styles.qtyValue}>{enCarrito.cantidad}</span>
                            <button onClick={() => cambiarCantidad(producto.codigo_barras, 1)} style={styles.qtyBtn}>+</button>
                          </div>
                        ) : (
                          <button onClick={() => agregarAlCarrito(producto)} style={styles.addBtn}>
                            Agregar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : (
          <p style={styles.selectCategory}>Elegí una categoría para ver los productos</p>
        )}
      </div>

      {/* COLUMNA DERECHA - Carrito */}
      <div style={styles.cartSection} ref={cartRef}>
        <h2 style={styles.cartTitle}>
          🛒 Carrito
          {carrito.length > 0 && <span style={styles.cartBadge}>{carrito.reduce((a, p) => a + (p.cantidad || 1), 0)}</span>}
        </h2>
        {carrito.length === 0 ? (
          <p style={styles.empty}>Agregá productos para empezar</p>
        ) : (
          <>
            <div style={styles.cartItems} ref={cartItemsRef}>
              {carrito.map((item) => (
                <div key={item.codigo_barras} style={styles.cartItem} className="cart-item">
                  <div style={styles.cartItemLeft}>
                    <p style={styles.cartItemName}>{item.nombre}</p>
                    <p style={styles.cartItemDetail}>
                      {item.cantidad || 1} x ${parseFloat(item.precio).toFixed(2)}
                    </p>
                  </div>
                  <div style={styles.cartItemRight}>
                    <span style={styles.cartItemTotal}>
                      ${((item.cantidad || 1) * parseFloat(item.precio)).toFixed(2)}
                    </span>
                    <button onClick={() => quitarDelCarrito(item.codigo_barras)} style={styles.removeBtn}>✕</button>
                  </div>
                </div>
              ))}
            </div>
            <div style={styles.cartTotal}>
              <span>Total</span>
              <span style={styles.totalAmount}>${total.toFixed(2)}</span>
            </div>
            <div style={styles.paymentBtns}>
              <button
                onClick={() => setShowQRModal(true)}
                style={styles.qrBtn}
              >
                Pagar con QR
              </button>
              <button
                onClick={finalizarCompra}
                style={{ ...styles.checkoutBtn, opacity: procesando ? 0.6 : 1 }}
                disabled={procesando}
              >
                {procesando ? 'Procesando...' : 'Pagar con MercadoPago'}
              </button>
            </div>
            <p style={styles.mpNote}>Elegí tu método de pago preferido</p>
          </>
        )}
      </div>

      {showQRModal && (
        <QRModal
          total={total}
          productos={carrito}
          onPagoAprobado={handlePagoAprobado}
          onCancelar={handleCancelarQR}
          usuario={user}
        />
      )}
        </>
      )}

      {tab === 'pedidos' && (
        <div style={styles.pedidosSection}>
          {pedidosLoading ? (
            <p style={styles.empty}>Cargando pedidos...</p>
          ) : pedidoDetalle ? (
            <div style={styles.pedidoDetalleCard}>
              <button onClick={() => setPedidoDetalle(null)} style={styles.backBtn}>← Volver a mis pedidos</button>
              <h3 style={styles.pedidoDetalleTitle}>Pedido #{pedidoDetalle.id_pedido}</h3>
              <div style={styles.pedidoDetalleMeta}>
                <span>{new Date(pedidoDetalle.created_at).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                <span style={{ ...styles.estadoBadge, ...(pedidoDetalle.estado === 'entregado' ? styles.estadoEntregado : pedidoDetalle.estado === 'cancelado' ? styles.estadoCancelado : styles.estadoPendiente) }}>
                  {pedidoDetalle.estado === 'pendiente' ? 'Pendiente' : pedidoDetalle.estado === 'en_preparacion' ? 'En preparación' : pedidoDetalle.estado === 'entregado' ? 'Entregado' : 'Cancelado'}
                </span>
              </div>
              {pedidoDetalle.cliente_direccion && (
                <p style={styles.pedidoDireccion}>📍 {pedidoDetalle.cliente_direccion}</p>
              )}
              <div style={styles.pedidoDetalleItems}>
                {(Array.isArray(pedidoDetalle.items) ? pedidoDetalle.items : []).map((item, i) => (
                  <div key={i} style={styles.pedidoDetalleItem}>
                    <span>{item.cantidad}x {item.nombre}</span>
                    <span>${(item.precio * item.cantidad).toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div style={styles.pedidoDetalleTotal}>
                <span>Total</span>
                <span>${parseFloat(pedidoDetalle.total).toFixed(2)}</span>
              </div>
            </div>
          ) : misPedidos.length === 0 ? (
            <p style={styles.empty}>No tenés pedidos aún</p>
          ) : (
            <div style={styles.pedidosList}>
              {misPedidos.map((pedido) => (
                <div key={pedido.id_pedido} style={styles.pedidoCard} onClick={() => setPedidoDetalle(pedido)}>
                  <div style={styles.pedidoCardHeader}>
                    <span style={styles.pedidoCardId}>Pedido #{pedido.id_pedido}</span>
                    <span style={{ ...styles.estadoBadge, ...(pedido.estado === 'entregado' ? styles.estadoEntregado : pedido.estado === 'cancelado' ? styles.estadoCancelado : styles.estadoPendiente) }}>
                      {pedido.estado === 'pendiente' ? 'Pendiente' : pedido.estado === 'en_preparacion' ? 'En preparación' : pedido.estado === 'entregado' ? 'Entregado' : 'Cancelado'}
                    </span>
                  </div>
                  <p style={styles.pedidoCardDate}>{new Date(pedido.created_at).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                  <p style={styles.pedidoCardItems}>{(Array.isArray(pedido.items) ? pedido.items : []).map(i => `${i.cantidad}x ${i.nombre}`).join(', ')}</p>
                  <p style={styles.pedidoCardTotal}>${parseFloat(pedido.total).toFixed(2)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showQRModal && (
        <QRModal
          total={total}
          productos={carrito}
          onPagoAprobado={handlePagoAprobado}
          onCancelar={handleCancelarQR}
          usuario={user}
        />
      )}
    </div>
  );
};

const styles = {
  page: { padding: '1.5rem', maxWidth: '1100px', margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 340px', gap: '1.5rem', alignItems: 'start' },
  title: { gridColumn: '1 / -1', fontSize: '1.5rem', fontWeight: '700', color: 'var(--text)', marginBottom: '0.5rem' },
  carouselWrap: { gridColumn: '1 / -1', marginBottom: '1rem', padding: '0 0.5rem' },
  rubroCard: {
    width: '100%', padding: '1rem', background: 'var(--card)', border: '2px solid var(--border)',
    borderRadius: '20px', cursor: 'pointer', fontWeight: '600', fontSize: '0.9375rem',
    color: 'var(--text)', transition: 'all 0.2s ease', textAlign: 'center',
  },
  rubroActive: { borderColor: 'var(--primary)', background: 'var(--bg-soft)', color: 'var(--primary)' },
  leftCol: {},
  searchBar: { marginBottom: '1rem' },
  searchInput: {
    width: '100%', padding: '0.7rem 1rem', border: '2px solid var(--border)',
    borderRadius: '14px', fontSize: '0.875rem', outline: 'none', background: 'var(--card)',
  },
  productGrid: {
    display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
    gap: '1rem',
  },
  productCard: {
    background: 'var(--card)', borderRadius: '14px', border: '1px solid var(--border)',
    overflow: 'hidden', transition: 'box-shadow 0.2s ease',
  },
  productImg: { width: '100%', height: '180px', objectFit: 'contain', background: 'var(--bg-input)', padding: '0.5rem' },
  imgPlaceholder: {
    width: '100%', height: '180px', background: 'var(--border)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem',
  },
  productBody: { padding: '0.85rem' },
  productName: { fontSize: '0.85rem', fontWeight: '600', color: 'var(--text)', marginBottom: '0.25rem', lineHeight: '1.3' },
  productPrice: { fontSize: '1rem', fontWeight: '700', color: 'var(--primary)', marginBottom: '0.6rem' },
  addBtn: {
    width: '100%', padding: '0.45rem', background: 'var(--primary-grad)',
    color: 'white', border: 'none', borderRadius: '14px', fontWeight: '600',
    fontSize: '0.8rem', cursor: 'pointer',
  },
  qtyControl: {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem',
    background: 'var(--bg-soft)', borderRadius: '14px', padding: '0.35rem',
  },
  qtyBtn: {
    width: '30px', height: '30px', borderRadius: '14px', border: '1.5px solid var(--border)',
    background: 'var(--card)', color: 'var(--primary)', fontWeight: '700', fontSize: '1rem', cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  qtyValue: { fontWeight: '700', fontSize: '0.9rem', color: 'var(--primary)', minWidth: '20px', textAlign: 'center' },
  selectCategory: { gridColumn: '1', color: 'var(--text-light)', fontSize: '0.9rem', textAlign: 'center', padding: '3rem 0' },
  empty: { color: 'var(--text-light)', fontSize: '0.85rem', textAlign: 'center', padding: '2rem' },

  /* CARRITO */
  cartSection: {
    background: 'var(--card)', borderRadius: '20px', border: '1px solid var(--border)',
    padding: '1.25rem', position: 'sticky', top: '80px',
  },
  cartTitle: {
    fontSize: '1rem', fontWeight: '700', color: 'var(--text)', marginBottom: '0.75rem',
    display: 'flex', alignItems: 'center', gap: '0.5rem',
  },
  cartBadge: {
    background: 'var(--primary)', color: 'white', borderRadius: '999px',
    fontSize: '0.7rem', fontWeight: '700', padding: '0.15rem 0.5rem',
    minWidth: '20px', textAlign: 'center',
  },
  cartItems: { display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '0.75rem', maxHeight: '300px', overflowY: 'auto' },
  cartItem: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '0.6rem 0.7rem', background: 'var(--bg-input)', borderRadius: '10px',
  },
  cartItemLeft: { flex: 1, minWidth: 0 },
  cartItemName: { fontWeight: '600', fontSize: '0.8rem', color: 'var(--text)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  cartItemDetail: { fontSize: '0.7rem', color: 'var(--text-light)', margin: '0.1rem 0 0' },
  cartItemRight: { display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 },
  cartItemTotal: { fontWeight: '700', fontSize: '0.8rem', color: 'var(--text)' },
  removeBtn: {
    width: '22px', height: '22px', borderRadius: '6px', border: 'none',
    background: 'var(--error-bg)', color: 'var(--error)', fontSize: '0.65rem', cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  cartTotal: {
    display: 'flex', justifyContent: 'space-between', padding: '0.6rem 0',
    borderTop: '2px solid var(--border)', fontWeight: '700', fontSize: '1rem', color: 'var(--text)',
  },
  totalAmount: { color: 'var(--primary)', fontSize: '1.1rem' },
  paymentBtns: {
    display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem',
  },
  qrBtn: {
    width: '100%', padding: '0.7rem', background: 'var(--card)',
    color: 'var(--primary)', border: '2px solid var(--primary)', borderRadius: '14px',
    fontWeight: '700', fontSize: '0.875rem', cursor: 'pointer',
    transition: 'all 0.3s ease',
  },
  checkoutBtn: {
    width: '100%', padding: '0.7rem', background: 'linear-gradient(135deg, #009ee3, #007eb5)',
    color: 'white', border: 'none', borderRadius: '14px', fontWeight: '700',
    fontSize: '0.875rem', cursor: 'pointer',
    boxShadow: '0 4px 16px rgba(0,158,227,0.3)',
  },
  mpNote: {
    fontSize: '0.7rem', color: 'var(--text-light)', textAlign: 'center', marginTop: '0.4rem',
  },

  /* TABS */
  tabBar: {
    gridColumn: '1 / -1', display: 'flex', gap: '0.5rem', marginBottom: '0.5rem',
  },
  tabBtn: {
    flex: 1, padding: '0.75rem', background: 'var(--card)', border: '2px solid var(--border)',
    borderRadius: '14px', fontWeight: '600', fontSize: '0.9375rem', cursor: 'pointer',
    color: 'var(--text-light)', transition: 'all 0.2s ease',
  },
  tabBtnActive: {
    borderColor: 'var(--primary)', background: 'var(--bg-soft)', color: 'var(--primary)',
  },

  /* MIS PEDIDOS */
  pedidosSection: { gridColumn: '1 / -1' },
  pedidosList: { display: 'flex', flexDirection: 'column', gap: '0.75rem' },
  pedidoCard: {
    background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)',
    padding: '1rem 1.25rem', cursor: 'pointer', transition: 'box-shadow 0.2s ease',
  },
  pedidoCardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' },
  pedidoCardId: { fontWeight: '700', fontSize: '0.9375rem', color: 'var(--text)' },
  pedidoCardDate: { fontSize: '0.8rem', color: 'var(--text-light)', margin: '0 0 0.25rem' },
  pedidoCardItems: { fontSize: '0.8125rem', color: 'var(--text)', margin: '0 0 0.25rem', lineHeight: '1.4' },
  pedidoCardTotal: { fontWeight: '700', fontSize: '1rem', color: 'var(--primary)', margin: 0 },
  estadoBadge: {
    fontSize: '0.7rem', fontWeight: '600', padding: '0.2rem 0.6rem',
    borderRadius: '999px', textTransform: 'uppercase',
  },
  estadoPendiente: { background: 'var(--warn-bg)', color: 'var(--warn-text)' },
  estadoEntregado: { background: 'var(--success-bg)', color: 'var(--success)' },
  estadoCancelado: { background: 'var(--error-bg)', color: 'var(--error)' },

  /* DETALLE PEDIDO */
  pedidoDetalleCard: {
    background: 'var(--card)', borderRadius: '20px', border: '1px solid var(--border)',
    padding: '1.5rem',
  },
  pedidoDetalleTitle: { fontSize: '1.125rem', fontWeight: '700', color: 'var(--text)', margin: '0.75rem 0 0.5rem' },
  pedidoDetalleMeta: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', fontSize: '0.8125rem', color: 'var(--text-light)' },
  pedidoDireccion: { fontSize: '0.8125rem', color: 'var(--text-light)', margin: '0 0 0.75rem' },
  pedidoDetalleItems: { borderTop: '1px solid var(--border)', paddingTop: '0.75rem' },
  pedidoDetalleItem: { display: 'flex', justifyContent: 'space-between', padding: '0.35rem 0', fontSize: '0.875rem', color: 'var(--text)' },
  pedidoDetalleTotal: {
    display: 'flex', justifyContent: 'space-between', borderTop: '2px solid var(--border)',
    paddingTop: '0.75rem', marginTop: '0.5rem', fontWeight: '700', fontSize: '1rem', color: 'var(--text)',
  },
  backBtn: {
    background: 'none', border: 'none', color: 'var(--primary)', fontWeight: '600',
    fontSize: '0.875rem', cursor: 'pointer', padding: 0,
  },
};

export default Tienda;
