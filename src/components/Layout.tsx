import { Outlet } from 'react-router-dom';
import { Toaster } from 'sonner';
import AppHeader from '@/components/AppHeader';
import MobileTabBar from '@/components/MobileTabBar';
import PwaSetup from '@/components/PwaSetup';
import WeatherProvider from '@/context/WeatherProvider';

export const Layout = () => {
  return (
    <WeatherProvider>
      <div className="app-canvas relative min-h-dvh w-full max-w-full overflow-x-clip text-foreground">
        <PwaSetup />
        <AppHeader />
        <div className="mx-auto w-full max-w-[1360px] min-w-0 px-4 pb-28 pt-4 sm:px-6 md:pb-12 lg:px-8 lg:pt-6">
          <Outlet />
        </div>
        <MobileTabBar />
        <Toaster
          theme="dark"
          position="top-center"
          visibleToasts={1}
          duration={2500}
          toastOptions={{
            style: {
              background: 'var(--card)',
              border: '1px solid var(--border)',
              color: 'var(--foreground)',
              borderRadius: '16px',
            },
          }}
        />
      </div>
    </WeatherProvider>
  );
};