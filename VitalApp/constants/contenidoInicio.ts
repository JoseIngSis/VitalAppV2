import { ImageSourcePropType } from 'react-native';
import type { SeccionInicio } from '../components/inicio';

// ─────────────────────────────────────────────────────────────────────────────
// Todo el texto de la pantalla de inicio que no depende de datos del usuario.
// Edita aquí los textos, cambia las imágenes o agrega/quita tarjetas.
// ─────────────────────────────────────────────────────────────────────────────

// "¿Qué es VitalApp?"
export const SOBRE_PARRAFOS = [
    'VitalApp es una herramienta de apoyo al bienestar pensada para adultos mayores. Te ayuda a moverte con seguridad, a tu ritmo y desde casa.',
    'Empiezas con unas preguntas sencillas para conocer tu nivel. Con ellas te proponemos ejercicios y rutinas adecuados para ti, con videos paso a paso, y te mostramos cómo vas avanzando cada semana.',
    'Si lo deseas, también puedes invitar a un familiar o cuidador para que vea tu progreso. Tú decides quién y cuándo. VitalApp no sustituye la valoración ni el tratamiento de tu médico.',
];

// Imagen de la derecha (pon null para ocultarla)
export const SOBRE_IMAGEN: ImageSourcePropType | null = require('../assets/images/hero/hero1.jpg');

export const SOBRE_BOTON = { texto: 'Ver mis ejercicios', ruta: '/ejercicios' };

// Tarjetas de secciones. Para ponerle foto a una tarjeta agrega, por ejemplo:
//   imagen: require('../assets/images/secciones/ejercicios.jpg'),
// Sin imagen se muestra el color con un icono grande.
export const SECCIONES: SeccionInicio[] = [
    {
        titulo: 'Ejercicios', subtitulo: 'Para tu nivel', encabezado: 'Muévete con seguridad',
        descripcion: 'Explora ejercicios y rutinas pensados para tu nivel, con video y explicación paso a paso.',
        color: '#6D28D9', icono: 'barbell', ruta: '/ejercicios',
    },
    {
        titulo: 'Mi progreso', subtitulo: 'Tus avances', encabezado: 'Mira cómo vas',
        descripcion: 'Consulta tus días de ejercicio, tus minutos y calorías, y cómo vas con la meta de la semana.',
        color: '#B45309', icono: 'stats-chart', ruta: '/estadisticas',
    },
    {
        titulo: 'Mi salud', subtitulo: 'Tus condiciones', encabezado: 'Rutinas hechas para ti',
        descripcion: 'Cuéntanos tus condiciones de salud para que las rutinas y recomendaciones se adapten a ti.',
        color: '#0F766E', icono: 'heart', ruta: '/enfermedades',
    },
    {
        titulo: 'Recordatorios', subtitulo: 'Tu constancia', encabezado: 'No lo dejes pasar',
        descripcion: 'Programa los días y las horas en que quieres hacer ejercicio para mantener tu constancia.',
        color: '#BE123C', icono: 'alarm', ruta: '/recordatorios',
    },
    {
        titulo: 'Cuidadores', subtitulo: 'Privacidad y datos', encabezado: 'Tú decides quién ve tu progreso',
        descripcion: 'Invita a un familiar o cuidador, revisa tus datos y controla tu privacidad cuando quieras.',
        color: '#1D4ED8', icono: 'people', ruta: '/mis-datos',
    },
    {
        titulo: 'Mi perfil', subtitulo: 'Tus datos', encabezado: 'Todo a tu medida',
        descripcion: 'Actualiza tus datos personales, tu peso y el tamaño de letra de la app.',
        color: '#047857', icono: 'person', ruta: '/perfil',
    },
];