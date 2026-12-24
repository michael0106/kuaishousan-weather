import DataSourceFooter from '@/components/DataSourceFooter';
import ErrorView from '@/components/ErrorView';
import LoadingView from '@/components/LoadingView';
import { useWeather } from '@/context/weather-context';
import ConsensusCard from '@/pages/HomePage/sections/ConsensusCard';
import DetailsRow from '@/pages/HomePage/sections/DetailsRow';
import ExtremeAlertBanner from '@/pages/HomePage/sections/ExtremeAlertBanner';
import HourlyStrip from '@/pages/HomePage/sections/HourlyStrip';
import PrecipNowcastCard from '@/components/PrecipNowcastCard';
import RainCloudPreviewCard from '@/pages/HomePage/sections/RainCloudPreviewCard';
import SevenDayCard from '@/pages/HomePage/sections/SevenDayCard';
import SkyHero from '@/pages/HomePage/sections/SkyHero';

export default function HomePage() {
  const { loading, error, forecast, retry } = useWeather();

  if (loading && !forecast) return <LoadingView />;
  if (error && !forecast) return <ErrorView message={error} onRetry={retry} />;
  if (!forecast) return null;

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      <ExtremeAlertBanner />
      <SkyHero />
      <ConsensusCard />

      <div className="grid min-w-0 items-stretch gap-4 sm:gap-5 lg:grid-cols-[1fr_1.12fr]">
        <PrecipNowcastCard />
        <HourlyStrip />
      </div>

      <div className="contain-offscreen space-y-4 sm:space-y-5">
        <DetailsRow />

        <div className="grid min-w-0 items-stretch gap-4 sm:gap-5 lg:grid-cols-[0.92fr_1.18fr]">
          <RainCloudPreviewCard />
          <SevenDayCard />
        </div>
      </div>

      <DataSourceFooter />
    </div>
  );
}
