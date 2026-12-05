import type { SVGProps } from 'react';
import type { HighlightIcon } from '@/lib/weda/plans';

/**
 * Íconos propios de Weda para la web pública (pedido de la dueña, 2026-12-04: «nada de íconos de librería»).
 * Misma familia que `hand-icons.tsx`: trazo de lápiz, curvas apenas irregulares y sin simetría perfecta, como papelería de casamiento.
 * Grilla de 24 × 24, trazo `currentColor`. Mismas props que usaba la página (size, strokeWidth, className, aria-*).
 */
export type WedaIconProps = { size?: number; strokeWidth?: number } & Omit<SVGProps<SVGSVGElement>, 'width' | 'height'>;
export type WedaIcon = (p: WedaIconProps) => React.JSX.Element;

function Base({ size = 24, strokeWidth = 1.6, children, ...rest }: WedaIconProps & { children: React.ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...rest}>
      {children}
    </svg>
  );
}

/** Flecha: el trazo largo se curva apenas, la punta es abierta y asimétrica. */
export const ArrowRightIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M4.2 12.4C8.6 11.8 13.6 11.9 18.6 12.1" />
    <path d="M13.9 7.3C15.4 8.9 17 10.6 18.9 12.1C17 13.4 15.3 15 13.7 16.9" />
  </Base>
);
export const ArrowLeftIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M19.8 12.4C15.4 11.8 10.4 11.9 5.4 12.1" />
    <path d="M10.1 7.3C8.6 8.9 7 10.6 5.1 12.1C7 13.4 8.7 15 10.3 16.9" />
  </Base>
);

/** Más: dos trazos que no se cruzan del todo al centro. */
export const PlusIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M12.1 4.9C11.9 9.4 12 14.3 11.9 19.1" />
    <path d="M4.9 12.2C9.3 11.8 14.4 11.9 19.1 12" />
  </Base>
);

/** Tilde: el rulo corto entra suave y el largo sube con un leve arco. */
export const CheckIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M4.8 12.9C6.6 14.3 8.2 15.9 9.7 17.8C12.1 13.6 15.2 9.6 19.3 6.2" />
  </Base>
);

/** Cerrar: dos trazos levemente curvos. */
export const CloseIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M6.2 6C10 9.8 14.2 14 18 18.1" />
    <path d="M17.9 6.1C13.9 9.7 10 13.9 6.1 17.9" />
  </Base>
);

/** Menú: dos líneas de distinto largo, no tres iguales. */
export const MenuIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M4.2 8.6C9.4 8.2 14.6 8.3 19.8 8.5" />
    <path d="M4.2 15.4C7.9 15.1 11.6 15.2 14.6 15.4" />
  </Base>
);

/** Regalo: caja con tapa, cinta y un moño de dos rulos con una puntita suelta. */
export const GiftIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M4.3 9.4C4.2 8.7 4.6 8.3 5.3 8.3C9.8 8.2 14.3 8.2 18.8 8.4C19.5 8.4 19.8 8.8 19.7 9.5L19.6 11.2C19.6 11.7 19.3 12 18.8 12C14.3 12.1 9.7 12.1 5.2 12C4.7 12 4.4 11.7 4.4 11.2Z" />
    <path d="M5.6 12.2C5.5 14.6 5.6 16.9 5.8 19.2C5.9 19.8 6.3 20.1 6.9 20.1C10.3 20.2 13.7 20.2 17.1 20C17.7 20 18.1 19.7 18.2 19.1C18.4 16.8 18.4 14.5 18.4 12.2" />
    <path d="M12 8.3C12.1 12.2 12 16.2 11.9 20.1" />
    <path d="M12 8.2C10.6 5.6 8.4 4 7.2 5.1C6.1 6.2 7.3 7.9 12 8.2Z" />
    <path d="M12 8.2C13.5 5.4 15.9 3.9 16.9 5.2C17.8 6.4 16.4 7.9 12 8.2Z" />
  </Base>
);

/** Comprobante: hoja con la esquina doblada, dos renglones y un tilde al pie. */
export const ReceiptIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M14.6 3.6C11.8 3.5 9 3.6 6.6 3.8C5.9 3.9 5.6 4.3 5.6 5C5.5 9.7 5.6 14.4 5.8 19.1C5.8 19.8 6.2 20.2 6.9 20.2C10.3 20.3 13.7 20.3 17.1 20.1C17.8 20.1 18.2 19.7 18.2 19C18.4 15.2 18.4 11.3 18.3 7.4L14.6 3.6Z" />
    <path d="M14.5 3.8C14.4 5.1 14.5 6.3 14.6 7.4C15.8 7.5 17 7.5 18.2 7.4" />
    <path d="M8.6 9.9C10.4 9.8 12.3 9.8 14.1 9.9" />
    <path d="M8.6 13.1C10.9 13 13.2 13 15.4 13.1" />
    <path d="M9.4 16.6C10 17.1 10.5 17.6 10.9 18.1C12 16.8 13.1 15.8 14.3 15" />
  </Base>
);

/** Confirmación: la tarjeta de respuesta de la invitación, con su tilde. */
export const RsvpIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M4.1 7C4 6.2 4.5 5.7 5.3 5.7C9.8 5.5 14.3 5.5 18.8 5.8C19.6 5.8 20 6.3 20 7.1C20.1 10.4 20.1 13.7 19.9 17C19.9 17.8 19.4 18.3 18.6 18.3C14.2 18.5 9.7 18.5 5.3 18.2C4.5 18.2 4.1 17.7 4.1 16.9C3.9 13.6 3.9 10.3 4.1 7Z" />
    <path d="M7.4 9.4C9.2 9.3 11 9.3 12.7 9.4" />
    <path d="M10.2 13.6C10.9 14.1 11.5 14.7 12 15.3C13.4 13.6 14.9 12.2 16.6 11.1" />
  </Base>
);

/** Billetera: el cuerpo, la solapa que cae curva y el broche. */
export const WalletIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M4 8.4C3.9 7.6 4.4 7.1 5.2 7C9.6 6.8 14.1 6.8 18.6 7.1C19.4 7.2 19.9 7.7 19.9 8.5C20.1 11.4 20.1 14.4 19.9 17.3C19.9 18.1 19.4 18.6 18.6 18.7C14.1 19 9.6 19 5.2 18.7C4.4 18.6 3.9 18.1 3.9 17.3C3.8 14.4 3.8 11.4 4 8.4Z" />
    <path d="M4.1 8.4C6.1 6.6 9.9 4.6 14.4 4.4C15.6 4.3 16.3 5 16.4 6.9" />
    <path d="M20 11C18.4 10.9 16.8 11 15.6 11.2C14.9 11.4 14.6 11.9 14.6 12.7C14.6 13.5 14.9 14 15.6 14.2C16.8 14.4 18.4 14.4 20 14.3" />
    <circle cx="16.9" cy="12.7" r=".6" />
  </Base>
);

/** Calendario con un corazón: la fecha del casamiento. */
export const CalendarHeartIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M4.1 7.4C4 6.6 4.5 6.1 5.3 6C9.8 5.8 14.2 5.8 18.7 6.1C19.5 6.1 19.9 6.6 20 7.4C20.1 11.4 20.1 15.3 19.9 19.2C19.9 20 19.4 20.4 18.6 20.4C14.2 20.6 9.8 20.6 5.4 20.3C4.6 20.3 4.2 19.8 4.1 19C3.9 15.1 3.9 11.2 4.1 7.4Z" />
    <path d="M4.2 10.2C9.4 9.9 14.6 9.9 19.8 10.2" />
    <path d="M8.3 3.7C8.2 4.7 8.3 5.8 8.4 6.8" />
    <path d="M15.7 3.6C15.6 4.7 15.7 5.7 15.8 6.8" />
    <path d="M12 17.8C10.3 16.6 9 15.5 9 14.2C9 13.1 9.9 12.5 10.7 12.6C11.3 12.6 11.7 13 12 13.5C12.3 13 12.8 12.6 13.4 12.6C14.2 12.6 15 13.2 14.9 14.3C14.9 15.5 13.6 16.7 12 17.8Z" />
  </Base>
);

/** Ingresar: una puerta entreabierta y la flecha que entra. */
export const LogInIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M13.6 4.2C15.2 4.1 16.8 4.1 18.2 4.3C19 4.4 19.5 4.9 19.5 5.7C19.7 9.9 19.7 14.1 19.5 18.3C19.5 19.1 19 19.6 18.2 19.7C16.8 19.9 15.2 19.9 13.6 19.8" />
    <path d="M3.9 12.2C7.1 11.8 10.4 11.9 14.4 12" />
    <path d="M10.6 8.3C11.8 9.6 13.1 10.8 14.6 12C13.1 13.2 11.8 14.5 10.6 15.9" />
  </Base>
);

/** Tarjeta: rectángulo apenas curvo, banda y un chip. */
export const CardIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M3.9 7.2C3.8 6.4 4.3 5.9 5.1 5.8C9.7 5.6 14.3 5.6 18.9 5.9C19.7 5.9 20.2 6.4 20.2 7.2C20.3 10.4 20.3 13.6 20.1 16.8C20.1 17.6 19.6 18.1 18.8 18.2C14.3 18.4 9.7 18.4 5.2 18.1C4.4 18.1 3.9 17.6 3.9 16.8C3.7 13.6 3.7 10.4 3.9 7.2Z" />
    <path d="M4 9.6C9.3 9.3 14.7 9.3 20.1 9.6" />
    <path d="M6.9 14.4C7.8 14.3 8.8 14.3 9.7 14.4" />
  </Base>
);

/** Link: dos eslabones como alianzas, en diagonal. */
export const LinkIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M10.4 13.7C9.4 12.6 9.5 10.9 10.6 9.8L12.9 7.5C14.1 6.3 16 6.3 17.1 7.4C18.3 8.6 18.3 10.5 17.1 11.6L15.8 12.9" />
    <path d="M13.6 10.3C14.6 11.4 14.5 13.1 13.4 14.2L11.1 16.5C9.9 17.7 8 17.7 6.9 16.6C5.7 15.4 5.7 13.5 6.9 12.4L8.2 11.1" />
  </Base>
);

/** Sitio: un globo con un solo meridiano y una línea de horizonte curva. */
export const GlobeIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M12.1 3.8C16.6 3.8 20.3 7.4 20.2 12C20.2 16.6 16.5 20.3 11.9 20.2C7.4 20.2 3.7 16.5 3.8 11.9C3.8 7.4 7.5 3.8 12.1 3.8Z" />
    <path d="M12 3.9C9.6 6.3 8.7 9.2 8.8 12.1C8.9 15 9.9 17.8 12 20.1C14.2 17.8 15.2 15 15.2 12C15.2 9 14.2 6.2 12 3.9Z" />
    <path d="M4 11.4C9.3 12.6 14.7 12.6 20.1 11.4" />
  </Base>
);

/** Confirmación de asistencia: calendario con tilde. */
export const CalendarCheckIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M4.1 7.4C4 6.6 4.5 6.1 5.3 6C9.8 5.8 14.2 5.8 18.7 6.1C19.5 6.1 19.9 6.6 20 7.4C20.1 11.4 20.1 15.3 19.9 19.2C19.9 20 19.4 20.4 18.6 20.4C14.2 20.6 9.8 20.6 5.4 20.3C4.6 20.3 4.2 19.8 4.1 19C3.9 15.1 3.9 11.2 4.1 7.4Z" />
    <path d="M4.2 10.2C9.4 9.9 14.6 9.9 19.8 10.2" />
    <path d="M8.3 3.7C8.2 4.7 8.3 5.8 8.4 6.8" />
    <path d="M15.7 3.6C15.6 4.7 15.7 5.7 15.8 6.8" />
    <path d="M9.2 14.6C10 15.2 10.7 15.9 11.2 16.6C12.5 14.9 13.8 13.6 15.3 12.6" />
  </Base>
);

/** Invitados: dos personas, una un poco detrás de la otra. */
export const GuestsIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M9.4 4.6C11.1 4.6 12.4 6 12.4 7.7C12.4 9.4 11 10.8 9.3 10.8C7.6 10.7 6.3 9.4 6.3 7.7C6.3 6 7.7 4.6 9.4 4.6Z" />
    <path d="M3.6 19.2C3.8 15.8 6.2 13.4 9.4 13.4C12.6 13.4 15 15.8 15.1 19.3" />
    <path d="M15.2 5.3C16.6 5.5 17.6 6.7 17.5 8.1C17.5 9.5 16.4 10.6 15.1 10.7" />
    <path d="M16.6 13.7C18.8 14.2 20.3 16.2 20.4 19" />
  </Base>
);

/** Música: una corchea con la bandera ondulada. */
export const MusicIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M8.6 15.4C10.1 15.4 11.3 16.5 11.3 17.9C11.3 19.3 10 20.4 8.5 20.3C7 20.3 5.8 19.2 5.9 17.8C5.9 16.4 7.1 15.3 8.6 15.4Z" />
    <path d="M11.2 17.9C11.3 13.3 11.3 8.6 11.2 3.9" />
    <path d="M11.3 4C13.4 5.1 16.4 5.4 17.6 7.6C18.4 9.1 17.8 10.8 16.6 11.9" />
  </Base>
);

/** Fotos: dos copias apoyadas una sobre otra, con un sol y una loma. */
export const PhotosIcon: WedaIcon = p => (
  <Base {...p}>
    <path d="M6.7 8.6C6.6 7.8 7.1 7.3 7.9 7.2C11.5 7 15.1 7 18.7 7.3C19.5 7.3 20 7.8 20 8.6C20.1 11.6 20.1 14.6 19.9 17.6C19.9 18.4 19.4 18.9 18.6 18.9C15 19.1 11.4 19.1 7.9 18.8C7.1 18.8 6.6 18.3 6.6 17.5C6.4 14.5 6.4 11.6 6.7 8.6Z" />
    <path d="M4 15.8C3.7 13.1 3.7 10.4 3.9 7.7C4 6.3 4.8 5.2 6.2 5.1C9.2 4.8 12.3 4.7 15.4 4.8" />
    <path d="M7 16.3C9 14.2 10.9 12.8 12.8 12.8C14.9 12.8 16.9 14.8 19.9 16.6" />
    <path d="M16.2 9.4C16.8 9.4 17.3 9.9 17.3 10.5C17.3 11.1 16.8 11.6 16.2 11.6C15.6 11.6 15.1 11.1 15.1 10.5C15.1 9.9 15.6 9.4 16.2 9.4Z" />
  </Base>
);

/** Íconos de lo que incluye cada plan en la landing. El panel (diálogo de publicar) sigue con `plan-icons.ts`. */
export const LANDING_HIGHLIGHT_ICON: Record<HighlightIcon, WedaIcon> = {
  gift: GiftIcon, card: CardIcon, receipt: ReceiptIcon, link: LinkIcon, globe: GlobeIcon, check: CalendarCheckIcon,
  users: GuestsIcon, music: MusicIcon, photos: PhotosIcon, heart: CheckIcon,
};
