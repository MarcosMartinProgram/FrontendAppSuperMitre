import React, { useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Carousel from './Carousel';

const Home = () => {
  const containerRef = useRef(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root || !('IntersectionObserver' in window)) return;
    document.documentElement.classList.add('js');
    const els = root.querySelectorAll('.section-title-wrap, .cat-card, .feat-card, .final-cta');
    if (!els.length) return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible');
            obs.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -60px 0px' }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={containerRef} style={styles.page}>
      {/* HERO */}
      <section style={styles.heroSection}>
        <video
          src="/video-institucional.mp4"
          autoPlay
          muted
          loop
          playsInline
          style={styles.heroVideo}
        />
        <div className="hero-overlay" style={styles.heroOverlay} />
        <div style={styles.heroContent}>
          <span className="hero-badge" style={styles.heroBadge}>
            <span style={styles.badgeDot} /> Tu supermercado de confianza
          </span>
          <h1 className="hero-title" style={styles.heroTitle}>
            Super<br />Mitre
          </h1>
          <p className="hero-subtitle" style={styles.heroSubtitle}>
            Comprá lo que necesitás de manera rápida, simple y con los mejores precios del barrio.
          </p>
          <Link to="/login" className="hero-cta" style={styles.heroBtn}>
            <span>Ingresar al sistema</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M12 5l7 7-7 7"/>
            </svg>
          </Link>
        </div>
      </section>

      {/* CAROUSEL */}
      <section style={styles.carouselWrap}>
        <div style={styles.carouselInner}>
          <Carousel />
        </div>
      </section>

      {/* CATEGORÍAS */}
      <section style={styles.section}>
        <div className="section-title-wrap" style={styles.sectionTitleWrap}>
          <span style={styles.sectionLabel}>Explorá</span>
          <h2 style={styles.sectionTitle}>Nuestras categorías</h2>
        </div>
        <div style={styles.catGrid}>
          {[
            { img: '/cervezas.png', name: 'Cervezas', color: 'var(--offer)' },
            { img: '/gaseosas.png', name: 'Gaseosas', color: 'var(--primary)' },
            { img: '/comestibles.png', name: 'Comestibles', color: 'var(--success)' },
            { img: '/lacteos.png', name: 'Lácteos', color: '#8B5CF6' },
          ].map((cat, i) => (
            <div key={i} className="cat-card" style={styles.catCard}>
              <div style={{ ...styles.catImgWrap, borderTopColor: cat.color }}>
                <img src={cat.img} alt={cat.name} className="cat-img" style={styles.catImg} />
              </div>
              <div style={styles.catInfo}>
                <h3 style={styles.catName}>{cat.name}</h3>
                <div style={{ ...styles.catDot, background: cat.color }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CARACTERÍSTICAS */}
      <section style={styles.section}>
        <div className="section-title-wrap" style={styles.sectionTitleWrap}>
          <span style={styles.sectionLabel}>Por qué elegirnos</span>
          <h2 style={styles.sectionTitle}>La mejor experiencia</h2>
        </div>
        <div style={styles.featGrid}>
          {[
            {
              icon: (
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
                </svg>
              ),
              title: 'Comprá Online',
              desc: 'Elegí todos tus productos favoritos desde la comodidad de tu casa.',
            },
            {
              icon: (
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
                </svg>
              ),
              title: 'Rápido y Fácil',
              desc: 'Pedidos ágiles para que no pierdas tiempo en filas.',
            },
            {
              icon: (
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
                </svg>
              ),
              title: 'Los Mejores Precios',
              desc: 'Ofertas imperdibles todos los días para tu bolsillo.',
            },
          ].map((f, i) => (
            <div key={i} className="feat-card" style={styles.featCard}>
              <div style={styles.featIcon}>{f.icon}</div>
              <h3 style={styles.featTitle}>{f.title}</h3>
              <p style={styles.featDesc}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA FINAL */}
      <section style={styles.ctaSection}>
        <div className="final-cta" style={styles.ctaBox}>
          <h2 style={styles.ctaTitle}>¿Listo para comprar?</h2>
          <p style={styles.ctaSub}>Entrá y descubrí todo lo que tenemos para vos.</p>
          <Link to="/login" className="cta-link" style={styles.ctaBtn}>
            Empezar ahora
          </Link>
        </div>
      </section>
    </div>
  );
};

const styles = {
  page: {
    background: 'var(--bg)',
  },
  /* HERO */
  heroSection: {
    position: 'relative',
    width: '100%',
    height: 'min(85vh, 680px)',
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'flex-end',
  },
  heroVideo: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  heroOverlay: {
    position: 'absolute',
    inset: 0,
    background: 'linear-gradient(135deg, rgba(8,27,46,0.55) 0%, rgba(18,148,242,0.35) 55%, rgba(70,182,255,0.55) 100%)',
  },
  heroContent: {
    position: 'relative',
    zIndex: 2,
    padding: '3rem 2.5rem 3.5rem',
    maxWidth: '640px',
  },
  heroBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.5rem',
    background: 'rgba(255,255,255,0.15)',
    backdropFilter: 'blur(10px)',
    border: '1px solid rgba(255,255,255,0.2)',
    borderRadius: '999px',
    padding: '0.4rem 1rem',
    fontSize: '0.8125rem',
    fontWeight: '500',
    color: 'rgba(255,255,255,0.95)',
    marginBottom: '1.25rem',
    letterSpacing: '0.01em',
  },
  badgeDot: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    background: '#46B6FF',
    boxShadow: '0 0 6px #46B6FF',
  },
  heroTitle: {
    fontSize: 'clamp(2.8rem, 6vw, 4.5rem)',
    fontWeight: '900',
    color: 'white',
    lineHeight: '0.95',
    letterSpacing: '-0.03em',
    marginBottom: '1rem',
    textShadow: '0 2px 30px rgba(0,0,0,0.2)',
  },
  heroSubtitle: {
    fontSize: 'clamp(0.95rem, 2vw, 1.15rem)',
    color: 'rgba(255,255,255,0.85)',
    lineHeight: '1.6',
    marginBottom: '1.75rem',
    maxWidth: '440px',
  },
  heroBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.6rem',
    padding: '0.85rem 2rem',
    background: 'var(--primary-grad)',
    color: 'white',
    borderRadius: '14px',
    fontWeight: '600',
    fontSize: '0.95rem',
    textDecoration: 'none',
    boxShadow: '0 4px 20px rgba(18, 148, 242, 0.45), inset 0 1px 0 rgba(255,255,255,0.15)',
    border: 'none',
    cursor: 'pointer',
  },
  /* CAROUSEL */
  carouselWrap: {
    padding: '2.5rem 0',
    width: '100%',
  },
  carouselInner: {
    overflow: 'hidden',
  },
  /* SECTIONS */
  section: {
    padding: '2rem 1.5rem 3rem',
    maxWidth: '1100px',
    margin: '0 auto',
  },
  sectionTitleWrap: {
    marginBottom: '2rem',
    textAlign: 'center',
  },
  sectionLabel: {
    display: 'block',
    fontSize: '0.75rem',
    fontWeight: '600',
    color: 'var(--primary)',
    textTransform: 'uppercase',
    letterSpacing: '0.12em',
    marginBottom: '0.4rem',
  },
  sectionTitle: {
    fontSize: 'clamp(1.5rem, 3vw, 2rem)',
    fontWeight: '800',
    color: 'var(--text)',
    letterSpacing: '-0.02em',
  },
  /* CATEGORÍAS */
  catGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '1.25rem',
  },
  catCard: {
    background: 'var(--card)',
    borderRadius: '20px',
    overflow: 'hidden',
    border: '1px solid var(--border)',
    boxShadow: '0 10px 35px rgba(9,30,66,.08)',
    cursor: 'pointer',
  },
  catImgWrap: {
    width: '100%',
    aspectRatio: '4/3',
    overflow: 'hidden',
    borderTop: '3px solid',
    background: 'var(--bg)',
  },
  catImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  catInfo: {
    padding: '0.85rem 1rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  catName: {
    fontSize: '0.9rem',
    fontWeight: '600',
    color: 'var(--text)',
  },
  catDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
  },
  /* FEATURES */
  featGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '1.25rem',
  },
  featCard: {
    background: 'var(--card)',
    borderRadius: '20px',
    padding: '1.75rem 1.5rem',
    border: '1px solid var(--border)',
    boxShadow: '0 10px 35px rgba(9,30,66,.08)',
    cursor: 'default',
  },
  featIcon: {
    width: '52px',
    height: '52px',
    borderRadius: '14px',
    background: 'var(--soft-grad)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '1rem',
  },
  featTitle: {
    fontSize: '1rem',
    fontWeight: '700',
    color: 'var(--text)',
    marginBottom: '0.4rem',
  },
  featDesc: {
    fontSize: '0.85rem',
    color: 'var(--text-light)',
    lineHeight: '1.55',
  },
  /* CTA */
  ctaSection: {
    padding: '2rem 1.5rem 4rem',
    maxWidth: '1100px',
    margin: '0 auto',
  },
  ctaBox: {
    background: 'linear-gradient(135deg, #0B6DDA 0%, var(--primary) 55%, #46B6FF 100%)',
    borderRadius: '20px',
    padding: '3.5rem 2rem',
    textAlign: 'center',
    boxShadow: '0 12px 40px rgba(56, 189, 248, 0.3)',
    position: 'relative',
    overflow: 'hidden',
  },
  ctaTitle: {
    fontSize: 'clamp(1.5rem, 3vw, 2rem)',
    fontWeight: '800',
    color: 'white',
    marginBottom: '0.5rem',
    position: 'relative',
  },
  ctaSub: {
    fontSize: '1rem',
    color: 'rgba(255,255,255,0.8)',
    marginBottom: '1.75rem',
    position: 'relative',
  },
  ctaBtn: {
    display: 'inline-block',
    padding: '0.85rem 2.5rem',
    background: 'var(--card)',
    color: 'var(--primary)',
    borderRadius: '14px',
    fontWeight: '700',
    fontSize: '0.95rem',
    textDecoration: 'none',
    boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
    position: 'relative',
  },
};

/* Responsive + Home animations (Emil Kowalski — animate) */
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  /* ===== Entrance — hero (on load) ===== */
  @keyframes home-fade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes home-rise { from { opacity: 0; transform: translateY(26px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes home-pop { from { opacity: 0; transform: translateY(14px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
  @keyframes home-slide { from { opacity: 0; transform: translateX(-24px); } to { opacity: 1; transform: translateX(0); } }

  .hero-overlay { animation: home-fade 1s var(--ease-out) both; }
  .hero-badge { animation: home-slide 0.5s var(--ease-out) 0.15s both; }
  .hero-title { animation: home-rise 0.6s var(--ease-out) 0.25s both; }
  .hero-subtitle { animation: home-rise 0.6s var(--ease-out) 0.35s both; }
  .hero-cta { animation: home-pop 0.5s var(--ease-out) 0.45s both; }

  /* ===== Scroll-reveal (shows when .is-visible is added) ===== */
  .js .section-title-wrap,
  .js .cat-card,
  .js .feat-card,
  .js .final-cta {
    opacity: 0;
  }
  .js .is-visible {
    opacity: 1;
    animation: home-rise 0.5s var(--ease-out) backwards;
  }
  .js .cat-card.is-visible:nth-child(2) { animation-delay: 0.06s; }
  .js .cat-card.is-visible:nth-child(3) { animation-delay: 0.12s; }
  .js .cat-card.is-visible:nth-child(4) { animation-delay: 0.18s; }
  .js .feat-card.is-visible:nth-child(2) { animation-delay: 0.06s; }
  .js .feat-card.is-visible:nth-child(3) { animation-delay: 0.12s; }

  /* ===== Hover response ===== */
  .cat-card,
  .feat-card,
  .hero-cta,
  .cta-link {
    transition: transform 0.25s var(--ease-out), box-shadow 0.3s ease;
  }
  .cat-img,
  .feat-icon {
    transition: transform 0.4s var(--ease-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .cat-card:hover,
    .feat-card:hover {
      transform: translateY(-6px);
      box-shadow: 0 16px 40px rgba(9, 30, 66, 0.14);
    }
    .cat-card:hover .cat-img,
    .feat-card:hover .feat-icon {
      transform: scale(1.06);
    }
    .hero-cta:hover,
    .cta-link:hover {
      transform: translateY(-2px);
    }
  }

  /* ===== Reduced motion: keep opacity, drop movement ===== */
  @media (prefers-reduced-motion: reduce) {
    .hero-overlay,
    .hero-badge,
    .hero-title,
    .hero-subtitle,
    .hero-cta,
    .js .section-title-wrap,
    .js .cat-card,
    .js .feat-card,
    .js .final-cta,
    .js .is-visible {
      animation: none !important;
      opacity: 1 !important;
      transform: none !important;
    }
    .cat-card,
    .feat-card,
    .hero-cta,
    .cta-link,
    .cat-img,
    .feat-icon {
      transition-duration: 0.01ms !important;
    }
  }

  @media (max-width: 768px) {
    .cat-card { grid-column: span 2; }
  }
  @media (max-width: 480px) {
    .cat-card { grid-column: span 2; }
  }
  @media (max-width: 600px) {
    .hero-title { font-size: 2.5rem !important; }
  }
`;
document.head.appendChild(styleSheet);

export default Home;
