import { createContext, useContext, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';

export const APP_VERSION = '3.0.5';
export const APP_COPYRIGHT = '© 2026 AIOps Agent Platform';

export interface Branding {
  title: string;
  subtitle: string;
  hasLogo: boolean;
  logoVersion: string | null;
}

const fallback: Branding = {
  title: 'AIOps Agent Platform',
  subtitle: '',
  hasLogo: false,
  logoVersion: null,
};

const BrandContext = createContext<Branding>(fallback);

export function BrandProvider({ children }: { children: ReactNode }) {
  const { data } = useQuery({
    queryKey: ['branding'],
    queryFn: async () => {
      const { data: brand } = await api.get('/branding');
      return brand as Branding;
    },
    staleTime: 30_000,
  });

  return <BrandContext.Provider value={data ?? fallback}>{children}</BrandContext.Provider>;
}

export function useBrand() {
  return useContext(BrandContext);
}

export function brandLogoSrc(brand: Branding) {
  if (brand.hasLogo && brand.logoVersion) {
    return `/api/v1/branding/logo?v=${encodeURIComponent(brand.logoVersion)}`;
  }
  return '/logo.jpg';
}
