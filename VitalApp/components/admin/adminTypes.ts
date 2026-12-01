import { Platform, Linking, useWindowDimensions } from 'react-native';

export type Seccion = 'videos' | 'rutinas' | 'usuarios';
export type FiltroVideos = 'todos' | 'revisar' | 'publicados';
export type FiltroRutinas = 'todas' | 'publicadas' | 'borradores';
export type FiltroUsuarios = 'todos' | 'usuario' | 'cuidador' | 'admin' | 'inactivos';
export type ModoVista = 'tarjetas' | 'tabla';

export interface EjercicioRutina {
  id_video: number;
  nombre_video: string;
  nivel_funcional: number;
  activo: number;
  tiene_fuente: number;
}

export interface Rutina {
  id_rutina: number;
  titulo: string;
  descripcion: string | null;
  categoria: string;
  nivel_funcional: number;
  activo: number;
  ejercicios: EjercicioRutina[];
}

export interface FormRutina {
  titulo: string;
  descripcion: string;
  categoria: string;
  activo: number;
  ejercicios: number[];
}

export interface Video {
  id_video: number;
  nombre_video: string;
  descripcion: string;
  categoria: string;
  subcategoria: string;
  dificultad: 'baja' | 'media' | 'alta';
  duracion_min: number;
  link_video: string;
  url_miniatura: string;
  calorias_estimadas: number;
  edad_minima: number;
  edad_maxima: number;
  peso_maximo_recomendado: number;
  nivel_funcional: number;
  contraindicaciones: string;
  fuente_documental: string;
  activo: number;
}

export interface Usuario {
  id_usuario: number;
  nombre: string;
  email: string;
  edad: number;
  peso: number;
  altura: number;
  genero: 'M' | 'F' | 'Otro';
  telefono: string;
  rol: 'usuario' | 'cuidador' | 'admin';
  cuenta_activa: number;
  nivel_actividad: string;
  condiciones_medicas: string;
  restricciones: string;
  fecha_registro: string;
}

export const RUTINA_VACIA: FormRutina = {
  titulo: '',
  descripcion: '',
  categoria: 'Movilidad',
  activo: 0,
  ejercicios: [],
};

export const VIDEO_VACIO: Omit<Video, 'id_video'> = {
  nombre_video: '',
  descripcion: '',
  categoria: '',
  subcategoria: '',
  dificultad: 'baja',
  duracion_min: 0,
  link_video: '',
  url_miniatura: '',
  calorias_estimadas: 0,
  edad_minima: 60,
  edad_maxima: 100,
  peso_maximo_recomendado: 0,
  nivel_funcional: 1,
  contraindicaciones: '',
  fuente_documental: '',
  activo: 1,
};

export const CATEGORIAS = [
  'Cardio',
  'Zumba',
  'Baile',
  'Fuerza',
  'Flexibilidad',
  'Equilibrio',
  'Movilidad',
  'Silla',
  'Relajación',
  'Respiración',
  'Pilates',
  'Yoga',
];

export const ICONOS_CATEGORIA: Record<string, string> = {
  cardio: 'walk',
  zumba: 'musical-notes',
  baile: 'musical-note',
  fuerza: 'barbell',
  flexibilidad: 'body',
  equilibrio: 'shield-checkmark',
  movilidad: 'accessibility',
  silla: 'body',
  relajación: 'leaf',
  respiración: 'leaf',
  pilates: 'fitness',
  yoga: 'leaf',
};

export const iconoDeCategoria = (categoria: string) =>
  (ICONOS_CATEGORIA[(categoria || '').toLowerCase()] || 'fitness') as any;

export const NOMBRE_NIVEL: Record<number, string> = {
  1: 'Nivel 1 · Suave',
  2: 'Nivel 2 · Moderado',
  3: 'Nivel 3 · Activo',
};

// RN06: un ejercicio solo se muestra a los usuarios si está activo y tiene fuente documental
export const estaPublicado = (v: { activo: number; fuente_documental?: string; tiene_fuente?: number }) =>
  !!v.activo && (v.tiene_fuente !== undefined ? !!v.tiene_fuente : !!(v.fuente_documental || '').trim());

export const abrirLink = (url: string) => {
  if (!url) return;
  if (Platform.OS === 'web') window.open(url, '_blank');
  else Linking.openURL(url);
};

export const extraerYoutubeId = (url: string): string | null => {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
};

export const miniaturaDeVideo = (v: Pick<Video, 'url_miniatura' | 'link_video'>): string | null => {
  if (v.url_miniatura?.trim()) return v.url_miniatura.trim();
  const ytId = extraerYoutubeId(v.link_video);
  return ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : null;
};

export const inicialesDe = (nombre: string): string => {
  const partes = (nombre || '?').trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
};

export function useAdminDisposicion() {
  const { width, height } = useWindowDimensions();
  return {
    ancho: width,
    alto: height,
    esTelefono: width < 640,
    esTableta: width >= 640 && width < 960,
    conSidebar: width >= 960,
    esEscritorioAncho: width >= 1200,
  };
}

// ─── Tokens visuales para el Dashboard Clínico Admin ──────────────────────────

export interface AdminTema {
  esOscuro: boolean;
  fondoLienzo: string;
  fondoSidebar: string;
  superficie: string;
  superficieSutil: string;
  superficieHover: string;
  borde: string;
  bordeFuerte: string;
  texto: string;
  textoSecundario: string;
  textoTenue: string;
  primario: string;
  primarioGradiente: [string, string];
  primarioSuave: string;
  primarioTexto: string;
  clinico: string;
  clinicoSuave: string;
  clinicoTexto: string;
  exito: string;
  exitoSuave: string;
  exitoTexto: string;
  aviso: string;
  avisoSuave: string;
  avisoTexto: string;
  peligro: string;
  peligroSuave: string;
  peligroTexto: string;
  morado: string;
  moradoGradiente: [string, string];
  moradoSuave: string;
  moradoTexto: string;
  naranja: string;
  naranjaGradiente: [string, string];
  naranjaSuave: string;
  naranjaTexto: string;
  velo: string;
  sombraTarjeta: object;
  sombraSuave: object;
}

export const obtenerAdminTema = (esOscuro: boolean): AdminTema => {
  const d = esOscuro;
  return {
    esOscuro: d,
    fondoLienzo: d ? '#0B1120' : '#F4F7FB',
    fondoSidebar: d ? '#111827' : '#FFFFFF',
    superficie: d ? '#151F32' : '#FFFFFF',
    superficieSutil: d ? '#1C273D' : '#F8FAFC',
    superficieHover: d ? '#24314A' : '#EFF6FF',
    borde: d ? '#25324B' : '#E2E8F0',
    bordeFuerte: d ? '#364663' : '#CBD5E1',
    texto: d ? '#F8FAFC' : '#0F172A',
    textoSecundario: d ? '#CBD5E1' : '#475569',
    textoTenue: d ? '#94A3B8' : '#64748B',
    primario: '#2563EB',
    primarioGradiente: ['#2563EB', '#1D4ED8'],
    primarioSuave: d ? 'rgba(59, 130, 246, 0.18)' : '#EFF6FF',
    primarioTexto: d ? '#93C5FD' : '#1D4ED8',
    clinico: '#0D9488',
    clinicoSuave: d ? 'rgba(20, 184, 166, 0.16)' : '#F0FDFA',
    clinicoTexto: d ? '#5EEAD4' : '#0F766E',
    exito: '#10B981',
    exitoSuave: d ? 'rgba(16, 185, 129, 0.17)' : '#ECFDF5',
    exitoTexto: d ? '#6EE7B7' : '#047857',
    aviso: '#F59E0B',
    avisoSuave: d ? 'rgba(245, 158, 11, 0.17)' : '#FFFBEB',
    avisoTexto: d ? '#FCD34D' : '#B45309',
    peligro: '#EF4444',
    peligroSuave: d ? 'rgba(239, 68, 68, 0.17)' : '#FEF2F2',
    peligroTexto: d ? '#FCA5A5' : '#B91C1C',
    morado: '#7C3AED',
    moradoGradiente: ['#8B5CF6', '#6D28D9'],
    moradoSuave: d ? 'rgba(139, 92, 246, 0.18)' : '#F5F3FF',
    moradoTexto: d ? '#C4B5FD' : '#6D28D9',
    naranja: '#EA580C',
    naranjaGradiente: ['#F97316', '#C2410C'],
    naranjaSuave: d ? 'rgba(249, 115, 22, 0.18)' : '#FFF7ED',
    naranjaTexto: d ? '#FDBA74' : '#C2410C',
    velo: d ? 'rgba(2, 6, 23, 0.78)' : 'rgba(15, 23, 42, 0.54)',
    sombraTarjeta: d
      ? {}
      : Platform.select({
          web: { boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05), 0 8px 24px rgba(15, 23, 42, 0.04)' } as object,
          ios: { shadowColor: '#0F172A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12 },
          default: { elevation: 2 },
        }) ?? {},
    sombraSuave: d
      ? {}
      : Platform.select({
          web: { boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)' } as object,
          ios: { shadowColor: '#0F172A', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 6 },
          default: { elevation: 1 },
        }) ?? {},
  };
};

export const WEB_POINTER = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null;
