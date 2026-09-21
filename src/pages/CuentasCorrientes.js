import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { clientesAPI, ticketsAPI } from '../services/api';
import WhatsAppButton from '../components/WhatsAppButton';
import ThemeSwitch from '../components/ThemeSwitch';

const initialClienteForm = {
  nombre: '',
  email: '',
  telefono: '',
  direccion: '',
  es_cuenta_corriente: true,
  limite_credito: '',
};

const fmtPeso = (n) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 2 }).format(n || 0);

const formatFecha = (iso) => {
  try {
    const d = new Date(iso);
    const mes = d.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' }).replace(/^\w/, (c) => c.toUpperCase());
    const hora = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    return `${mes} ${hora}`;
  } catch {
    return '';
  }
};

const CuentasCorrientes = () => {
  const navigate = useNavigate();
  const [clientes, setClientes] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [filtroCC, setFiltroCC] = useState('todos');
  const [clienteSeleccionado, setClienteSeleccionado] = useState(null);
  const [ticketsPendientes, setTicketsPendientes] = useState([]);
  const [ticketsSeleccionados, setTicketsSeleccionados] = useState([]);
  const [montoPago, setMontoPago] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [cargandoTickets, setCargandoTickets] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [clienteForm, setClienteForm] = useState(initialClienteForm);
  const [guardandoCliente, setGuardandoCliente] = useState(false);
  const [whatsappData, setWhatsappData] = useState(null);
  const [editingCliente, setEditingCliente] = useState(null);
  const [showAsociar, setShowAsociar] = useState(false);
  const [busquedaTickets, setBusquedaTickets] = useState('');
  const [ticketsDisponibles, setTicketsDisponibles] = useState([]);
  const [cargandoDisponibles, setCargandoDisponibles] = useState(false);
  const [asociandoTicket, setAsociandoTicket] = useState(null);
  const [saldando, setSaldando] = useState(false);
  const [showPago, setShowPago] = useState(false);
  const [showHistorial, setShowHistorial] = useState(false);
  const [movimientos, setMovimientos] = useState([]);
  const [pagina, setPagina] = useState(1);
  const [tamPagina, setTamPagina] = useState(10);
  const searchRef = useRef(null);

  const token = localStorage.getItem('authToken');
  let user = null;
  try { if (token) user = jwtDecode(token); } catch {}

  useEffect(() => {
    clientesAPI.getAll()
      .then(({ data }) => setClientes(data))
      .catch(console.error);
  }, []);

  const cargarTicketsPendientes = useCallback(async (idCliente) => {
    setCargandoTickets(true);
    try {
      const { data } = await clientesAPI.getTicketsPendientes(idCliente);
      setTicketsPendientes(data);
      setTicketsSeleccionados([]);
    } catch (err) {
      console.error('Error al cargar tickets:', err);
      setTicketsPendientes([]);
    } finally {
      setCargandoTickets(false);
    }
  }, []);

  const cargarResumen = useCallback(async (idCliente) => {
    try {
      const { data } = await clientesAPI.getResumen(idCliente);
      setMovimientos(data.movimientos || []);
    } catch (err) {
      console.error('Error al cargar resumen:', err);
      setMovimientos([]);
    }
  }, []);

  const seleccionarCliente = useCallback((cliente) => {
    setClienteSeleccionado(cliente);
    setMontoPago('');
    setDescripcion('');
    setTicketsSeleccionados([]);
    setShowAsociar(false);
    setBusquedaTickets('');
    setTicketsDisponibles([]);
    setMovimientos([]);
    if (cliente.es_cuenta_corriente) {
      cargarTicketsPendientes(cliente.id_cliente);
      cargarResumen(cliente.id_cliente);
    }
  }, [cargarTicketsPendientes, cargarResumen]);

  const buscarTicketsDisponibles = useCallback(async (q) => {
    setBusquedaTickets(q);
    if (q.length < 1) {
      setTicketsDisponibles([]);
      return;
    }
    setCargandoDisponibles(true);
    try {
      const { data } = await ticketsAPI.getDisponibles({ busqueda: q, limite: 10 });
      setTicketsDisponibles(data.tickets || data || []);
    } catch (err) {
      console.error('Error al buscar tickets:', err);
      setTicketsDisponibles([]);
    } finally {
      setCargandoDisponibles(false);
    }
  }, []);

  const asociarTicket = useCallback(async (ticket) => {
    if (!clienteSeleccionado) return;
    setAsociandoTicket(ticket.id_ticket);
    try {
      await clientesAPI.asociarTicket(clienteSeleccionado.id_cliente, {
        id_ticket: ticket.id_ticket,
        descripcion: `Ticket #${ticket.id_ticket} asociado manualmente`,
      });
      await cargarTicketsPendientes(clienteSeleccionado.id_cliente);
      const { data: clienteActualizado } = await clientesAPI.getById(clienteSeleccionado.id_cliente);
      setClienteSeleccionado(clienteActualizado.cliente || clienteActualizado);
      setTicketsDisponibles((prev) => prev.filter((t) => t.id_ticket !== ticket.id_ticket));
      setBusquedaTickets('');
      cargarResumen(clienteSeleccionado.id_cliente);
    } catch (err) {
      console.error('Error al asociar ticket:', err);
      alert(err.response?.data?.error || 'Error al asociar el ticket');
    } finally {
      setAsociandoTicket(null);
    }
  }, [clienteSeleccionado, cargarTicketsPendientes, cargarResumen]);

  const saldarCuenta = useCallback(async () => {
    if (!clienteSeleccionado) return;
    if (!window.confirm(`¿Saldar la cuenta de ${clienteSeleccionado.nombre}? Se pondrá el saldo en $0.`)) return;
    setSaldando(true);
    try {
      await clientesAPI.saldar(clienteSeleccionado.id_cliente, {
        descripcion: 'Saldado manual desde Cuentas Corrientes',
      });
      const { data: clienteActualizado } = await clientesAPI.getById(clienteSeleccionado.id_cliente);
      setClienteSeleccionado(clienteActualizado.cliente || clienteActualizado);
      setClientes((prev) => prev.map((c) =>
        c.id_cliente === clienteSeleccionado.id_cliente
          ? { ...c, saldo_cuenta_corriente: 0 }
          : c
      ));
      setTicketsPendientes([]);
      cargarResumen(clienteSeleccionado.id_cliente);
    } catch (err) {
      console.error('Error al saldar cuenta:', err);
      alert(err.response?.data?.error || 'Error al saldar la cuenta');
    } finally {
      setSaldando(false);
    }
  }, [clienteSeleccionado, cargarResumen]);

  const toggleTicket = useCallback((idTicket) => {
    setTicketsSeleccionados((prev) =>
      prev.includes(idTicket) ? prev.filter((id) => id !== idTicket) : [...prev, idTicket]
    );
  }, []);

  const seleccionarTodos = useCallback(() => {
    const todos = ticketsPendientes.map((t) => t.id_ticket);
    setTicketsSeleccionados(todos);
    const total = ticketsPendientes.reduce((acc, t) => acc + t.total, 0);
    setMontoPago(total.toFixed(2));
  }, [ticketsPendientes]);

  const deseleccionarTodos = useCallback(() => {
    setTicketsSeleccionados([]);
    setMontoPago('');
  }, []);

  const totalSeleccionado = ticketsPendientes
    .filter((t) => ticketsSeleccionados.includes(t.id_ticket))
    .reduce((acc, t) => acc + t.total, 0);

  const registrarPago = useCallback(async () => {
    const monto = parseFloat(montoPago);
    if (!monto || monto <= 0) {
      alert('Ingresá un monto válido');
      return;
    }
    if (ticketsSeleccionados.length === 0) {
      alert('Seleccioná al menos un ticket para pagar');
      return;
    }

    setProcesando(true);
    try {
      const { data } = await clientesAPI.registrarPago(clienteSeleccionado.id_cliente, {
        monto,
        descripcion: descripcion || `Pago de ${clienteSeleccionado.nombre}`,
        tickets_pagados: ticketsSeleccionados,
      });

      const comprobante = generarComprobante(
        clienteSeleccionado,
        monto,
        data.saldo_anterior,
        data.saldo_actual,
        ticketsSeleccionados,
        ticketsPendientes,
        data.numeroRecibo
      );
      imprimirComprobante(comprobante);

      if (clienteSeleccionado.telefono) {
        const ticketsInfo = ticketsPendientes.filter((t) => ticketsSeleccionados.includes(t.id_ticket));
        const ticketsLines = ticketsInfo.map(t => `• Ticket #${t.id_ticket} - $${parseFloat(t.total).toFixed(2)}`).join('\n');
        const mensaje = `✅ *Super Mitre* - Comprobante de Pago\n\nCliente: ${clienteSeleccionado.nombre}\nRecibo: ${data.numeroRecibo}\n\nTickets pagados:\n${ticketsLines}\n\n💵 Pago: $${monto.toFixed(2)}\n📈 Saldo anterior: $${data.saldo_anterior.toFixed(2)}\n📉 Nuevo saldo: $${data.saldo_actual.toFixed(2)}\n\n¡Gracias!`;
        setWhatsappData({ telefono: clienteSeleccionado.telefono, mensaje });
      } else {
        setWhatsappData(null);
      }

      const clienteActualizado = { ...clienteSeleccionado, saldo_cuenta_corriente: data.saldo_actual };
      setClienteSeleccionado(clienteActualizado);
      setClientes((prev) => prev.map((c) => c.id_cliente === clienteActualizado.id_cliente ? clienteActualizado : c));
      setMontoPago('');
      setDescripcion('');
      setTicketsSeleccionados([]);

      await cargarTicketsPendientes(clienteSeleccionado.id_cliente);
      cargarResumen(clienteSeleccionado.id_cliente);
    } catch (err) {
      console.error('Error al registrar pago:', err);
      alert(err.response?.data?.error || 'Error al registrar el pago');
    } finally {
      setProcesando(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [montoPago, descripcion, ticketsSeleccionados, ticketsPendientes, clienteSeleccionado, cargarTicketsPendientes, cargarResumen]);

  const abrirCobranza = (cliente) => {
    const c = cliente || clienteSeleccionado;
    if (!c) {
      alert('Seleccioná un cliente de la tabla');
      return;
    }
    if (!clienteSeleccionado || clienteSeleccionado.id_cliente !== c.id_cliente) {
      seleccionarCliente(c);
    }
    setShowAsociar(false);
    setShowPago(true);
  };

  const abrirFormulario = () => {
    setEditingCliente(null);
    setClienteForm(initialClienteForm);
    setShowForm(true);
  };

  const abrirEditarCliente = (cliente) => {
    setEditingCliente(cliente);
    setClienteForm({
      nombre: cliente.nombre || '',
      email: cliente.email || '',
      telefono: cliente.telefono || '',
      direccion: cliente.direccion || '',
      es_cuenta_corriente: cliente.es_cuenta_corriente || false,
      limite_credito: cliente.limite_credito || '',
    });
    setShowForm(true);
  };

  const guardarCliente = async () => {
    if (!clienteForm.nombre.trim()) {
      alert('Ingresá el nombre del cliente');
      return;
    }
    setGuardandoCliente(true);
    try {
      const payload = {
        ...clienteForm,
        limite_credito: parseFloat(clienteForm.limite_credito) || 0,
      };
      if (editingCliente) {
        const { data } = await clientesAPI.update(editingCliente.id_cliente, payload);
        const clienteActualizado = data.cliente || data;
        setClientes((prev) => prev.map((c) => c.id_cliente === editingCliente.id_cliente ? clienteActualizado : c));
        if (clienteSeleccionado?.id_cliente === editingCliente.id_cliente) {
          setClienteSeleccionado(clienteActualizado);
        }
      } else {
        const { data } = await clientesAPI.create(payload);
        setClientes((prev) => [...prev, data]);
      }
      setShowForm(false);
      setEditingCliente(null);
      setClienteForm(initialClienteForm);
    } catch (err) {
      console.error('Error al guardar cliente:', err);
      alert(err.response?.data?.error || 'Error al guardar el cliente');
    } finally {
      setGuardandoCliente(false);
    }
  };

  const exportarCSV = () => {
    const filas = [
      ['Nombre', 'Email', 'Telefono', 'Direccion', 'Limite', 'Saldo', 'Estado'],
      ...clientesFiltrados.map((c) => [
        c.nombre,
        c.email || '',
        c.telefono || '',
        c.direccion || '',
        (parseFloat(c.limite_credito) || 0).toFixed(2),
        (parseFloat(c.saldo_cuenta_corriente) || 0).toFixed(2),
        (parseFloat(c.saldo_cuenta_corriente) || 0) > 0 ? 'Deudor' : 'Al dia',
      ]),
    ];
    const csv = '\ufeff' + filas.map((f) => f.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'balance-cuentas-corrientes.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const ccClientes = useMemo(() => clientes.filter((c) => c.es_cuenta_corriente), [clientes]);

  const kpis = useMemo(() => {
    const deudaActiva = ccClientes.filter((c) => parseFloat(c.saldo_cuenta_corriente || 0) > 0);
    const alDia = ccClientes.filter((c) => parseFloat(c.saldo_cuenta_corriente || 0) <= 0);
    const alLimite = ccClientes.filter((c) => {
      const lim = parseFloat(c.limite_credito || 0);
      return lim > 0 && parseFloat(c.saldo_cuenta_corriente || 0) >= lim;
    });
    const totalDeuda = deudaActiva.reduce((a, c) => a + parseFloat(c.saldo_cuenta_corriente || 0), 0);
    const totalLimite = ccClientes.reduce((a, c) => a + parseFloat(c.limite_credito || 0), 0);
    return {
      deudaActivaCount: deudaActiva.length,
      totalDeuda,
      alDiaCount: alDia.length,
      pctAlDia: ccClientes.length ? Math.round((alDia.length / ccClientes.length) * 100) : 0,
      totalLimite,
      alLimiteCount: alLimite.length,
    };
  }, [ccClientes]);

  const clientesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return ccClientes
      .filter((c) => {
        const matchTexto =
          !q ||
          c.nombre?.toLowerCase().includes(q) ||
          c.email?.toLowerCase().includes(q) ||
          c.telefono?.includes(q);
        const saldo = parseFloat(c.saldo_cuenta_corriente || 0);
        const lim = parseFloat(c.limite_credito || 0);
        const matchPill =
          filtroCC === 'todos' ? true :
          filtroCC === 'deuda' ? saldo > 0 :
          filtroCC === 'aldia' ? saldo <= 0 :
          (lim > 0 && saldo >= lim);
        return matchTexto && matchPill;
      })
      .sort((a, b) => parseFloat(b.saldo_cuenta_corriente || 0) - parseFloat(a.saldo_cuenta_corriente || 0));
  }, [ccClientes, busqueda, filtroCC]);

  const totalPaginas = Math.max(1, Math.ceil(clientesFiltrados.length / tamPagina));
  const paginaSegura = Math.min(pagina, totalPaginas);
  const paginados = clientesFiltrados.slice((paginaSegura - 1) * tamPagina, paginaSegura * tamPagina);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'F1') { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'F2') {
        e.preventDefault();
        setEditingCliente(null);
        setClienteForm(initialClienteForm);
        setShowForm(true);
      }
      if (e.key === 'F4') { e.preventDefault(); navigate('/ventas'); }
      if (e.key === 'Escape') {
        if (showForm || showPago || showAsociar || showHistorial) {
          setShowForm(false);
          setShowPago(false);
          setShowAsociar(false);
          setShowHistorial(false);
        } else if (clienteSeleccionado) {
          setClienteSeleccionado(null);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, showForm, showPago, showAsociar, showHistorial, clienteSeleccionado]);

  const iniciales = (user?.nombre || 'MM').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const clientIniciales = (nombre) => (nombre || 'CC').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const irCaja = () => navigate('/ventas');

  const estadoBadge = (c) => {
    const deudor = parseFloat(c.saldo_cuenta_corriente || 0) > 0;
    return deudor
      ? { text: 'Deudor', style: styles.badgeDeudor, dot: '#E53935', deco: styles.pillDeudor }
      : { text: 'Al día', style: styles.badgeAlDia, dot: '#10B981', deco: styles.pillAlDia };
  };

  const renderLedger = (lista) =>
    lista.length === 0 ? (
      <div style={styles.emptyText}>Sin movimientos registrados todavía.</div>
    ) : (
      lista.map((mov) => {
        const esPago = mov.tipo_movimiento === 'pago';
        const icon = esPago ? 'payments' : 'shopping_cart';
        const title = mov.descripcion || (esPago ? 'Cobranza / Pago de Cuenta' : 'Compra en POS');
        const sub = esPago
          ? (mov.numero_recibo ? `Recibo ${mov.numero_recibo}` : 'Pago a cuenta')
          : 'Compra registrada';
        return (
          <div key={mov.id_movimiento} style={styles.movCard}>
            <div style={styles.movTop}>
              <div style={styles.movLeft}>
                <span style={esPago ? styles.movIconCredit : styles.movIconDebit} className="material-symbols-outlined">{icon}</span>
                <div>
                  <div style={styles.movTitle}>{title}</div>
                  <div style={styles.movSub}>{sub}</div>
                </div>
              </div>
              <div style={styles.movRight}>
                <div style={esPago ? styles.movAmountCredit : styles.movAmountDebit}>
                  {esPago ? '−' : '+'} {fmtPeso(mov.monto)}
                </div>
                <div style={styles.movDate}>{formatFecha(mov.fecha)}</div>
              </div>
            </div>
            <div style={styles.movDivider}>
              <span style={styles.movSaldoLabel}>Saldo Acumulado:</span>
              <span style={styles.movSaldoValue}>{fmtPeso(mov.saldo_actual)}</span>
            </div>
          </div>
        );
      })
    );

  const generarComprobante = (cliente, monto, saldoAnt, saldoNue, ticketsIds, tickets, nroRecibo) => {
    const ahora = new Date();
    const fecha = ahora.toLocaleDateString('es-AR');
    const hora = ahora.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    const ticketsInfo = tickets.filter((t) => ticketsIds.includes(t.id_ticket));

    return `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<style>
  @page { size: 80mm auto; margin: 0; }
  @media print { html, body { width: 80mm; margin: 0; padding: 0; } body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Courier New', monospace; font-size: 12px; line-height: 1.3; width: 80mm; color: #000; background: #fff; }
  .ticket { width: 80mm; padding: 2mm 3mm; }
  .header { text-align: center; border-bottom: 1px dashed #000; padding-bottom: 2mm; margin-bottom: 2mm; }
  .header h1 { font-size: 14px; font-weight: bold; letter-spacing: 1px; margin-bottom: 1mm; }
  .header .sub { font-size: 10px; color: #333; }
  .info-line { display: flex; justify-content: space-between; font-size: 10px; margin-bottom: 1mm; }
  .badge { background: #000; color: #fff; padding: 1px 4px; font-size: 9px; font-weight: bold; }
  .divider { border-top: 1px dashed #000; margin: 2mm 0; }
  .item { margin-bottom: 1.5mm; }
  .item-name { font-weight: bold; font-size: 11px; }
  .item-detail { font-size: 10px; color: #333; display: flex; justify-content: space-between; }
  .totals { border-top: 1px dashed #000; padding-top: 2mm; margin-top: 2mm; }
  .total-line { display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 1mm; }
  .total-final { font-size: 14px; font-weight: bold; border-top: 1px solid #000; padding-top: 1mm; margin-top: 1mm; }
  .footer { text-align: center; border-top: 1px dashed #000; padding-top: 2mm; margin-top: 3mm; font-size: 10px; }
</style></head>
<body>
<div class="ticket">
  <div class="header">
    <h1>SUPER MITRE</h1>
    <div class="sub">Comprobante de Pago</div>
  </div>
  <div class="info-line"><span>Fecha: ${fecha}</span><span>Hora: ${hora}</span></div>
  <div class="info-line"><span class="badge">RECIBO DE PAGO</span></div>
  ${nroRecibo ? `<div class="info-line"><span>N° ${nroRecibo}</span></div>` : ''}
  <div class="divider"></div>
  <div class="info-line"><span>Cliente:</span><span>${cliente.nombre}</span></div>
  ${cliente.email ? `<div class="info-line"><span>Email:</span><span>${cliente.email}</span></div>` : ''}
  <div class="divider"></div>
  <div><strong style="font-size:11px;">Tickets cancelados:</strong></div>
  ${ticketsInfo.map((t) => `
  <div class="item">
    <div class="item-detail">
      <span>Ticket #${t.id_ticket} - ${new Date(t.fecha).toLocaleDateString('es-AR')}</span>
      <span>$${parseFloat(t.total).toFixed(2)}</span>
    </div>
  </div>`).join('')}
  <div class="totals">
    <div class="total-line"><span>Tickets cancelados (${ticketsInfo.length}):</span><span>$${totalSeleccionado.toFixed(2)}</span></div>
    <div class="total-line total-final"><span>PAGO RECIBIDO:</span><span>$${monto.toFixed(2)}</span></div>
    <div class="divider"></div>
    <div class="total-line"><span>Saldo anterior:</span><span>$${saldoAnt.toFixed(2)}</span></div>
    <div class="total-line"><span>Nuevo saldo:</span><span>$${saldoNue.toFixed(2)}</span></div>
  </div>
  <div class="footer">
    <p>¡Gracias por su pago!</p>
    <p>Super Mitre</p>
  </div>
</div>
</body></html>`;
  };

  const PRINT_SERVER = 'http://localhost:3210';

  const imprimirComprobante = async (html) => {
    try {
      const res = await fetch(`${PRINT_SERVER}/print`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html }),
        signal: AbortSignal.timeout(3000),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success) return;
      }
    } catch {
      // Servidor no disponible, continuar con fallback
    }

    const printWindow = window.open('', '_blank', 'width=320,height=600');
    if (printWindow) {
      printWindow.document.write(html);
      printWindow.document.close();
      setTimeout(() => { printWindow.print(); }, 500);
    } else {
      const blob = new Blob([html], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.click();
      URL.revokeObjectURL(url);
    }
  };

  const c = clienteSeleccionado;

  return (
    <div style={styles.root} className="cc-root">
      {/* ===== TOP BAR ===== */}
      <header style={styles.topbar} className="cc-topBar">
        <div style={styles.topLeft}>
          <button style={styles.brand} onClick={() => navigate('/panel')}>
            <span style={styles.brandIcon}>S</span>
            <span style={styles.brandTexts}>
              <span style={styles.brandTitle}>Super Mitre POS</span>
              <span style={styles.brandSub}>Caja #04 • Central</span>
            </span>
          </button>
          <nav style={styles.nav} className="cc-nav">
            <button style={styles.navItem} onClick={() => navigate('/panel')}>Panel</button>
            <button style={styles.navItem} onClick={irCaja}>Caja (F1)</button>
            <span style={styles.navItemActive}>Clientes CC</span>
            <button style={styles.navItem} onClick={() => navigate('/reportes')}>Cierre Turno</button>
            <button style={styles.navItem} onClick={() => navigate('/reportes')}>Historial</button>
            <button style={styles.navItem} onClick={() => navigate('/gestion-productos')}>Artículos</button>
          </nav>
        </div>
        <div style={styles.topRight} className="cc-topRight">
          <span style={styles.statusOnline} className="cc-statusOnline"><span style={styles.statusDot} /> Online • Sincronizado</span>
          <div style={styles.icons}>
            <span className="material-symbols-outlined" style={styles.icon}>sync</span>
            <span className="material-symbols-outlined" style={styles.icon}>notifications</span>
          </div>
          <ThemeSwitch />
          <div style={styles.user}>
            <span style={styles.userAvatar}>{iniciales}</span>
            <div style={styles.userTexts} className="cc-userTexts">
              <span style={styles.userName}>{user?.nombre || 'Martín Marcos'}</span>
              <span style={styles.userRole}>Turno Activo</span>
            </div>
          </div>
        </div>
      </header>

      {/* ===== SECONDARY BAR ===== */}
      <div style={styles.secondBar} className="cc-secondBar">
        <div style={styles.secondLeft}>
          <span className="material-symbols-outlined" style={styles.secondBrandIcon}>storefront</span>
          <span style={styles.secondBrand}>Super Mitre</span>
          <span style={styles.secondDivider}>|</span>
          <span style={styles.secondBranch}>Caja #04 • Central</span>
          <nav style={styles.secondNav} className="cc-secondNav">
            <button style={styles.secondNavItem} onClick={irCaja}><span className="material-symbols-outlined" style={styles.secondNavIcon}>point_of_sale</span>Terminal</button>
            <button style={styles.secondNavItem} onClick={irCaja}><span className="material-symbols-outlined" style={styles.secondNavIcon}>receipt</span>Ventas</button>
            <button style={styles.secondNavItemActive}><span className="material-symbols-outlined" style={styles.secondNavIcon}>group</span>Clientes CC</button>
            <button style={styles.secondNavItem} onClick={() => navigate('/gestion-productos')}><span className="material-symbols-outlined" style={styles.secondNavIcon}>inventory_2</span>Stock &amp; Precios</button>
            <button style={styles.secondNavItem} onClick={() => navigate('/panel')}><span className="material-symbols-outlined" style={styles.secondNavIcon}>settings</span>Ajustes</button>
          </nav>
        </div>
        <div style={styles.secondRight}>
          <button style={styles.secondAction} onClick={() => alert('Reimprimir: disponible desde Ventas (F5)')}><span className="material-symbols-outlined" style={styles.secondActionIcon}>print</span>Reimprimir (F5)</button>
          <button style={styles.secondAction} onClick={() => navigate('/panel')}><span className="material-symbols-outlined" style={styles.secondActionIcon}>lock</span>Cerrar Caja</button>
          <button style={styles.secondAction} onClick={() => alert('Ayuda: F1 Buscar · F2 Nuevo Cliente · F4 Caja · ESC Cerrar')}><span className="material-symbols-outlined" style={styles.secondActionIcon}>help_outline</span>Ayuda F12</button>
        </div>
      </div>

      {/* ===== CONTENT ===== */}
      <main style={styles.main} className="cc-main">
        {/* Title */}
        <div style={styles.head} className="cc-head">
          <div>
            <div style={styles.titleRow} className="cc-titleRow">
              <h1 style={styles.title}>Cuentas Corrientes</h1>
              <span style={styles.liveBadge}><span style={styles.liveDot} /> En Vivo</span>
            </div>
            <p style={styles.subtitle}>
              {ccClientes.length} clientes registrados &middot; Saldo deudor global bajo control de caja
            </p>
          </div>
          <div style={styles.headActions} className="cc-headActions">
            <button style={styles.headBtn} onClick={exportarCSV}><span className="material-symbols-outlined" style={styles.headBtnIcon}>download</span>Exportar Balance</button>
            <button style={styles.tertiaryBtn} onClick={() => abrirCobranza()}><span className="material-symbols-outlined" style={styles.headBtnIcon}>payments</span>Registrar Cobranza</button>
            <button style={styles.primaryBtn} onClick={abrirFormulario}><span className="material-symbols-outlined" style={styles.headBtnIcon}>person_add</span>+ Nuevo Cliente (F2)</button>
          </div>
        </div>

        {/* KPIs */}
        <div style={styles.kpiGrid} className="cc-kpiGrid">
          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiLabel}>Total Deuda Activa</span>
              <span style={styles.kpiIconBoxError} className="material-symbols-outlined">account_balance_wallet</span>
            </div>
            <div style={styles.kpiValueError}>{fmtPeso(kpis.totalDeuda)}</div>
            <div style={styles.kpiSub}><b>{kpis.deudaActivaCount} clientes</b> con saldo pendiente</div>
          </div>
          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiLabel}>Clientes al Día</span>
              <span style={styles.kpiIconBoxOk} className="material-symbols-outlined">check_circle</span>
            </div>
            <div style={styles.kpiValue}>{kpis.alDiaCount} clientes</div>
            <div style={styles.kpiSubOk}><span className="material-symbols-outlined" style={styles.kpiTrendIcon}>trending_up</span> {kpis.pctAlDia}% del padrón total</div>
          </div>
          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiLabel}>Límite Autorizado</span>
              <span style={styles.kpiIconBoxPrimary} className="material-symbols-outlined">savings</span>
            </div>
            <div style={styles.kpiValuePrimary}>{fmtPeso(kpis.totalLimite)}</div>
            <div style={styles.kpiSub}>Crédito global del padrón</div>
          </div>
          <div style={styles.kpiCard}>
            <div style={styles.kpiTop}>
              <span style={styles.kpiLabel}>Cuentas al Límite</span>
              <span style={styles.kpiIconBoxWarn} className="material-symbols-outlined">warning</span>
            </div>
            <div style={styles.kpiValue}>{kpis.alLimiteCount} clientes</div>
            <div style={styles.kpiSubError}>Riesgo de incobrabilidad</div>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div style={styles.toolbar} className="cc-toolbar">
          <div style={styles.searchWrap}>
            <span className="material-symbols-outlined" style={styles.searchIcon}>search</span>
            <input
              ref={searchRef}
              type="text"
              placeholder="Buscar por nombre, DNI, teléfono o email..."
              value={busqueda}
              onChange={(e) => { setBusqueda(e.target.value); setPagina(1); }}
              style={styles.searchInput}
            />
            <kbd style={styles.enterKbd}>Enter ↵</kbd>
          </div>
          <div style={styles.pills} className="cc-pills">
            <button style={filtroCC === 'todos' ? styles.pillActive : styles.pill} onClick={() => { setFiltroCC('todos'); setPagina(1); }}>Todos ({ccClientes.length})</button>
            <button style={filtroCC === 'deuda' ? styles.pillActive : styles.pill} onClick={() => { setFiltroCC('deuda'); setPagina(1); }}>Con Deuda activa</button>
            <button style={filtroCC === 'aldia' ? styles.pillActive : styles.pill} onClick={() => { setFiltroCC('aldia'); setPagina(1); }}>Sin saldo / Al día</button>
            <button style={filtroCC === 'limite' ? styles.pillActive : styles.pill} onClick={() => { setFiltroCC('limite'); setPagina(1); }}>Al límite de crédito</button>
          </div>
        </div>

        {/* Main Split Workspace: Table + Drawer */}
        <div style={styles.layout} className="cc-layout">
          {/* CUSTOMER TABLE */}
          <div style={styles.tableCol} className="cc-tableCol">
            <div style={styles.tableHead}>
              <div style={styles.tableHeadLeft}>
                <span style={styles.tableTitle}>Clientes en Cuenta Corriente</span>
                <span style={styles.tableBadge}>{ccClientes.length} registros</span>
              </div>
              <div style={styles.tableOrder}>Ordenado por: <b>Mayor Deuda</b></div>
            </div>
            <div style={styles.tableWrap} className="cc-tableWrap">
              <table style={styles.table} className="cc-table">
                <thead>
                  <tr style={styles.trHead}>
                    <th style={styles.th}>Cliente &amp; Contacto</th>
                    <th style={styles.thCenter}>Estado</th>
                    <th style={styles.thRight}>Límite</th>
                    <th style={styles.thRight}>Saldo Deudor</th>
                    <th style={styles.thCenter}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {paginados.length === 0 ? (
                    <tr><td colSpan="5" style={styles.tdEmpty}>Sin clientes que coincidan con los filtros.</td></tr>
                  ) : (
                    paginados.map((fila) => {
                      const saldo = parseFloat(fila.saldo_cuenta_corriente || 0);
                      const lim = parseFloat(fila.limite_credito || 0);
                      const pct = lim > 0 ? Math.min(100, (saldo / lim) * 100) : 0;
                      const seleccionado = c?.id_cliente === fila.id_cliente;
                      const badge = estadoBadge(fila);
                      const avatarEstilo = saldo > 0 ? styles.avatarDeudor : styles.avatarAlDia;
                      return (
                        <tr key={fila.id_cliente}
                          onClick={() => seleccionarCliente(fila)}
                          style={{ ...styles.tr, ...(seleccionado ? styles.trSelected : {}) }}>
                          <td style={styles.tdClient}>
                            <div style={styles.avatarWrap}>
                              <span style={avatarEstilo}>{clientIniciales(fila.nombre)}</span>
                              <div>
                                <div style={styles.clientName}>{fila.nombre}</div>
                                <div style={styles.clientContact}>
                                  <span className="material-symbols-outlined" style={styles.contactIcon}>{fila.telefono ? 'phone' : 'mail'}</span>
                                  {fila.telefono || fila.email}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td style={styles.tdCenter}>
                            <span style={{ ...badge.style, ...badge.deco }}>
                              <span style={{ ...styles.badgeDot, background: badge.dot }} /> {badge.text}
                            </span>
                          </td>
                          <td style={styles.tdMono}>{fmtPeso(lim)}</td>
                          <td style={styles.tdRight}>
                            <div style={styles.saldoCell}>
                              <div style={styles.saldoValue}>{fmtPeso(saldo)}</div>
                              <div style={styles.saldoPct}>{lim > 0 ? `${pct.toFixed(1)}% del límite` : 'Sin límite'}</div>
                            </div>
                          </td>
                          <td style={styles.tdCenter}>
                            <div style={styles.rowActions}>
                              <button style={styles.actionBtn} title="Registrar Pago"
                                onClick={(e) => { e.stopPropagation(); abrirCobranza(fila); }}>
                                <span className="material-symbols-outlined" style={styles.actionIcon}>price_check</span>
                              </button>
                              <button style={styles.actionBtnEdit} title="Editar Ficha"
                                onClick={(e) => { e.stopPropagation(); abrirEditarCliente(fila); }}>
                                <span className="material-symbols-outlined" style={styles.actionIcon}>edit</span>
                              </button>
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
            <div style={styles.pagRow}>
              <div style={styles.pagInfo}>
                Mostrando {paginados.length} de {clientesFiltrados.length} clientes
                <select value={tamPagina} onChange={(e) => { setTamPagina(Number(e.target.value)); setPagina(1); }} style={styles.pageSizeSelect}>
                  <option value={10}>10 filas</option>
                  <option value={25}>25 filas</option>
                  <option value={50}>50 filas</option>
                </select>
              </div>
              <div style={styles.pageBtns}>
                <button onClick={() => setPagina(Math.max(1, paginaSegura - 1))} disabled={paginaSegura <= 1} style={styles.pageBtn}>
                  <span className="material-symbols-outlined" style={styles.pageBtnIcon}>chevron_left</span>
                </button>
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
                <button onClick={() => setPagina(Math.min(totalPaginas, paginaSegura + 1))} disabled={paginaSegura >= totalPaginas} style={styles.pageBtn}>
                  <span className="material-symbols-outlined" style={styles.pageBtnIcon}>chevron_right</span>
                </button>
              </div>
            </div>
          </div>

          {/* DETAIL DRAWER */}
          <div style={styles.drawer} className="cc-drawer">
            {!c ? (
              <div style={styles.drawerEmpty}>
                <span className="material-symbols-outlined" style={styles.drawerEmptyIcon}>group</span>
                <div style={styles.drawerEmptyText}>Seleccioná un cliente de la tabla para ver su cuenta corriente.</div>
              </div>
            ) : (
              <>
                {/* Drawer Header */}
                <div style={styles.drawerHeader}>
                  <div style={styles.drawerHeadLeft}>
                    <span style={styles.drawerAvatar}>{clientIniciales(c.nombre)}</span>
                    <div>
                      <div style={styles.drawerNameRow}>
                        <h3 style={styles.drawerName}>{c.nombre}</h3>
                        <span style={{ ...estadoBadge(c).style, ...estadoBadge(c).deco }}>
                          <span style={{ ...styles.badgeDot, background: estadoBadge(c).dot }} /> {estadoBadge(c).text}
                        </span>
                      </div>
                      <p style={styles.drawerSub}>Cuenta Corriente #{String(c.id_cliente).padStart(4, '0')} • {c.email || 'Sin email'}</p>
                    </div>
                  </div>
                  <button style={styles.drawerMoreBtn} title="Saldar Cuenta" onClick={saldarCuenta}>
                    <span className="material-symbols-outlined">more_vert</span>
                  </button>
                </div>

                {/* Account Credit Health */}
                <div style={styles.creditCard}>
                  <div style={styles.creditGrid} className="cc-creditGrid">
                    <div style={styles.creditMini}>
                      <div style={styles.creditLabel}>Saldo Deudor Actual</div>
                      <div style={styles.creditValueError}>{fmtPeso(parseFloat(c.saldo_cuenta_corriente || 0))}</div>
                      <div style={styles.creditSubError}>
                        <span className="material-symbols-outlined" style={styles.creditSubIcon}>error</span>
                        {ticketsPendientes.length} boletas pendientes
                      </div>
                    </div>
                    <div style={styles.creditMini}>
                      <div style={styles.creditLabel}>Límite Autorizado</div>
                      <div style={styles.creditValue}>{fmtPeso(parseFloat(c.limite_credito || 0))}</div>
                      <div style={styles.creditSubOk}>
                        <span className="material-symbols-outlined" style={styles.creditSubIcon}>check</span>
                        Disp: {fmtPeso((parseFloat(c.limite_credito || 0) - parseFloat(c.saldo_cuenta_corriente || 0)) < 0 ? 0 : (parseFloat(c.limite_credito || 0) - parseFloat(c.saldo_cuenta_corriente || 0)))}
                      </div>
                    </div>
                  </div>
                  <div style={styles.gaugeRow}>
                    <span style={styles.gaugeLabel}>Consumo de Crédito</span>
                    <span style={styles.gaugePct}>
                      {(() => {
                        const lim = parseFloat(c.limite_credito || 0);
                        const saldo = parseFloat(c.saldo_cuenta_corriente || 0);
                        return lim > 0 ? `${Math.min(100, (saldo / lim) * 100).toFixed(1)}% Utilizado` : 'Sin límite';
                      })()}
                    </span>
                  </div>
                  <div style={styles.gaugeBar}>
                    <div style={{
                      ...styles.gaugeFill,
                      width: `${(() => {
                        const lim = parseFloat(c.limite_credito || 0);
                        const saldo = parseFloat(c.saldo_cuenta_corriente || 0);
                        return lim > 0 ? Math.min(100, (saldo / lim) * 100) : 0;
                      })()}%`,
                      background: (parseFloat(c.saldo_cuenta_corriente || 0) / parseFloat(c.limite_credito || 0) || 0) >= 0.64 ? 'var(--error)' : 'var(--primary-grad)',
                    }} />
                  </div>
                  <div style={styles.drawActions}>
                    <button style={styles.drawBtnPrimary} onClick={() => abrirCobranza()}>
                      <span className="material-symbols-outlined" style={styles.drawBtnIcon}>receipt</span>
                      Registrar Pago
                    </button>
                    <button style={styles.drawBtnGhost} onClick={() => { if (c.es_cuenta_corriente) { setShowAsociar(!showAsociar); setBusquedaTickets(''); setTicketsDisponibles([]); } }}>
                      <span className="material-symbols-outlined" style={{ ...styles.drawBtnIcon, color: 'var(--success)' }}>merge</span>
                      Asociar Ticket
                    </button>
                  </div>
                </div>

                {/* Ledger */}
                <div style={styles.ledgerBlock}>
                  <div style={styles.ledgerHead}>
                    <span style={styles.ledgerTitle}>Libro de Movimientos Recientes</span>
                    <button style={styles.ledgerLink} onClick={() => setShowHistorial(true)}>Ver Historial Completo</button>
                  </div>
                  <div style={styles.ledgerList}>
                    {renderLedger(movimientos)}
                  </div>
                </div>

                {/* Bottom Contact Strip */}
                <div style={styles.contactStrip}>
                  <div style={styles.contactGroup}>
                    <span style={styles.contactItem}>
                      <span className="material-symbols-outlined" style={styles.contactIcon}>location_on</span>
                      {c.direccion || 'Sin dirección'}
                    </span>
                    <span style={styles.contactItem}>
                      <span className="material-symbols-outlined" style={styles.contactIcon}>phone_in_talk</span>
                      {c.telefono || 'Sin teléfono'}
                    </span>
                  </div>
                  <button style={styles.editDataBtn} onClick={() => abrirEditarCliente(c)}>Editar Datos</button>
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      {/* ===== FOOTER BAR ===== */}
      <footer style={styles.footbar} className="cc-footbar">
        <div style={styles.footKbdRow}>
          <span style={styles.footKbd}><b>F1</b> Buscar</span>
          <span style={styles.footKbd}><b>F2</b> Nuevo Cliente</span>
          <span style={styles.footKbd}><b>F4</b> Emitir Ticket</span>
          <span style={styles.footKbd}><b>ESC</b> Cerrar</span>
        </div>
        <span style={styles.footStatus} className="cc-footStatus">Base de datos sincronizada • {ccClientes.length} cuentas corrientes</span>
      </footer>

      {/* ===== MODAL: NUEVO / EDITAR CLIENTE ===== */}
      {showForm && (
        <div style={styles.overlay} onClick={() => { setShowForm(false); setEditingCliente(null); }}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h3 style={styles.modalTitle}>{editingCliente ? 'Editar Cliente' : 'Nuevo Cliente'}</h3>
              <button onClick={() => setShowForm(false)} style={styles.modalClose}>✕</button>
            </div>
            <div style={styles.modalBody}>
              <div style={styles.formField}>
                <label style={styles.formLabel}>Nombre *</label>
                <input type="text" value={clienteForm.nombre} onChange={(e) => setClienteForm({ ...clienteForm, nombre: e.target.value })} placeholder="Nombre del cliente" style={styles.formInput} />
              </div>
              <div style={styles.formRow} className="cc-formRow">
                <div style={styles.formField}>
                  <label style={styles.formLabel}>Email</label>
                  <input type="email" value={clienteForm.email} onChange={(e) => setClienteForm({ ...clienteForm, email: e.target.value })} placeholder="cliente@email.com" style={styles.formInput} />
                </div>
                <div style={styles.formField}>
                  <label style={styles.formLabel}>Teléfono</label>
                  <input type="text" value={clienteForm.telefono} onChange={(e) => setClienteForm({ ...clienteForm, telefono: e.target.value })} placeholder="11-1234-5678" style={styles.formInput} />
                </div>
              </div>
              <div style={styles.formRow} className="cc-formRow">
                <div style={styles.formField}>
                  <label style={styles.formLabel}>Dirección</label>
                  <input type="text" value={clienteForm.direccion} onChange={(e) => setClienteForm({ ...clienteForm, direccion: e.target.value })} placeholder="Dirección del cliente" style={styles.formInput} />
                </div>
                <div style={styles.formField}>
                  <label style={styles.formLabel}>Límite de crédito ($)</label>
                  <input type="number" min="0" step="100" value={clienteForm.limite_credito} onChange={(e) => setClienteForm({ ...clienteForm, limite_credito: e.target.value })} placeholder="0" style={styles.formInput} />
                </div>
              </div>
              <div style={styles.checkboxRow}>
                <input type="checkbox" checked={clienteForm.es_cuenta_corriente} onChange={(e) => setClienteForm({ ...clienteForm, es_cuenta_corriente: e.target.checked })} style={styles.formCheckbox} />
                <span style={styles.checkboxLabel}>Habilitar cuenta corriente</span>
              </div>
            </div>
            <div style={styles.modalFooter}>
              <button onClick={() => { setShowForm(false); setEditingCliente(null); }} style={styles.cancelBtn}>Cancelar</button>
              <button onClick={guardarCliente} disabled={guardandoCliente} style={guardandoCliente ? styles.saveBtnDisabled : styles.saveBtn}>
                {guardandoCliente ? 'Guardando...' : (editingCliente ? 'Guardar Cambios' : 'Guardar Cliente')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODAL: REGISTRAR COBRANZA ===== */}
      {showPago && c && (
        <div style={styles.overlay} onClick={() => setShowPago(false)}>
          <div style={styles.modalWide} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h3 style={styles.modalTitle}>Registrar Cobranza — {c.nombre}</h3>
              <button onClick={() => setShowPago(false)} style={styles.modalClose}>✕</button>
            </div>
            <div style={styles.modalBody}>
              {cargandoTickets ? (
                <p style={styles.loadingText}>Cargando tickets pendientes...</p>
              ) : ticketsPendientes.length === 0 ? (
                <div style={{ textAlign: 'center' }}>
                  <p style={styles.emptyText}>No hay tickets pendientes</p>
                  <button onClick={saldarCuenta} disabled={saldando} style={saldando ? styles.payBtnDisabled : styles.saldarBtn}>
                    {saldando ? 'Saldando...' : 'Saldar Cuenta'}
                  </button>
                </div>
              ) : (
                <>
                  <div style={styles.payHeader}>
                    <span style={styles.payTicketsHead}>Tickets pendientes ({ticketsPendientes.length})</span>
                    <div style={styles.payActionsBtns}>
                      <button onClick={seleccionarTodos} style={styles.selectBtn}>Todos</button>
                      <button onClick={deseleccionarTodos} style={styles.selectBtn}>Ninguno</button>
                    </div>
                  </div>

                  <div style={styles.ticketList}>
                    {ticketsPendientes.map((t) => (
                      <label key={t.id_ticket} style={styles.ticketRow}>
                        <input type="checkbox" checked={ticketsSeleccionados.includes(t.id_ticket)} onChange={() => toggleTicket(t.id_ticket)} style={styles.checkbox} />
                        <div style={styles.ticketInfo}>
                          <span style={styles.ticketId}>Ticket #{t.id_ticket}</span>
                          <span style={styles.ticketDate}>{new Date(t.fecha).toLocaleDateString('es-AR')}</span>
                        </div>
                        <span style={styles.ticketTotal}>{fmtPeso(t.total)}</span>
                      </label>
                    ))}
                  </div>

                  {ticketsSeleccionados.length > 0 && (
                    <div style={styles.totalRow}>
                      <span>Total seleccionado:</span>
                      <span style={styles.totalAmount}>{fmtPeso(totalSeleccionado)}</span>
                    </div>
                  )}

                  <div style={styles.payField}>
                    <label style={styles.payLabel}>Monto a pagar</label>
                    <input type="number" min="0" step="0.01" value={montoPago} onChange={(e) => setMontoPago(e.target.value)} placeholder="$ 0.00" style={styles.payInput} />
                  </div>

                  <div style={styles.payField}>
                    <label style={styles.payLabel}>Descripción (opcional)</label>
                    <input type="text" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Ej: Pago en efectivo" style={styles.payInput} />
                  </div>

                  {montoPago && parseFloat(montoPago) > 0 && (
                    <div style={styles.paySummary}>
                      <div style={styles.paySummaryRow}>
                        <span>Saldo actual:</span>
                        <span>{fmtPeso(parseFloat(c.saldo_cuenta_corriente || 0))}</span>
                      </div>
                      <div style={styles.paySummaryRow}>
                        <span>Pago:</span>
                        <span style={{ color: 'var(--primary)' }}>−{fmtPeso(parseFloat(montoPago))}</span>
                      </div>
                      <div style={styles.paySummaryRowTotal}>
                        <span>Nuevo saldo:</span>
                        <span style={{ color: (parseFloat(c.saldo_cuenta_corriente || 0) - parseFloat(montoPago)) < 0 ? 'var(--error)' : 'var(--success)' }}>
                          {fmtPeso(parseFloat(c.saldo_cuenta_corriente || 0) - parseFloat(montoPago))}
                        </span>
                      </div>
                    </div>
                  )}

                  <button onClick={registrarPago} disabled={procesando} style={procesando ? styles.payBtnDisabled : styles.payBtn}>
                    {procesando ? 'Procesando...' : `Registrar Pago (${fmtPeso(montoPago || 0)})`}
                  </button>
                  {whatsappData && (
                    <div style={{ marginTop: '0.75rem' }}>
                      <WhatsAppButton telefono={whatsappData.telefono} mensaje={whatsappData.mensaje} texto="Enviar comprobante por WhatsApp" />
                    </div>
                  )}

                  {c.es_cuenta_corriente && (
                    <div style={styles.payAsociarWrap}>
                      <button style={styles.asociarToggle} onClick={() => { setShowAsociar(!showAsociar); setBusquedaTickets(''); setTicketsDisponibles([]); }}>
                        {showAsociar ? 'Ocultar búsqueda' : 'Buscar tickets para asociar'}
                      </button>
                      {showAsociar && (
                        <>
                          <div style={styles.payField}>
                            <input type="text" value={busquedaTickets} onChange={(e) => buscarTicketsDisponibles(e.target.value)} placeholder="Buscar por N° de ticket, monto o producto..." style={styles.payInput} autoFocus />
                          </div>
                          {cargandoDisponibles && <p style={styles.loadingText}>Buscando tickets...</p>}
                          {!cargandoDisponibles && busquedaTickets && ticketsDisponibles.length === 0 && <p style={styles.emptyText}>No se encontraron tickets disponibles</p>}
                          {ticketsDisponibles.map((t) => (
                            <div key={t.id_ticket} style={styles.asociarTicketRow}>
                              <div style={{ flex: 1 }}>
                                <div style={styles.asociarTicketTitle}>Ticket #{t.id_ticket} — {fmtPeso(t.total)}</div>
                                <div style={styles.asociarTicketSub}>{new Date(t.fecha).toLocaleDateString('es-AR')} — {t.productos_info || 'Ver productos'}</div>
                              </div>
                              <button onClick={() => asociarTicket(t)} disabled={asociandoTicket === t.id_ticket} style={asociandoTicket === t.id_ticket ? styles.payBtnDisabled : styles.asociarBtn}>
                                {asociandoTicket === t.id_ticket ? '...' : 'Asociar'}
                              </button>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
            <div style={styles.modalFooter}>
              <button onClick={() => setShowPago(false)} style={styles.cancelBtn}>Cerrar</button>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODAL: HISTORIAL COMPLETO ===== */}
      {showHistorial && c && (
        <div style={styles.overlay} onClick={() => setShowHistorial(false)}>
          <div style={styles.modalWide} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h3 style={styles.modalTitle}>Historial de Movimientos — {c.nombre}</h3>
              <button onClick={() => setShowHistorial(false)} style={styles.modalClose}>✕</button>
            </div>
            <div style={{ ...styles.modalBody, maxHeight: '60vh', overflowY: 'auto' }}>
              <div style={styles.historialStats}>
                <span style={styles.histStat}><b>{movimientos.length}</b> movimientos</span>
                <span style={styles.histStat}><b>{fmtPeso(parseFloat(c.saldo_cuenta_corriente || 0))}</b> saldo actual</span>
              </div>
              <div style={styles.ledgerListWide}>{renderLedger(movimientos)}</div>
            </div>
            <div style={styles.modalFooter}>
              <button onClick={() => setShowHistorial(false)} style={styles.cancelBtn}>Cerrar</button>
            </div>
          </div>
        </div>
      )}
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
  main: { flex: 1, padding: '1.5rem', maxWidth: '1560px', width: '100%', margin: '0 auto', boxSizing: 'border-box' },
  head: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', marginBottom: '1.25rem', flexWrap: 'wrap' },
  titleRow: { display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' },
  title: { fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.02em', margin: 0, color: 'var(--text)' },
  liveBadge: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    fontSize: '0.6875rem', fontWeight: 600, color: 'var(--success)',
    background: 'var(--success-bg)', border: '1px solid var(--success-border)',
    padding: '0.25rem 0.625rem', borderRadius: '999px', whiteSpace: 'nowrap',
  },
  liveDot: { width: '6px', height: '6px', borderRadius: '50%', background: 'var(--success)' },
  subtitle: { fontSize: '0.8125rem', color: 'var(--text-light)', marginTop: '0.375rem', marginBottom: 0, maxWidth: '720px', lineHeight: 1.5 },
  headActions: { display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' },
  headBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    padding: '0.5rem 0.875rem', background: 'var(--card)', color: 'var(--text)',
    border: '1px solid var(--border)', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  tertiaryBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    padding: '0.5rem 0.875rem', background: 'var(--success-grad)', color: '#fff',
    border: 'none', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
    boxShadow: '0 2px 8px var(--shadow-input)', whiteSpace: 'nowrap',
  },
  primaryBtn: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    padding: '0.5rem 0.875rem', background: 'var(--primary-grad)', color: '#fff',
    border: 'none', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
    boxShadow: '0 2px 8px var(--shadow-input)', whiteSpace: 'nowrap',
  },
  headBtnIcon: { fontSize: '1rem' },

  /* KPI */
  kpiGrid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.875rem', marginBottom: '1.25rem' },
  kpiCard: { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.875rem', padding: '1rem 1.125rem' },
  kpiTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.625rem' },
  kpiLabel: { fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-light)', textTransform: 'uppercase', letterSpacing: '0.02em' },
  kpiIconBoxError: { width: '34px', height: '34px', borderRadius: '0.5rem', background: 'var(--error-bg)', color: 'var(--error)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.0625rem' },
  kpiIconBoxOk: { width: '34px', height: '34px', borderRadius: '0.5rem', background: 'var(--success-bg)', color: 'var(--success)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.0625rem' },
  kpiIconBoxPrimary: { width: '34px', height: '34px', borderRadius: '0.5rem', background: 'rgba(2,132,199,0.12)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.0625rem' },
  kpiIconBoxWarn: { width: '34px', height: '34px', borderRadius: '0.5rem', background: 'var(--warning-bg)', color: 'var(--warning)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.0625rem' },
  kpiValue: { fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)', fontFamily: 'var(--font-mono)' },
  kpiValueError: { fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--error)', fontFamily: 'var(--font-mono)' },
  kpiValuePrimary: { fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--primary)', fontFamily: 'var(--font-mono)' },
  kpiSub: { fontSize: '0.75rem', color: 'var(--text-light)', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem' },
  kpiSubOk: { fontSize: '0.75rem', color: 'var(--success)', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem', fontWeight: 500 },
  kpiSubError: { fontSize: '0.75rem', color: 'var(--error)', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem' },
  kpiTrendIcon: { fontSize: '0.875rem' },

  /* TOOLBAR */
  toolbar: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.875rem',
    background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.875rem',
    padding: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap',
  },
  searchWrap: { position: 'relative', flex: 1, minWidth: '240px', display: 'flex', alignItems: 'center' },
  searchInput: {
    width: '100%', padding: '0.5rem 5.5rem 0.5rem 2.5rem', border: '1px solid var(--border)',
    borderRadius: '0.5rem', fontSize: '0.8125rem', outline: 'none', background: 'var(--bg-input)', color: 'var(--text)',
    boxSizing: 'border-box', fontFamily: 'inherit',
  },
  searchIcon: { position: 'absolute', left: '0.625rem', top: '50%', transform: 'translateY(-50%)', fontSize: '1.0625rem', color: 'var(--text-muted)' },
  enterKbd: {
    position: 'absolute', right: '0.5rem', fontSize: '0.625rem', fontWeight: 600,
    fontFamily: 'var(--font-mono)', color: 'var(--text-light)',
    background: 'var(--bg-soft)', border: '1px solid var(--border)', borderRadius: '0.25rem',
    padding: '0.1875rem 0.4375rem', whiteSpace: 'nowrap',
  },
  pills: { display: 'flex', alignItems: 'center', gap: '0.375rem', overflowX: 'auto', paddingBottom: '0.125rem' },
  pill: {
    padding: '0.375rem 0.75rem', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 600,
    background: 'var(--bg-input)', color: 'var(--text-light)', border: '1px solid var(--border)', cursor: 'pointer', whiteSpace: 'nowrap',
  },
  pillActive: {
    padding: '0.375rem 0.75rem', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 700,
    background: 'var(--primary)', color: '#fff', border: '1px solid var(--primary)', cursor: 'pointer', whiteSpace: 'nowrap',
    boxShadow: '0 2px 6px var(--shadow-input)',
  },

  /* LAYOUT */
  layout: { display: 'grid', gridTemplateColumns: 'minmax(0, 7fr) minmax(0, 5fr)', gap: '1rem', alignItems: 'start' },

  /* TABLE */
  tableCol: { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.875rem', overflow: 'hidden', minWidth: 0 },
  tableHead: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem',
    padding: '0.75rem 1rem', borderBottom: '1px solid var(--border)', background: 'var(--bg-soft)',
    flexWrap: 'wrap',
  },
  tableHeadLeft: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  tableTitle: { fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text)' },
  tableBadge: {
    fontSize: '0.625rem', fontWeight: 700, color: 'var(--text-light)', fontFamily: 'var(--font-mono)',
    background: 'var(--bg-input)', border: '1px solid var(--border)', padding: '0.1875rem 0.5rem', borderRadius: '999px',
  },
  tableOrder: { fontSize: '0.6875rem', color: 'var(--text-light)' },
  tableWrap: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse' },
  trHead: { borderBottom: '1px solid var(--border)' },
  th: {
    textAlign: 'left', fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em',
    color: 'var(--text-muted)', background: 'var(--bg-soft)', padding: '0.625rem 0.875rem', whiteSpace: 'nowrap',
  },
  thCenter: {
    textAlign: 'center', fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em',
    color: 'var(--text-muted)', background: 'var(--bg-soft)', padding: '0.625rem 0.875rem', whiteSpace: 'nowrap',
  },
  thRight: {
    textAlign: 'right', fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em',
    color: 'var(--text-muted)', background: 'var(--bg-soft)', padding: '0.625rem 0.875rem', whiteSpace: 'nowrap',
  },
  tr: { borderBottom: '1px solid var(--border)', cursor: 'pointer', transition: 'background 0.15s ease', borderLeft: '3px solid transparent' },
  trSelected: { background: 'var(--primary-tint-08)', borderLeft: '3px solid var(--primary)' },
  tdClient: { padding: '0.625rem 0.875rem' },
  avatarWrap: { display: 'flex', alignItems: 'center', gap: '0.625rem' },
  avatarDeudor: {
    width: '34px', height: '34px', borderRadius: '999px', background: 'var(--primary-tint-15)',
    color: 'var(--primary)', fontSize: '0.6875rem', fontWeight: 700,
    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  avatarAlDia: {
    width: '34px', height: '34px', borderRadius: '999px', background: 'var(--success-bg)',
    color: 'var(--success)', fontSize: '0.6875rem', fontWeight: 700,
    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  clientName: { fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text)' },
  clientContact: { fontSize: '0.6875rem', color: 'var(--text-light)', fontFamily: 'var(--font-mono)', display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.0625rem' },
  contactIcon: { fontSize: '0.8125rem' },
  tdCenter: { textAlign: 'center', padding: '0.625rem 0.875rem', whiteSpace: 'nowrap' },
  tdMono: { textAlign: 'right', padding: '0.625rem 0.875rem', whiteSpace: 'nowrap', fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-light)' },
  tdRight: { textAlign: 'right', padding: '0.625rem 0.875rem', whiteSpace: 'nowrap' },
  saldoCell: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end' },
  saldoValue: { fontSize: '1rem', fontWeight: 800, color: 'var(--error)', letterSpacing: '-0.01em', fontFamily: 'var(--font-mono)' },
  saldoPct: { fontSize: '0.625rem', color: 'var(--text-muted)' },
  badgeDeudor: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    fontSize: '0.6875rem', fontWeight: 700, color: 'var(--error)', background: 'var(--error-bg)',
    padding: '0.25rem 0.625rem', borderRadius: '999px',
  },
  badgeAlDia: {
    display: 'inline-flex', alignItems: 'center', gap: '0.375rem',
    fontSize: '0.6875rem', fontWeight: 700, color: 'var(--success)', background: 'var(--success-bg)',
    padding: '0.25rem 0.625rem', borderRadius: '999px',
  },
  pillDeudor: { border: '1px solid var(--error-border)' },
  pillAlDia: { border: '1px solid var(--success-border)' },
  badgeDot: { width: '6px', height: '6px', borderRadius: '50%', flexShrink: 0 },
  rowActions: { display: 'inline-flex', alignItems: 'center', gap: '0.375rem', justifyContent: 'center' },
  actionBtn: {
    width: '28px', height: '28px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    background: 'var(--bg-soft)', color: 'var(--primary)', border: '1px solid var(--border)', borderRadius: '0.375rem', cursor: 'pointer',
  },
  actionBtnEdit: {
    width: '28px', height: '28px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    background: 'var(--card)', color: 'var(--text-light)', border: '1px solid var(--border)', borderRadius: '0.375rem', cursor: 'pointer',
  },
  actionIcon: { fontSize: '0.9375rem' },
  tdEmpty: { textAlign: 'center', padding: '2rem 1rem', fontSize: '0.8125rem', color: 'var(--text-muted)' },
  pagRow: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap',
    padding: '0.625rem 1rem', borderTop: '1px solid var(--border)', background: 'var(--card)',
  },
  pagInfo: { display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.6875rem', color: 'var(--text-light)' },
  pageSizeSelect: {
    padding: '0.25rem 0.5rem', border: '1px solid var(--border)', borderRadius: '0.375rem',
    fontSize: '0.6875rem', background: 'var(--bg-input)', color: 'var(--text)', cursor: 'pointer',
  },
  pageBtns: { display: 'flex', alignItems: 'center', gap: '0.25rem' },
  pageBtn: {
    width: '28px', height: '28px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    border: '1px solid var(--border)', borderRadius: '0.375rem', background: 'var(--card)',
    color: 'var(--text)', cursor: 'pointer',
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

  /* DRAWER */
  drawer: {
    background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.875rem',
    overflow: 'hidden', display: 'flex', flexDirection: 'column', minWidth: 0,
    position: 'sticky', top: '112px', maxHeight: 'calc(100vh - 140px)',
  },
  drawerEmpty: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', padding: '3rem 1.5rem', textAlign: 'center' },
  drawerEmptyIcon: { fontSize: '2.5rem', color: 'var(--text-muted)' },
  drawerEmptyText: { fontSize: '0.8125rem', color: 'var(--text-light)', maxWidth: '280px', lineHeight: 1.5 },
  drawerHeader: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem',
    padding: '0.75rem 1rem', borderBottom: '1px solid var(--border)', background: 'var(--bg-soft)',
  },
  drawerHeadLeft: { display: 'flex', alignItems: 'center', gap: '0.625rem', minWidth: 0 },
  drawerAvatar: {
    width: '40px', height: '40px', borderRadius: '0.625rem', background: 'var(--primary-grad)',
    color: '#fff', fontSize: '0.8125rem', fontWeight: 800,
    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  drawerNameRow: { display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' },
  drawerName: { fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: 0, letterSpacing: '-0.01em' },
  drawerSub: { fontSize: '0.75rem', color: 'var(--text-light)', marginTop: '0.125rem' },
  drawerMoreBtn: {
    width: '32px', height: '32px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    background: 'transparent', color: 'var(--text-light)', border: 'none', borderRadius: '0.375rem', cursor: 'pointer',
    fontSize: '1.125rem', flexShrink: 0,
  },

  /* CREDIT HEALTH */
  creditCard: { padding: '0.875rem', background: 'var(--bg-soft)', borderBottom: '1px solid var(--border)' },
  creditGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.625rem' },
  creditMini: {
    background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.625rem',
    padding: '0.625rem 0.75rem',
  },
  creditLabel: { fontSize: '0.625rem', fontWeight: 600, color: 'var(--text-light)', textTransform: 'uppercase', letterSpacing: '0.03em' },
  creditValueError: { fontSize: '1.25rem', fontWeight: 800, color: 'var(--error)', fontFamily: 'var(--font-mono)', marginTop: '0.125rem', letterSpacing: '-0.02em' },
  creditValue: { fontSize: '1.25rem', fontWeight: 800, color: 'var(--text)', fontFamily: 'var(--font-mono)', marginTop: '0.125rem', letterSpacing: '-0.02em' },
  creditSubError: { fontSize: '0.6875rem', color: 'var(--error)', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem' },
  creditSubOk: { fontSize: '0.6875rem', color: 'var(--success)', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem' },
  creditSubIcon: { fontSize: '0.875rem' },
  gaugeRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.75rem', marginBottom: '0.375rem' },
  gaugeLabel: { fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-light)' },
  gaugePct: { fontSize: '0.75rem', fontWeight: 700, color: 'var(--error)' },
  gaugeBar: { width: '100%', height: '8px', background: 'var(--border)', borderRadius: '999px', overflow: 'hidden' },
  gaugeFill: { height: '100%', borderRadius: '999px', transition: 'width 0.3s ease' },
  drawActions: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.875rem' },
  drawBtnPrimary: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.375rem',
    padding: '0.5rem 0.625rem', background: 'var(--success-grad)', color: '#fff',
    border: 'none', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer',
  },
  drawBtnGhost: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.375rem',
    padding: '0.5rem 0.625rem', background: 'var(--card)', color: 'var(--text)',
    border: '1px solid var(--border)', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer',
  },
  drawBtnIcon: { fontSize: '1rem' },

  /* LEDGER */
  ledgerBlock: { padding: '0.875rem 1rem', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' },
  ledgerHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.625rem', gap: '0.5rem', flexWrap: 'wrap' },
  ledgerTitle: { fontSize: '0.75rem', fontWeight: 700, color: 'var(--text)' },
  ledgerLink: { fontSize: '0.6875rem', fontWeight: 600, color: 'var(--primary)', background: 'transparent', border: 'none', cursor: 'pointer' },
  ledgerList: { display: 'flex', flexDirection: 'column', gap: '0.5rem', overflowY: 'auto', minHeight: 0 },
  ledgerListWide: { display: 'flex', flexDirection: 'column', gap: '0.5rem' },
  movCard: {
    padding: '0.625rem 0.75rem', borderRadius: '0.625rem', border: '1px solid var(--border)',
    background: 'var(--card)',
  },
  movTop: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem' },
  movLeft: { display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 },
  movIconDebit: {
    width: '28px', height: '28px', borderRadius: '0.375rem', background: 'var(--error-bg)',
    color: 'var(--error)', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  movIconCredit: {
    width: '28px', height: '28px', borderRadius: '0.375rem', background: 'var(--success-bg)',
    color: 'var(--success)', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  movTitle: { fontSize: '0.75rem', fontWeight: 700, color: 'var(--text)' },
  movSub: { fontSize: '0.6875rem', color: 'var(--text-light)' },
  movRight: { textAlign: 'right', flexShrink: 0 },
  movAmountDebit: { fontSize: '0.8125rem', fontWeight: 700, color: 'var(--error)', fontFamily: 'var(--font-mono)' },
  movAmountCredit: { fontSize: '0.8125rem', fontWeight: 700, color: 'var(--success)', fontFamily: 'var(--font-mono)' },
  movDate: { fontSize: '0.625rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' },
  movDivider: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    borderTop: '1px solid var(--border)', marginTop: '0.5rem', paddingTop: '0.375rem',
    fontSize: '0.6875rem',
  },
  movSaldoLabel: { color: 'var(--text-light)' },
  movSaldoValue: { fontWeight: 700, color: 'var(--text)', fontFamily: 'var(--font-mono)' },

  /* CONTACT STRIP */
  contactStrip: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap',
    padding: '0.625rem 1rem', borderTop: '1px solid var(--border)', background: 'var(--bg-soft)',
  },
  contactGroup: { display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' },
  contactItem: { display: 'flex', alignItems: 'center', gap: '0.3125rem', fontSize: '0.6875rem', color: 'var(--text-light)' },
  editDataBtn: { fontSize: '0.6875rem', fontWeight: 700, color: 'var(--primary)', background: 'transparent', border: 'none', cursor: 'pointer' },

  /* FOOTER */
  footbar: {
    minHeight: '40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '0.375rem 1rem', background: 'var(--nav-grad)', borderTop: '1px solid var(--border)',
    gap: '0.5rem', flexWrap: 'wrap',
  },
  footKbdRow: { display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' },
  footKbd: { display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.6875rem', color: 'rgba(255,255,255,0.5)' },
  footStatus: { fontSize: '0.6875rem', color: 'rgba(255,255,255,0.4)' },

  /* MODAL */
  overlay: {
    position: 'fixed', inset: 0, background: 'rgba(8, 27, 46, 0.55)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    zIndex: 200, backdropFilter: 'blur(4px)', padding: '1rem',
  },
  modal: {
    background: 'var(--card)', borderRadius: '0.875rem', width: '100%', maxWidth: '520px',
    overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,0.25)', border: '1px solid var(--border)',
  },
  modalWide: {
    background: 'var(--card)', borderRadius: '0.875rem', width: '100%', maxWidth: '620px',
    overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,0.25)', border: '1px solid var(--border)',
  },
  modalHeader: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '0.875rem 1.25rem', borderBottom: '1px solid var(--border)', background: 'var(--bg-soft)',
  },
  modalTitle: { fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text)', margin: 0 },
  modalClose: {
    width: '32px', height: '32px', borderRadius: '0.375rem', border: '1px solid var(--border)',
    background: 'var(--card)', color: 'var(--text-light)', fontSize: '0.8125rem', cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  modalBody: { padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' },
  modalFooter: {
    display: 'flex', justifyContent: 'flex-end', gap: '0.5rem',
    padding: '0.875rem 1.25rem', borderTop: '1px solid var(--border)',
  },
  cancelBtn: {
    padding: '0.5rem 1rem', background: 'var(--card)', color: 'var(--text-light)',
    border: '1px solid var(--border)', borderRadius: '0.5rem', fontWeight: 600,
    fontSize: '0.8125rem', cursor: 'pointer',
  },
  saveBtn: {
    padding: '0.5rem 1.25rem', background: 'var(--primary-grad)',
    color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: 600,
    fontSize: '0.8125rem', cursor: 'pointer',
  },
  saveBtnDisabled: {
    padding: '0.5rem 1.25rem', background: 'var(--text-light)',
    color: 'white', border: 'none', borderRadius: '0.5rem', fontWeight: 600,
    fontSize: '0.8125rem', cursor: 'not-allowed',
  },
  formRow: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' },
  formField: { display: 'flex', flexDirection: 'column', gap: '0.3125rem' },
  formLabel: { fontSize: '0.6875rem', fontWeight: 600, color: 'var(--text-light)', textTransform: 'uppercase', letterSpacing: '0.03em' },
  formInput: {
    padding: '0.5rem 0.75rem', border: '1px solid var(--border)', borderRadius: '0.5rem',
    fontSize: '0.8125rem', outline: 'none', color: 'var(--text)', background: 'var(--bg-input)',
    boxSizing: 'border-box', fontFamily: 'inherit',
  },
  checkboxRow: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  formCheckbox: { width: '16px', height: '16px', accentColor: 'var(--primary)' },
  checkboxLabel: { fontSize: '0.8125rem', color: 'var(--text-light)' },

  /* PAGO MODAL */
  emptyText: { fontSize: '0.8125rem', color: 'var(--text-light)', textAlign: 'center', padding: '1rem 0' },
  loadingText: { fontSize: '0.8125rem', color: 'var(--text-light)', textAlign: 'center', padding: '1rem 0' },
  payHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' },
  payTicketsHead: { fontSize: '0.75rem', fontWeight: 700, color: 'var(--text)' },
  payActionsBtns: { display: 'flex', gap: '0.375rem' },
  selectBtn: {
    fontSize: '0.625rem', fontWeight: 600, padding: '0.25rem 0.5rem',
    background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '0.375rem',
    cursor: 'pointer', color: 'var(--text-light)',
  },
  ticketList: {
    display: 'flex', flexDirection: 'column', gap: '0.25rem', maxHeight: '180px', overflowY: 'auto',
    background: 'var(--bg-input)', borderRadius: '0.5rem', border: '1px solid var(--border)', padding: '0.25rem',
  },
  ticketRow: {
    display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 0.625rem',
    borderRadius: '0.375rem', cursor: 'pointer', fontSize: '0.8125rem',
    borderBottom: '1px solid var(--border)', color: 'var(--text)',
  },
  checkbox: { width: '16px', height: '16px', accentColor: 'var(--primary)', flexShrink: 0, cursor: 'pointer' },
  ticketInfo: { flex: 1, display: 'flex', justifyContent: 'space-between', gap: '0.5rem' },
  ticketId: { fontWeight: 600, color: 'var(--text)' },
  ticketDate: { color: 'var(--text-light)', fontSize: '0.75rem' },
  ticketTotal: { fontWeight: 700, color: 'var(--offer)', fontFamily: 'var(--font-mono)' },
  totalRow: {
    display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0',
    borderTop: '1px solid var(--border)', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text)',
  },
  totalAmount: { fontWeight: 800, color: 'var(--primary)', fontFamily: 'var(--font-mono)' },
  payField: { display: 'flex', flexDirection: 'column', gap: '0.3125rem' },
  payLabel: { fontSize: '0.6875rem', fontWeight: 600, color: 'var(--text-light)', textTransform: 'uppercase', letterSpacing: '0.03em' },
  payInput: {
    width: '100%', padding: '0.5rem 0.75rem', border: '1px solid var(--border)', borderRadius: '0.5rem',
    fontSize: '0.8125rem', outline: 'none', color: 'var(--text)', background: 'var(--bg-input)',
    boxSizing: 'border-box', fontFamily: 'inherit',
  },
  paySummary: {
    padding: '0.625rem 0.75rem', background: 'var(--card)', borderRadius: '0.5rem',
    border: '1px solid var(--border)',
  },
  paySummaryRow: { display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-light)', padding: '0.125rem 0' },
  paySummaryRowTotal: {
    display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', fontWeight: 700,
    color: 'var(--text)', borderTop: '1px solid var(--border)', paddingTop: '0.375rem', marginTop: '0.25rem',
  },
  payBtn: {
    width: '100%', padding: '0.75rem', background: 'var(--primary-grad)', color: 'white',
    border: 'none', borderRadius: '0.5rem', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer',
    boxShadow: '0 2px 8px var(--shadow-input)',
  },
  payBtnDisabled: {
    width: '100%', padding: '0.75rem', background: 'var(--text-light)', color: 'white',
    border: 'none', borderRadius: '0.5rem', fontWeight: 700, fontSize: '0.875rem', cursor: 'not-allowed',
  },
  saldarBtn: {
    padding: '0.5rem 1.25rem', background: 'var(--offer-grad)', color: 'white',
    border: 'none', borderRadius: '0.5rem', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer',
  },
  payAsociarWrap: { borderTop: '1px dashed var(--border)', paddingTop: '0.75rem' },
  asociarToggle: {
    width: '100%', padding: '0.5rem', background: 'var(--bg-soft)', border: '1px dashed var(--border)',
    borderRadius: '0.5rem', fontWeight: 600, fontSize: '0.75rem', color: 'var(--primary)', cursor: 'pointer',
  },
  asociarTicketRow: {
    display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.625rem 0.75rem',
    background: 'var(--bg-input)', borderRadius: '0.5rem', border: '1px solid var(--border)',
  },
  asociarTicketTitle: { fontWeight: 600, fontSize: '0.8125rem', color: 'var(--text)' },
  asociarTicketSub: { fontSize: '0.6875rem', color: 'var(--text-light)', marginTop: '0.125rem' },
  asociarBtn: {
    padding: '0.375rem 0.75rem', background: 'var(--primary)', color: 'white',
    border: 'none', borderRadius: '0.375rem', fontSize: '0.75rem',
    fontWeight: 600, cursor: 'pointer', flexShrink: 0,
  },

  /* HISTORIAL MODAL */
  historialStats: { display: 'flex', gap: '0.75rem', flexWrap: 'wrap' },
  histStat: {
    fontSize: '0.75rem', color: 'var(--text-light)',
    background: 'var(--bg-soft)', border: '1px solid var(--border)',
    borderRadius: '999px', padding: '0.3125rem 0.75rem',
  },
};

export default CuentasCorrientes;