import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { assetUrl } from '../api.js';

const initials = (name = 'Athlete') => name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();

export function Logo({ compact = false }) {
  const logoSrc = import.meta.env.VITE_ZFA_LOGO_URL || '/zfa-mark.png';
  return <Link className={`brand ${compact ? 'brand-compact' : ''}`} to="/feed" aria-label="ZFA home"><img src={logoSrc} alt=""/><span><b>ZFA</b>{!compact && <small>TRAIN WITH INTENT</small>}</span></Link>;
}

export function Avatar({ name = 'Athlete', src, size = 'md' }) {
  return <span className={`avatar avatar-${size}`}>{src ? <img src={assetUrl(src)} alt={`${name} profile`}/> : initials(name)}</span>;
}

export function Button({ children, variant = 'primary', size = 'md', ...props }) {
  return <button className={`btn btn-${variant} btn-${size}`} {...props}>{children}</button>;
}

export function EmptyState({ icon: Icon, title, description, action }) {
  const StateIcon = Icon;
  return <div className="empty-state"><span className="empty-icon"><StateIcon size={22}/></span><h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}

export function Modal({ title, onClose, children }) {
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement;
    const focusable = panelRef.current?.querySelector('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled])');
    focusable?.focus();
    const keydown = event => {
      if (event.key === 'Escape') closeRef.current();
      if (event.key === 'Tab' && panelRef.current) {
        const nodes = [...panelRef.current.querySelectorAll('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href]')];
        if (!nodes.length) return;
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', keydown);
    return () => { document.removeEventListener('keydown', keydown); previous?.focus?.(); };
  }, []);
  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}><motion.div ref={panelRef} className="modal-panel" initial={{ opacity: 0, y: 16, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }} role="dialog" aria-modal="true" aria-label={title}><div className="modal-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close dialog"><X size={19}/></button></div>{children}</motion.div></div>;
}

export function Metric({ icon: Icon, label, value }) {
  return <div className="metric-card"><span className="metric-icon"><Icon size={18}/></span><span className="metric-label">{label}</span><b>{value}</b></div>;
}

export function Fact({ label, value }) {
  return <div className="fact-row"><span>{label}</span><b>{value}</b></div>;
}
