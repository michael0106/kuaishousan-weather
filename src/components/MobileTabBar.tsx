import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from '@/components/navigation';
import { cn } from '@/lib/utils';

export default function MobileTabBar() {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 md:hidden">
      <nav
        aria-label="移动端主导航"
        className="mobile-tab-bar pointer-events-auto grid w-full max-w-[340px] grid-cols-3 gap-1 rounded-[28px] p-1.5"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'relative flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-[22px] text-[11px] font-medium transition-colors duration-200',
                  isActive
                    ? 'bg-[var(--segment-selected)] text-foreground shadow-[var(--shadow-segment)]'
                    : 'text-muted-foreground',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className="size-[21px]" strokeWidth={isActive ? 2.1 : 1.75} />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
