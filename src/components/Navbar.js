import React, { useRef, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { useNavigate, useLocation } from 'react-router-dom';
import gsap from 'gsap';
import ThemeSwitch from './ThemeSwitch';

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const navRef = useRef(null);
  const brandRef = useRef(null);
  const brandIconRef = useRef(null);
  const linksContainerRef = useRef(null);
  const logoutBtnRef = useRef(null);
  const token = localStorage.getItem('authToken');
  let user = null;

  try {
    if (token) user = jwtDecode(token);
  } catch {}

  const handleLogout = () => {
    gsap.to(navRef.current, {
      opacity: 0.5,
      duration: 0.2,
      onComplete: () => {
        localStorage.removeItem('authToken');
        navigate('/');
      }
    });
  };

  const isActive = (path) => location.pathname === path;

  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.set(brandRef.current, { opacity: 0, x: -30 });
      gsap.set(brandIconRef.current, { scale: 0, rotation: -90 });

      const navLinks = linksContainerRef.current?.querySelectorAll('.navbar-link-item');
      if (navLinks?.length) gsap.set(navLinks, { opacity: 0, y: -15 });

      if (logoutBtnRef.current) gsap.set(logoutBtnRef.current, { opacity: 0, x: 20 });

      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      tl.to(brandRef.current, { opacity: 1, x: 0, duration: 0.5 })
        .to(brandIconRef.current, { scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(1.7)' }, '-=0.3');

      if (navLinks?.length) {
        tl.to(navLinks, { opacity: 1, y: 0, stagger: 0.06, duration: 0.3 }, '-=0.2');
      }
      if (logoutBtnRef.current) {
        tl.to(logoutBtnRef.current, { opacity: 1, x: 0, duration: 0.3 }, '-=0.2');
      }

      if (brandRef.current) {
        brandRef.current.addEventListener('mouseenter', () => {
          gsap.to(brandIconRef.current, { rotation: 15, scale: 1.1, duration: 0.3, ease: 'back.out(1.7)' });
        });
        brandRef.current.addEventListener('mouseleave', () => {
          gsap.to(brandIconRef.current, { rotation: 0, scale: 1, duration: 0.3, ease: 'power2.out' });
        });
      }

      if (navLinks?.length) {
        navLinks.forEach((link) => {
          link.addEventListener('mouseenter', () => {
            gsap.to(link, { scale: 1.05, duration: 0.2 });
          });
          link.addEventListener('mouseleave', () => {
            gsap.to(link, { scale: 1, duration: 0.2 });
          });
        });
      }

      if (logoutBtnRef.current) {
        const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        logoutBtnRef.current.addEventListener('mouseenter', () => {
          gsap.to(logoutBtnRef.current, {
            backgroundColor: cssVar('--error-bg'),
            color: cssVar('--error'),
            borderColor: cssVar('--error-border'),
            duration: 0.2,
          });
        });
        logoutBtnRef.current.addEventListener('mouseleave', () => {
          gsap.to(logoutBtnRef.current, { backgroundColor: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.7)', borderColor: 'rgba(255,255,255,0.15)', duration: 0.2 });
        });
      }
    }, navRef);

    return () => ctx.revert();
  }, []);

  return (
    <nav style={styles.nav} ref={navRef}>
      <div style={styles.inner} className="navbar-inner">
        <Link to="/" style={styles.brand} className="navbar-brand" ref={brandRef}>
          <span style={styles.brandIcon} ref={brandIconRef}>S</span>
          <span style={styles.brandText}>Super Mitre</span>
        </Link>

        <div style={styles.links} className="navbar-links" ref={linksContainerRef}>
          <ThemeSwitch />

          <Link
            to="/"
            className="navbar-link-item"
            style={{
              ...styles.link,
              ...(isActive('/') ? styles.linkActive : {}),
            }}
          >
            Inicio
          </Link>

          {!user ? (
            <Link
              to="/login"
              className="navbar-link-item"
              style={{
                ...styles.link,
                ...(isActive('/login') ? styles.linkActive : {}),
              }}
            >
              Ingresar
            </Link>
          ) : (
            <>
              {user.rol === 'master' && (
                <Link
                  to="/panel"
                  className="navbar-link-item"
                  style={{
                    ...styles.link,
                    ...(isActive('/panel') ? styles.linkActive : {}),
                  }}
                >
                  Panel
                </Link>
              )}
              {user.rol === 'master' && (
                <Link
                  to="/pedidos-online"
                  className="navbar-link-item"
                  style={{
                    ...styles.link,
                    ...(isActive('/pedidos-online') ? styles.linkActive : {}),
                  }}
                >
                  Pedidos
                </Link>
              )}
              {user.rol === 'vendedor' && (
                <Link
                  to="/ventas"
                  className="navbar-link-item"
                  style={{
                    ...styles.link,
                    ...(isActive('/ventas') ? styles.linkActive : {}),
                  }}
                >
                  Ventas
                </Link>
              )}
              {user.rol === 'cliente' && (
                <Link
                  to="/tienda"
                  className="navbar-link-item"
                  style={{
                    ...styles.link,
                    ...(isActive('/tienda') ? styles.linkActive : {}),
                  }}
                >
                  Tienda
                </Link>
              )}
              {user.rol === 'cliente' && user.nombre && (
                <span style={styles.userGreeting}>Hola, {user.nombre.split(' ')[0]}</span>
              )}
              <button onClick={handleLogout} style={styles.logoutBtn} ref={logoutBtnRef}>
                Salir
              </button>
            </>
          )}
        </div>

        <button
          className="navbar-burger"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuOpen}
          style={styles.burger}
        >
          <span style={{ ...styles.burgerBar, ...(menuOpen ? { transform: 'translateY(6px) rotate(45deg)' } : {}) }} />
          <span style={{ ...styles.burgerBar, ...(menuOpen ? { opacity: 0 } : {}) }} />
          <span style={{ ...styles.burgerBar, ...(menuOpen ? { transform: 'translateY(-6px) rotate(-45deg)' } : {}) }} />
        </button>
      </div>

      {menuOpen && (
        <>
          <div className="navbar-mobile-backdrop" style={styles.mobileBackdrop} onClick={() => setMenuOpen(false)} />
          <div className="navbar-mobile-menu" style={styles.mobileMenu}>
            <Link
              to="/"
              className="navbar-mobile-link"
              style={{ ...styles.mobileLink, ...(isActive('/') ? styles.mobileLinkActive : {}) }}
              onClick={() => setMenuOpen(false)}
            >
              Inicio
            </Link>

            {!user ? (
              <Link
                to="/login"
                className="navbar-mobile-link"
                style={{ ...styles.mobileLink, ...(isActive('/login') ? styles.mobileLinkActive : {}) }}
                onClick={() => setMenuOpen(false)}
              >
                Ingresar
              </Link>
            ) : (
              <>
                {user.rol === 'master' && (
                  <Link
                    to="/panel"
                    className="navbar-mobile-link"
                    style={{ ...styles.mobileLink, ...(isActive('/panel') ? styles.mobileLinkActive : {}) }}
                    onClick={() => setMenuOpen(false)}
                  >
                    Panel
                  </Link>
                )}
                {user.rol === 'master' && (
                  <Link
                    to="/pedidos-online"
                    className="navbar-mobile-link"
                    style={{ ...styles.mobileLink, ...(isActive('/pedidos-online') ? styles.mobileLinkActive : {}) }}
                    onClick={() => setMenuOpen(false)}
                  >
                    Pedidos
                  </Link>
                )}
                {user.rol === 'vendedor' && (
                  <Link
                    to="/ventas"
                    className="navbar-mobile-link"
                    style={{ ...styles.mobileLink, ...(isActive('/ventas') ? styles.mobileLinkActive : {}) }}
                    onClick={() => setMenuOpen(false)}
                  >
                    Ventas
                  </Link>
                )}
                {user.rol === 'cliente' && (
                  <Link
                    to="/tienda"
                    className="navbar-mobile-link"
                    style={{ ...styles.mobileLink, ...(isActive('/tienda') ? styles.mobileLinkActive : {}) }}
                    onClick={() => setMenuOpen(false)}
                  >
                    Tienda
                  </Link>
                )}
                {user.rol === 'cliente' && user.nombre && (
                  <div style={styles.mobileGreeting}>Hola, {user.nombre.split(' ')[0]}</div>
                )}
                <button className="navbar-mobile-logout" style={styles.mobileLogout} onClick={handleLogout}>
                  Cerrar sesión
                </button>
              </>
            )}

            <div style={styles.mobileTheme}>
              <span style={styles.mobileThemeLabel}>Tema</span>
              <ThemeSwitch />
            </div>
          </div>
        </>
      )}
    </nav>
  );
};

const styles = {
  nav: {
    background: 'var(--nav-grad)',
    position: 'sticky',
    top: 0,
    zIndex: 50,
    backdropFilter: 'blur(10px)',
    boxShadow: '0 1px 3px rgba(9,30,66,.08)',
  },
  inner: {
    maxWidth: '1400px',
    margin: '0 auto',
    padding: '0 1.5rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: '56px',
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    textDecoration: 'none',
  },
  brandIcon: {
    width: '32px',
    height: '32px',
    background: 'var(--primary-grad)',
    color: 'white',
    borderRadius: '0.5rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '800',
    fontSize: '1rem',
  },
  brandText: {
    fontWeight: '700',
    fontSize: '1.125rem',
    color: '#FFFFFF',
  },
  links: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
  },
  link: {
    padding: '0.5rem 0.875rem',
    borderRadius: '0.375rem',
    fontSize: '0.875rem',
    fontWeight: '500',
    color: 'rgba(255,255,255,0.7)',
    textDecoration: 'none',
    transition: 'all 0.3s ease',
  },
  linkActive: {
    color: 'var(--primary)',
    backgroundColor: 'rgba(18, 148, 242, 0.1)',
  },
  logoutBtn: {
    marginLeft: '0.5rem',
    padding: '0.375rem 0.75rem',
    borderRadius: '0.375rem',
    border: '1px solid rgba(255,255,255,0.15)',
    background: 'rgba(255,255,255,0.1)',
    color: 'rgba(255,255,255,0.7)',
    fontSize: '0.8125rem',
    fontWeight: '500',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
  },
  userGreeting: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: '0.8125rem',
    fontWeight: '500',
    marginLeft: '0.5rem',
    marginRight: '0.25rem',
  },

  /* MOBILE MENU */
  burger: {
    display: 'none',
    width: '40px',
    height: '40px',
    borderRadius: '0.5rem',
    border: '1px solid rgba(255,255,255,0.15)',
    background: 'rgba(255,255,255,0.08)',
    cursor: 'pointer',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px',
    marginLeft: '0.5rem',
    flexShrink: 0,
    padding: 0,
  },
  burgerBar: {
    width: '20px',
    height: '2px',
    background: '#FFFFFF',
    borderRadius: '2px',
    transition: 'all 0.25s ease',
  },
  mobileBackdrop: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(8, 27, 46, 0.45)',
    zIndex: 55,
  },
  mobileMenu: {
    display: 'flex',
    flexDirection: 'column',
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    background: 'var(--nav-grad)',
    borderTop: '1px solid rgba(255,255,255,0.12)',
    boxShadow: '0 12px 24px rgba(8, 27, 46, 0.25)',
    padding: '0.5rem 1.25rem 1rem',
    zIndex: 60,
  },
  mobileLink: {
    display: 'flex',
    alignItems: 'center',
    minHeight: '46px',
    padding: '0.875rem 0.25rem',
    color: 'rgba(255,255,255,0.85)',
    textDecoration: 'none',
    fontSize: '0.9375rem',
    fontWeight: '500',
    borderBottom: '1px solid rgba(255,255,255,0.08)',
  },
  mobileLinkActive: {
    color: 'var(--primary)',
  },
  mobileGreeting: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: '0.8125rem',
    fontWeight: '500',
    padding: '0.875rem 0.25rem',
    borderBottom: '1px solid rgba(255,255,255,0.08)',
  },
  mobileLogout: {
    minHeight: '46px',
    marginTop: '0.75rem',
    padding: '0.8125rem 1rem',
    borderRadius: '0.5rem',
    border: '1px solid rgba(255,255,255,0.15)',
    background: 'rgba(255,255,255,0.1)',
    color: 'rgba(255,255,255,0.85)',
    fontSize: '0.875rem',
    fontWeight: '600',
    cursor: 'pointer',
    width: '100%',
  },
  mobileTheme: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: '0.5rem',
    paddingTop: '0.75rem',
    borderTop: '1px solid rgba(255,255,255,0.08)',
  },
  mobileThemeLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: '0.8125rem',
    fontWeight: '500',
  },
};

export default Navbar;
