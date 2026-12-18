import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  ariaLabel?: string;
  placeholder?: string;
  leftIcon?: ReactNode;
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  disabled?: boolean;
}

interface MenuPosition {
  left: number;
  minWidth: number;
  top?: number;
  bottom?: number;
}

/** Custom dropdown membulat yang mengikuti gaya UI PanenPulse (menggantikan native select). */
export function SelectDropdown({
  value,
  onChange,
  options,
  ariaLabel,
  placeholder = 'Pilih opsi...',
  leftIcon,
  className,
  triggerClassName,
  menuClassName,
  disabled = false,
}: SelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selectedIndex = options.findIndex((opt) => opt.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const updateMenuPosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const menuWidth = menuRef.current?.offsetWidth ?? rect.width;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    const maxLeft = Math.max(8, viewportWidth - Math.max(rect.width, menuWidth) - 8);
    const left = Math.min(Math.max(8, rect.left), maxLeft);

    const spaceBelow = viewportHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < 180 && spaceAbove > spaceBelow;

    setMenuPos({
      left,
      minWidth: rect.width,
      ...(openUpward
        ? { bottom: viewportHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();
  }, [open, options.length, updateMenuPosition]);

  useEffect(() => {
    if (!open) return;

    const handleReposition = () => {
      updateMenuPosition();
    };

    const handleOutsideMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    document.addEventListener('mousedown', handleOutsideMouseDown);

    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      document.removeEventListener('mousedown', handleOutsideMouseDown);
    };
  }, [open, updateMenuPosition]);

  const handleToggle = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
      }
      return next;
    });
  };

  const handleSelect = (option: SelectOption) => {
    onChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    if (event.key === 'Escape') {
      if (open) {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
      } else if (options.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % options.length);
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setHighlightedIndex(
          selectedIndex >= 0 ? selectedIndex : Math.max(0, options.length - 1)
        );
      } else if (options.length > 0) {
        setHighlightedIndex(
          (prev) => (prev - 1 + options.length) % options.length
        );
      }
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      if (open) {
        event.preventDefault();
        const option =
          options[highlightedIndex] ?? options[selectedIndex] ?? options[0];
        if (option) {
          handleSelect(option);
        }
      }
    }
  };

  return (
    <div className={cn('relative inline-block', className)}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={handleToggle}
        onKeyDown={handleKeyDown}
        className={cn(
          'inline-flex items-center justify-between gap-2 text-left transition-colors cursor-pointer focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed',
          open && 'border-[#174C38] ring-2 ring-[#174C38]/12',
          triggerClassName
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {leftIcon && <span className="shrink-0">{leftIcon}</span>}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-[#5E6D64] transition-transform duration-150',
            open && 'rotate-180 text-[#174C38]'
          )}
        />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              position: 'fixed',
              left: menuPos?.left ?? -9999,
              top: menuPos?.top,
              bottom: menuPos?.bottom,
              minWidth: menuPos?.minWidth,
              zIndex: 100,
            }}
            className={cn(
              'max-h-60 max-w-[calc(100vw-16px)] overflow-y-auto rounded-2xl border border-[#DCE3D9] bg-white p-1.5 shadow-[0_14px_34px_-10px_rgba(20,38,28,0.18),0_4px_12px_rgba(20,38,28,0.06)]',
              menuClassName
            )}
          >
            {options.map((option, index) => {
              const isSelected = option.value === value;
              const isHighlighted = index === highlightedIndex;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  onClick={() => handleSelect(option)}
                  className={cn(
                    'flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer',
                    isSelected
                      ? 'bg-[#E8F5EE] font-semibold text-[#174C38]'
                      : isHighlighted
                        ? 'bg-[#F3F6F2] text-[#18231D]'
                        : 'text-[#18231D] hover:bg-[#F3F6F2]'
                  )}
                >
                  <span className="truncate">{option.label}</span>
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#1D9A5C]" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
