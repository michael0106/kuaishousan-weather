import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, LoaderCircle, Radar } from 'lucide-react';
import { Image } from '@/components/ui/image';
import { buildNsmcPreviewUrl, fetchCloudFrames } from '@/api/nsmc';

interface IPreviewState {
  url: string;
  label: string;
}

export default function SatellitePreviewCard() {
  const [preview, setPreview] = useState<IPreviewState | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchCloudFrames(2, controller.signal)
      .then((frames) => {
        if (!active) return;
        const latest = frames[frames.length - 1];
        if (!latest) {
          setFailed(true);
          return;
        }
        setPreview({ url: buildNsmcPreviewUrl(latest.wmsTime), label: latest.fullLabel });
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return (
    <Link
      to="/cloudmap"
      className="group relative flex min-h-[330px] flex-col justify-between overflow-hidden rounded-[24px] border border-border bg-secondary p-5 sm:p-6"
      aria-label="打开卫星云图"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -right-16 -top-24 size-[360px] rounded-full border border-foreground/8" />
        <div className="absolute -right-4 -top-12 size-[240px] rounded-full border border-primary/15" />
        <div className="absolute -bottom-32 -left-20 size-[320px] rounded-full border border-foreground/6" />
        <div className="rain-rule absolute inset-0 opacity-35" />
      </div>

      {preview ? (
        <Image
          src={preview.url}
          alt={`风云静止卫星红外云图，${preview.label}`}
          loading="eager"
          onError={() => {
            setFailed(true);
            setPreview(null);
          }}
          className="absolute inset-0 h-full w-full scale-[1.06] bg-transparent object-cover opacity-75 mix-blend-screen transition-transform duration-700 group-hover:scale-[1.1]"
        />
      ) : null}

      <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-background via-background/35 to-background/15" />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-[11px] font-semibold tracking-normal text-accent-text">
            SATELLITE · LIVE
          </p>
          <h2 className="mt-1 text-lg font-semibold sm:text-xl">卫星云图实况</h2>
        </div>
        <span className="flex items-center gap-1.5 rounded-full border border-foreground/12 bg-[var(--fill-1)] px-2.5 py-1 text-[11px] font-medium backdrop-blur-md">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex size-full motion-safe:animate-ping rounded-full bg-primary opacity-60" />
            <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
          </span>
          {preview ? '最新时次' : failed ? '实时查看' : '同步中'}
        </span>
      </div>

      <div className="relative z-10 mt-24">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-foreground/75">
          <span className="flex items-center gap-1.5 rounded-full bg-[var(--fill-1)] px-2.5 py-1 backdrop-blur-md">
            <Radar className="size-3.5 text-accent-text" />
            风云静止卫星 · 红外通道
          </span>
          <span className="rounded-full bg-[var(--fill-1)] px-2.5 py-1 font-display tracking-normal backdrop-blur-md">
            {preview ? `北京时间 ${preview.label}` : failed ? '点击进入实时云图' : '正在获取最新时次…'}
          </span>
        </div>
        <div className="mt-4 flex items-end justify-between gap-3">
          <p className="max-w-[250px] text-sm leading-relaxed text-foreground">
            逐小时查看云系移动，掌握大范围晴雨系统的位置与变化。
          </p>
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5">
            {failed ? <Radar className="size-5" /> : preview ? <ArrowUpRight className="size-5" /> : <LoaderCircle className="size-5 motion-safe:animate-spin" />}
          </span>
        </div>
      </div>
    </Link>
  );
}