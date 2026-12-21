import { CircleAlert, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ErrorViewProps {
  message: string;
  onRetry: () => void;
}

export default function ErrorView({ message, onRetry }: ErrorViewProps) {
  return (
    <section className="flex min-h-[420px] flex-col items-center justify-center rounded-[28px] border border-border bg-card px-6 py-16 text-center">
      <div className="mb-5 flex size-14 items-center justify-center rounded-full bg-destructive/12 text-destructive">
        <CircleAlert className="size-7" strokeWidth={1.8} />
      </div>
      <h2 className="text-xl font-semibold">暂时取不到天气数据</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{message}</p>
      <Button type="button" onClick={onRetry} className="mt-6 rounded-full px-6">
        <RefreshCw className="size-4" />
        重新获取
      </Button>
    </section>
  );
}