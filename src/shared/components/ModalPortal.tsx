import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

interface ModalPortalProps {
  children: React.ReactNode;
  onClose?: () => void;
  zIndexClass?: string;
}

/**
 * Portal modal renderizado directamente en `document.body` para garantizar
 * que el fondo oscuro/difuminado cubra el 100% de la ventana sin verse
 * desplazado por márgenes (`space-y-*`) ni recortado por contenedores padre.
 */
export const ModalPortal: React.FC<ModalPortalProps> = ({
  children,
  onClose,
  zIndexClass = 'z-[90]',
}) => {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !onCloseRef.current) return;
      const backdrops = document.querySelectorAll('[data-modal-backdrop="true"]');
      const topBackdrop = backdrops[backdrops.length - 1];
      if (topBackdrop === backdropRef.current) {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return createPortal(
    <div
      ref={backdropRef}
      data-modal-backdrop="true"
      className={`fixed inset-0 !m-0 w-full h-full ${zIndexClass} flex items-center justify-center bg-[#202124]/50 backdrop-blur-[1.5px] p-4 overflow-y-auto no-print print:hidden`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && onCloseRef.current) {
          onCloseRef.current();
        }
      }}
    >
      {children}
    </div>,
    document.body
  );
};
