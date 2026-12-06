import { useTheme } from './useTheme';
import { T } from '../constants/tema';

export function usePaletaVital() {
    const { temaOscuro, toggleTheme } = useTheme();

    const p = temaOscuro
        ? {
              // Modo Oscuro (Alto contraste sobre fondo #091326)
              cardBg: '#132342',
              cardBorder: 'rgba(255, 255, 255, 0.14)',
              boxBg: '#0D1930',
              boxBorder: '#334155',
              inputBg: '#0D1930',
              inputDisabledBg: '#1E293B',
              inputBorder: '#38BDF8',
              textoPrincipal: '#F8FAFC',
              textoSecundario: '#CBD5E1',
              divisor: '#334155',
              pillBg: 'rgba(56, 189, 248, 0.18)',
              pillText: '#38BDF8',
              iconBgBlue: 'rgba(37, 99, 235, 0.25)',
              iconBgAmber: 'rgba(217, 119, 6, 0.22)',
              iconBgPurple: 'rgba(126, 34, 206, 0.25)',
              destacadoBg: '#132342',
              destacadoBorder: '#38BDF8',
              modalBg: '#132342',
              placeholder: '#94A3B8',
          }
        : {
              // Modo Claro (Tarjetas claras #EEF1F6 sobre fondo #091326)
              cardBg: '#EEF1F6',
              cardBorder: 'transparent',
              boxBg: '#FFFFFF',
              boxBorder: '#CBD5E1',
              inputBg: '#FFFFFF',
              inputDisabledBg: '#E2E8F0',
              inputBorder: T.primario,
              textoPrincipal: '#0F172A',
              textoSecundario: '#334155',
              divisor: '#CBD5E1',
              pillBg: '#DBEAFE',
              pillText: T.primario,
              iconBgBlue: '#DBEAFE',
              iconBgAmber: '#FEF3C7',
              iconBgPurple: '#F3E8FF',
              destacadoBg: '#FFFFFF',
              destacadoBorder: T.primario,
              modalBg: '#FFFFFF',
              placeholder: '#64748B',
          };

    return { p, temaOscuro, toggleTheme };
}