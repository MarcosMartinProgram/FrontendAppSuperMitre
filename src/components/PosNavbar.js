import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import ThemeSwitch from './ThemeSwitch';
import './PosNavbar.css';

const MENU_MASTER = [
  { label: 'Panel', icon: 'dashboard', path: '/panel' },
  { label: 'Caja', icon: 'point_of_sale', path: '/registrar-ventas', alias: ['/ventas'] },
  { label: 'Artículos', icon: 'inventory_2', path: '/gestion-productos' },
  { label: 'Rubros', icon: 'sell', path: '/rubros' },
  { label: 'Clientes CC', icon: 'group', path: '/cuentas-corrientes' },
  { label: 'Pedidos', icon: 'local_mall', path: '/pedidos-online' },
  { label: 'Reportes', icon: 'bar_chart', path: '/reportes' },
];

const MENU_VENDEDOR = [
  { label: 'Caja', icon: 'point_of_sale', path: '/ventas', alias: ['/registrar-ventas'] },
  { label: 'Clientes CC', icon: 'group', path: '/cuentas-corrientes' },
];

const PosNavbar = ({ actions }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const token = localStorage.getItem('authToken');
  let user = null;
  try { if (token) user = jwtDecode(token); } catch {}

  const esMaster = user?.rol === 'master';
  const items = esMaster ? MENU_MASTER : MENU_VENDEDOR;
  const inicioPath = esMaster ? '/panel' : '/ventas';

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const isActive = (item) =>
    location.pathname === item.path || (item.alias || []).includes(location.pathname);

  const handleLogout = () => {
    localStorage.removeItem('authToken');
    navigate('/');
  };

  const nombre = user?.nombre || 'Usuario';
  const iniciales = nombre.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const rolLabel = esMaster ? 'Administrador' : 'Vendedor';

  return (
    <header className="pn-bar">
      <div className="pn-left">
        <button className="pn-brand" onClick={() => navigate(inicioPath)} title={esMaster ? 'Ir al Panel' : 'Ir a Caja'}>
          <span className="pn-brand-logo">S</span>
          <span className="pn-brand-texts">
            <span className="pn-brand-title">Super Mitre</span>
            <span className="pn-brand-sub">{esMaster ? 'Panel de gestión' : 'Punto de venta'}</span>
          </span>
        </button>
        <nav className="pn-nav" aria-label="Módulos">
          {items.map((item) => (
            <button
              key={item.path}
              className={`pn-item${isActive(item) ? ' pn-item-active' : ''}`}
              onClick={() => navigate(item.path)}
              aria-current={isActive(item) ? 'page' : undefined}
            >
              <span className="material-symbols-outlined pn-item-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="pn-right">
        {actions && <div className="pn-actions">{actions}</div>}
        <ThemeSwitch />
        <div className="pn-user">
          <span className="pn-avatar">{iniciales}</span>
          <span className="pn-user-texts">
            <span className="pn-user-name">{nombre}</span>
            <span className="pn-user-role">{rolLabel}</span>
          </span>
        </div>
        <button className="pn-logout" onClick={handleLogout} title="Cerrar sesión">
          <span className="material-symbols-outlined">logout</span>
          <span className="pn-logout-text">Salir</span>
        </button>
        <button
          className={`pn-burger${menuOpen ? ' pn-burger-open' : ''}`}
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuOpen}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      {menuOpen && (
        <>
          <div className="pn-backdrop" onClick={() => setMenuOpen(false)} />
          <div className="pn-mobile-menu">
            {items.map((item) => (
              <button
                key={item.path}
                className={`pn-mobile-link${isActive(item) ? ' pn-mobile-link-active' : ''}`}
                onClick={() => navigate(item.path)}
              >
                <span className="material-symbols-outlined">{item.icon}</span>
                {item.label}
              </button>
            ))}
            {actions && <div className="pn-mobile-actions">{actions}</div>}
            <div className="pn-mobile-theme">
              <span>Tema</span>
              <ThemeSwitch />
            </div>
            <button className="pn-mobile-logout" onClick={handleLogout}>
              <span className="material-symbols-outlined">logout</span>
              Cerrar sesión
            </button>
          </div>
        </>
      )}
    </header>
  );
};

export default PosNavbar;