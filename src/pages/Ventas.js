import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useKeyboard } from '../hooks/useKeyboard';
import { productosAPI, ticketsAPI, clientesAPI, facturacionAPI } from '../services/api';
import QRModal from '../components/QRModal';
import WhatsAppButton from '../components/WhatsAppButton';

const Ventas = () => {
  const navigate = useNavigate();
  const [busqueda, setBusqueda] = useState('');
  const [resultadosBusqueda, setResultadosBusqueda] = useState([]);
  const [productosVenta, setProductosVenta] = useState([]);
  const [total, setTotal] = useState(0);
  const [descuento, setDescuento] = useState(0);
  const [pago, setPago] = useState(0);
  const [cambio, setCambio] = useState(0);
  const [tickets, setTickets] = useState([]);
  const [showTickets, setShowTickets] = useState(false);
  const [productos, setProductos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [clienteSeleccionado, setClienteSeleccionado] = useState(null);
  const [tipoPago, setTipoPago] = useState('contado');
  const [listaPrecios, setListaPrecios] = useState('1');
  const [showQR, setShowQR] = useState(false);
  const [entregaEfectivo, setEntregaEfectivo] = useState(0);
  const [modoPesable, setModoPesable] = useState(false);
  const [whatsappData, setWhatsappData] = useState(null);
  const [facturacionPendiente, setFacturacionPendiente] = useState(null);
  const [facturacionCargando, setFacturacionCargando] = useState(false);
  const listaRef = useRef(null);
  const lineIdCounter = useRef(1);

  useEffect(() => {
    if (listaRef.current) {
      listaRef.current.scrollTop = listaRef.current.scrollHeight;
    }
  }, [productosVenta]);

  useEffect(() => {
    const load = async () => {
      try {
        const [prodsRes, ticketsRes, clientesRes] = await Promise.all([
          productosAPI.getAll(),
          ticketsAPI.getAll(),
          clientesAPI.getAll(),
        ]);
        setProductos(prodsRes.data);
        setTickets(ticketsRes.data);
        setClientes(clientesRes.data);
      } catch (err) {
        console.error('Error al cargar datos:', err);
      }
    };
    load();
  }, []);

  const recalcularTotal = useCallback((prods, desc) => {
    const sub = prods.reduce((acc, p) => acc + parseFloat(p.precio_venta || p.precio) * p.cantidad, 0);
    const conDesc = sub - (sub * (parseFloat(desc) / 100));
    setTotal(conDesc);
  }, []);

  const precioProducto = (p) => parseFloat(p.precio_venta || p.precio);

  const agregarProducto = useCallback((producto) => {
    const precioVenta = listaPrecios === '2'
      ? parseFloat(producto.precio_lista2 || producto.precio)
      : parseFloat(producto.precio);
    setProductosVenta((prev) => {
      const existente = (producto.es_variable || modoPesable)
        ? null
        : prev.find((p) => p.codigo_barras === producto.codigo_barras);
      let nuevos;
      if (existente) {
        nuevos = prev.map((p) =>
          p.codigo_barras === producto.codigo_barras
            ? { ...p, cantidad: p.cantidad + 1 }
            : p
        );
      } else {
        nuevos = [...prev, { ...producto, cantidad: 1, precio_venta: precioVenta, lineId: lineIdCounter.current++ }];
      }
      recalcularTotal(nuevos, descuento);
      return nuevos;
    });
  }, [listaPrecios, descuento, recalcularTotal, modoPesable]);

  const buscarYAgregar = useCallback(async () => {
    const termino = busqueda.trim();
    if (!termino) return;

    const porCodigo = productos.filter((p) => String(p.codigo_barras) === termino);
    if (porCodigo.length === 1) {
      agregarProducto(porCodigo[0]);
      setBusqueda('');
      setResultadosBusqueda([]);
      return;
    }

    const porNombre = productos.filter((p) =>
      p.nombre.toLowerCase().includes(termino.toLowerCase())
    );

    if (porNombre.length === 1) {
      agregarProducto(porNombre[0]);
      setBusqueda('');
      setResultadosBusqueda([]);
    } else     if (porNombre.length > 1) {
      setResultadosBusqueda(porNombre.slice(0, 8));
    } else {
      setResultadosBusqueda([]);
      alert('No se encontró producto con ese código o nombre');
    }
  }, [busqueda, productos, agregarProducto]);

  const seleccionarResultado = useCallback((producto) => {
    agregarProducto(producto);
    setBusqueda('');
    setResultadosBusqueda([]);
  }, [agregarProducto]);

  const cambiarCantidad = useCallback((lineId, nuevaCantidad) => {
    setProductosVenta((prev) => {
      const actualizados = prev.map((p) =>
        p.lineId === lineId ? { ...p, cantidad: Math.max(1, nuevaCantidad) } : p
      );
      recalcularTotal(actualizados, descuento);
      return actualizados;
    });
  }, [descuento, recalcularTotal]);

  const cambiarPrecio = useCallback((lineId, nuevoPrecio) => {
    setProductosVenta((prev) => {
      const actualizados = prev.map((p) =>
        p.lineId === lineId ? { ...p, precio_venta: parseFloat(nuevoPrecio) || 0 } : p
      );
      recalcularTotal(actualizados, descuento);
      return actualizados;
    });
  }, [descuento, recalcularTotal]);

  const eliminarProducto = useCallback((lineId) => {
    setProductosVenta((prev) => {
      const filtrados = prev.filter((p) => p.lineId !== lineId);
      recalcularTotal(filtrados, descuento);
      return filtrados;
    });
  }, [descuento, recalcularTotal]);

  const calcularCambio = useCallback(() => {
    setCambio(pago - total);
  }, [pago, total]);

  const generarTicketHTML = useCallback((prods, desc, tot, cliente, tipo, pagoInfo, nroTicket, datosAfip) => {
    const ahora = new Date();
    const fecha = ahora.toLocaleDateString('es-AR');
    const hora = ahora.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    const sub = prods.reduce((acc, p) => acc + parseFloat(p.precio_venta || p.precio) * p.cantidad, 0);

    // ==================== FACTURA C (ARCA) ====================
    if (datosAfip) {
      const ptoVta = String(datosAfip.ptoVta || 5).padStart(5, '0');
      const nroFmt = String(datosAfip.numero || nroTicket).padStart(8, '0');
      const nroComprobante = `FAC-C-${ptoVta}-${nroFmt}`;
      const fechaVtoFmt = datosAfip.vencimiento
        ? `${datosAfip.vencimiento.substring(6, 8)}/${datosAfip.vencimiento.substring(4, 6)}/${datosAfip.vencimiento.substring(0, 4)}`
        : '';

      const fmtAlicuota = (p) => {
        const alic = parseFloat(p.alicuota_iva || 21);
        const intPart = Math.floor(alic);
        const decPart = Math.round((alic - intPart) * 100);
        return `(${intPart},${String(decPart).padStart(2, '0')})`;
      };

      return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  @page { size: 80mm auto; margin: 0; }
  @media print {
    html, body { width: 80mm; margin: 0; padding: 0; }
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Courier New', monospace; font-size: 11px; line-height: 1.35; width: 80mm; color: #000; background: #fff; }
  .ticket { width: 80mm; padding: 3mm 4mm 5mm 4mm; }
  .header { text-align: center; margin-bottom: 2mm; }
  .header .title { font-size: 13px; font-weight: bold; letter-spacing: 0.5px; }
  .header .subtitle { font-size: 9px; margin-top: 1mm; }
  .header .factura-label { font-size: 10px; font-weight: bold; margin-top: 1.5mm; letter-spacing: 0.5px; }
  .header .factura-label .letra { font-size: 16px; font-weight: bold; border: 2px solid #000; padding: 0 3px; margin-left: 3px; vertical-align: middle; }
  .fiscal-data { font-size: 8.5px; margin-top: 1.5mm; line-height: 1.4; }
  .fiscal-data p { margin-bottom: 0; }
  .section-title { font-size: 10px; font-weight: bold; text-align: center; margin: 2mm 0 1mm 0; letter-spacing: 0.5px; }
  .divider { border-top: 1px dashed #000; margin: 2mm 0; }
  .info-line { display: flex; justify-content: space-between; font-size: 10px; margin-bottom: 0.5mm; }
  .col-header { display: flex; justify-content: space-between; font-size: 8.5px; font-weight: bold; border-bottom: 1px solid #000; padding-bottom: 0.5mm; margin-bottom: 1mm; }
  .item { margin-bottom: 1.5mm; }
  .item-name { font-weight: bold; font-size: 10px; }
  .item-detail { font-size: 9.5px; display: flex; justify-content: space-between; margin-top: 0.3mm; }
  .totals { border-top: 1px dashed #000; padding-top: 2mm; margin-top: 2mm; }
  .total-line { display: flex; justify-content: flex-end; font-size: 12px; font-weight: bold; margin-bottom: 0.5mm; }
  .total-line span:last-child { margin-left: 3mm; }
  .payment-line { font-size: 9.5px; margin-bottom: 0.5mm; }
  .qr-section { text-align: center; margin-top: 3mm; }
  .qr-section img { width: 38mm; height: 38mm; }
  .cae-data { font-size: 8.5px; text-align: center; margin-top: 1.5mm; line-height: 1.5; }
  .arca-footer { text-align: center; margin-top: 2mm; font-size: 10px; font-weight: bold; letter-spacing: 1px; }
  .arca-footer .sub { font-size: 8px; font-weight: normal; letter-spacing: 0; margin-top: 0.5mm; }
  .partial-line { font-size: 9.5px; margin-bottom: 0.5mm; }
  .badge { background: #000; color: #fff; padding: 1px 4px; font-size: 8px; font-weight: bold; }
</style>
</head>
<body>
<div class="ticket">
  <!-- SECCION 1: Encabezado del Emisor -->
  <div class="header">
    <div class="title">SUPER MITRE de MARTIN Marcos</div>
    <div class="subtitle">Av. Bartolomé Mitre 430</div>
    <div class="factura-label">FACTURA (cod. 011) <span class="letra">C</span></div>
    <div class="fiscal-data">
      <p>CUIT Nro: 20-30468401-2</p>
      <p>Ing. Brutos: 20-30468401-2</p>
      <p>Inicio de Actividades: 01-09-2003</p>
      <p>Condición IVA: Monotributo</p>
    </div>
  </div>

  <div class="divider"></div>

  <!-- SECCION 2: Datos del Comprobante -->
  <div class="section-title">FACTURA (cod. 011)</div>
  <div class="info-line">
    <span><strong>N° ${nroComprobante}</strong></span>
  </div>
  <div class="info-line">
    <span>Fecha: ${fecha}</span>
    <span>${hora}</span>
  </div>

  <div class="divider"></div>

  <!-- SECCION 3: Detalle de Productos -->
  <div style="font-size: 8px; text-align: right; margin-bottom: 0.5mm;">Cant x P.Unitario</div>
  <div class="col-header">
    <span>Descripción</span>
    <span>Tasa Iva</span>
    <span>Subtotal</span>
  </div>
  <div>
    ${prods.map((p) => {
      const precio = parseFloat(p.precio_venta || p.precio);
      const subtotal = precio * p.cantidad;
      const alicuota = fmtAlicuota(p);
      return `
    <div class="item">
      <div class="item-name">${p.nombre}</div>
      <div class="item-detail">
        <span>${p.cantidad} x $${precio.toFixed(2)}</span>
        <span>${alicuota}</span>
        <span>$${subtotal.toFixed(2)}</span>
      </div>
    </div>`;
    }).join('')}
  </div>

  <!-- SECCION 4: Totales y Pagos -->
  <div class="totals">
    ${desc > 0 ? `<div class="payment-line" style="text-align:right;">Descuento (${desc}%): -$${(sub * desc / 100).toFixed(2)}</div>` : ''}
    <div class="total-line"><span>Importe Total: $${parseFloat(tot).toFixed(2)}</span></div>
    <div class="payment-line">Pagos: ${tipo === 'mercadopago_qr' ? 'MercadoPago QR' : tipo === 'cuenta_corriente' ? 'Cuenta Corriente' : 'Contado'}</div>
    ${pagoInfo && pagoInfo.parcial ? `
    <div class="divider"></div>
    <div class="partial-line"><strong>Pagado:</strong> $${pagoInfo.pagado.toFixed(2)}</div>
    ${pagoInfo.cc > 0 ? `<div class="partial-line"><strong>A CC:</strong> $${pagoInfo.cc.toFixed(2)}</div>` : ''}
    ${(parseFloat(tot) - pagoInfo.pagado - pagoInfo.cc) > 0 ? `<div class="partial-line"><strong>Saldo pendiente:</strong> $${(parseFloat(tot) - pagoInfo.pagado - pagoInfo.cc).toFixed(2)}</div>` : ''}
    ` : ''}
  </div>

  <div class="divider"></div>

  <!-- SECCION 5: Pie Fiscal y Validación (ARCA) -->
  <div class="qr-section">
    ${datosAfip.qrUrl ? `<img src="${datosAfip.qrUrl}" />` : ''}
  </div>
  <div class="cae-data">
    <div>CAE N°: ${datosAfip.cae}</div>
    <div>Fecha Vto CAE: ${fechaVtoFmt}</div>
  </div>
  <div class="arca-footer">
    <div>ARCA</div>
    <div class="sub">Comprobante Autorizado</div>
  </div>
</div>
</body>
</html>`;
    }

    // ==================== TICKET GENÉRICO (sin facturación) ====================
    const esParcial = pagoInfo && pagoInfo.parcial;
    const montoPagado = esParcial ? pagoInfo.pagado : (tipo === 'contado' ? tot : 0);
    const montoCC = esParcial ? pagoInfo.cc : (tipo === 'cuenta_corriente' ? tot : 0);
    const saldoAnterior = esParcial && cliente ? parseFloat(cliente.saldo_cuenta_corriente) : 0;
    const saldoNuevo = esParcial && cliente ? saldoAnterior + montoCC : 0;
    const falta = esParcial ? (tot - montoPagado - montoCC) : 0;

    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  @page { size: 80mm auto; margin: 0; }
  @media print {
    html, body { width: 80mm; margin: 0; padding: 0; }
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Courier New', monospace; font-size: 12px; line-height: 1.3; width: 80mm; color: #000; background: #fff; }
  .ticket { width: 80mm; padding: 3mm 5mm 5mm 5mm; }
  .header { text-align: center; border-bottom: 1px dashed #000; padding-bottom: 2mm; margin-bottom: 2mm; }
  .header h1 { font-size: 14px; font-weight: bold; letter-spacing: 1px; margin-bottom: 1mm; }
  .header .sub { font-size: 10px; color: #333; }
  .info-line { display: flex; justify-content: space-between; font-size: 10px; margin-bottom: 1mm; }
  .client-line { font-size: 10px; margin-bottom: 1mm; font-weight: bold; }
  .divider { border-top: 1px dashed #000; margin: 2mm 0; }
  .item { margin-bottom: 1.5mm; }
  .item-name { font-weight: bold; font-size: 11px; }
  .item-detail { font-size: 10px; color: #333; display: flex; justify-content: space-between; }
  .totals { border-top: 1px dashed #000; padding-top: 2mm; margin-top: 2mm; }
  .total-line { display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 1mm; }
  .total-final { font-size: 14px; font-weight: bold; border-top: 1px solid #000; padding-top: 1mm; margin-top: 1mm; }
  .footer { text-align: center; border-top: 1px dashed #000; padding-top: 2mm; margin-top: 3mm; font-size: 10px; }
  .footer p { margin-bottom: 0.5mm; }
  .badge { background: #000; color: #fff; padding: 1px 4px; font-size: 9px; font-weight: bold; }
  .partial-line { font-size: 10px; margin-bottom: 0.5mm; }
</style>
</head>
<body>
<div class="ticket">
  <div class="header">
    <h1>SUPER MITRE</h1>
    <div class="sub">Ticket de Venta</div>
  </div>
  <div class="info-line">
    <span>Fecha: ${fecha}</span>
    <span>Hora: ${hora}</span>
  </div>
  <div class="info-line">
    <span><strong>Ticket N° ${nroTicket}</strong></span>
  </div>
  ${cliente ? `<div class="client-line">Cliente: ${cliente.nombre}</div>` : ''}
  ${esParcial ? '<div class="info-line"><span class="badge">PAGO PARCIAL</span></div>' : ''}
  ${tipo === 'cuenta_corriente' && !esParcial ? '<div class="info-line"><span class="badge">CUENTA CORRIENTE</span></div>' : ''}
  ${tipo === 'mercadopago_qr' ? '<div class="info-line"><span class="badge">MERCADOPAGO QR</span></div>' : ''}
  <div class="divider"></div>
  <div>
    ${prods.map((p) => `
    <div class="item">
      <div class="item-name">${p.nombre}</div>
      <div class="item-detail">
        <span>${p.cantidad} x $${parseFloat(p.precio_venta || p.precio).toFixed(2)}</span>
        <span>$${(parseFloat(p.precio_venta || p.precio) * p.cantidad).toFixed(2)}</span>
      </div>
    </div>`).join('')}
  </div>
  <div class="totals">
    <div class="total-line"><span>Subtotal:</span><span>$${sub.toFixed(2)}</span></div>
    ${desc > 0 ? `<div class="total-line"><span>Descuento (${desc}%):</span><span>-$${(sub * desc / 100).toFixed(2)}</span></div>` : ''}
    <div class="total-line total-final"><span>TOTAL:</span><span>$${parseFloat(tot).toFixed(2)}</span></div>
    ${esParcial ? `
    <div class="divider"></div>
    <div class="partial-line"><strong>Pagado en efectivo:</strong> $${montoPagado.toFixed(2)}</div>
    ${montoCC > 0 ? `<div class="partial-line"><strong>A cuenta corriente:</strong> $${montoCC.toFixed(2)}</div>` : ''}
    ${falta > 0 ? `<div class="partial-line" style="font-size:12px;font-weight:bold;"><strong>SALDO PENDIENTE:</strong> $${falta.toFixed(2)}</div>` : ''}
    ${cliente ? `
    <div class="divider"></div>
    <div class="partial-line">Saldo anterior: $${saldoAnterior.toFixed(2)}</div>
    <div class="partial-line"><strong>Nuevo saldo CC:</strong> $${saldoNuevo.toFixed(2)}</div>
    ` : ''}
    ` : ''}
    ${!esParcial && tipo === 'cuenta_corriente' && cliente ? `
    <div class="divider"></div>
    <div class="partial-line">Saldo anterior: $${parseFloat(cliente.saldo_cuenta_corriente).toFixed(2)}</div>
    <div class="partial-line"><strong>Nuevo saldo CC:</strong> $${(parseFloat(cliente.saldo_cuenta_corriente) + parseFloat(tot)).toFixed(2)}</div>
    ` : ''}
  </div>
  <div class="footer">
    <p>¡Gracias por su compra!</p>
    <p>Super Mitre</p>
  </div>
</div>
</body>
</html>`;
  }, []);

  const PRINT_SERVER = 'http://localhost:3210';

  const imprimirTicket = useCallback(async (ticketHTML) => {
    // 1. Intentar Electron
    if (window.electronAPI && window.electronAPI.send) {
      window.electronAPI.send('print-ticket', ticketHTML);
      return;
    }

    // 2. Intentar servidor de impresión local (sin diálogo)
    try {
      const res = await fetch(`${PRINT_SERVER}/print`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html: ticketHTML }),
        signal: AbortSignal.timeout(3000),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success) return;
      }
    } catch {
      // Servidor no disponible, continuar con fallback
    }

    // 3. Fallback: impresión del navegador (con diálogo)
    const printWindow = window.open('', '_blank', 'width=320,height=600');
    if (printWindow) {
      printWindow.document.write(ticketHTML);
      printWindow.document.close();
      setTimeout(() => printWindow.print(), 250);
    } else {
      const blob = new Blob([ticketHTML], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.click();
      URL.revokeObjectURL(url);
    }
  }, []);

  const handlePagoAprobado = useCallback(async ({ orderId, paymentId }) => {
    const ticket = {
      productos: JSON.stringify(productosVenta.map((p) => ({ ...p, precio: p.precio_venta || p.precio }))),
      descuento: parseFloat(descuento),
      total: parseFloat(total),
      id_cliente: clienteSeleccionado?.id_cliente || null,
      tipo_pago: 'mercadopago_qr',
      pago_recibido: parseFloat(total),
      vuelto: 0,
      mp_order_id: orderId,
      mp_payment_id: paymentId
    };

    try {
      const { data } = await ticketsAPI.create(ticket);
      const nroTicket = data?.ticket?.id_ticket || '---';
      const ticketHTML = generarTicketHTML(productosVenta, descuento, total, clienteSeleccionado, 'mercadopago_qr', null, nroTicket);
      imprimirTicket(ticketHTML);

      setProductosVenta([]);
      setTotal(0);
      setDescuento(0);
      setPago(0);
      setCambio(0);
      setClienteSeleccionado(null);
      setTipoPago('contado');
      setShowQR(false);
      setFacturacionPendiente(null);

      const resTickets = await ticketsAPI.getAll();
      setTickets(resTickets.data);
    } catch (err) {
      console.error('Error al emitir ticket:', err);
      alert('Error al emitir el ticket');
    }
  }, [productosVenta, descuento, total, clienteSeleccionado, generarTicketHTML, imprimirTicket]);

  const emitirTicket = useCallback(async () => {
    if (productosVenta.length === 0) {
      alert('No hay productos en la venta');
      return;
    }
    if (tipoPago === 'cuenta_corriente' && !clienteSeleccionado) {
      alert('Seleccioná un cliente para cuenta corriente');
      return;
    }

    const esParcialContado = tipoPago === 'contado' && Number(pago) > 0 && Number(pago) < total;
    const esParcialCC = tipoPago === 'cuenta_corriente' && Number(entregaEfectivo) > 0;
    const esParcial = esParcialContado || esParcialCC;

    const montoPagado = esParcialContado ? Number(pago) : 0;
    const montoEntregaCC = esParcialCC ? Number(entregaEfectivo) : 0;
    const montoCC = esParcialCC ? (total - montoEntregaCC) : (tipoPago === 'cuenta_corriente' ? total : 0);

    if (esParcialCC && montoEntregaCC >= total) {
      alert('La entrega en efectivo no puede ser mayor o igual al total. Use Contado.');
      return;
    }

    const pagoInfo = esParcial ? { parcial: true, pagado: montoPagado + montoEntregaCC, cc: montoCC } : null;

    const ticket = {
      productos: JSON.stringify(productosVenta.map((p) => ({ ...p, precio: p.precio_venta || p.precio }))),
      descuento: parseFloat(descuento),
      total: parseFloat(total),
      id_cliente: clienteSeleccionado?.id_cliente || null,
      tipo_pago: esParcialCC ? 'cuenta_corriente_parcial' : (esParcialContado ? 'contado_parcial' : tipoPago),
      pago_recibido: montoPagado + montoEntregaCC,
      vuelto: tipoPago === 'contado' && !esParcialContado ? parseFloat(cambio) : 0,
    };

    try {
      const { data } = await ticketsAPI.create(ticket);
      const nroTicket = data?.ticket?.id_ticket || data?.ticket?.id_ticket || '---';
      const ticketHTML = generarTicketHTML(productosVenta, descuento, total, clienteSeleccionado, tipoPago, pagoInfo, nroTicket);
      imprimirTicket(ticketHTML);

      if ((tipoPago === 'cuenta_corriente' || esParcialCC) && clienteSeleccionado?.telefono) {
        const productos = productosVenta.map(p => `• ${p.cantidad}x ${p.nombre} $${(p.precio_venta || p.precio) * p.cantidad}`).join('\n');
        const saldoCC = data?.ticket?.cliente?.saldo_cuenta_corriente || (parseFloat(clienteSeleccionado.saldo_cuenta_corriente) + saldoPendienteCC);
        const mensaje = `🧾 *Super Mitre* - Ticket #${nroTicket}\n\n${productos}\n\n💰 Total: $${total.toFixed(2)}\n📋 Tipo: Cuenta Corriente\n📈 Nuevo saldo: $${parseFloat(saldoCC).toFixed(2)}\n\n¡Gracias por tu compra!`;
        setWhatsappData({ telefono: clienteSeleccionado.telefono, mensaje });
      } else {
        setWhatsappData(null);
      }

      setProductosVenta([]);
      setTotal(0);
      setDescuento(0);
      setPago(0);
      setCambio(0);
      setClienteSeleccionado(null);
      setTipoPago('contado');
      setEntregaEfectivo(0);

      const resTickets = await ticketsAPI.getAll();
      setTickets(resTickets.data);
      setFacturacionPendiente(data?.ticket || { id_ticket: nroTicket });
    } catch (err) {
      console.error('Error al emitir ticket:', err);
      alert('Error al emitir el ticket');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productosVenta, descuento, total, pago, cambio, tipoPago, clienteSeleccionado, entregaEfectivo, generarTicketHTML, imprimirTicket]);

  const reimprimirTicket = useCallback((ticket) => {
    const prods = JSON.parse(ticket.productos);
    let pagoInfo = null;
    if (ticket.tipo_pago === 'cuenta_corriente_parcial') {
      pagoInfo = { parcial: true, pagado: ticket.pago_recibido || 0, cc: ticket.total - (ticket.pago_recibido || 0) };
    } else if (ticket.tipo_pago === 'contado_parcial') {
      pagoInfo = { parcial: true, pagado: ticket.pago_recibido || 0, cc: 0 };
    }
    const ticketHTML = generarTicketHTML(prods, ticket.descuento, ticket.total, ticket.cliente, ticket.tipo_pago, pagoInfo, ticket.id_ticket, ticket.cae ? {
      cae: ticket.cae,
      vencimiento: ticket.vencimiento_cae,
      numero: ticket.numero_comprobante_afip,
      tipo: ticket.tipo_comprobante_afip,
      ptoVta: ticket.pto_venta || 5,
      qrUrl: ticket.qr_afip_url,
    } : null);
    imprimirTicket(ticketHTML);
  }, [generarTicketHTML, imprimirTicket]);

  const handleFacturar = useCallback(async (ticket) => {
    setFacturacionCargando(true);
    try {
      const { data } = await facturacionAPI.solicitarCAE({
        id_ticket: ticket.id_ticket,
        tipo_comprobante: 11, // Factura C por defecto (monotributista)
      });

      if (data.ok) {
        const prods = JSON.parse(ticket.productos);
        let pagoInfo = null;
        if (ticket.tipo_pago === 'cuenta_corriente_parcial') {
          pagoInfo = { parcial: true, pagado: ticket.pago_recibido || 0, cc: ticket.total - (ticket.pago_recibido || 0) };
        } else if (ticket.tipo_pago === 'contado_parcial') {
          pagoInfo = { parcial: true, pagado: ticket.pago_recibido || 0, cc: 0 };
        }
        const ticketHTML = generarTicketHTML(prods, ticket.descuento, ticket.total, ticket.cliente, ticket.tipo_pago, pagoInfo, ticket.id_ticket, {
          cae: data.cae,
          vencimiento: data.vencimiento,
          numero: data.numero,
          tipo: data.tipoComprobante,
          ptoVta: data.puntoVenta,
          qrUrl: data.qr_url,
        });
        imprimirTicket(ticketHTML);

        setFacturacionPendiente(null);
        const resTickets = await ticketsAPI.getAll();
        setTickets(resTickets.data);
        alert(`✅ CAE obtenido: ${data.cae}\n${data.nombreComprobante} N° ${data.numero}`);
      }
    } catch (err) {
      console.error('Error al facturar:', err);
      const msg = err.response?.data?.error || err.message;
      alert(`❌ Error al facturar:\n${msg}`);
    } finally {
      setFacturacionCargando(false);
    }
  }, [generarTicketHTML, imprimirTicket]);

  const keyMap = useMemo(() => ({
    F1: () => document.querySelector('.busqueda-input')?.focus(),
    F3: () => calcularCambio(),
    F4: () => emitirTicket(),
    F5: () => { if (tickets.length > 0) reimprimirTicket(tickets[tickets.length - 1]); },
    Escape: () => { setBusqueda(''); setResultadosBusqueda([]); },
  }), [calcularCambio, emitirTicket, tickets, reimprimirTicket]);

  useKeyboard(keyMap);

  const saldoPendienteCC = tipoPago === 'cuenta_corriente' && Number(entregaEfectivo) > 0
    ? total - Number(entregaEfectivo)
    : (tipoPago === 'cuenta_corriente' ? total : 0);

  const subtotalSinDesc = productosVenta.reduce((a, p) => a + precioProducto(p) * p.cantidad, 0);
  const ivaIncluido = subtotalSinDesc * 0.21 / 1.21;
  const fmtPeso = (n) => `$${parseFloat(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div style={styles.posRoot}>
      {/* ── TOP BAR ── */}
      <header style={styles.posTopBar} className="ventas-header">
        <div style={styles.posTopLeft}>
          <div style={styles.posBrand}>
            <div style={styles.posBrandLogo}>S</div>
            <div style={styles.posBrandText}>
              <span style={styles.posBrandTitle}>Super Mitre POS</span>
              <span style={styles.posBrandSub}>Caja #01 • Turno Mañana</span>
            </div>
          </div>
          <nav style={styles.posNav}>
            <button style={styles.posNavItemActive}>Caja <kbd style={styles.posKbd}>F1</kbd></button>
            <button style={styles.posNavItem} onClick={() => setShowTickets(true)}>Historial</button>
            <button style={styles.posNavItem} onClick={() => navigate('/panel')}>Cierre Turno</button>
            <button style={styles.posNavItem} onClick={() => navigate('/cuentas-corrientes')}>Movimientos</button>
            <button style={styles.posNavItem} onClick={() => navigate('/panel')}>Panel</button>
          </nav>
        </div>
        <div style={styles.posTopRight} className="ventas-header-right">
          <div style={styles.posListaWrap}>
            <span style={styles.posListaLabel}>LISTA</span>
            <div style={styles.posListaBtns}>
              <button onClick={() => setListaPrecios('1')} style={listaPrecios === '1' ? styles.posListaBtnActive : styles.posListaBtn}>1</button>
              <button onClick={() => setListaPrecios('2')} style={listaPrecios === '2' ? styles.posListaBtnActive : styles.posListaBtn}>2</button>
            </div>
          </div>
          <div style={styles.posIcons}>
            <span className="material-symbols-outlined" style={styles.posIcon}>sync</span>
            <span className="material-symbols-outlined" style={styles.posIcon}>receipt_long</span>
            <span className="material-symbols-outlined" style={styles.posIcon}>point_of_sale</span>
            <span className="material-symbols-outlined" style={styles.posIcon}>notifications</span>
          </div>
          <button style={styles.posUserBadge} onClick={() => navigate('/cuentas-corrientes')}>
            <span style={styles.posUserAvatar}>MM</span>
            <span style={styles.posUserText}>
              <span style={styles.posUserName}>Martín Marcos</span>
              <span style={styles.posUserRole}>Cajero Activo</span>
            </span>
          </button>
          <button onClick={() => { localStorage.removeItem('authToken'); navigate('/'); }} style={styles.posSalir}>Salir</button>
        </div>
      </header>

      {/* ── HOTKEY BAR ── */}
      <div style={styles.posHotkeyBar}>
        <div style={styles.posHotkeys}>
          <span style={styles.posHotkey}><kbd style={styles.posKbd}>F1</kbd> Buscar</span>
          <span style={styles.posHotkey}><kbd style={styles.posKbd}>F3</kbd> Cambio</span>
          <span style={styles.posHotkeyPrimary}><kbd style={styles.posKbdPrimary}>F4</kbd> Emitir Ticket</span>
          <span style={styles.posHotkey}><kbd style={styles.posKbd}>F5</kbd> Reimprimir</span>
          <span style={styles.posHotkey}><kbd style={styles.posKbdDanger}>Esc</kbd> Cancelar</span>
        </div>
        <div style={styles.posStatus}>
          <span style={styles.posStatusOnline}><span style={styles.posStatusDot} /> Online • Sincronizado</span>
          <span style={styles.posPrinter}>🖨 Térmica Epson TM-T20</span>
        </div>
      </div>

      {/* ── MAIN ── */}
      <main style={styles.posMain} className="ventas-layout posMain">
        {/* LEFT - búsqueda + ticket */}
        <section style={styles.posLeft}>
          <div style={styles.posOmnibox} className="ventas-search-bar">
            <div style={styles.posOmniWrap}>
              <span className="material-symbols-outlined" style={styles.posOmniIcon}>barcode_scanner</span>
              <input
                className="busqueda-input"
                type="text"
                placeholder="Buscá producto o escaneá el código de barras..."
                value={busqueda}
                onChange={(e) => { setBusqueda(e.target.value); setResultadosBusqueda([]); }}
                onKeyDown={(e) => { if (e.key === 'Enter') buscarYAgregar(); }}
                style={styles.posOmniInput}
                autoFocus
              />
              <span style={styles.posOmniHint} className="ventas-search-hint">Enter para agregar</span>
              <button onClick={() => setModoPesable((v) => !v)} style={modoPesable ? styles.posPesableActive : styles.posPesable}>
                <span className="material-symbols-outlined" style={styles.posOmniIconSm}>straighten</span>
                Pesable
              </button>
            </div>
            {resultadosBusqueda.length > 0 && (
              <div style={styles.dropdown}>
                {resultadosBusqueda.map((p, i) => (
                  <button key={i} onClick={() => seleccionarResultado(p)} style={styles.dropdownItem}>
                    <span style={styles.dropdownName}>{p.nombre}</span>
                    <span style={styles.dropdownPrice}>${listaPrecios === '2' ? parseFloat(p.precio_lista2 || p.precio).toFixed(2) : parseFloat(p.precio).toFixed(2)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={styles.posTicketCard}>
            <div style={styles.posTicketHeader}>
              <div style={styles.posTicketTitleWrap}>
                <h3 style={styles.posTicketTitle}>Ticket en Curso</h3>
                <span style={styles.posCountBadge}>{productosVenta.length}</span>
              </div>
              <span style={styles.posOrderHint}>Orden: Recientes primero</span>
            </div>

            {productosVenta.length === 0 ? (
              <div style={styles.posEmpty}>
                <span className="material-symbols-outlined" style={styles.posEmptyIcon}>shopping_cart</span>
                <p style={styles.posEmptyText}>Escaneá o buscá un producto para comenzar</p>
              </div>
            ) : (
              <div style={styles.posTableWrap} ref={listaRef} className="ventas-product-list">
                <table style={styles.posTable}>
                  <thead>
                    <tr>
                      <th style={styles.posTh}></th>
                      <th style={styles.posTh}>Descripción</th>
                      <th style={styles.posThCant}>Cantidad</th>
                      <th style={styles.posThRight}>Precio U.</th>
                      <th style={styles.posThRight}>Subtotal</th>
                      <th style={styles.posTh}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {productosVenta.map((p, i) => {
                      const precio = precioProducto(p);
                      return (
                        <tr key={p.lineId} style={styles.posTr}>
                          <td style={styles.posTdIndex}>{i + 1}</td>
                          <td style={styles.posTdDesc}>
                            <span style={styles.posProdName}>{p.nombre}</span>
                            {p.es_variable && <span style={styles.variableBadge}>variable</span>}
                          </td>
                          <td style={styles.posTdCant}>
                            <div style={styles.posStepper}>
                              <button onClick={() => cambiarCantidad(p.lineId, p.cantidad - 1)} style={styles.posStepBtn}>−</button>
                              <input type="number" min="1" value={p.cantidad} onChange={(e) => cambiarCantidad(p.lineId, parseInt(e.target.value) || 1)} style={styles.qtyInputInline} />
                              <button onClick={() => cambiarCantidad(p.lineId, p.cantidad + 1)} style={styles.posStepBtn}>+</button>
                            </div>
                          </td>
                          <td style={styles.posTdRight}>
                            <input type="number" min="0" step="0.01" value={p.precio_venta || p.precio} onChange={(e) => cambiarPrecio(p.lineId, e.target.value)} style={styles.priceInputInline} />
                          </td>
                          <td style={styles.posTdSubtotal}>{fmtPeso(precio * p.cantidad)}</td>
                          <td style={styles.posTdDel}>
                            <button onClick={() => eliminarProducto(p.lineId)} style={styles.removeBtn}>✕</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div style={styles.posTicketFooter}>
              <div style={styles.posDiscWrap}>
                <span style={styles.posDiscLabel}>Descuento Global</span>
                <div style={styles.posDiscInputWrap}>
                  <input type="number" min="0" max="100" value={descuento} onChange={(e) => setDescuento(parseFloat(e.target.value) || 0)} onBlur={() => recalcularTotal(productosVenta, descuento)} style={styles.posDiscInput} />
                  <span style={styles.posDiscSuffix}>%</span>
                </div>
              </div>
              <button onClick={() => { setProductosVenta([]); setTotal(0); setDescuento(0); setPago(0); setCambio(0); }} style={styles.posClearBtn}>Limpiar todo</button>
            </div>
          </div>
        </section>

        {/* RIGHT - settlement dock */}
        <aside style={styles.posRight} className="ventas-right">
          {/* Tipo de pago */}
          <div style={styles.posSection}>
            <span style={styles.posSectionLabel}>TIPO DE PAGO</span>
            <div style={styles.posPayGrid}>
              <button onClick={() => { setTipoPago('contado'); setClienteSeleccionado(null); setEntregaEfectivo(0); }} style={tipoPago === 'contado' ? styles.posPayActive : styles.posPayInactive}>
                <span className="material-symbols-outlined" style={styles.posPayIcon}>payments</span>
                <span style={styles.posPayTitle}>Contado</span>
                <span style={styles.posPaySub}>Efectivo</span>
              </button>
              <button onClick={() => { setTipoPago('cuenta_corriente'); setEntregaEfectivo(0); }} style={tipoPago === 'cuenta_corriente' ? styles.posPayActiveCC : styles.posPayInactive}>
                <span className="material-symbols-outlined" style={styles.posPayIcon}>account_balance_wallet</span>
                <span style={styles.posPayTitle}>Cta. Cte.</span>
                <span style={styles.posPaySub}>Cliente</span>
              </button>
              <button onClick={() => { setTipoPago('qr'); setClienteSeleccionado(null); setEntregaEfectivo(0); }} style={tipoPago === 'qr' ? styles.posPayActiveQR : styles.posPayInactive}>
                <span className="material-symbols-outlined" style={styles.posPayIcon}>qr_code_scanner</span>
                <span style={styles.posPayTitle}>QR Interop</span>
                <span style={styles.posPaySub}>MercadoPago</span>
              </button>
              <button style={styles.posPayInactive} disabled title="Próximamente">
                <span className="material-symbols-outlined" style={styles.posPayIcon}>credit_card</span>
                <span style={styles.posPayTitle}>Tarjetas</span>
                <span style={styles.posPaySub}>Próximamente</span>
              </button>
            </div>

            {tipoPago === 'cuenta_corriente' && (
              <div style={styles.posFieldGroup}>
                <label style={styles.posLabel}>Cliente</label>
                <select value={clienteSeleccionado?.id_cliente || ''} onChange={(e) => { const cli = clientes.find((c) => c.id_cliente === parseInt(e.target.value)); setClienteSeleccionado(cli || null); }} style={styles.posSelect}>
                  <option value="">-- Elegir cliente --</option>
                  {clientes.filter((c) => c.es_cuenta_corriente).map((c) => (
                    <option key={c.id_cliente} value={c.id_cliente}>{c.nombre} (Saldo: ${parseFloat(c.saldo_cuenta_corriente).toFixed(0)})</option>
                  ))}
                </select>
                {clienteSeleccionado && (
                  <div style={styles.clientInfo}>
                    <p><strong>{clienteSeleccionado.nombre}</strong></p>
                    <p>Saldo: ${parseFloat(clienteSeleccionado.saldo_cuenta_corriente).toFixed(2)} / Límite: ${parseFloat(clienteSeleccionado.limite_credito).toFixed(2)}</p>
                    {parseFloat(clienteSeleccionado.saldo_cuenta_corriente) + saldoPendienteCC > parseFloat(clienteSeleccionado.limite_credito) && (
                      <p style={{ color: 'var(--error)', fontWeight: '600', fontSize: '0.75rem' }}>⚠ Excede límite de crédito</p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Totales */}
          <div style={styles.posTotalsCard}>
            <div style={styles.posTotRow}>
              <span>Subtotal Gravado</span>
              <span style={styles.posTotValue}>{fmtPeso(subtotalSinDesc)}</span>
            </div>
            <div style={styles.posTotRow}>
              <span>Descuento {descuento > 0 ? `(${descuento}%)` : ''}</span>
              <span style={descuento > 0 ? { ...styles.posTotValue, color: 'var(--offer)' } : styles.posTotValueMuted}>{descuento > 0 ? `−${fmtPeso((subtotalSinDesc * descuento) / 100)}` : '—'}</span>
            </div>
            <div style={styles.posTotRow}>
              <span>IVA incluido</span>
              <span style={styles.posTotValue}>{fmtPeso(ivaIncluido)}</span>
            </div>
            <div style={styles.posTotTotal}>
              <span style={styles.posTotTotalLabel}>TOTAL</span>
              <span style={styles.posTotTotalValue}>{fmtPeso(total)}</span>
            </div>
          </div>

          {/* Efectivo */}
          {tipoPago === 'contado' && (
            <div style={styles.posCash}>
              <div style={styles.posCashRow}>
                <span style={styles.posCashLabel}>Pagó con (Efectivo):</span>
                <input type="number" min="0" value={pago} onChange={(e) => setPago(parseFloat(e.target.value) || 0)} onBlur={calcularCambio} style={styles.posCashInput} />
              </div>
              <div style={styles.posDenomRow}>
                <button onClick={() => { setPago(total); setCambio(0); }} style={styles.posDenom}>Exacto</button>
                {[1000, 2000, 5000, 10000].map((m) => (
                  <button key={m} onClick={() => { const nuevo = pago + m; setPago(nuevo); setCambio(nuevo - total); }} style={styles.posDenom}>+{m.toLocaleString('es-AR')}</button>
                ))}
              </div>
              {pago > 0 && (
                <div style={cambio >= 0 ? styles.posCambioOk : styles.posCambioWarn}>
                  <span className="material-symbols-outlined" style={styles.posCambioIcon}>{cambio >= 0 ? 'payout' : 'warning'}</span>
                  <span>{cambio >= 0 ? `CAMBIO ${fmtPeso(cambio)}` : `FALTA ${fmtPeso(Math.abs(cambio))}`}</span>
                </div>
              )}
            </div>
          )}

          {/* CC parcial */}
          {tipoPago === 'cuenta_corriente' && (
            <div style={styles.posCash}>
              <div style={styles.posCashRow}>
                <span style={styles.posCashLabel}>Entrega efectivo</span>
                <input type="number" min="0" max={total} step="0.01" value={entregaEfectivo} onChange={(e) => setEntregaEfectivo(parseFloat(e.target.value) || 0)} style={styles.posCashInput} />
              </div>
              {Number(entregaEfectivo) > 0 && (
                <div style={styles.posTotRow}>
                  <span>A CC</span>
                  <span style={{ ...styles.posTotValue, color: 'var(--offer)' }}>{fmtPeso(total - Number(entregaEfectivo))}</span>
                </div>
              )}
              {clienteSeleccionado && (
                <div style={styles.posTotRow}>
                  <span>Nuevo saldo CC</span>
                  <span style={{ ...styles.posTotValue, color: 'var(--offer)' }}>{fmtPeso(parseFloat(clienteSeleccionado.saldo_cuenta_corriente) + saldoPendienteCC)}</span>
                </div>
              )}
            </div>
          )}

          {/* Acciones */}
          <div style={styles.posActions}>
            {tipoPago === 'qr' ? (
              <button onClick={() => setShowQR(true)} style={styles.emitBtn} disabled={productosVenta.length === 0 || total <= 0}>
                <span className="material-symbols-outlined" style={styles.posActionIcon}>qr_code_scanner</span>
                Pagar con QR ({fmtPeso(total)})
              </button>
            ) : (
              <button onClick={emitirTicket} style={styles.emitBtn}>
                Emitir Ticket <kbd style={styles.posEmitKbd}>F4</kbd>
              </button>
            )}
            <div style={styles.posSecondaryRow}>
              <button onClick={() => setShowTickets(true)} style={styles.secondaryBtn}>Ver Tickets</button>
              {facturacionPendiente && (
                <button onClick={() => handleFacturar(facturacionPendiente)} style={styles.facturarBtn} disabled={facturacionCargando}>
                  {facturacionCargando ? '⏳ Facturando...' : '📄 Facturar (CAE)'}
                </button>
              )}
            </div>
            {whatsappData && (
              <div style={{ marginTop: '0.5rem' }}>
                <WhatsAppButton telefono={whatsappData.telefono} mensaje={whatsappData.mensaje} texto="Enviar por WhatsApp" />
              </div>
            )}
          </div>
        </aside>
      </main>

      {/* Modal Tickets */}
      {showTickets && (
        <div style={styles.modalOverlay} onClick={() => setShowTickets(false)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h3 style={styles.modalTitle}>Tickets Emitidos</h3>
              <button onClick={() => setShowTickets(false)} style={styles.modalClose}>✕</button>
            </div>
            <div style={styles.modalBody}>
              {tickets.length === 0 ? (
                <p style={styles.emptyMsg}>No hay tickets emitidos</p>
              ) : (
                tickets.map((t, i) => (
                  <div key={i} style={styles.ticketRow}>
                    <div>
                      <p style={styles.ticketDate}>{new Date(t.fecha).toLocaleString('es-AR')}</p>
                      <p style={styles.ticketTotal}>${parseFloat(t.total).toFixed(2)}</p>
                      {t.tipo_pago === 'cuenta_corriente' && <span style={styles.ccBadge}>CC</span>}
                      {t.tipo_pago === 'mercadopago_qr' && <span style={styles.mpBadge}>MP</span>}
                      {t.tipo_pago === 'cuenta_corriente_parcial' && <span style={styles.partialBadge}>CC PARCIAL</span>}
                      {t.tipo_pago === 'contado_parcial' && <span style={styles.partialBadge}>CONTADO PARCIAL</span>}
                      {t.cae && <span style={styles.caeBadge}>CAE: {t.cae}</span>}
                    </div>
                    <div style={{ display: 'flex', gap: '0.375rem' }}>
                      {!t.cae && (
                        <button
                          onClick={() => { setShowTickets(false); handleFacturar(t); }}
                          style={styles.facturarSmallBtn}
                          disabled={facturacionCargando}
                        >
                          Facturar
                        </button>
                      )}
                      <button onClick={() => reimprimirTicket(t)} style={styles.reprintBtn}>Reimprimir</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal QR */}
      {showQR && (
        <QRModal
          total={total}
          productos={productosVenta}
          onPagoAprobado={handlePagoAprobado}
          onCancelar={() => setShowQR(false)}
        />
      )}
    </div>
  );
};

const styles = {
  /* ── POS ROOT (full-bleed, sin Navbar/Footer globales) ── */
  posRoot: {
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    background: 'var(--bg)',
    fontFamily: 'var(--font-sans)',
    color: 'var(--text)',
    overflow: 'hidden',
  },

  /* ── TOP BAR ── */
  posTopBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '1rem',
    padding: '0.625rem 1.25rem',
    background: 'var(--card)',
    borderBottom: '1px solid var(--border)',
    minHeight: '60px',
    flexShrink: 0,
  },
  posTopLeft: { display: 'flex', alignItems: 'center', gap: '1.5rem', minWidth: 0 },
  posBrand: { display: 'flex', alignItems: 'center', gap: '0.625rem' },
  posBrandLogo: {
    width: '38px',
    height: '38px',
    borderRadius: '10px',
    background: 'var(--primary-grad)',
    color: 'var(--white)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '800',
    fontSize: '1.125rem',
    boxShadow: '0 2px 8px var(--shadow-input)',
  },
  posBrandText: { display: 'flex', flexDirection: 'column', lineHeight: 1.15 },
  posBrandTitle: { fontWeight: '700', fontSize: '0.9375rem', color: 'var(--text)' },
  posBrandSub: { fontSize: '0.6875rem', color: 'var(--text-light)' },
  posNav: { display: 'flex', alignItems: 'center', gap: '0.25rem', overflowX: 'auto', scrollbarWidth: 'none' },
  posNavItemActive: {
    padding: '0.45rem 0.75rem',
    borderRadius: '10px',
    background: 'var(--bg-soft)',
    color: 'var(--primary)',
    border: '1px solid var(--border)',
    fontSize: '0.8125rem',
    fontWeight: '600',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.375rem',
    whiteSpace: 'nowrap',
  },
  posNavItem: {
    padding: '0.45rem 0.75rem',
    borderRadius: '10px',
    background: 'transparent',
    color: 'var(--text-light)',
    border: '1px solid transparent',
    fontSize: '0.8125rem',
    fontWeight: '500',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  posKbd: {
    fontFamily: 'var(--font-mono)',
    fontSize: '0.625rem',
    padding: '0.125rem 0.375rem',
    borderRadius: '6px',
    background: 'var(--card)',
    border: '1px solid var(--border)',
    color: 'var(--text-light)',
    boxShadow: '0 1px 2px var(--shadow-soft)',
  },
  posTopRight: { display: 'flex', alignItems: 'center', gap: '0.875rem', flexShrink: 0 },
  posListaWrap: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  posListaLabel: {
    fontSize: '0.6875rem',
    fontWeight: '600',
    color: 'var(--text-light)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  posListaBtns: { display: 'flex', gap: '0.25rem', background: 'var(--bg-input)', border: '1px solid var(--border)', borderRadius: '10px', padding: '0.1875rem' },
  posListaBtnActive: { padding: '0.25rem 0.625rem', borderRadius: '8px', background: 'var(--primary)', color: 'var(--white)', border: 'none', fontWeight: '700', fontSize: '0.75rem', cursor: 'pointer' },
  posListaBtn: { padding: '0.25rem 0.625rem', borderRadius: '8px', background: 'transparent', color: 'var(--text-light)', border: 'none', fontWeight: '500', fontSize: '0.75rem', cursor: 'pointer' },
  posIcons: { display: 'flex', alignItems: 'center', gap: '0.25rem' },
  posIcon: { fontSize: '20px', color: 'var(--text-light)', padding: '0.375rem', borderRadius: '8px', cursor: 'pointer' },
  posUserBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.25rem 0.625rem 0.25rem 0.25rem',
    borderRadius: '999px',
    border: '1px solid var(--border)',
    background: 'var(--card)',
    cursor: 'pointer',
  },
  posUserAvatar: {
    width: '30px',
    height: '30px',
    borderRadius: '999px',
    background: 'var(--nav-grad)',
    color: 'var(--white)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '700',
    fontSize: '0.6875rem',
  },
  posUserText: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.1 },
  posUserName: { fontSize: '0.75rem', fontWeight: '600', color: 'var(--text)' },
  posUserRole: { fontSize: '0.625rem', color: 'var(--text-light)' },
  posSalir: {
    padding: '0.5rem 1rem',
    borderRadius: '10px',
    border: '1px solid var(--border)',
    background: 'var(--card)',
    color: 'var(--text-light)',
    fontSize: '0.8125rem',
    fontWeight: '500',
    cursor: 'pointer',
  },

  /* ── HOTKEY BAR ── */
  posHotkeyBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '1rem',
    padding: '0.375rem 1.25rem',
    background: 'var(--card)',
    borderBottom: '1px solid var(--border)',
    flexShrink: 0,
  },
  posHotkeys: { display: 'flex', alignItems: 'center', gap: '0.875rem' },
  posHotkey: { display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.6875rem', color: 'var(--text-light)', fontWeight: '500' },
  posHotkeyPrimary: { display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.6875rem', color: 'var(--primary)', fontWeight: '700' },
  posKbdPrimary: {
    fontFamily: 'var(--font-mono)',
    fontSize: '0.625rem',
    padding: '0.125rem 0.375rem',
    borderRadius: '6px',
    background: 'var(--primary)',
    color: 'var(--white)',
    boxShadow: '0 1px 2px var(--shadow-input)',
  },
  posKbdDanger: {
    fontFamily: 'var(--font-mono)',
    fontSize: '0.625rem',
    padding: '0.125rem 0.375rem',
    borderRadius: '6px',
    background: 'var(--error-bg)',
    border: '1px solid var(--error-border)',
    color: 'var(--error)',
  },
  posStatus: { display: 'flex', alignItems: 'center', gap: '1rem' },
  posStatusOnline: { display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.6875rem', color: 'var(--text-light)' },
  posStatusDot: { width: '8px', height: '8px', borderRadius: '999px', background: 'var(--success)', boxShadow: '0 0 0 3px var(--success-bg)' },
  posPrinter: { fontSize: '0.6875rem', color: 'var(--text-light)' },

  /* ── MAIN LAYOUT 70/30 ── */
  posMain: { flex: 1, display: 'flex', minHeight: 0, padding: '1.25rem', gap: '1.25rem' },
  posLeft: { flex: 1, display: 'flex', flexDirection: 'column', gap: '0.875rem', minWidth: 0 },

  /* ── OMNIBOX ── */
  posOmnibox: { position: 'relative' },
  posOmniWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    background: 'var(--card)',
    border: '1px solid var(--border)',
    borderRadius: '14px',
    padding: '0.25rem 1rem',
    boxShadow: 'var(--shadow-card)',
    transition: 'border-color 0.15s, box-shadow 0.15s',
  },
  posOmniIcon: { fontSize: '24px', color: 'var(--primary)' },
  posOmniInput: { flex: 1, padding: '0.75rem 0', border: 'none', fontSize: '1rem', outline: 'none', background: 'transparent', color: 'var(--text)', minWidth: 0 },
  posOmniHint: { fontSize: '0.6875rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' },
  posOmniIconSm: { fontSize: '16px' },
  posPesable: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.375rem',
    padding: '0.375rem 0.75rem',
    borderRadius: '10px',
    border: '1px solid var(--border)',
    background: 'var(--card)',
    color: 'var(--text-light)',
    fontSize: '0.8125rem',
    fontWeight: '600',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  posPesableActive: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.375rem',
    padding: '0.375rem 0.75rem',
    borderRadius: '10px',
    border: '1px solid var(--primary)',
    background: 'var(--bg-soft)',
    color: 'var(--primary)',
    fontSize: '0.8125rem',
    fontWeight: '700',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },

  /* ── DROPDOWN ── */
  dropdown: { position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '14px', boxShadow: 'var(--shadow-card)', zIndex: 50, maxHeight: '300px', overflowY: 'auto' },
  dropdownItem: { display: 'flex', justifyContent: 'space-between', width: '100%', padding: '0.75rem 1rem', background: 'var(--card)', border: 'none', borderBottom: '1px solid var(--border)', fontSize: '0.875rem', cursor: 'pointer', textAlign: 'left' },
  dropdownName: { color: 'var(--text)' },
  dropdownPrice: { color: 'var(--primary)', fontWeight: '700' },

  /* ── TICKET CARD ── */
  posTicketCard: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    background: 'var(--card)',
    borderRadius: '16px',
    border: '1px solid var(--border)',
    boxShadow: 'var(--shadow-card)',
    overflow: 'hidden',
    minHeight: 0,
  },
  posTicketHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.875rem 1.125rem', borderBottom: '1px solid var(--border)' },
  posTicketTitleWrap: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  posTicketTitle: { fontSize: '0.9375rem', fontWeight: '700', color: 'var(--text)', margin: 0 },
  posCountBadge: {
    minWidth: '1.5rem',
    padding: '0.125rem 0.5rem',
    borderRadius: '999px',
    background: 'var(--primary)',
    color: 'var(--white)',
    fontSize: '0.75rem',
    fontWeight: '700',
    textAlign: 'center',
  },
  posOrderHint: { fontSize: '0.625rem', color: 'var(--text-muted)' },
  posEmpty: { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.625rem', padding: '3rem 1rem', color: 'var(--text-muted)', minHeight: '180px' },
  posEmptyIcon: { fontSize: '48px', color: 'var(--border-strong)' },
  posEmptyText: { fontSize: '0.875rem', margin: 0 },
  posTableWrap: { flex: 1, overflowY: 'auto', scrollBehavior: 'smooth', minHeight: 0 },
  posTable: { width: '100%', borderCollapse: 'collapse', fontSize: '0.8125rem' },
  posTh: { textAlign: 'left', padding: '0.625rem 0.875rem', fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', fontWeight: '600', borderBottom: '1px solid var(--border)', background: 'var(--bg-input)', position: 'sticky', top: 0 },
  posThCant: { textAlign: 'center', padding: '0.625rem 0.875rem', fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', fontWeight: '600', borderBottom: '1px solid var(--border)', background: 'var(--bg-input)', position: 'sticky', top: 0 },
  posThRight: { textAlign: 'right', padding: '0.625rem 0.875rem', fontSize: '0.625rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', fontWeight: '600', borderBottom: '1px solid var(--border)', background: 'var(--bg-input)', position: 'sticky', top: 0 },
  posTr: { borderBottom: '1px solid var(--border)', transition: 'background 0.1s' },
  posTdIndex: { padding: '0.625rem 0.875rem', color: 'var(--text-muted)', fontSize: '0.6875rem', width: '2rem' },
  posTdDesc: { padding: '0.625rem 0.875rem' },
  posProdName: { fontWeight: '600', color: 'var(--text)', fontSize: '0.8125rem' },
  variableBadge: { marginLeft: '0.375rem', fontSize: '0.5rem', background: 'var(--warn-bg)', color: 'var(--warn-text)', padding: '0.125rem 0.375rem', borderRadius: '0.25rem', fontWeight: '700', textTransform: 'uppercase' },
  posTdCant: { padding: '0.625rem 0.875rem', textAlign: 'center' },
  posStepper: { display: 'inline-flex', alignItems: 'center', border: '1px solid var(--border)', borderRadius: '8px', background: 'var(--card)', overflow: 'hidden' },
  posStepBtn: { width: '28px', height: '28px', border: 'none', background: 'var(--bg-soft)', color: 'var(--text)', fontSize: '1rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  qtyInputInline: { width: '44px', border: 'none', textAlign: 'center', fontSize: '0.8125rem', fontWeight: '600', color: 'var(--text)', outline: 'none', background: 'var(--card)' },
  posTdRight: { padding: '0.625rem 0.875rem', textAlign: 'right' },
  priceInputInline: { width: '88px', padding: '0.375rem 0.5rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.8125rem', textAlign: 'right', outline: 'none', background: 'var(--bg-input)', color: 'var(--text)', fontFamily: 'var(--font-mono)' },
  posTdSubtotal: { padding: '0.625rem 0.875rem', textAlign: 'right', fontWeight: '700', color: 'var(--text)', whiteSpace: 'nowrap' },
  posTdDel: { padding: '0.625rem 0.875rem', textAlign: 'right', width: '3rem' },
  removeBtn: { width: '28px', height: '28px', borderRadius: '8px', border: 'none', background: 'var(--error-bg)', color: 'var(--error)', fontSize: '0.8125rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },

  posTicketFooter: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.875rem', padding: '0.75rem 1.125rem', borderTop: '1px solid var(--border)', background: 'var(--bg-input)' },
  posDiscWrap: { display: 'flex', alignItems: 'center', gap: '0.5rem' },
  posDiscLabel: { fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-light)' },
  posDiscInputWrap: { position: 'relative', display: 'flex', alignItems: 'center' },
  posDiscInput: { width: '64px', padding: '0.375rem 1.5rem 0.375rem 0.5rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.75rem', textAlign: 'right', outline: 'none', background: 'var(--card)', color: 'var(--text)', fontFamily: 'var(--font-mono)' },
  posDiscSuffix: { position: 'absolute', right: '0.5rem', fontSize: '0.6875rem', color: 'var(--text-muted)', pointerEvents: 'none' },
  posClearBtn: { padding: '0.5rem 0.875rem', borderRadius: '10px', border: '1px solid var(--border)', background: 'var(--card)', color: 'var(--error)', fontSize: '0.75rem', fontWeight: '600', cursor: 'pointer' },

  /* ── RIGHT DOCK ── */
  posRight: { width: '400px', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '0.875rem', overflowY: 'auto', minHeight: 0 },
  posSection: { background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)', padding: '1rem', boxShadow: 'var(--shadow-card)' },
  posSectionLabel: { display: 'block', fontSize: '0.625rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.625rem' },
  posPayGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' },
  posPayActive: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '0.125rem',
    padding: '0.625rem 0.75rem',
    borderRadius: '12px',
    border: '2px solid var(--primary)',
    background: 'var(--bg-soft)',
    cursor: 'pointer',
    textAlign: 'left',
  },
  posPayActiveCC: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '0.125rem',
    padding: '0.625rem 0.75rem',
    borderRadius: '12px',
    border: '2px solid var(--offer)',
    background: 'var(--offer-bg)',
    cursor: 'pointer',
    textAlign: 'left',
  },
  posPayActiveQR: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '0.125rem',
    padding: '0.625rem 0.75rem',
    borderRadius: '12px',
    border: '2px solid var(--success)',
    background: 'var(--success-bg)',
    cursor: 'pointer',
    textAlign: 'left',
  },
  posPayInactive: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '0.125rem',
    padding: '0.625rem 0.75rem',
    borderRadius: '12px',
    border: '1px solid var(--border)',
    background: 'var(--card)',
    cursor: 'pointer',
    textAlign: 'left',
    opacity: 0.85,
  },
  posPayIcon: { fontSize: '20px', color: 'var(--primary)' },
  posPayTitle: { fontSize: '0.8125rem', fontWeight: '700', color: 'var(--text)' },
  posPaySub: { fontSize: '0.625rem', color: 'var(--text-light)' },

  posFieldGroup: { marginTop: '0.75rem' },
  posLabel: { display: 'block', fontSize: '0.6875rem', fontWeight: '600', color: 'var(--text-light)', marginBottom: '0.375rem', textTransform: 'uppercase' },
  posSelect: { width: '100%', padding: '0.5rem 0.75rem', border: '1px solid var(--border)', borderRadius: '10px', fontSize: '0.8125rem', outline: 'none', background: 'var(--card)' },
  clientInfo: { marginTop: '0.5rem', padding: '0.5rem', background: 'var(--bg)', borderRadius: '8px', fontSize: '0.75rem', color: 'var(--text)' },

  posTotalsCard: { background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)', padding: '1rem', boxShadow: 'var(--shadow-card)' },
  posTotRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.3rem 0', fontSize: '0.8125rem', color: 'var(--text-light)' },
  posTotValue: { fontSize: '0.8125rem', fontWeight: '600', color: 'var(--text)', fontFamily: 'var(--font-mono)' },
  posTotValueMuted: { fontSize: '0.8125rem', fontWeight: '600', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' },
  posTotTotal: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '0.5rem', paddingTop: '0.75rem', borderTop: '2px solid var(--border)' },
  posTotTotalLabel: { fontSize: '0.875rem', fontWeight: '800', color: 'var(--text)', textTransform: 'uppercase', letterSpacing: '0.05em' },
  posTotTotalValue: { fontSize: '2rem', fontWeight: '800', color: 'var(--primary)', fontFamily: 'var(--font-sans)', lineHeight: 1 },

  posCash: { background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)', padding: '1rem', boxShadow: 'var(--shadow-card)', display: 'flex', flexDirection: 'column', gap: '0.625rem' },
  posCashRow: { display: 'flex', alignItems: 'center', gap: '0.625rem' },
  posCashLabel: { fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-light)', whiteSpace: 'nowrap' },
  posCashInput: {
    flex: 1,
    padding: '0.625rem 0.75rem',
    border: '1px solid var(--border)',
    borderRadius: '10px',
    fontSize: '1rem',
    fontWeight: '700',
    fontFamily: 'var(--font-mono)',
    textAlign: 'right',
    outline: 'none',
    background: 'var(--bg-input)',
    color: 'var(--text)',
  },
  posDenomRow: { display: 'flex', flexWrap: 'wrap', gap: '0.375rem' },
  posDenom: {
    padding: '0.375rem 0.625rem',
    borderRadius: '8px',
    border: '1px solid var(--border)',
    background: 'var(--card)',
    color: 'var(--text-light)',
    fontSize: '0.75rem',
    fontWeight: '600',
    cursor: 'pointer',
  },
  posCambioOk: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.375rem',
    padding: '0.625rem',
    borderRadius: '10px',
    background: 'var(--success-bg)',
    color: 'var(--success)',
    fontSize: '0.9375rem',
    fontWeight: '800',
  },
  posCambioWarn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.375rem',
    padding: '0.625rem',
    borderRadius: '10px',
    background: 'var(--error-bg)',
    color: 'var(--error)',
    fontSize: '0.9375rem',
    fontWeight: '800',
  },
  posCambioIcon: { fontSize: '20px' },

  /* ── ACCIONES ── */
  posActions: { display: 'flex', flexDirection: 'column', gap: '0.5rem' },
  emitBtn: {
    width: '100%',
    padding: '0.875rem',
    background: 'var(--primary-grad)',
    color: 'var(--white)',
    border: 'none',
    borderRadius: '12px',
    fontWeight: '700',
    fontSize: '0.9375rem',
    cursor: 'pointer',
    boxShadow: '0 4px 14px var(--shadow-input)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
  },
  posEmitKbd: { fontFamily: 'var(--font-mono)', fontSize: '0.625rem', padding: '0.125rem 0.375rem', borderRadius: '6px', background: 'rgba(255,255,255,0.2)', color: 'var(--white)' },
  posActionIcon: { fontSize: '20px' },
  posSecondaryRow: { display: 'flex', gap: '0.5rem' },
  secondaryBtn: { flex: 1, padding: '0.625rem', background: 'var(--card)', color: 'var(--text-light)', border: '1px solid var(--border)', borderRadius: '10px', fontWeight: '600', fontSize: '0.8125rem', cursor: 'pointer' },
  facturarBtn: { flex: 1, padding: '0.625rem', background: 'var(--success-grad)', color: 'var(--white)', border: 'none', borderRadius: '10px', fontWeight: '700', fontSize: '0.8125rem', cursor: 'pointer', boxShadow: '0 2px 8px var(--success-bg)' },

  /* Modal */
  modalOverlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, backdropFilter: 'blur(4px)' },
  modal: { background: 'var(--card)', borderRadius: '20px', width: '90%', maxWidth: '500px', maxHeight: '80vh', overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,0.15)' },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)' },
  modalTitle: { fontSize: '1rem', fontWeight: '600', color: 'var(--text)', margin: 0 },
  modalClose: { width: '32px', height: '32px', borderRadius: '0.375rem', border: 'none', background: 'var(--bg)', color: 'var(--text-light)', fontSize: '1rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  modalBody: { padding: '1rem 1.25rem', overflowY: 'auto', maxHeight: '60vh' },
  ticketRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', borderRadius: '14px', border: '1px solid var(--border)', marginBottom: '0.5rem' },
  ticketDate: { fontSize: '0.75rem', color: 'var(--text-light)', margin: 0 },
  ticketTotal: { fontSize: '1rem', fontWeight: '700', color: 'var(--text)', margin: '0.125rem 0 0' },
  ccBadge: { display: 'inline-block', fontSize: '0.5625rem', background: 'var(--offer)', color: 'white', padding: '0.125rem 0.375rem', borderRadius: '0.25rem', fontWeight: '700', marginTop: '0.25rem' },
  mpBadge: { display: 'inline-block', fontSize: '0.5625rem', background: 'var(--primary)', color: 'white', padding: '0.125rem 0.375rem', borderRadius: '0.25rem', fontWeight: '700', marginTop: '0.25rem' },
  partialBadge: { display: 'inline-block', fontSize: '0.5625rem', background: '#8b5cf6', color: 'white', padding: '0.125rem 0.375rem', borderRadius: '0.25rem', fontWeight: '700', marginTop: '0.25rem' },
  caeBadge: { display: 'inline-block', fontSize: '0.5rem', background: 'var(--success)', color: 'white', padding: '0.125rem 0.375rem', borderRadius: '0.25rem', fontWeight: '700', marginTop: '0.25rem', fontFamily: 'monospace' },
  facturarSmallBtn: { padding: '0.375rem 0.75rem', background: 'var(--success)', color: 'white', border: 'none', borderRadius: '0.375rem', fontSize: '0.6875rem', fontWeight: '600', cursor: 'pointer' },
  reprintBtn: { padding: '0.375rem 0.75rem', background: 'var(--bg-soft)', color: 'var(--primary)', border: '1px solid var(--border)', borderRadius: '0.375rem', fontSize: '0.6875rem', fontWeight: '600', cursor: 'pointer' },
  emptyMsg: { color: 'var(--text-light)', fontSize: '0.8125rem', textAlign: 'center', padding: '1.5rem 0' },
};

export default Ventas;
