import { Link } from 'react-router-dom';
import { CloudRain, Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <main className="py-8 sm:py-14">
      <div className="mx-auto flex max-w-xl flex-col items-center rounded-[28px] border border-border bg-card/85 px-6 py-12 text-center">
        <p className="font-display text-6xl font-bold tracking-normal text-accent-text">404</p>
        <h1 className="mt-3 text-xl font-semibold">页面不存在</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          链接可能已变更或输入有误，可以直接回到天气首页或打开降水云图。
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Compass className="size-4" />
            返回天气首页
          </Link>
          <Link
            to="/cloudmap"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-[var(--fill-1)] px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
          >
            <CloudRain className="size-4" />
            打开降水云图
          </Link>
        </div>
      </div>
    </main>
  );
}
