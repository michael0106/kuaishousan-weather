import { Skeleton } from '@/components/ui/skeleton';

export default function LoadingView() {
  return (
    <div className="space-y-5" aria-label="正在加载天气数据" role="status">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-8 w-40 rounded-xl bg-foreground/8" />
          <Skeleton className="h-4 w-64 rounded-lg bg-foreground/6" />
        </div>
        <Skeleton className="h-9 w-28 rounded-full bg-foreground/6" />
      </div>
      <Skeleton className="h-[340px] w-full rounded-[28px] bg-card sm:h-[380px]" />
      <div className="grid gap-5 lg:grid-cols-[1.25fr_0.9fr]">
        <Skeleton className="h-[300px] w-full rounded-[24px] bg-card" />
        <Skeleton className="h-[300px] w-full rounded-[24px] bg-card" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.25fr]">
        <Skeleton className="h-[280px] w-full rounded-[24px] bg-card" />
        <Skeleton className="h-[280px] w-full rounded-[24px] bg-card" />
      </div>
    </div>
  );
}