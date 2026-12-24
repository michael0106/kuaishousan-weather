import { Outlet } from 'react-router-dom';
import { Toaster } from 'sonner';
import { useTheme } from 'next-themes';
import AppHeader from '@/components/AppHeader';
import MobileTabBar from '@/components/MobileTabBar';
import PwaSetup from '@/components/PwaSetup';
import WeatherProvider from '@/context/WeatherProvider';

export const Layout = () => {
  const { resolvedTheme } = useTheme();

  return (
    <WeatherProvider>
      <div className="app-canvas relative min-h-dvh w-full max-w-full overflow-x-clip text-foreground">
        <PwaSetup />
        <AppHeader />
        <main className="mx-auto w-full max-w-[1200px] min-w-0 px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 md:pb-16 md:pt-8 lg:px-8">
          <Outlet />
        </main>
        <MobileTabBar />
        <Toaster
          theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
          position="top-center"
          visibleToasts={1}
          duration={2200}
          toastOptions={{
            style: {
              background: 'var(--popover)',
              border: '1px solid var(--card-border)',
              color: 'var(--popover-foreground)',
              borderRadius: '16px',
              boxShadow: 'var(--shadow-popover)',
              fontFamily: 'var(--font-stack)',
              fontSize: '14px',
            },
          }}
        />
      </div>
    </WeatherProvider>
  );
};
