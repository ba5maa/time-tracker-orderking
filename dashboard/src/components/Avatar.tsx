import { useEffect, useState } from 'react';
import { initials } from '../lib/format';
import { cx } from './ui';

const sizes = {
  xs: 'size-6 text-[10px]',
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-14 text-lg',
} as const;

/**
 * Round profile photo with an initials fallback. The image loads lazily and fades in; while it loads, and if
 * it is missing or broken (expired URL, deleted file), the initials stay visible. Decorative: the name is
 * always rendered next to it.
 */
export function Avatar({ name, src, size = 'sm', className }: { name: string; src?: string | null; size?: keyof typeof sizes; className?: string }) {
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>(src ? 'loading' : 'error');
  useEffect(() => setState(src ? 'loading' : 'error'), [src]);

  return (
    <span
      aria-hidden
      className={cx(
        'relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-brand font-bold text-white select-none',
        sizes[size],
        state === 'loading' && 'animate-pulse',
        className,
      )}
    >
      {state !== 'loaded' && initials(name || '?')}
      {src && state !== 'error' && (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setState('loaded')}
          onError={() => setState('error')}
          className={cx('absolute inset-0 size-full object-cover transition-opacity duration-200', state === 'loaded' ? 'opacity-100' : 'opacity-0')}
        />
      )}
    </span>
  );
}
