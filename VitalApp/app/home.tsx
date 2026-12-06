import React, { useState, useEffect, useCallback } from 'react';
import { 
  View, Text, StyleSheet, ScrollView, TouchableOpacity, 
  SafeAreaView, Alert, RefreshControl, StatusBar, Platform
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons, FontAwesome5, Entypo } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MenuInferior from '../components/MenuInferior';
import { usePaletaVital } from '../hooks/usePaletaVital';
import { getVideoIdForExercise, DAILY_TIPS } from '../constants/exercises';
import { API_URL } from '../constants/config';
import { fetchSeguro } from '../utils/api';
import { inicioDeSemana, metaDiasSemana, META_DIAS_POR_DEFECTO } from '../utils/metas';
import { Tarjeta, TextoTarjeta, Aviso, BotonPrincipal, BotonTexto } from '../components/vital';
import { Hero, BloquesEstadisticas, PantallaCompleta, Columna, Rejilla } from '../components/hero';
import { HERO_IMAGENES, HERO_INTERVALO_MS } from '../constants/heroImagenes';
import { T } from '../constants/tema';
import { SobreVitalApp, TarjetasSecciones } from '../components/inicio';
import { SOBRE_PARRAFOS, SOBRE_IMAGEN, SOBRE_BOTON, SECCIONES } from '../constants/contenidoInicio';
import { avisar, confirmar } from '../utils/dialogos';
import { textoIntensidad, colorIntensidad } from '../utils/textos';
import { evaluarEjercicio, cargarCondiciones, resumenCondiciones } from '../utils/condiciones';

type Recomendado = {
  title: string; categoria: string; time: string; intensity: string; nivel: number;
  icon: string; color: string; desc: string; bd?: any;
};

const ICONOS_CATEGORIA: Record<string, string> = {
  cardio: 'walk', zumba: 'musical-notes', baile: 'musical-note', fuerza: 'barbell', flexibilidad: 'body', equilibrio: 'shield-checkmark',
  movilidad: 'accessibility', silla: 'body', 'relajación': 'leaf', 'respiración': 'leaf', pilates: 'fitness', yoga: 'leaf',
};
const iconoCategoria = (categoria: string) => ICONOS_CATEGORIA[(categoria || '').toLowerCase()] || 'fitness';

const DIAS_SEMANA = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const NOMBRES_DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
// "09:00" → "9:00"
const horaLegible = (hora: string) => hora.replace(/^0(\d)/, '$1');

// Nivel funcional explicado en palabras (sin números ni términos técnicos)
const NIVEL_EN_PALABRAS: Record<number, { nombre: string; detalle: string }> = {
  1: { nombre: 'Suave', detalle: 'Ejercicios sentado o con apoyo' },
  2: { nombre: 'Moderado', detalle: 'Ejercicios de pie con apoyo cercano' },
  3: { nombre: 'Activo', detalle: 'Ejercicios de fuerza, equilibrio y resistencia' },
};

// Próximo recordatorio activo a partir de ahora (hoy o en los siguientes 7 días)
function calcularProximo(recordatorios: { hora: string; dias: string[]; activo: boolean }[]): string | null {
  const ahora = new Date();
  for (let d = 0; d < 8; d++) {
    const fecha = new Date(ahora);
    fecha.setDate(ahora.getDate() + d);
    const letra = DIAS_SEMANA[fecha.getDay()];
    const delDia = recordatorios
      .filter((r) => r.activo && r.dias.includes(letra))
      .map((r) => r.hora)
      .filter((hora) => {
        if (d > 0) return true;
        const [h, m] = hora.split(':').map(Number);
        return h * 60 + m > ahora.getHours() * 60 + ahora.getMinutes();
      })
      .sort();
    if (delDia.length) {
      const hora = horaLegible(delDia[0]);
      return d === 0 ? `hoy a las ${hora}` : d === 1 ? `mañana a las ${hora}` : `el ${NOMBRES_DIA[fecha.getDay()]} a las ${hora}`;
    }
  }
  return null;
}

export default function HomeScreen() {
  const router = useRouter();
  const { p, temaOscuro } = usePaletaVital();
  
  // Días de esta semana (lunes a domingo) con al menos un ejercicio completado, según la BD
  const [diasConEjercicio, setDiasConEjercicio] = useState<string[]>([]);
  // Totales de esta semana, también desde la BD
  const [semana, setSemana] = useState({ ejercicios: 0, calorias: 0, minutos: 0 });
  const [metaDias, setMetaDias] = useState(META_DIAS_POR_DEFECTO);
  const [peso, setPeso] = useState(58);
  const [nombreUsuario, setNombreUsuario] = useState('Usuario');
  const [userId, setUserId] = useState<string | null>(null);   // id_usuario de la BD
  const [userConditions, setUserConditions] = useState<string[]>([]);
  const [conditionSummary, setConditionSummary] = useState('Ninguna condición registrada');
  const [refreshing, setRefreshing] = useState(false);
  const [completadosHoy, setCompletadosHoy] = useState(0);
  const [hydration, setHydration] = useState(0);
  const [dailyTip, setDailyTip] = useState('');
  // Nivel funcional asignado por la valoración (RN03); null mientras no se conoce
  const [nivelFuncional, setNivelFuncional] = useState<number | null>(null);
  // Datos del perfil para personalizar los recomendados
  const [edadUsuario, setEdadUsuario] = useState<number | null>(null);
  const [ejerciciosBD, setEjerciciosBD] = useState<any[]>([]);
  // Rutinas publicadas por el admin que este usuario puede hacer completas (GET /api/rutinas)
  const [rutinasBD, setRutinasBD] = useState<any[]>([]);
  // Nombres (en minúsculas) de los ejercicios completados hoy, según el historial de la BD
  const [hechosHoy, setHechosHoy] = useState<string[]>([]);
  const [proximoRecordatorio, setProximoRecordatorio] = useState<string | null>(null);
  const [solicitudesCuidador, setSolicitudesCuidador] = useState(0);

  // Cargar datos cada vez que la pantalla tiene foco
  useFocusEffect(
    useCallback(() => {
      cargarDatosUsuario();
    }, [])
  );

  const cargarDatosUsuario = async () => {
    try {
      const nombreGuardado    = await AsyncStorage.getItem('userName');
      const userIdGuardado    = await AsyncStorage.getItem('userId');       // PK: id_usuario

      if (nombreGuardado)    setNombreUsuario(nombreGuardado);
      if (userIdGuardado)    setUserId(userIdGuardado);

      // Condiciones de salud: se leen de la BD (cifradas) para que sean las de esta cuenta
      const condicionesArray = await cargarCondiciones();
      setUserConditions(condicionesArray);
      setConditionSummary(condicionesArray.length > 0 ? resumenCondiciones(condicionesArray) : 'Ninguna condición registrada');

      // Peso: se obtiene del backend con el id_usuario real
      if (userIdGuardado) {
        try {
          const res = await fetchSeguro(`${API_URL}/user/${userIdGuardado}`);
          const data = await res.json();
          if (data.success && data.user?.edad != null) setEdadUsuario(Number(data.user.edad));
          if (data.success && data.user?.peso) {
            setPeso(parseFloat(data.user.peso));
            await AsyncStorage.setItem('userWeight', data.user.peso.toString());
          }
        } catch (error) {
          console.log('Sin conexión al backend, usando peso cacheado:', error);
          const pesoGuardado = await AsyncStorage.getItem('userWeight');
          if (pesoGuardado) setPeso(parseFloat(pesoGuardado));
        }
      }

      try {
        const resNivel = await fetchSeguro(`${API_URL}/valoracion`);
        const dataNivel = await resNivel.json();
        if (dataNivel.success) setNivelFuncional(dataNivel.nivel);
      } catch (error) {
        console.log('No se pudo consultar el nivel funcional:', error);
      }

      if (userIdGuardado) {
        // Ejercicios del catálogo permitidos para este usuario (nivel, edad, peso y fuente: RN03 y RN06)
        try {
          const resEj = await fetchSeguro(`${API_URL}/exercises/user/${userIdGuardado}`);
          const dataEj = await resEj.json();
          setEjerciciosBD(Array.isArray(dataEj.exercises) ? dataEj.exercises : []);
        } catch (error) {
          setEjerciciosBD([]);
        }
        try {
          const resRut = await fetchSeguro(`${API_URL}/rutinas`);
          const dataRut = await resRut.json();
          setRutinasBD(Array.isArray(dataRut.rutinas) ? dataRut.rutinas : []);
        } catch (error) {
          setRutinasBD([]);
        }

        // Progreso de hoy y de la semana: sale del historial de ESTA cuenta en la BD (RF10, RF11),
        // no de datos guardados en el dispositivo, para que una cuenta nueva empiece en cero
        try {
          const resHist = await fetchSeguro(`${API_URL}/ejercicio-realizado/${userIdGuardado}`);
          const dataHist = await resHist.json();
          const completados = (dataHist.historial || []).filter((h: any) => h.completado);
          const hoy = new Date().toDateString();
          const deHoy = completados.filter((h: any) => new Date(h.fecha_hora_inicio).toDateString() === hoy);
          setHechosHoy(deHoy.map((h: any) => (h.nombre_video || '').toLowerCase()));
          setCompletadosHoy(deHoy.length);

          const lunes = inicioDeSemana(new Date());
          const deSemana = completados.filter((h: any) => new Date(h.fecha_hora_inicio) >= lunes);
          setDiasConEjercicio(Array.from(new Set<string>(
            deSemana.map((h: any) => new Date(h.fecha_hora_inicio).toDateString()))));
          setSemana({
            ejercicios: deSemana.length,
            calorias: Math.round(deSemana.reduce((s: number, h: any) => s + (Number(h.calorias_quemadas) || 0), 0)),
            minutos: Math.round(deSemana.reduce((s: number, h: any) => s + (Number(h.duracion_segundos) || 0), 0) / 60),
          });
        } catch (error) {
          console.log('No se pudo consultar el historial:', error);
          setCompletadosHoy(0);
          setDiasConEjercicio([]);
          setSemana({ ejercicios: 0, calorias: 0, minutos: 0 });
        }
      }

      try {
        const resRec = await fetchSeguro(`${API_URL}/recordatorios`);
        const dataRec = await resRec.json();
        if (dataRec.success) {
          setProximoRecordatorio(calcularProximo(dataRec.recordatorios || []));
          setMetaDias(metaDiasSemana(dataRec.recordatorios));
        }
      } catch (error) {
        setProximoRecordatorio(null);
      }

      try {
        const resCuid = await fetchSeguro(`${API_URL}/cuidadores`);
        const dataCuid = await resCuid.json();
        if (dataCuid.success && Array.isArray(dataCuid.vinculos)) {
          setSolicitudesCuidador(dataCuid.vinculos.filter((v: any) => v.estado === 'pendiente').length);
        }
      } catch (error) {
        setSolicitudesCuidador(0);
      }

      const hydrationGuardado = await AsyncStorage.getItem('userHydration');
      if (hydrationGuardado) setHydration(parseInt(hydrationGuardado));

      // Tip aleatorio basado en el día
      const dayOfYear = Math.floor(
        (new Date().getTime() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
      );
      setDailyTip(DAILY_TIPS[dayOfYear % DAILY_TIPS.length]);
    } catch (error) {
      console.log('Error cargando datos:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await cargarDatosUsuario();
    setRefreshing(false);
  };

  useEffect(() => {
    setConditionSummary(userConditions.length > 0 ? resumenCondiciones(userConditions) : 'Ninguna condición registrada');
  }, [userConditions]);

  const cambiarHydration = async (delta: number) => {
    const nuevo = Math.max(0, Math.min(12, hydration + delta));
    setHydration(nuevo);
    await AsyncStorage.setItem('userHydration', nuevo.toString());
  };

  const cambiarPeso = async (delta: number) => {
    const nuevo = Math.max(20, Math.min(250, peso + delta));
    setPeso(nuevo);
    await AsyncStorage.setItem('userWeight', nuevo.toString());

    // Sincronizar con la BD — tabla usuario, campo peso
    if (userId) {
      try {
        await fetchSeguro(`${API_URL}/user/${userId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ peso: nuevo })
        });
      } catch (e) {
        console.log('No se pudo actualizar peso en BD:', e);
      }
    }
  };

  // Rutinas del día - una diferente por cada día de la semana
  const allRoutines = [
    {
      title: 'RUTINA SUAVE MATUTINA',
      categoria: 'movilidad',
      nivel: 1,
      time: '25 min - 5 ejercicios',
      exercises: [
        { name: 'Respiración Diafragmática', duration: '05:00', icon: 'leaf', color: '#1E40AF' },
        { name: 'Círculos con Hombros', duration: '05:00', icon: 'refresh', color: '#0369A1' },
        { name: 'Estiramiento Lateral', duration: '05:00', icon: 'body', color: '#0F766E' },
        { name: 'Movimiento de Tobillos', duration: '05:00', icon: 'footsteps', color: '#047857' },
        { name: 'Rotación de Cuello', duration: '05:00', icon: 'person', color: '#6D28D9' }
      ]
    },
    {
      title: 'MOVILIDAD Y EQUILIBRIO',
      categoria: 'equilibrio',
      nivel: 2,
      time: '20 min - 4 ejercicios',
      exercises: [
        { name: 'Marcha en el Lugar', duration: '05:00', icon: 'walk', color: '#0F766E' },
        { name: 'Equilibrio en un Pie', duration: '05:00', icon: 'accessibility', color: '#7C3AED' },
        { name: 'Sentadilla con Silla', duration: '05:00', icon: 'fitness', color: '#D97706' },
        { name: 'Estiramiento de Espalda', duration: '05:00', icon: 'fitness', color: '#059669' }
      ]
    },
    {
      title: 'FUERZA SUAVE DE BRAZOS',
      categoria: 'fuerza',
      nivel: 1,
      time: '20 min - 4 ejercicios',
      exercises: [
        { name: 'Elevación de Brazos', duration: '05:00', icon: 'barbell', color: '#2563EB' },
        { name: 'Curl de Bíceps', duration: '05:00', icon: 'barbell', color: '#7C3AED' },
        { name: 'Press contra Pared', duration: '05:00', icon: 'body', color: '#0369A1' },
        { name: 'Extensión de Pierna', duration: '05:00', icon: 'fitness', color: '#BE123C' }
      ]
    },
    {
      title: 'RELAJACIÓN ACTIVA',
      categoria: 'relajación',
      nivel: 1,
      time: '15 min - 3 ejercicios',
      exercises: [
        { name: 'Respiración Profunda', duration: '05:00', icon: 'leaf', color: '#059669' },
        { name: 'Yoga en Silla', duration: '05:00', icon: 'body', color: '#0F766E' },
        { name: 'Meditación Guiada', duration: '05:00', icon: 'leaf', color: '#6D28D9' }
      ]
    },
    {
      title: 'CARDIO LIGERO',
      categoria: 'cardio',
      nivel: 2,
      time: '20 min - 4 ejercicios',
      exercises: [
        { name: 'Caminata en el Lugar', duration: '05:00', icon: 'walk', color: '#2563EB' },
        { name: 'Paso Lateral', duration: '05:00', icon: 'footsteps', color: '#0D9488' },
        { name: 'Rodillas Arriba', duration: '05:00', icon: 'fitness', color: '#D97706' },
        { name: 'Estiramiento Final', duration: '05:00', icon: 'leaf', color: '#059669' }
      ]
    },
    {
      title: 'ARTICULACIONES SANAS',
      categoria: 'movilidad',
      nivel: 1,
      time: '25 min - 5 ejercicios',
      exercises: [
        { name: 'Círculos de Muñecas', duration: '05:00', icon: 'refresh', color: '#0891B2' },
        { name: 'Movimiento de Hombros', duration: '05:00', icon: 'body', color: '#6D28D9' },
        { name: 'Estiramiento de Cuello', duration: '05:00', icon: 'person', color: '#059669' },
        { name: 'Rotación de Tobillos', duration: '05:00', icon: 'footsteps', color: '#D97706' },
        { name: 'Relajación de Espalda', duration: '05:00', icon: 'leaf', color: '#BE123C' }
      ]
    },
    {
      title: 'PESAS LIGERAS',
      categoria: 'fuerza',
      nivel: 2,
      time: '20 min - 4 ejercicios',
      exercises: [
        { name: 'Press de Pesas Ligeras', duration: '05:00', icon: 'barbell', color: '#2563EB' },
        { name: 'Elevación Lateral de Brazos', duration: '05:00', icon: 'barbell', color: '#7C3AED' },
        { name: 'Curl de Bíceps con Pesas', duration: '05:00', icon: 'barbell', color: '#BE123C' },
        { name: 'Estiramiento Post-Ejercicio', duration: '05:00', icon: 'leaf', color: '#059669' }
      ]
    }
  ];

  // Seleccionar rutina del día basada en el día de la semana
  const dayOfWeek = new Date().getDay();

  const healthConditionNote = userConditions.length
    ? `Rutinas adaptadas a: ${conditionSummary}`
    : 'Registra tus condiciones en «Mi salud» para obtener recomendaciones personalizadas.';

  // RN03: solo rutinas del nivel asignado o inferiores; sin nivel conocido se usa el más conservador
  const nivelPermitido = nivelFuncional ?? 1;

  // Rutinas del administrador (ya filtradas por nivel, edad, peso y RN06 en el backend).
  // Las rutinas fijas de arriba solo se usan como respaldo mientras no haya ninguna publicada.
  const rutinasDelAdmin = rutinasBD.map((r: any) => {
    const minutos = r.ejercicios.reduce((t: number, e: any) => t + (Number(e.duracion_min) || 5), 0);
    return {
      title: String(r.titulo).toUpperCase(),
      categoria: (r.categoria || '').toLowerCase(),
      nivel: Number(r.nivel_funcional) || 1,
      time: `${minutos} min - ${r.ejercicios.length} ejercicios`,
      exercises: r.ejercicios.map((e: any) => ({
        name: e.nombre_video,
        duration: `${String(Number(e.duracion_min) || 5).padStart(2, '0')}:00`,
        icon: iconoCategoria(e.categoria),
        color: '#2563EB',
        bd: e,
      })),
    };
  });
  const rutinasDisponibles: any[] = rutinasDelAdmin.length > 0 ? rutinasDelAdmin : allRoutines;
  const levelRoutines = rutinasDisponibles.filter((routine) => routine.nivel <= nivelPermitido);

  // Enfermedades: una rutina es segura solo si su categoría Y cada uno de sus ejercicios pasan
  // las reglas de Mi salud (los ejercicios sin categoría propia toman la de la rutina)
  const rutinaEsSegura = (routine: any) =>
    !evaluarEjercicio(routine.categoria, userConditions).evitar &&
    routine.exercises.every((ex: any) =>
      !evaluarEjercicio(ex.bd?.categoria ?? ex.categoria ?? routine.categoria, userConditions).evitar);
  const safeRoutines = levelRoutines.filter(rutinaEsSegura);

  // Si ninguna rutina es segura no se muestra ninguna (nunca una no recomendada)
  const hayRutinaSegura = safeRoutines.length > 0;
  const currentWorkout = hayRutinaSegura
    ? safeRoutines[dayOfWeek % safeRoutines.length]
    : { title: 'RUTINA DEL DÍA', categoria: '', nivel: 0, time: '', exercises: [] as any[] };
  const MENSAJE_SIN_RUTINA = 'Hoy no hay una rutina adecuada para tu salud; elige un ejercicio de Recomendados';

  // Avance de la rutina del día: ejercicios de la rutina completados hoy según el historial de la BD
  const ejerciciosHechos = currentWorkout.exercises.filter((ex: any) => hechosHoy.includes(ex.name.toLowerCase())).length;
  const rutinaCompletada = hayRutinaSegura && ejerciciosHechos === currentWorkout.exercises.length;

  // Catálogo de recomendaciones fijas (complementa los ejercicios que carga el administrador)
  const allDiscoveryWorkouts = [
    { title: 'Zumba Gold Alegre', categoria: 'zumba', time: '15 min', intensity: 'Media', icon: 'musical-notes', color: '#BE123C', desc: 'Ritmos latinos divertidos para todos' },
    { title: 'Baile en Silla', categoria: 'silla', time: '10 min', intensity: 'Baja', icon: 'musical-note', color: '#7C3AED', desc: 'Música y movimiento sin levantarte' },
    { title: 'Ritmo para el Alma', categoria: 'baile', time: '12 min', intensity: 'Baja', icon: 'heart', color: '#F43F5E', desc: 'Baile suave con canciones clásicas' },
    { title: 'Despierta tu cuerpo', categoria: 'movilidad', time: '15 min', intensity: 'Baja', icon: 'sunny', color: '#2563EB', desc: 'Activa tu cuerpo suavemente al despertar' },
    { title: 'Movilidad en silla', categoria: 'silla', time: '20 min', intensity: 'Baja', icon: 'body', color: '#0D9488', desc: 'Ejercicios sentado para articulaciones' },
    { title: 'Prevención caídas', categoria: 'equilibrio', time: '10 min', intensity: 'Media', icon: 'shield-checkmark', color: '#D97706', desc: 'Mejora tu equilibrio y estabilidad' },
    { title: 'Respiración y calma', categoria: 'respiración', time: '15 min', intensity: 'Baja', icon: 'leaf', color: '#059669', desc: 'Técnicas de relajación y respiración' },
    { title: 'Fuerza suave brazos', categoria: 'fuerza', time: '15 min', intensity: 'Media', icon: 'barbell', color: '#7C3AED', desc: 'Fortalece brazos y hombros sin riesgo' },
    { title: 'Circulación piernas', categoria: 'movilidad', time: '20 min', intensity: 'Baja', icon: 'fitness', color: '#BE123C', desc: 'Activa la circulación en tus piernas' },
    { title: 'Flexibilidad total', categoria: 'flexibilidad', time: '15 min', intensity: 'Baja', icon: 'body', color: '#0891B2', desc: 'Estiramientos completos para todo el cuerpo' },
    { title: 'Postura y columna', categoria: 'movilidad', time: '10 min', intensity: 'Baja', icon: 'accessibility', color: '#4F46E5', desc: 'Corrige tu postura con ejercicios suaves' },
    { title: 'Core para mayores', categoria: 'fuerza', time: '12 min', intensity: 'Media', icon: 'fitness', color: '#0F766E', desc: 'Fortalece tu zona media para mayor estabilidad' },
    { title: 'Yoga relajante', categoria: 'flexibilidad', time: '20 min', intensity: 'Baja', icon: 'leaf', color: '#6D28D9', desc: 'Posturas suaves para relajar mente y cuerpo' },
    { title: 'Cardio en casa', categoria: 'cardio', time: '15 min', intensity: 'Media', icon: 'walk', color: '#2563EB', desc: 'Mejora tu salud cardiovascular sin impacto' },
    { title: 'Manos y muñecas', categoria: 'movilidad', time: '10 min', intensity: 'Baja', icon: 'hand-right', color: '#0369A1', desc: 'Ejercicios para mantener la agilidad manual' }
  ];

  const nivelDeIntensidad = (intensidad: string) => (intensidad === 'Alta' ? 3 : intensidad === 'Media' ? 2 : 1);
  const intensidadDe = (dificultad: string) => {
    const d = (dificultad || '').toLowerCase();
    return d === 'alta' ? 'Alta' : d === 'media' ? 'Media' : 'Baja';
  };

  // Desempate que cambia cada día (los recomendados rotan, pero no al recargar la pantalla)
  const semillaDia = new Date().toDateString();
  const desempate = (texto: string) => {
    let h = 0;
    for (const ch of texto + semillaDia) h = (h * 31 + ch.charCodeAt(0)) | 0;
    return (Math.abs(h) % 1000) / 1000;
  };

  // Recomendados según el perfil:
  //  - nivel funcional (RN03) y condiciones de salud (se excluye lo no recomendado)
  //  - se priorizan los ejercicios que benefician alguna condición del usuario,
  //    los del catálogo con fuente documental (cargados por el admin) y, a partir de 75 años, equilibrio
  const candidatos: Recomendado[] = [
    ...ejerciciosBD.map((e: any): Recomendado => ({
      title: e.nombre_video,
      categoria: (e.categoria || '').toLowerCase(),
      time: `${e.duracion_min || 5} min`,
      intensity: intensidadDe(e.dificultad),
      nivel: Number(e.nivel_funcional) || 1,
      icon: iconoCategoria(e.categoria),
      color: '#2563EB',
      desc: e.descripcion || '',
      bd: e,
    })),
    ...allDiscoveryWorkouts.map((w): Recomendado => ({ ...w, nivel: nivelDeIntensidad(w.intensity) })),
  ];

  // La lista fija solo rellena: si hay al menos 4 ejercicios publicados por el admin, se usan solo esos
  const recomendadosBD = candidatos.filter((w) => w.bd && w.nivel <= nivelPermitido && !evaluarEjercicio(w.categoria, userConditions).evitar);
  const recommendedWorkouts = candidatos
    .filter((w) => recomendadosBD.length < 4 || w.bd)
    .filter((w) => w.nivel <= nivelPermitido)
    .map((w) => {
      const { evitar, motivo } = evaluarEjercicio(w.categoria, userConditions);
      const porEdad = edadUsuario !== null && edadUsuario >= 75 && ['equilibrio', 'silla'].includes(w.categoria);
      // Lo que ya está en la rutina de hoy va al final, para que los recomendados aporten algo distinto
      const enRutinaHoy = currentWorkout.exercises.some((ex: any) => ex.name === w.title);
      const puntos = (motivo ? 3 : 0) + (w.bd ? 2 : 0) + (porEdad ? 1 : 0) + (w.nivel === nivelPermitido ? 0.5 : 0) - (enRutinaHoy ? 4 : 0) + desempate(w.title);
      const razon = motivo || (porEdad ? 'Previene caídas' : w.bd ? 'Con respaldo profesional' : `Para tu nivel ${NIVEL_EN_PALABRAS[nivelPermitido]?.nombre ?? nivelPermitido}`);
      return { ...w, evitar, razon, puntos };
    })
    .filter((w) => !w.evitar)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, 4);

  // Diversión con Ritmo: baile, con los mismos filtros de nivel y condiciones
  // Si el admin publicó ejercicios de Zumba o Baile, se usan esos; si no, los fijos
  const bailesBD = candidatos.filter((w) => w.bd && ['zumba', 'baile'].includes(w.categoria));
  const funWorkouts = (bailesBD.length > 0
    ? bailesBD
    : allDiscoveryWorkouts.filter((w) => w.icon.includes('musical') || w.icon === 'heart'))
    .filter((w: any) => (w.bd ? Number(w.bd.nivel_funcional) || 1 : nivelDeIntensidad(w.intensity)) <= nivelPermitido)
    .filter((w: any) => !evaluarEjercicio(w.categoria, userConditions).evitar);

  // Calendario dinámico basado en la semana actual
  const today = new Date();
  const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  // Semana actual de lunes a domingo (también correcta en domingo)
  const lunesSemana = inicioDeSemana(today);
  const dailySchedule = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(lunesSemana);
    d.setDate(lunesSemana.getDate() + i);
    return {
      day: dayNames[d.getDay()],
      date: d.getDate().toString(),
      active: d.toDateString() === today.toDateString(),
      hecho: diasConEjercicio.includes(d.toDateString()),
      futuro: d > today
    };
  });
  // Meta semanal: días de sus recordatorios o, si no tiene, 3 (OMS); misma regla que Mi progreso
  const META_DIAS = metaDias;
  const diasHechos = diasConEjercicio.length;
  const progressPercentage = Math.round((Math.min(diasHechos, META_DIAS) / META_DIAS) * 100);

  const irAEjercicios = () => router.push('/ejercicios');
  const irAEstadisticas = () => router.push('/estadisticas');
  const irAPerfil = () => router.push('/perfil');

  // Datos de cada ejercicio de la rutina para el reproductor: los del admin llevan su propio
  // video, fuente y contraindicaciones; los de respaldo usan el video elegido por nombre
  const datosEjercicioRutina = (ex: any) => ex.bd
    ? {
        name: ex.name,
        url: ex.bd.link_video || getVideoIdForExercise(ex.name),
        id_video: String(ex.bd.id_video),
        fuente: ex.bd.fuente_documental || '',
        contraindicaciones: ex.bd.contraindicaciones || '',
        duracion: String((Number(ex.bd.duracion_min) || 5) * 60),
        categoria: (ex.bd.categoria || currentWorkout.categoria || '').toLowerCase(),
      }
    : { name: ex.name, url: getVideoIdForExercise(ex.name), duracion: '300', categoria: currentWorkout.categoria };

  // Empieza en el primer ejercicio de la rutina que aún no se hizo hoy (si sale a medias, continúa)
  const indicePendiente = Math.max(0, currentWorkout.exercises.findIndex(
    (ex: any) => !hechosHoy.includes(ex.name.toLowerCase())));

  const iniciarEntrenamiento = async () => {
    const ejercicios = currentWorkout.exercises.map(datosEjercicioRutina);
    const primero = ejercicios[indicePendiente];
    const rutinaParaReproductor = { title: currentWorkout.title, exercises: ejercicios };

    router.push({
      pathname: '/detalle-ejercicio',
      params: {
        id: userId ?? '',                          // id_usuario real de la BD
        nombre: primero.name,
        descripcion: `Parte de la rutina: ${currentWorkout.title}`,
        duracion: primero.duracion,
        dificultad: 'Fácil',
        url: encodeURIComponent(primero.url),
        id_video: primero.id_video ?? '',
        fuente: primero.fuente ?? '',
        contraindicaciones: primero.contraindicaciones ?? '',
        categoria: primero.categoria ?? '',
        routine: JSON.stringify(rutinaParaReproductor),
        index: String(indicePendiente)
      }
    });
  };

  const verDetalleEjercicio = (ejercicio: any) => {
    if (ejercicio.bd) {
      verDetalleWorkout({ bd: ejercicio.bd });
      return;
    }
    router.push({
      pathname: '/detalle-ejercicio',
      params: {
        id: userId ?? '',                          // id_usuario real de la BD
        nombre: ejercicio.name,
        descripcion: `Ejercicio de la rutina ${currentWorkout.title}. Diseñado para cuidar tus articulaciones.`,
        duracion: '300',
        dificultad: 'Fácil',
        categoria: currentWorkout.categoria
      }
    });
  };

  const verDetalleWorkout = (workout: any) => {
    if (workout.bd) {
      // Ejercicio del catálogo: se abre con su propio video, contraindicaciones y fuente
      const e = workout.bd;
      router.push({
        pathname: '/detalle-ejercicio',
        params: {
          id: String(e.id_video),
          nombre: e.nombre_video,
          descripcion: e.descripcion || 'Sin descripción',
          duracion: String((e.duracion_min || 5) * 60),
          dificultad: e.dificultad,
          url: encodeURIComponent(e.link_video || ''),
          id_video: String(e.id_video),
          contraindicaciones: e.contraindicaciones || '',
          fuente: e.fuente_documental || '',
          categoria: (e.categoria || '').toLowerCase()
        }
      });
      return;
    }
    router.push({
      pathname: '/detalle-ejercicio',
      params: {
        id: userId ?? '',                          // id_usuario real de la BD
        nombre: workout.title,
        descripcion: workout.desc || 'Rutina recomendada especialmente para ti.',
        duracion: (parseInt(workout.time) * 60).toString(),
        dificultad: workout.intensity === 'Media' ? 'Normal' : 'Fácil',
        categoria: workout.categoria || ''
      }
    });
  };

  const cerrarSesion = async () => {
    const limpiarStorage = async () => {
      // Eliminar todas las claves guardadas por el login y la app
      await Promise.all([
        AsyncStorage.removeItem('userId'),
        AsyncStorage.removeItem('userName'),
        AsyncStorage.removeItem('userEmail'),
        AsyncStorage.removeItem('userAge'),
        AsyncStorage.removeItem('userRol'),
        AsyncStorage.removeItem('userWeight'),
        AsyncStorage.removeItem('userStats'),
        AsyncStorage.removeItem('completadosHoy'),
        AsyncStorage.removeItem('userHydration'),
        AsyncStorage.removeItem('userConditions'),
        AsyncStorage.removeItem('jwtToken'),
        AsyncStorage.removeItem('csrfToken')
      ]);
      router.replace('/login');
    };

    // Confirmación clara antes de salir (evita cerrar sesión por un toque accidental)
    confirmar(
      '¿Cerrar sesión?',
      'Para volver a entrar necesitarás tu correo y tu contraseña.',
      'Sí, cerrar sesión',
      limpiarStorage
    );
  };

  // Acción principal del banner: un solo botón grande, según en qué punto está la persona
  const accionHero =
    nivelFuncional === null
      ? { texto: 'Responder las preguntas', onPress: () => router.push('/valoracion') }
      : nivelFuncional === 0
        ? { texto: 'Mi médico ya me autorizó', onPress: () => router.push('/valoracion') }
        : hayRutinaSegura && !rutinaCompletada
          ? { texto: ejerciciosHechos > 0 ? 'Continuar mi rutina' : 'Hacer mi rutina de hoy', onPress: iniciarEntrenamiento }
          : null;

  return (
    <PantallaCompleta
      menu={<MenuInferior />}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2563EB']} />}
    >
      {/* Banner con imágenes que cambian solas (se configuran en constants/heroImagenes.ts) */}
      <Hero
        imagenes={HERO_IMAGENES}
        intervaloMs={HERO_INTERVALO_MS}
        saludo={`Hola, ${nombreUsuario}`}
        frase="Tu bienestar, cada día"
        botonTexto={accionHero?.texto}
        onBoton={accionHero?.onPress}
        onPerfil={irAPerfil}
        onCerrarSesion={cerrarSesion}
      />

      {/* Tres bloques de color con los números de la semana */}
      <BloquesEstadisticas
        onPress={irAEstadisticas}
        items={[
          { valor: semana.ejercicios, texto: 'Ejercicios', icono: 'fitness' },
          { valor: semana.calorias, texto: 'Calorías', icono: 'flame' },
          { valor: semana.minutos, texto: 'Minutos', icono: 'time' },
        ]}
      />

      <Text style={[styles.pie, { marginTop: 12 }]}>Tus números de esta semana</Text>

      {/* ¿Qué es VitalApp? (textos en constants/contenidoInicio.ts) */}
      <SobreVitalApp
        parrafos={SOBRE_PARRAFOS}
        imagen={SOBRE_IMAGEN}
        botonTexto={SOBRE_BOTON.texto}
        onBoton={() => router.push(SOBRE_BOTON.ruta as any)}
      />

      {/* Tarjetas de las secciones de la app */}
      <TarjetasSecciones
        titulo="Todo lo que puedes hacer"
        subtitulo="Elige por dónde quieres empezar"
        items={SECCIONES}
        onPress={(ruta) => router.push(ruta as any)}
      />

      <Columna>
        {solicitudesCuidador > 0 && (
          <View style={{ marginBottom: 14 }}>
            <Aviso tipo="medico" icono="people">
              {solicitudesCuidador === 1
                ? 'Tienes 1 solicitud de cuidador pendiente. Un familiar o cuidador ingresó tu código y espera tu autorización.'
                : `Tienes ${solicitudesCuidador} solicitudes de cuidador pendientes. Un familiar o cuidador ingresó tu código y espera tu autorización.`}
            </Aviso>
            <View style={{ marginTop: 8 }}>
              <BotonPrincipal texto="Revisar y autorizar" icono="people" onPress={() => router.push('/mis-datos')} />
            </View>
          </View>
        )}

        <Rejilla
          izquierda={
            <>
              {/* Tu plan de hoy */}
              <Tarjeta titulo="Tu plan de hoy">
                {nivelFuncional === null ? (
                  <TextoTarjeta suave={false}>
                    Aún no conocemos tu nivel. Responde unas preguntas para recomendarte ejercicios seguros.
                  </TextoTarjeta>
                ) : nivelFuncional === 0 ? (
                  <TextoTarjeta suave={false}>
                    Por tus respuestas, consulta a tu médico antes de hacer ejercicio. Cuando te autorice, repite la valoración.
                  </TextoTarjeta>
                ) : (
                  <>
                    <View style={[styles.nivelCaja, { backgroundColor: p.boxBg, borderWidth: 1, borderColor: p.boxBorder }]}>
                      <Ionicons name="speedometer-outline" size={28} color={temaOscuro ? T.acento : T.primarioOscuro} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.nivelNombre, { color: temaOscuro ? T.acento : T.primarioOscuro }]}>
                          Tu nivel: {NIVEL_EN_PALABRAS[nivelFuncional]?.nombre}
                        </Text>
                        <Text style={[styles.nivelDetalle, { color: p.textoPrincipal }]}>
                          {NIVEL_EN_PALABRAS[nivelFuncional]?.detalle}
                        </Text>
                      </View>
                    </View>

                    {!hayRutinaSegura ? (
                      <TextoTarjeta suave={false}>{MENSAJE_SIN_RUTINA}</TextoTarjeta>
                    ) : (
                      <>
                        <Text style={[styles.rutinaNombre, { color: p.textoPrincipal }]}>{currentWorkout.title}</Text>
                        <View style={styles.puntos}>
                          {currentWorkout.exercises.map((ex: any, i: number) => (
                            <View
                              key={i}
                              style={[
                                styles.punto,
                                { backgroundColor: p.divisor },
                                hechosHoy.includes(ex.name.toLowerCase()) && styles.puntoHecho,
                              ]}
                            />
                          ))}
                        </View>
                        <TextoTarjeta>
                          {rutinaCompletada
                            ? '¡Muy bien! Ya hiciste tu rutina de hoy. Mañana tendrás una nueva.'
                            : ejerciciosHechos > 0
                              ? `Llevas ${ejerciciosHechos} de ${currentWorkout.exercises.length} ejercicios de hoy.`
                              : `${currentWorkout.exercises.length} ejercicios · ${currentWorkout.time.split(' - ')[0]}`}
                        </TextoTarjeta>
                      </>
                    )}
                  </>
                )}

                <TouchableOpacity
                  style={[styles.filaRecordatorio, { borderTopColor: p.divisor }]}
                  onPress={() => router.push('/recordatorios')}
                  accessibilityRole="button"
                >
                  <Ionicons name="alarm-outline" size={26} color={temaOscuro ? T.acento : T.primarioOscuro} />
                  <Text style={[styles.filaRecordatorioTexto, { color: p.textoPrincipal }]}>
                    {proximoRecordatorio ? `Próximo recordatorio: ${proximoRecordatorio}` : 'No tienes recordatorios. Toca aquí para programar uno.'}
                  </Text>
                  <Ionicons name="chevron-forward" size={22} color={p.textoSecundario} />
                </TouchableOpacity>
              </Tarjeta>

              {nivelFuncional !== 0 && (
                <>
                  {/* Rutina del día */}
                  <Tarjeta>
                    <View style={styles.filaEntre}>
                      <Text style={[styles.tituloTarjeta, { color: p.textoPrincipal, flex: 1 }]}>
                        {currentWorkout.title}
                      </Text>
                      {rutinaCompletada ? (
                        <View style={[styles.insignia, { backgroundColor: '#059669' }]}>
                          <Text style={[styles.insigniaTexto, { color: '#FFFFFF' }]}>Completada hoy</Text>
                        </View>
                      ) : hayRutinaSegura ? (
                        <View style={[styles.insignia, { backgroundColor: p.pillBg }]}>
                          <Text style={[styles.insigniaTexto, { color: temaOscuro ? T.acento : T.primarioOscuro }]}>
                            {currentWorkout.time}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {currentWorkout.exercises.map((exercise: any, index: number) => {
                      const hecho = hechosHoy.includes(exercise.name.toLowerCase());
                      return (
                        <TouchableOpacity
                          key={index}
                          style={[styles.ejercicio, { borderBottomColor: p.divisor }]}
                          onPress={() => verDetalleEjercicio(exercise)}
                          activeOpacity={0.8}
                        >
                          <View style={[styles.ejercicioIcono, { backgroundColor: exercise.color + (temaOscuro ? '30' : '18') }]}>
                            <Ionicons name={exercise.icon as any} size={24} color={temaOscuro ? '#93C5FD' : exercise.color} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.ejercicioNombre, { color: p.textoPrincipal }]}>{exercise.name}</Text>
                            <Text style={[styles.ejercicioDetalle, { color: p.textoSecundario }, hecho && { color: '#34D399', fontWeight: '800' }]}>
                              {hecho ? '✓ Hecho hoy' : exercise.duration}
                            </Text>
                          </View>
                          <Ionicons
                            name={hecho ? 'checkmark-circle' : 'chevron-forward-circle'}
                            size={30}
                            color={hecho ? '#059669' : p.textoSecundario}
                          />
                        </TouchableOpacity>
                      );
                    })}

                    {!hayRutinaSegura ? (
                      <TextoTarjeta suave={false} style={{ marginTop: 8 }}>{MENSAJE_SIN_RUTINA}</TextoTarjeta>
                    ) : (
                      <BotonPrincipal
                        texto={rutinaCompletada ? 'Repetir la rutina' : 'Iniciar rutina completa'}
                        icono={rutinaCompletada ? 'refresh' : 'play'}
                        onPress={iniciarEntrenamiento}
                      />
                    )}
                    {rutinaCompletada ? (
                      <View style={styles.rutinaLista}>
                        <Text style={styles.rutinaListaTitulo}>🎉 ¡Cumpliste la rutina de hoy!</Text>
                        <Text style={styles.rutinaListaTexto}>Mañana tendrás una rutina nueva. Si lo deseas, puedes repetirla o elegir un ejercicio recomendado.</Text>
                      </View>
                    ) : ejerciciosHechos > 0 ? (
                      <TextoTarjeta style={{ textAlign: 'center', marginTop: 10 }}>
                        Llevas {ejerciciosHechos} de {currentWorkout.exercises.length} ejercicios de hoy
                      </TextoTarjeta>
                    ) : null}
                  </Tarjeta>
                </>
              )}

              {/* Tu semana: meta + días con ejercicio */}
              <Tarjeta onPress={irAEstadisticas}>
                <View style={styles.filaEntre}>
                  <Text style={[styles.tituloTarjeta, { color: p.textoPrincipal }]}>Meta de la semana</Text>
                  <View style={[styles.insignia, { backgroundColor: p.pillBg }]}>
                    <Text style={[styles.insigniaTexto, { color: temaOscuro ? T.acento : T.primarioOscuro }]}>
                      {Math.min(diasHechos, META_DIAS)} de {META_DIAS}
                    </Text>
                  </View>
                </View>
                <TextoTarjeta suave={false} style={{ fontWeight: '700', marginBottom: 10 }}>
                  {diasHechos >= META_DIAS ? '¡Cumpliste tu meta de la semana!' : `Haz ejercicio ${META_DIAS} días esta semana`}
                </TextoTarjeta>
                <View style={[styles.barra, { backgroundColor: p.divisor }]}>
                  <View style={[styles.barraRelleno, { width: `${Math.min(progressPercentage, 100)}%` as any }, progressPercentage >= 100 && { backgroundColor: '#059669' }]} />
                </View>
                <View style={styles.dias}>
                  {dailySchedule.map((day, index) => (
                    <View
                      key={index}
                      style={[
                        styles.dia,
                        { backgroundColor: p.boxBg, borderColor: p.boxBorder },
                        day.hecho && styles.diaHecho,
                        day.active && styles.diaActivo,
                        day.futuro && { backgroundColor: p.boxBg, opacity: 0.7 },
                      ]}
                      accessibilityLabel={`${day.day} ${day.date}${day.hecho ? ', hiciste ejercicio' : ''}`}
                    >
                      <Text style={[styles.diaTexto, { color: day.active ? '#FFFFFF' : p.textoSecundario }]}>{day.day}</Text>
                      <Text style={[styles.diaFecha, { color: day.active ? '#FFFFFF' : p.textoPrincipal }, day.futuro && !day.active && { color: p.textoSecundario }]}>{day.date}</Text>
                      <Ionicons
                        name={day.hecho ? 'checkmark-circle' : 'ellipse-outline'}
                        size={18}
                        color={day.hecho ? (day.active ? '#FFFFFF' : '#059669') : 'transparent'}
                      />
                    </View>
                  ))}
                </View>
                <Text style={[styles.nota, { color: p.textoSecundario }]}>Los días con ✓ son los días en que hiciste ejercicio.</Text>
              </Tarjeta>
            </>
          }
          derecha={
            <>
              {/* Consejo del día */}
              <View style={styles.consejo}>
                <Ionicons name="bulb" size={28} color={T.aviso.icono} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.consejoTitulo}>Consejo de bienestar</Text>
                  <Text style={styles.consejoTexto}>{dailyTip}</Text>
                </View>
              </View>

              {nivelFuncional === 0 ? (
                <>
                  <Aviso icono="medkit">
                    Por tu valoración, consulta a tu médico antes de hacer ejercicio. Cuando te autorice, repite la valoración para ver tus rutinas.
                  </Aviso>
                  <BotonPrincipal texto="Repetir la valoración" onPress={() => router.push('/valoracion')} />
                </>
              ) : (
                <>
                  {/* Recomendados para ti */}
                  <Tarjeta>
                    <View style={styles.filaEntre}>
                      <Text style={[styles.tituloTarjeta, { color: p.textoPrincipal }]}>Recomendados para ti</Text>
                      <TouchableOpacity onPress={irAEjercicios} style={styles.enlaceWrap}>
                        <Text style={[styles.enlace, { color: temaOscuro ? T.acento : T.primario }]}>Ver todos</Text>
                      </TouchableOpacity>
                    </View>
                    <TextoTarjeta style={{ marginBottom: 4 }}>
                      {`Según tu nivel (${NIVEL_EN_PALABRAS[nivelPermitido]?.nombre ?? nivelPermitido})${edadUsuario !== null ? `, tu edad (${edadUsuario})` : ''}${userConditions.length ? ` y: ${conditionSummary}` : ''}`}
                    </TextoTarjeta>
                    <TextoTarjeta style={{ fontSize: T.fuente.chico, marginBottom: 12 }}>{healthConditionNote}</TextoTarjeta>

                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      {recommendedWorkouts.map((workout, index) => (
                        <TouchableOpacity
                          key={index}
                          style={[styles.cardEj, { backgroundColor: p.boxBg, borderColor: p.boxBorder }]}
                          activeOpacity={0.9}
                          onPress={() => verDetalleWorkout(workout)}
                        >
                          <View style={[styles.cardEjCabeza, { backgroundColor: workout.color + (temaOscuro ? '30' : '18') }]}>
                            <Ionicons name={workout.icon as any} size={38} color={temaOscuro ? '#93C5FD' : workout.color} />
                          </View>
                          <View style={styles.cardEjCuerpo}>
                            <Text style={[styles.cardEjTitulo, { color: p.textoPrincipal }]} numberOfLines={2}>{workout.title}</Text>
                            <View style={styles.razonFila}>
                              <Ionicons name="checkmark-circle" size={16} color={temaOscuro ? '#34D399' : '#047857'} />
                              <Text style={[styles.razonTexto, { color: temaOscuro ? '#34D399' : '#047857' }]} numberOfLines={2}>{workout.razon}</Text>
                            </View>
                            <Text style={[styles.cardEjTiempo, { color: p.textoSecundario }]}>{workout.time}</Text>
                            <View style={[styles.intensidad, { backgroundColor: colorIntensidad(workout.intensity, false).fondo }]}>
                              <Text style={[styles.intensidadTexto, { color: colorIntensidad(workout.intensity, false).texto }]}>{textoIntensidad(workout.intensity)}</Text>
                            </View>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </Tarjeta>

                  {/* Diversión con ritmo */}
                  {funWorkouts.length > 0 && (
                    <Tarjeta>
                      <Text style={[styles.tituloTarjeta, { color: p.textoPrincipal }]}>¡Diversión con ritmo! 💃</Text>
                      <TextoTarjeta style={{ marginBottom: 12 }}>Disfruta bailando mientras te cuidas</TextoTarjeta>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        {funWorkouts.map((workout: any, index: number) => (
                          <TouchableOpacity
                            key={index}
                            style={[styles.cardEj, { backgroundColor: p.boxBg, borderColor: p.boxBorder }]}
                            activeOpacity={0.9}
                            onPress={() => verDetalleWorkout(workout)}
                          >
                            <View style={[styles.cardEjCabeza, { backgroundColor: '#E11D48' }]}>
                              <Ionicons name={workout.icon as any} size={38} color="#FFFFFF" />
                            </View>
                            <View style={styles.cardEjCuerpo}>
                              <Text style={[styles.cardEjTitulo, { color: p.textoPrincipal }]} numberOfLines={2}>{workout.title}</Text>
                              <Text style={[styles.cardEjTiempo, { color: p.textoSecundario }]}>{workout.time} de pura alegría</Text>
                            </View>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </Tarjeta>
                  )}
                </>
              )}

              {/* Centro de bienestar */}
              <Tarjeta>
                <View style={styles.filaEntre}>
                  <Text style={[styles.tituloTarjeta, { color: p.textoPrincipal }]}>Centro de bienestar</Text>
                  <TouchableOpacity onPress={() => router.push('/recordatorios')} style={styles.enlaceWrap}>
                    <Text style={[styles.enlace, { color: temaOscuro ? T.acento : T.primario }]}>Configurar</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.bienestarGrid}>
                  <View style={[styles.bienestarItem, { backgroundColor: temaOscuro ? '#172A4D' : '#EFF6FF', borderWidth: temaOscuro ? 1 : 0, borderColor: p.boxBorder }]}>
                    <Ionicons name="water" size={30} color={temaOscuro ? '#60A5FA' : '#2563EB'} />
                    <Text style={[styles.bienestarValor, { color: p.textoPrincipal }]}>{hydration} / 8</Text>
                    <Text style={[styles.bienestarEtiqueta, { color: p.textoPrincipal }]}>Vasos de agua</Text>
                    <View style={styles.controles}>
                      <TouchableOpacity
                        onPress={() => cambiarHydration(-1)}
                        style={[styles.miniBoton, { backgroundColor: temaOscuro ? p.cardBg : '#FFFFFF' }]}
                        accessibilityLabel="Quitar un vaso"
                      >
                        <Ionicons name="remove" size={20} color={temaOscuro ? '#60A5FA' : '#2563EB'} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => cambiarHydration(1)}
                        style={[styles.miniBoton, { backgroundColor: temaOscuro ? p.cardBg : '#FFFFFF' }]}
                        accessibilityLabel="Agregar un vaso"
                      >
                        <Ionicons name="add" size={20} color={temaOscuro ? '#60A5FA' : '#2563EB'} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.bienestarItem, { backgroundColor: temaOscuro ? '#2E1824' : '#FEF2F2', borderWidth: temaOscuro ? 1 : 0, borderColor: p.boxBorder }]}
                    onPress={() => router.push('/recordatorios')}
                  >
                    <Ionicons name="alarm" size={30} color={temaOscuro ? '#F87171' : '#DC2626'} />
                    <Text style={[styles.bienestarValor, { fontSize: 16, color: p.textoPrincipal }]} numberOfLines={2}>{proximoRecordatorio || 'Sin horario'}</Text>
                    <Text style={[styles.bienestarEtiqueta, { color: p.textoPrincipal }]}>Próximo ejercicio</Text>
                    <View style={[styles.miniBoton, { width: 'auto', paddingHorizontal: 12, marginTop: 8, backgroundColor: temaOscuro ? p.cardBg : '#FFFFFF' }]}>
                      <Text style={{ fontSize: 15, fontWeight: '800', color: temaOscuro ? '#FCA5A5' : '#B91C1C' }}>Horarios</Text>
                    </View>
                  </TouchableOpacity>

                  <View style={[styles.bienestarItem, { backgroundColor: temaOscuro ? '#122E2B' : '#ECFDF5', borderWidth: temaOscuro ? 1 : 0, borderColor: p.boxBorder }]}>
                    <Ionicons name="scale" size={30} color={temaOscuro ? '#34D399' : '#047857'} />
                    <Text style={[styles.bienestarValor, { color: p.textoPrincipal }]}>{peso} kg</Text>
                    <Text style={[styles.bienestarEtiqueta, { color: p.textoPrincipal }]}>Mi peso</Text>
                    <View style={styles.controles}>
                      <TouchableOpacity
                        onPress={() => cambiarPeso(-1)}
                        style={[styles.miniBoton, { backgroundColor: temaOscuro ? p.cardBg : '#FFFFFF' }]}
                        accessibilityLabel="Bajar un kilo"
                      >
                        <Ionicons name="remove" size={20} color={temaOscuro ? '#34D399' : '#047857'} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => cambiarPeso(1)}
                        style={[styles.miniBoton, { backgroundColor: temaOscuro ? p.cardBg : '#FFFFFF' }]}
                        accessibilityLabel="Subir un kilo"
                      >
                        <Ionicons name="add" size={20} color={temaOscuro ? '#34D399' : '#047857'} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              </Tarjeta>
            </>
          }
        />

        <BotonTexto texto="Cerrar sesión" onPress={cerrarSesion} />
      </Columna>
    </PantallaCompleta>
  );
}

const styles = StyleSheet.create({
  pie: { fontSize: T.fuente.chico, color: T.textoSobreFondoSuave, textAlign: 'center', fontWeight: '600', marginBottom: 14 },
  tituloTarjeta: { fontSize: T.fuente.tituloTarjeta, fontWeight: '800', color: T.texto, marginBottom: 6 },
  filaEntre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 10, rowGap: 6 },
  nota: { fontSize: T.fuente.chico, color: T.textoSuave, marginTop: 10 },
  enlaceWrap: { minHeight: 44, justifyContent: 'center' },
  enlace: { fontSize: T.fuente.cuerpo, fontWeight: '700', color: T.primario },

  nivelCaja: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: '#EFF5FF', marginBottom: 14 },
  nivelNombre: { fontSize: T.fuente.tituloTarjeta, fontWeight: '800', color: T.primarioOscuro },
  nivelDetalle: { fontSize: T.fuente.cuerpo, color: T.texto },
  rutinaNombre: { fontSize: T.fuente.destacado, fontWeight: '800', color: T.texto, marginBottom: 8 },
  puntos: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  punto: { flex: 1, maxWidth: 44, height: 8, borderRadius: 4, backgroundColor: '#CBD5E1' },
  puntoHecho: { backgroundColor: '#059669' },
  filaRecordatorio: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: T.tarjetaBorde, minHeight: 52 },
  filaRecordatorioTexto: { flex: 1, fontSize: T.fuente.cuerpo, color: T.texto, lineHeight: 24 },

  insignia: { backgroundColor: '#DBEAFE', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  insigniaTexto: { fontSize: T.fuente.chico, fontWeight: '800', color: T.primarioOscuro },
  barra: { height: 10, borderRadius: 5, backgroundColor: '#E2E8F0', overflow: 'hidden', marginBottom: 14 },
  barraRelleno: { height: 10, borderRadius: 5, backgroundColor: T.primario },
  dias: { flexDirection: 'row', gap: 6 },
  dia: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' },
  diaHecho: { backgroundColor: '#D1FAE5', borderColor: '#059669' },
  diaActivo: { backgroundColor: T.primario, borderColor: T.primario },
  diaFuturo: { backgroundColor: '#F1F5F9' },
  diaTexto: { fontSize: T.fuente.chico, fontWeight: '700', color: T.textoSuave, marginBottom: 4 },
  diaFecha: { fontSize: T.fuente.cuerpo, fontWeight: '800', color: T.texto },

  consejo: {
    flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: T.radio, marginBottom: 12,
    backgroundColor: T.aviso.fondo, borderWidth: 1.5, borderColor: T.aviso.borde,
  },
  consejoTitulo: { fontSize: T.fuente.destacado, fontWeight: '800', color: T.aviso.texto, marginBottom: 2 },
  consejoTexto: { fontSize: T.fuente.cuerpo, lineHeight: 24, color: T.aviso.texto },

  cardEj: { width: 210, marginRight: 12, borderRadius: 16, borderWidth: 1, borderColor: T.tarjetaBorde, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  cardEjCabeza: { height: 84, alignItems: 'center', justifyContent: 'center' },
  cardEjCuerpo: { padding: 14, gap: 6 },
  cardEjTitulo: { fontSize: T.fuente.destacado, fontWeight: '800', color: T.texto, minHeight: 46 },
  cardEjTiempo: { fontSize: T.fuente.cuerpo, color: T.textoSuave, fontWeight: '600' },
  razonFila: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  razonTexto: { flexShrink: 1, fontSize: T.fuente.chico, fontWeight: '700', color: '#047857' },
  intensidad: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10 },
  intensidadTexto: { fontSize: T.fuente.chico, fontWeight: '800' },

  ejercicio: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  ejercicioIcono: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  ejercicioNombre: { fontSize: T.fuente.destacado, fontWeight: '700', color: T.texto },
  ejercicioDetalle: { fontSize: T.fuente.cuerpo, color: T.textoSuave },
  rutinaLista: { marginTop: 14, padding: 16, borderRadius: 14, backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#6EE7B7' },
  rutinaListaTitulo: { fontSize: T.fuente.destacado, fontWeight: '800', color: '#065F46', marginBottom: 4 },
  rutinaListaTexto: { fontSize: T.fuente.cuerpo, color: '#065F46', lineHeight: 24 },

  bienestarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  bienestarItem: { flexGrow: 1, flexBasis: 120, padding: 14, borderRadius: 16, alignItems: 'center', gap: 4 },
  bienestarValor: { fontSize: T.fuente.destacado, fontWeight: '900', color: T.texto, marginTop: 4, textAlign: 'center' },
  bienestarEtiqueta: { fontSize: T.fuente.chico, fontWeight: '700', color: T.texto, textAlign: 'center' },
  controles: { flexDirection: 'row', gap: 10, marginTop: 8 },
  miniBoton: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
    ...Platform.select({ web: { boxShadow: '0 2px 4px rgba(0,0,0,0.12)', cursor: 'pointer' } as any, android: { elevation: 2 } }),
  },
});
