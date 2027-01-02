import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

export function PageCounter() {
  const { pathname } = useLocation();
  const last = useRef(pathname);
  useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    (window as any).goatcounter?.count?.();
  }, [pathname]);
  return null;
}
