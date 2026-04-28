import * as React from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '@radix-ui/react-icons';
import { useTheme } from '@/components/ThemeProvider';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';

interface AdvancedCalendarProps {
  value?: Date;
  onChange: (date: Date) => void;
  minYear?: number;
  maxYear?: number;
  className?: string;
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function AdvancedCalendar({ value, onChange, minYear = 1900, maxYear, className }: AdvancedCalendarProps) {
  const { theme } = useTheme();
  const today = new Date();
  const [mode, setMode] = React.useState<'day' | 'month' | 'year'>('day');
  const [viewDate, setViewDate] = React.useState<Date>(value || today);
  const [selected, setSelected] = React.useState<Date | undefined>(value);


  // Only update selected when value changes from outside
  React.useEffect(() => {
    setSelected(value);
  }, [value]);

  const currentYear = viewDate.getFullYear();
  const currentMonth = viewDate.getMonth();
  const years = React.useMemo(() => {
    const y: number[] = [];
    const end = maxYear || today.getFullYear();
    for (let i = minYear; i <= end; i++) y.push(i);
    return y;
  }, [minYear, maxYear, today]);

  // --- Renderers ---
  function renderHeader() {
    // Dynamic year range for year grid
    let yearGridStart = 0;
    let yearGridEnd = 0;
    if (mode === 'year') {
      // Find the first year in the current grid
      const startIdx = Math.max(0, years.indexOf(currentYear) - (currentYear % 12));
      yearGridStart = years[startIdx];
      yearGridEnd = years[Math.min(startIdx + 11, years.length - 1)];
    }
    // Calculate year grid range for disabling navigation
    let disablePrev = false;
    let disableNext = false;
    if (mode === 'year') {
      const startIdx = Math.max(0, years.indexOf(currentYear) - (currentYear % 12));
      const yearGridStart = years[startIdx];
      const yearGridEnd = years[Math.min(startIdx + 11, years.length - 1)];
      disablePrev = yearGridStart <= minYear;
      disableNext = yearGridEnd >= today.getFullYear();
    }
    return (
      <div className="flex justify-between items-center mb-2">
        <button
          className={cn(
            buttonVariants({ variant: 'ghost', size: 'icon' }),
            'mr-2',
            theme === 'dark' ? 'bg-card text-white' : 'bg-white text-black',
            'border border-border hover:bg-accent hover:text-accent-foreground',
            disablePrev && 'opacity-50 cursor-not-allowed pointer-events-none'
          )}
          aria-label="Previous"
          title="Previous"
          disabled={disablePrev}
          onClick={() => {
            if (mode === 'day') setViewDate(new Date(currentYear, currentMonth - 1, 1));
            if (mode === 'month') setViewDate(new Date(currentYear - 1, currentMonth, 1));
            if (mode === 'year' && !disablePrev) setViewDate(new Date(currentYear - 12, currentMonth, 1));
          }}
        >
          <ChevronLeftIcon
            style={{ width: 24, height: 24, color: theme === 'dark' ? '#fff' : '#222', minWidth: 24, minHeight: 24 }}
            aria-hidden="true"
          />
        </button>
        <button
          className={cn(
            'font-semibold text-base px-2 py-1 rounded',
            theme === 'dark' ? 'bg-card text-white' : 'bg-white text-black',
            'border border-border hover:bg-accent hover:text-accent-foreground'
          )}
          aria-label={mode === 'day' ? `${MONTHS[currentMonth]} ${currentYear}` : mode === 'month' ? `Select Year` : `Select Year Range`}
          title={mode === 'day' ? `${MONTHS[currentMonth]} ${currentYear}` : mode === 'month' ? `Select Year` : `Select Year Range`}
          onClick={() => {
            if (mode === 'day') setMode('month');
            else if (mode === 'month') setMode('year');
            else if (mode === 'year') {
              setViewDate(today);
              setMode('day');
            }
          }}
        >
          {mode === 'day' && (
            <>{MONTHS[currentMonth]} {currentYear}</>
          )}
          {mode === 'month' && (
            <>{currentYear}</>
          )}
          {mode === 'year' && (
            <>{yearGridStart} - {yearGridEnd}</>
          )}
        </button>
        <button
          className={cn(
            buttonVariants({ variant: 'ghost', size: 'icon' }),
            'ml-2',
            theme === 'dark' ? 'bg-card text-white' : 'bg-white text-black',
            'border border-border hover:bg-accent hover:text-accent-foreground',
            disableNext && 'opacity-50 cursor-not-allowed pointer-events-none'
          )}
          aria-label="Next"
          title="Next"
          disabled={disableNext}
          onClick={() => {
            if (mode === 'day') setViewDate(new Date(currentYear, currentMonth + 1, 1));
            if (mode === 'month') setViewDate(new Date(currentYear + 1, currentMonth, 1));
            if (mode === 'year' && !disableNext) setViewDate(new Date(currentYear + 12, currentMonth, 1));
          }}
        >
          <ChevronRightIcon
            style={{ width: 24, height: 24, color: theme === 'dark' ? '#fff' : '#222', minWidth: 24, minHeight: 24 }}
            aria-hidden="true"
          />
        </button>
      </div>
    );
  }

  function renderDays() {
    const firstDay = new Date(currentYear, currentMonth, 1);
    const startDay = firstDay.getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const days: (Date | null)[] = [];
    for (let i = 0; i < startDay; i++) days.push(null);
    for (let d = 1; d <= daysInMonth; d++) days.push(new Date(currentYear, currentMonth, d, 12));
    while (days.length % 7 !== 0) days.push(null);
    return (
      <div className="grid grid-cols-7 gap-x-1 gap-y-1">
        {[...Array(7)].map((_, i) => (
          <div key={i} className="text-xs font-medium text-center">{['Su','Mo','Tu','We','Th','Fr','Sa'][i]}</div>
        ))}
        {days.map((date, i) => {
          // Fix: allow selecting today
          let isFuture = false;
          if (date) {
            const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());
            const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate());
            isFuture = dateOnly > todayOnly;
          }
          return (
            <button
              key={i}
              className={cn(
                'w-[32px] h-[32px] min-w-0 border flex items-center justify-center text-sm',
                date && selected && date.toDateString() === selected?.toDateString() && 'bg-primary text-primary-foreground',
                date && !selected && date.toDateString() === today.toDateString() && 'ring-2 ring-primary border-primary',
                !date && 'opacity-0 pointer-events-none',
                isFuture && 'opacity-50 cursor-not-allowed',
                theme === 'dark' ? 'bg-card text-white' : 'bg-white text-black',
                'hover:bg-accent hover:text-accent-foreground transition-colors'
              )}
              onClick={() => date && !isFuture && (setSelected(date), onChange(date))}
              disabled={Boolean(!date || isFuture)}
            >
              {date ? date.getDate() : ''}
            </button>
          );
        })}
      </div>
    );
  }

  function renderMonths() {
    return (
      <div>
        <div className="text-center font-semibold mb-2">Select Month</div>
        <div className="grid grid-cols-4 gap-2">
          {MONTHS.map((m, i) => (
            <button
              key={m}
              className={cn(
                'w-16 h-10 rounded',
                i === currentMonth && mode === 'month' && 'bg-primary text-primary-foreground',
                theme === 'dark' ? 'bg-card text-white' : 'bg-white text-black',
                'hover:bg-accent hover:text-accent-foreground transition-colors'
              )}
              onClick={() => { setViewDate(new Date(currentYear, i, 1)); setMode('day'); }}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
    );
  }

  function renderYears() {
    // Show 12 years per grid, ascending order, start with current year
    const startIdx = Math.max(0, years.indexOf(currentYear) - (currentYear % 12));
    const gridYears = years.slice(startIdx, startIdx + 12);
    return (
      <div>
        <div className="text-center font-semibold mb-2">Select Year</div>
        <div className="grid grid-cols-4 gap-2">
          {gridYears.map((y) => (
            <button
              key={y}
              className={cn(
                'w-16 h-10 rounded flex items-center justify-center',
                y === currentYear && 'bg-primary text-primary-foreground',
                theme === 'dark' ? 'bg-card text-white' : 'bg-white text-black',
                'hover:bg-accent hover:text-accent-foreground transition-colors'
              )}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              onClick={() => { setViewDate(new Date(y, currentMonth, 1)); setMode('month'); }}
            >
              {y}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'rounded-lg p-4',
        'w-[340px] max-w-full', // Increased width
        theme === 'dark' ? 'bg-card text-white' : 'bg-white text-black',
        className
      )}
    >
      {renderHeader()}
      {mode === 'day' && renderDays()}
      {mode === 'month' && renderMonths()}
      {mode === 'year' && renderYears()}
    </div>
  );
}
