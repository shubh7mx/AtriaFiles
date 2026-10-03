import React from 'react';
import {
  useFloating,
  autoUpdate,
  offset,
  flip,
  shift,
  size,
  useDismiss,
  useRole,
  useInteractions,
  FloatingPortal,
  FloatingFocusManager,
} from '@floating-ui/react';

export interface SmartFloatingProps {
  trigger: React.ReactElement;
  children: React.ReactNode;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  placement?: 'top' | 'bottom' | 'left' | 'right' | 'top-start' | 'top-end' | 'bottom-start' | 'bottom-end';
  offsetDistance?: number;
  className?: string;
}

export const SmartFloating: React.FC<SmartFloatingProps> = ({
  trigger,
  children,
  isOpen,
  onOpenChange,
  placement = 'top',
  offsetDistance = 8,
  className = '',
}) => {
  const { refs, floatingStyles, context } = useFloating({
    open: isOpen,
    onOpenChange,
    placement,
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(offsetDistance),
      flip({ padding: 8, fallbackPlacements: ['bottom', 'top', 'right', 'left'] }),
      shift({ padding: 8 }),
      size({
        apply({ availableWidth, availableHeight, elements }) {
          Object.assign(elements.floating.style, {
            maxWidth: `${Math.min(availableWidth, window.innerWidth - 16)}px`,
            maxHeight: `${Math.min(availableHeight, window.innerHeight - 16)}px`,
          });
        },
      }),
    ],
  });

  const dismiss = useDismiss(context);
  const role = useRole(context);

  const { getReferenceProps, getFloatingProps } = useInteractions([dismiss, role]);

  return (
    <>
      <span ref={refs.setReference} {...getReferenceProps()} className="inline-block">
        {trigger}
      </span>

      {isOpen && (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={false}>
            <div
              ref={refs.setFloating}
              style={floatingStyles}
              {...getFloatingProps()}
              className={`z-50 select-none animate-in fade-in zoom-in-95 duration-100 ${className}`}
            >
              {children}
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </>
  );
};
