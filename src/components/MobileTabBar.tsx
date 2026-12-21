import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from '@/components/navigation';
import { cn } from '@/lib/utils';

export default function MobileTabBar() {
  return (
    <nav
      aria-label="移动端主导航"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-background/94 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-3 px-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                  isActive ? 'text-primary' : 'text-muted-foreground',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'flex h-7 min-w-12 items-center justify-center rounded-full transition-colors',
                      isActive && 'bg-primary/12',
                    )}
                  >
                    <Icon className="size-[19px]" strokeWidth={isActive ? 2.1 : 1.8} />
                  </span>
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}