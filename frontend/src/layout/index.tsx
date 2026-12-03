import { Suspense } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Outlet } from 'react-router-dom';
import { useThemeSettings } from '@/hooks/useThemeSettings';
import AuthNavigateBridge from '@/components/business/AuthNavigateBridge';
import AppWatermark from '@/components/business/AppWatermark';
import ConfirmHost from '@/components/business/ConfirmHost';
import PageLoading from '@/components/common/PageLoading';
import Toaster from '@ntestercui/Sonner';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false
    }
  }
});

export default function RootLayout() {
  useThemeSettings();
  return (
    <QueryClientProvider client={queryClient}>
      <AuthNavigateBridge />
      <AppWatermark />
      <Suspense fallback={<PageLoading />}>
        <Outlet />
      </Suspense>
      <ConfirmHost />
      <Toaster />
    </QueryClientProvider>
  );
}
