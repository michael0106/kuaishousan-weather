import { Routes, Route } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import HomePage from '@/pages/HomePage/HomePage';
import CloudMapPage from '@/pages/CloudMapPage/CloudMapPage';
import ForecastPage from '@/pages/ForecastPage/ForecastPage';
import NotFoundPage from '@/pages/NotFoundPage/NotFoundPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="cloudmap" element={<CloudMapPage />} />
        <Route path="forecast" element={<ForecastPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}