import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { API_URL } from '../constants/config';
import { fetchSeguro } from '../utils/api';
import { avisar, confirmar } from '../utils/dialogos';
import { useTheme } from '../hooks/useTheme';
import {
  type Seccion,
  type FiltroVideos,
  type FiltroRutinas,
  type FiltroUsuarios,
  type ModoVista,
  type Video,
  type Rutina,
  type FormRutina,
  type Usuario,
  type AdminTema,
  VIDEO_VACIO,
  RUTINA_VACIA,
  estaPublicado,
  inicialesDe,
  obtenerAdminTema,
  useAdminDisposicion,
  WEB_POINTER,
} from '../components/admin/adminTypes';
import {
  TarjetaKpi,
  TarjetaVideo,
  TarjetaRutina,
  TarjetaUsuario,
  TablaAdmin,
} from '../components/admin/AdminTarjetas';
import { ModalVideo, ModalRutina, ModalUsuario } from '../components/admin/AdminModales';

const CLAVES_SESION = [
  'userId',
  'userName',
  'userEmail',
  'userAge',
  'userRol',
  'jwtToken',
  'csrfToken',
  'userConditions',
  'userWeight',
  'userPoints',
  'userStats',
  'completadosHoy',
  'userHydration',
];

const api = async (path: string, method = 'GET', body?: object) => {
  const url = `${API_URL}${path}`;
  const opts: RequestInit = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (method === 'POST' || method === 'PUT') {
    opts.body = JSON.stringify(body ?? {});
  }
  const res = await fetchSeguro(url, opts);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { success: false, message: 'Respuesta inválida del servidor.' };
  }
};

function PillFiltro({
  t,
  etiqueta,
  activo,
  onPress,
  alerta,
}: {
  t: AdminTema;
  etiqueta: string;
  activo: boolean;
  onPress: () => void;
  alerta?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: activo }}
      style={({ pressed }) => [
        styles.pillFiltro,
        {
          borderColor: activo ? t.primario : alerta ? t.aviso : t.borde,
          backgroundColor: activo ? t.primario : alerta ? t.avisoSuave : t.superficie,
        },
        pressed && !activo && { backgroundColor: t.superficieHover },
        WEB_POINTER,
      ]}
    >
      {!activo && alerta && <View style={[styles.dot, { backgroundColor: t.aviso }]} />}
      <Text
        style={[
          styles.pillFiltroTxt,
          { color: activo ? '#FFFFFF' : alerta ? t.avisoTexto : t.textoSecundario },
        ]}
      >
        {etiqueta}
      </Text>
    </Pressable>
  );
}

export default function AdminScreen() {
  const router = useRouter();
  const { temaOscuro, toggleTheme } = useTheme();
  const t = useMemo(() => obtenerAdminTema(temaOscuro), [temaOscuro]);
  const { esTelefono, conSidebar } = useAdminDisposicion();

  const [autorizado, setAutorizado] = useState(false);
  const [adminNombre, setAdminNombre] = useState('Administrador');
  const [seccion, setSeccion] = useState<Seccion>('videos');
  const [vista, setVista] = useState<ModoVista>('tarjetas');
  const [anchoGrid, setAnchoGrid] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [mensajeExito, setMensajeExito] = useState('');
  const timerExitoRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Catálogos
  const [videos, setVideos] = useState<Video[]>([]);
  const [rutinas, setRutinas] = useState<Rutina[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);

  // Búsqueda y filtros
  const [busqueda, setBusqueda] = useState('');
  const [filtroVideos, setFiltroVideos] = useState<FiltroVideos>('todos');
  const [filtroNivel, setFiltroNivel] = useState<number | 'todos'>('todos');
  const [filtroCategoria, setFiltroCategoria] = useState<string>('Todas');
  const [filtroRutinas, setFiltroRutinas] = useState<FiltroRutinas>('todas');
  const [filtroUsuarios, setFiltroUsuarios] = useState<FiltroUsuarios>('todos');

  // Modales y edición
  const [modalVideo, setModalVideo] = useState(false);
  const [videoEdit, setVideoEdit] = useState<Video | null>(null);
  const [fVideo, setFVideo] = useState<Omit<Video, 'id_video'>>(VIDEO_VACIO);

  const [modalRutina, setModalRutina] = useState(false);
  const [rutinaEdit, setRutinaEdit] = useState<Rutina | null>(null);
  const [fRutina, setFRutina] = useState<FormRutina>(RUTINA_VACIA);
  const [buscarEjercicio, setBuscarEjercicio] = useState('');

  const [modalUsuario, setModalUsuario] = useState(false);
  const [usuarioEdit, setUsuarioEdit] = useState<Usuario | null>(null);
  const [fUsuario, setFUsuario] = useState<Partial<Usuario>>({});

  const mostrarExito = useCallback((texto: string) => {
    setMensajeExito(texto);
    if (timerExitoRef.current) clearTimeout(timerExitoRef.current);
    timerExitoRef.current = setTimeout(() => setMensajeExito(''), 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (timerExitoRef.current) clearTimeout(timerExitoRef.current);
    };
  }, []);

  // ── Verificar rol admin ────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      const [rol, nombre] = await Promise.all([
        AsyncStorage.getItem('userRol'),
        AsyncStorage.getItem('userName'),
      ]);
      if (nombre) setAdminNombre(nombre);
      if (rol !== 'admin') {
        if (rol) {
          avisar('Acceso denegado', 'Esta sección es solo para administradores.');
          router.replace('/home');
        }
        return;
      }
      setAutorizado(true);
    })();
  }, [router]);

  // ── Carga en paralelo de los 3 catálogos ──────────────────────────────────
  const cargar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCargando(true);
    try {
      const [dv, dr, du] = await Promise.allSettled([
        api('/admin/videos'),
        api('/admin/rutinas'),
        api('/admin/usuarios'),
      ]);

      let fallo = false;
      if (dv.status === 'fulfilled' && dv.value?.success) setVideos(dv.value.videos || []);
      else fallo = true;

      if (dr.status === 'fulfilled' && dr.value?.success) setRutinas(dr.value.rutinas || []);
      else fallo = true;

      if (du.status === 'fulfilled' && du.value?.success) setUsuarios(du.value.usuarios || []);
      else fallo = true;

      if (fallo && dv.status === 'rejected' && dr.status === 'rejected' && du.status === 'rejected') {
        avisar('Error', 'No se pudo cargar la información del panel.');
      }
    } catch {
      avisar('Error', 'No se pudo cargar la información.');
    } finally {
      setCargando(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (autorizado) {
      cargar();
    }
  }, [autorizado, cargar]);

  // ── Acciones: VIDEOS ───────────────────────────────────────────────────────
  const abrirNuevoVideo = () => {
    setVideoEdit(null);
    setFVideo(VIDEO_VACIO);
    setModalVideo(true);
  };

  const abrirEditarVideo = (v: Video) => {
    setVideoEdit(v);
    setFVideo({ ...v });
    setModalVideo(true);
  };

  const guardarVideo = async () => {
    if (
      !fVideo.nombre_video.trim() ||
      !fVideo.categoria.trim() ||
      fVideo.duracion_min === undefined ||
      fVideo.duracion_min === null
    ) {
      avisar('Faltan datos', 'Nombre, categoría y duración son obligatorios.');
      return;
    }
    if (fVideo.activo && !(fVideo.fuente_documental || '').trim()) {
      avisar(
        'Fuente documental requerida',
        'Para publicar el ejercicio indica su fuente documental (por ejemplo: OMS 2020, Vivifrail, Otago) o guárdalo como Borrador.'
      );
      return;
    }
    setGuardando(true);
    try {
      const d = videoEdit
        ? await api(`/admin/videos/${videoEdit.id_video}`, 'PUT', fVideo)
        : await api('/admin/videos', 'POST', fVideo);
      if (d.success) {
        setModalVideo(false);
        mostrarExito(
          videoEdit ? 'Ejercicio actualizado correctamente.' : 'Ejercicio creado correctamente.'
        );
        cargar(true);
      } else {
        avisar('Error', d.message || 'No se pudo guardar.');
      }
    } catch {
      avisar('Error', 'No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  };

  const eliminarVideo = (v: Video) => {
    confirmar('Eliminar ejercicio', `¿Eliminar "${v.nombre_video}"?`, 'Eliminar', async () => {
      setCargando(true);
      try {
        const d = await api(`/admin/videos/${v.id_video}`, 'DELETE');
        if (d.success) {
          mostrarExito(`Ejercicio "${v.nombre_video}" eliminado.`);
          cargar(true);
        } else {
          avisar('Error', d.message || 'No se pudo eliminar.');
        }
      } catch {
        avisar('No hay conexión', 'Revisa tu internet e inténtalo de nuevo.');
      } finally {
        setCargando(false);
      }
    });
  };

  // ── Acciones: RUTINAS ──────────────────────────────────────────────────────
  const abrirNuevaRutina = () => {
    setRutinaEdit(null);
    setFRutina(RUTINA_VACIA);
    setBuscarEjercicio('');
    setModalRutina(true);
  };

  const abrirEditarRutina = (r: Rutina) => {
    setRutinaEdit(r);
    setFRutina({
      titulo: r.titulo,
      descripcion: r.descripcion || '',
      categoria: r.categoria,
      activo: r.activo ? 1 : 0,
      ejercicios: r.ejercicios.map((e) => e.id_video),
    });
    setBuscarEjercicio('');
    setModalRutina(true);
  };

  const moverEjercicio = (indice: number, delta: number) => {
    setFRutina((prev) => {
      const lista = [...prev.ejercicios];
      const destino = indice + delta;
      if (destino < 0 || destino >= lista.length) return prev;
      [lista[indice], lista[destino]] = [lista[destino], lista[indice]];
      return { ...prev, ejercicios: lista };
    });
  };

  const guardarRutina = async () => {
    if (!fRutina.titulo.trim()) {
      avisar('Faltan datos', 'Escribe el título de la rutina.');
      return;
    }
    if (fRutina.ejercicios.length === 0) {
      avisar('Faltan datos', 'Agrega al menos un ejercicio.');
      return;
    }
    setGuardando(true);
    try {
      const d = rutinaEdit
        ? await api(`/admin/rutinas/${rutinaEdit.id_rutina}`, 'PUT', fRutina)
        : await api('/admin/rutinas', 'POST', fRutina);
      if (d.success) {
        setModalRutina(false);
        mostrarExito(
          rutinaEdit ? 'Rutina actualizada correctamente.' : 'Rutina creada correctamente.'
        );
        cargar(true);
      } else {
        avisar('No se guardó', d.message || 'No se pudo guardar.');
      }
    } catch {
      avisar('Error', 'No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  };

  const eliminarRutina = (r: Rutina) => {
    confirmar(
      'Eliminar rutina',
      `¿Eliminar la rutina "${r.titulo}"? Sus ejercicios no se borran.`,
      'Eliminar',
      async () => {
        setCargando(true);
        try {
          const d = await api(`/admin/rutinas/${r.id_rutina}`, 'DELETE');
          if (d.success) {
            mostrarExito(`Rutina "${r.titulo}" eliminada.`);
            cargar(true);
          } else {
            avisar('Error', d.message || 'No se pudo eliminar.');
          }
        } catch {
          avisar('No hay conexión', 'Revisa tu internet e inténtalo de nuevo.');
        } finally {
          setCargando(false);
        }
      }
    );
  };

  // ── Acciones: USUARIOS ─────────────────────────────────────────────────────
  const abrirEditarUsuario = (u: Usuario) => {
    setUsuarioEdit(u);
    setFUsuario({ ...u });
    setModalUsuario(true);
  };

  const guardarUsuario = async () => {
    if (!fUsuario.nombre?.trim() || !fUsuario.email?.trim()) {
      avisar('Faltan datos', 'Nombre y email son obligatorios.');
      return;
    }
    setGuardando(true);
    try {
      const d = await api(`/admin/usuarios/${usuarioEdit?.id_usuario}`, 'PUT', fUsuario);
      if (d.success) {
        setModalUsuario(false);
        mostrarExito('Usuario actualizado correctamente.');
        cargar(true);
      } else {
        avisar('Error', d.message || 'No se pudo guardar.');
      }
    } catch {
      avisar('Error', 'No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  };

  const eliminarUsuario = (u: Usuario) => {
    confirmar(
      'Eliminar usuario',
      `¿Eliminar a "${u.nombre}"?\nSe eliminarán también sus ejercicios y rutinas.`,
      'Eliminar',
      async () => {
        setCargando(true);
        try {
          const d = await api(`/admin/usuarios/${u.id_usuario}`, 'DELETE');
          if (d.success) {
            mostrarExito(`Usuario "${u.nombre}" eliminado.`);
            cargar(true);
          } else {
            avisar('Error', d.message || 'No se pudo eliminar.');
          }
        } catch {
          avisar('No hay conexión', 'Revisa tu internet e inténtalo de nuevo.');
        } finally {
          setCargando(false);
        }
      }
    );
  };

  const cerrarSesion = () => {
    confirmar(
      '¿Cerrar sesión?',
      'Para volver a entrar necesitarás tu correo y tu contraseña.',
      'Sí, cerrar sesión',
      async () => {
        await Promise.all(CLAVES_SESION.map((k) => AsyncStorage.removeItem(k)));
        router.replace('/login');
      }
    );
  };

  // ── Cálculos y filtros ─────────────────────────────────────────────────────
  const videosPorId = useMemo(() => new Map(videos.map((v) => [v.id_video, v])), [videos]);
  const porRevisar = useMemo(() => videos.filter((v) => !estaPublicado(v)).length, [videos]);
  const videosListos = videos.length - porRevisar;
  const pctVideosListos = videos.length > 0 ? Math.round((videosListos / videos.length) * 100) : 0;
  const nivel1Count = useMemo(
    () => videos.filter((v) => (v.nivel_funcional ?? 1) === 1).length,
    [videos]
  );
  const nivel2Count = useMemo(
    () => videos.filter((v) => v.nivel_funcional === 2).length,
    [videos]
  );
  const nivel3Count = useMemo(
    () => videos.filter((v) => v.nivel_funcional === 3).length,
    [videos]
  );
  const promedioMinVideo = useMemo(() => {
    if (videos.length === 0) return 0;
    const totalMin = videos.reduce((acc, v) => acc + (v.duracion_min || 0), 0);
    return Math.round(totalMin / videos.length);
  }, [videos]);

  const rutinasActivas = useMemo(() => rutinas.filter((r) => !!r.activo).length, [rutinas]);
  const rutinasBorrador = rutinas.length - rutinasActivas;
  const pctRutinasActivas =
    rutinas.length > 0 ? Math.round((rutinasActivas / rutinas.length) * 100) : 0;
  const rutinasConPendientes = useMemo(
    () => rutinas.filter((r) => r.ejercicios.some((e) => !estaPublicado(e))).length,
    [rutinas]
  );
  const totalEjerciciosRutinas = useMemo(
    () => rutinas.reduce((acc, r) => acc + r.ejercicios.length, 0),
    [rutinas]
  );
  const promedioEjRutina = useMemo(
    () => (rutinas.length > 0 ? Math.round((totalEjerciciosRutinas / rutinas.length) * 10) / 10 : 0),
    [rutinas.length, totalEjerciciosRutinas]
  );
  const promedioMinRutina = useMemo(() => {
    if (rutinas.length === 0) return 0;
    const minsTotales = rutinas.reduce(
      (acc, r) =>
        acc +
        r.ejercicios.reduce((s, e) => s + (videosPorId.get(e.id_video)?.duracion_min ?? 0), 0),
      0
    );
    return Math.round(minsTotales / rutinas.length);
  }, [rutinas, videosPorId]);

  const usuariosActivos = useMemo(() => usuarios.filter((u) => !!u.cuenta_activa).length, [usuarios]);
  const adultosCount = useMemo(() => usuarios.filter((u) => u.rol === 'usuario').length, [usuarios]);
  const cuidadoresCount = useMemo(() => usuarios.filter((u) => u.rol === 'cuidador').length, [usuarios]);
  const adminsCount = useMemo(() => usuarios.filter((u) => u.rol === 'admin').length, [usuarios]);
  const inactivosCount = useMemo(() => usuarios.filter((u) => !u.cuenta_activa).length, [usuarios]);
  const conCondicionesCount = useMemo(
    () => usuarios.filter((u) => !!(u.condiciones_medicas || '').trim()).length,
    [usuarios]
  );

  const categoriasDisponibles = useMemo(() => {
    const set = new Set<string>();
    videos.forEach((v) => {
      if (v.categoria?.trim()) set.add(v.categoria.trim());
    });
    return ['Todas', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [videos]);

  const termino = busqueda.trim().toLowerCase();

  const videosFiltrados = useMemo(
    () =>
      videos.filter((v) => {
        const pasaEstado =
          filtroVideos === 'todos'
            ? true
            : filtroVideos === 'revisar'
            ? !estaPublicado(v)
            : estaPublicado(v);
        if (!pasaEstado) return false;
        if (filtroNivel !== 'todos' && (v.nivel_funcional ?? 1) !== filtroNivel) return false;
        if (
          filtroCategoria !== 'Todas' &&
          (v.categoria || '').toLowerCase() !== filtroCategoria.toLowerCase()
        ) {
          return false;
        }
        return (
          !termino ||
          `${v.nombre_video} ${v.categoria} ${v.subcategoria} ${v.fuente_documental || ''}`
            .toLowerCase()
            .includes(termino)
        );
      }),
    [videos, filtroVideos, filtroNivel, filtroCategoria, termino]
  );

  const rutinasFiltradas = useMemo(
    () =>
      rutinas.filter((r) => {
        const pasaEstado =
          filtroRutinas === 'todas'
            ? true
            : filtroRutinas === 'publicadas'
            ? !!r.activo
            : !r.activo;
        if (!pasaEstado) return false;
        return !termino || `${r.titulo} ${r.categoria}`.toLowerCase().includes(termino);
      }),
    [rutinas, filtroRutinas, termino]
  );

  const usuariosFiltrados = useMemo(
    () =>
      usuarios.filter((u) => {
        if (filtroUsuarios === 'inactivos' && u.cuenta_activa) return false;
        if (
          (filtroUsuarios === 'usuario' ||
            filtroUsuarios === 'cuidador' ||
            filtroUsuarios === 'admin') &&
          u.rol !== filtroUsuarios
        ) {
          return false;
        }
        return !termino || `${u.nombre} ${u.email} ${u.rol}`.toLowerCase().includes(termino);
      }),
    [usuarios, filtroUsuarios, termino]
  );

  const cambiarSeccion = (nueva: Seccion) => {
    setSeccion(nueva);
    setBusqueda('');
  };

  const hayFiltrosActivos =
    busqueda.trim().length > 0 ||
    (seccion === 'videos' &&
      (filtroVideos !== 'todos' || filtroNivel !== 'todos' || filtroCategoria !== 'Todas')) ||
    (seccion === 'rutinas' && filtroRutinas !== 'todas') ||
    (seccion === 'usuarios' && filtroUsuarios !== 'todos');

  const limpiarFiltros = () => {
    setBusqueda('');
    if (seccion === 'videos') {
      setFiltroVideos('todos');
      setFiltroNivel('todos');
      setFiltroCategoria('Todas');
    } else if (seccion === 'rutinas') {
      setFiltroRutinas('todas');
    } else {
      setFiltroUsuarios('todos');
    }
  };

  const totalActual =
    seccion === 'videos' ? videos.length : seccion === 'rutinas' ? rutinas.length : usuarios.length;
  const mostradosActual =
    seccion === 'videos'
      ? videosFiltrados.length
      : seccion === 'rutinas'
      ? rutinasFiltradas.length
      : usuariosFiltrados.length;

  const metaSeccion = {
    videos: {
      eyebrow: 'CATÁLOGO TERAPÉUTICO',
      titulo: 'Ejercicios y Videos',
      subtitulo: 'Administra ejercicios, niveles funcionales y fuentes documentales.',
      cta: 'Nuevo ejercicio',
      icono: 'barbell' as keyof typeof Ionicons.glyphMap,
      gradiente: t.primarioGradiente,
      colorAcento: t.primario,
      colorTexto: t.primarioTexto,
    },
    rutinas: {
      eyebrow: 'PLANES POR NIVEL',
      titulo: 'Rutinas Terapéuticas',
      subtitulo: 'Las rutinas activas se asignan según el nivel funcional de cada paciente.',
      cta: 'Nueva rutina',
      icono: 'list' as keyof typeof Ionicons.glyphMap,
      gradiente: t.naranjaGradiente,
      colorAcento: t.naranja,
      colorTexto: t.naranjaTexto,
    },
    usuarios: {
      eyebrow: 'CUENTAS Y PERMISOS',
      titulo: 'Gestión de Usuarios',
      subtitulo: 'Supervisa adultos mayores, cuidadores familiares y administradores.',
      cta: '',
      icono: 'people' as keyof typeof Ionicons.glyphMap,
      gradiente: t.moradoGradiente,
      colorAcento: t.morado,
      colorTexto: t.moradoTexto,
    },
  }[seccion];

  const navItems: {
    key: Seccion;
    label: string;
    icono: keyof typeof Ionicons.glyphMap;
    conteo: number;
    colorTexto: string;
    colorSuave: string;
    colorAcento: string;
  }[] = [
    {
      key: 'videos',
      label: 'Ejercicios',
      icono: 'barbell-outline',
      conteo: videos.length,
      colorTexto: t.primarioTexto,
      colorSuave: t.primarioSuave,
      colorAcento: t.primario,
    },
    {
      key: 'rutinas',
      label: 'Rutinas',
      icono: 'list-outline',
      conteo: rutinas.length,
      colorTexto: t.naranjaTexto,
      colorSuave: t.naranjaSuave,
      colorAcento: t.naranja,
    },
    {
      key: 'usuarios',
      label: 'Usuarios',
      icono: 'people-outline',
      conteo: usuarios.length,
      colorTexto: t.moradoTexto,
      colorSuave: t.moradoSuave,
      colorAcento: t.morado,
    },
  ];

const { width: anchoVentana } = useWindowDimensions();
  const gapGrid = esTelefono ? 12 : 16;
  const anchoDisponible =
    anchoGrid > 0
      ? anchoGrid
      : Math.max(300, anchoVentana - (conSidebar ? 252 : 0) - (esTelefono ? 28 : 56));
  const columnas =
    anchoDisponible >= 1100 ? 4 : anchoDisponible >= 780 ? 3 : anchoDisponible >= 500 ? 2 : 1;
  const anchoTarjeta =
    columnas === 1
      ? '100%'
      : Platform.OS === 'web'
      ? `calc((100% - ${gapGrid * (columnas - 1)}px) / ${columnas})`
      : Math.floor((anchoDisponible - gapGrid * (columnas - 1)) / columnas);

      
  if (!autorizado) {
    return (
      <SafeAreaView style={[styles.safe, styles.authGate, { backgroundColor: t.fondoLienzo }]}>
        <ActivityIndicator size="large" color={t.primario} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: t.fondoLienzo }]}>
      <StatusBar
        barStyle={t.esOscuro ? 'light-content' : 'dark-content'}
        backgroundColor={t.fondoLienzo}
      />

      <View style={styles.shell}>
        {/* ════════════ BARRA LATERAL IZQUIERDA (ESCRITORIO >= 960px) ════════════ */}
        {conSidebar && (
          <View
            style={[
              styles.sidebar,
              { backgroundColor: t.fondoSidebar, borderRightColor: t.borde },
            ]}
          >
            <View style={styles.brandRow}>
              <LinearGradient
                colors={t.primarioGradiente}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.brandLogo}
              >
                <Ionicons name="fitness" size={22} color="#FFFFFF" />
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.brandName, { color: t.texto }]}>VitalApp</Text>
                  <View style={[styles.adminTag, { backgroundColor: t.clinicoSuave }]}>
                    <Text style={[styles.adminTagTxt, { color: t.clinicoTexto }]}>ADMIN</Text>
                  </View>
                </View>
                <Text style={[styles.brandSub, { color: t.textoTenue }]}>Panel clínico</Text>
              </View>
            </View>

            <View style={styles.sideGroup}>
              <Text style={[styles.sideLabel, { color: t.textoTenue }]}>GESTIÓN</Text>
              {navItems.map((item) => {
                const activo = seccion === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => cambiarSeccion(item.key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: activo }}
                    style={({ pressed }) => [
                      styles.sideItem,
                      activo && { backgroundColor: item.colorSuave },
                      !activo && pressed && { backgroundColor: t.superficieSutil },
                      WEB_POINTER,
                    ]}
                  >
                    {activo && (
                      <View
                        style={[styles.sideActiveBar, { backgroundColor: item.colorAcento }]}
                      />
                    )}
                    <Ionicons
                      name={item.icono}
                      size={19}
                      color={activo ? item.colorTexto : t.textoSecundario}
                    />
                    <Text
                      style={[
                        styles.sideItemTxt,
                        { color: activo ? item.colorTexto : t.textoSecundario },
                        activo && { fontWeight: '700' },
                      ]}
                    >
                      {item.label}
                    </Text>
                    <View
                      style={[
                        styles.sideBadge,
                        { backgroundColor: activo ? item.colorAcento : t.superficieSutil },
                      ]}
                    >
                      <Text
                        style={[
                          styles.sideBadgeTxt,
                          { color: activo ? '#FFFFFF' : t.textoTenue },
                        ]}
                      >
                        {item.conteo}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {(porRevisar > 0 || inactivosCount > 0) && (
              <View style={styles.sideGroup}>
                <Text style={[styles.sideLabel, { color: t.textoTenue }]}>ALERTAS CLÍNICAS</Text>
                {porRevisar > 0 && (
                  <Pressable
                    onPress={() => {
                      setSeccion('videos');
                      setFiltroVideos('revisar');
                      setBusqueda('');
                    }}
                    style={({ pressed }) => [
                      styles.sideAlertBox,
                      { backgroundColor: t.avisoSuave, borderColor: t.aviso },
                      pressed && { opacity: 0.85 },
                      WEB_POINTER,
                    ]}
                  >
                    <Ionicons name="alert-circle" size={18} color={t.avisoTexto} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.sideAlertTitle, { color: t.avisoTexto }]}>
                        {porRevisar} por revisar
                      </Text>
                      <Text style={[styles.sideAlertSub, { color: t.avisoTexto }]}>
                        Sin fuente o borrador
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={t.avisoTexto} />
                  </Pressable>
                )}
                {inactivosCount > 0 && (
                  <Pressable
                    onPress={() => {
                      setSeccion('usuarios');
                      setFiltroUsuarios('inactivos');
                      setBusqueda('');
                    }}
                    style={({ pressed }) => [
                      styles.sideAlertBox,
                      { backgroundColor: t.superficieSutil, borderColor: t.borde },
                      pressed && { backgroundColor: t.superficieHover },
                      WEB_POINTER,
                    ]}
                  >
                    <Ionicons name="person-remove-outline" size={17} color={t.textoSecundario} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.sideAlertTitle, { color: t.texto }]}>
                        {inactivosCount} inactiva{inactivosCount === 1 ? '' : 's'}
                      </Text>
                      <Text style={[styles.sideAlertSub, { color: t.textoTenue }]}>
                        Cuentas deshabilitadas
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={t.textoTenue} />
                  </Pressable>
                )}
              </View>
            )}

            <View style={[styles.sideFooter, { borderTopColor: t.borde }]}>
              <View style={styles.sideProfile}>
                <LinearGradient colors={t.primarioGradiente} style={styles.sideAvatar}>
                  <Text style={styles.sideAvatarTxt}>{inicialesDe(adminNombre)}</Text>
                </LinearGradient>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.sideUser, { color: t.texto }]} numberOfLines={1}>
                    {adminNombre}
                  </Text>
                  <Text style={[styles.sideRole, { color: t.textoTenue }]}>Administrador</Text>
                </View>
              </View>

              <View style={styles.sideFooterBtns}>
                <Pressable
                  onPress={() => toggleTheme(!temaOscuro)}
                  accessibilityLabel={temaOscuro ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
                  style={({ pressed }) => [
                    styles.sideMiniBtn,
                    { backgroundColor: t.superficieSutil, borderColor: t.borde },
                    pressed && { backgroundColor: t.superficieHover },
                    WEB_POINTER,
                  ]}
                >
                  <Ionicons
                    name={temaOscuro ? 'sunny-outline' : 'moon-outline'}
                    size={16}
                    color={t.textoSecundario}
                  />
                  <Text style={[styles.sideMiniBtnTxt, { color: t.textoSecundario }]}>
                    {temaOscuro ? 'Claro' : 'Oscuro'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={cerrarSesion}
                  accessibilityLabel="Cerrar sesión"
                  style={({ pressed }) => [
                    styles.sideMiniBtn,
                    { backgroundColor: t.peligroSuave, borderColor: 'transparent' },
                    pressed && { opacity: 0.8 },
                    WEB_POINTER,
                  ]}
                >
                  <Ionicons name="log-out-outline" size={16} color={t.peligroTexto} />
                  <Text style={[styles.sideMiniBtnTxt, { color: t.peligroTexto }]}>Salir</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}

        {/* ════════════ ÁREA PRINCIPAL DE TRABAJO ════════════ */}
        <View style={{ flex: 1, minWidth: 0 }}>
          {/* Barra superior compacta en móvil y tableta (< 960px) */}
          {!conSidebar && (
            <View
              style={[
                styles.mobileHeader,
                { backgroundColor: t.fondoSidebar, borderBottomColor: t.borde },
              ]}
            >
              <View style={styles.mobileHeaderTop}>
                <View style={styles.mobileBrand}>
                  <LinearGradient colors={t.primarioGradiente} style={styles.mobileLogo}>
                    <Ionicons name="fitness" size={18} color="#FFFFFF" />
                  </LinearGradient>
                  <View style={{ minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={[styles.mobileTitle, { color: t.texto }]}>VitalApp</Text>
                      <View style={[styles.adminTag, { backgroundColor: t.clinicoSuave }]}>
                        <Text style={[styles.adminTagTxt, { color: t.clinicoTexto }]}>ADMIN</Text>
                      </View>
                    </View>
                    <Text style={[styles.mobileSub, { color: t.textoTenue }]} numberOfLines={1}>
                      {adminNombre}
                    </Text>
                  </View>
                </View>

                <View style={styles.mobileActions}>
                  <Pressable
                    onPress={() => toggleTheme(!temaOscuro)}
                    style={[styles.iconCircleBtn, { backgroundColor: t.superficieSutil }, WEB_POINTER]}
                    accessibilityLabel="Cambiar tema"
                  >
                    <Ionicons
                      name={temaOscuro ? 'sunny-outline' : 'moon-outline'}
                      size={18}
                      color={t.textoSecundario}
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => cargar(false)}
                    style={[styles.iconCircleBtn, { backgroundColor: t.superficieSutil }, WEB_POINTER]}
                    accessibilityLabel="Actualizar"
                  >
                    <Ionicons name="refresh-outline" size={18} color={t.textoSecundario} />
                  </Pressable>
                  <Pressable
                    onPress={cerrarSesion}
                    style={[styles.iconCircleBtn, { backgroundColor: t.peligroSuave }, WEB_POINTER]}
                    accessibilityLabel="Cerrar sesión"
                  >
                    <Ionicons name="log-out-outline" size={18} color={t.peligroTexto} />
                  </Pressable>
                </View>
              </View>

              {/* Tabs segmentadas responsivas */}
              <View style={[styles.mobileSegmentedWrap, { backgroundColor: t.superficieSutil }]}>
                {navItems.map((item) => {
                  const activo = seccion === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => cambiarSeccion(item.key)}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: activo }}
                      style={[
                        styles.mobileSegTab,
                        activo && {
                          backgroundColor: item.colorAcento,
                          ...t.sombraSuave,
                        },
                        WEB_POINTER,
                      ]}
                    >
                      <Ionicons
                        name={item.icono}
                        size={15}
                        color={activo ? '#FFFFFF' : t.textoSecundario}
                      />
                      <Text
                        style={[
                          styles.mobileSegTxt,
                          { color: activo ? '#FFFFFF' : t.textoSecundario },
                        ]}
                        numberOfLines={1}
                      >
                        {item.label}
                      </Text>
                      <View
                        style={[
                          styles.mobileSegCount,
                          {
                            backgroundColor: activo
                              ? 'rgba(255,255,255,0.22)'
                              : t.superficie,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.mobileSegCountTxt,
                            { color: activo ? '#FFFFFF' : t.textoTenue },
                          ]}
                        >
                          {item.conteo}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[
              styles.mainScroll,
              {
                paddingHorizontal: esTelefono ? 14 : 28,
                paddingVertical: esTelefono ? 16 : 24,
              },
            ]}
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  cargar(true);
                }}
                colors={[t.primario]}
                tintColor={t.primario}
              />
            }
          >
            <View style={styles.mainInner}>
              {/* ── Hero Header de sección ── */}
              <View style={[styles.heroRow, esTelefono && styles.heroRowMobile]}>
                <View style={styles.heroIdentidad}>
                  <LinearGradient
                    colors={metaSeccion.gradiente}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.heroIconBadge, esTelefono && styles.heroIconBadgeSm]}
                  >
                    <Ionicons
                      name={metaSeccion.icono}
                      size={esTelefono ? 20 : 24}
                      color="#FFFFFF"
                    />
                  </LinearGradient>
                  <View style={{ flex: 1, minWidth: 180, gap: 2 }}>
                    <View style={styles.eyebrowRow}>
                      <View style={[styles.eyebrowDot, { backgroundColor: metaSeccion.colorAcento }]} />
                      <Text style={[styles.heroEyebrow, { color: metaSeccion.colorTexto }]}>
                        {metaSeccion.eyebrow}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.heroTitle,
                        { color: t.texto, fontSize: esTelefono ? 22 : 28 },
                      ]}
                    >
                      {metaSeccion.titulo}
                    </Text>
                    <Text style={[styles.heroSub, { color: t.textoSecundario }]}>
                      {metaSeccion.subtitulo}
                    </Text>
                  </View>
                </View>

                <View style={[styles.heroBtns, esTelefono && { width: '100%' }]}>
                  {conSidebar && (
                    <Pressable
                      onPress={() => cargar(false)}
                      accessibilityLabel="Actualizar datos"
                      style={({ pressed }) => [
                        styles.btnSecundarioTop,
                        { backgroundColor: t.superficie, borderColor: t.borde },
                        t.sombraSuave,
                        pressed && { backgroundColor: t.superficieHover },
                        WEB_POINTER,
                      ]}
                    >
                      <Ionicons name="refresh-outline" size={17} color={t.textoSecundario} />
                      <Text style={[styles.btnSecundarioTopTxt, { color: t.textoSecundario }]}>
                        Actualizar
                      </Text>
                    </Pressable>
                  )}

                  {seccion !== 'usuarios' && (
                    <Pressable
                      onPress={seccion === 'rutinas' ? abrirNuevaRutina : abrirNuevoVideo}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.btnCtaWrap,
                        esTelefono && { flex: 1 },
                        t.sombraTarjeta,
                        pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
                        WEB_POINTER,
                      ]}
                    >
                      <LinearGradient
                        colors={metaSeccion.gradiente}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={[styles.btnCta, esTelefono && { justifyContent: 'center' }]}
                      >
                        <Ionicons name="add" size={20} color="#FFFFFF" />
                        <Text style={styles.btnCtaTxt}>{metaSeccion.cta}</Text>
                      </LinearGradient>
                    </Pressable>
                  )}
                </View>
              </View>

              {/* ── Tarjetas KPI contextuales según la sección activa ── */}
              <View style={[styles.kpiRow, esTelefono && styles.kpiRowCompact]}>
                {seccion === 'videos' && (
                  <>
                    <TarjetaKpi
                      t={t}
                      titulo="Publicados"
                      cifra={videosListos}
                      subtituloCifra={`de ${videos.length}`}
                      progreso={pctVideosListos}
                      badgeTexto={`${pctVideosListos}% listo`}
                      detalle="Con fuente documental (RN06)"
                      icono="checkmark-done"
                      gradiente={t.primarioGradiente}
                      colorTexto={t.primarioTexto}
                      colorSuave={t.primarioSuave}
                      colorAcento={t.primario}
                      activo={filtroVideos === 'publicados'}
                      compacto={esTelefono}
                      onPress={() =>
                        setFiltroVideos((prev) => (prev === 'publicados' ? 'todos' : 'publicados'))
                      }
                    />
                    <TarjetaKpi
                      t={t}
                      titulo="Por revisar"
                      cifra={porRevisar}
                      subtituloCifra="pendientes"
                      progreso={videos.length > 0 ? (porRevisar / videos.length) * 100 : 0}
                      badgeTexto={porRevisar > 0 ? 'Requiere fuente' : 'Al día'}
                      alerta={porRevisar > 0}
                      detalle={
                        porRevisar > 0
                          ? 'Borradores o sin fuente clínica'
                          : 'Todo el catálogo verificado'
                      }
                      icono="alert-circle"
                      gradiente={porRevisar > 0 ? ['#F59E0B', '#D97706'] : ['#10B981', '#059669']}
                      colorTexto={porRevisar > 0 ? t.avisoTexto : t.exitoTexto}
                      colorSuave={porRevisar > 0 ? t.avisoSuave : t.exitoSuave}
                      colorAcento={porRevisar > 0 ? t.aviso : t.exito}
                      activo={filtroVideos === 'revisar'}
                      compacto={esTelefono}
                      onPress={() =>
                        setFiltroVideos((prev) => (prev === 'revisar' ? 'todos' : 'revisar'))
                      }
                    />
                    <TarjetaKpi
                      t={t}
                      titulo="Categorías"
                      cifra={Math.max(0, categoriasDisponibles.length - 1)}
                      subtituloCifra={`~${promedioMinVideo} min prom.`}
                      progreso={100}
                      badgeTexto={`N1:${nivel1Count} · N2:${nivel2Count} · N3:${nivel3Count}`}
                      detalle="Distribución por nivel funcional"
                      icono="layers"
                      gradiente={['#0D9488', '#0F766E']}
                      colorTexto={t.clinicoTexto}
                      colorSuave={t.clinicoSuave}
                      colorAcento={t.clinico}
                      activo={filtroNivel !== 'todos'}
                      compacto={esTelefono}
                      onPress={() =>
                        setFiltroNivel((prev) =>
                          prev === 'todos' ? 1 : prev === 1 ? 2 : prev === 2 ? 3 : 'todos'
                        )
                      }
                    />
                  </>
                )}

                {seccion === 'rutinas' && (
                  <>
                    <TarjetaKpi
                      t={t}
                      titulo="Publicadas"
                      cifra={rutinasActivas}
                      subtituloCifra={`de ${rutinas.length}`}
                      progreso={pctRutinasActivas}
                      badgeTexto={`${pctRutinasActivas}% activas`}
                      detalle="Asignables según nivel del paciente"
                      icono="checkmark-circle"
                      gradiente={t.naranjaGradiente}
                      colorTexto={t.naranjaTexto}
                      colorSuave={t.naranjaSuave}
                      colorAcento={t.naranja}
                      activo={filtroRutinas === 'publicadas'}
                      compacto={esTelefono}
                      onPress={() =>
                        setFiltroRutinas((prev) => (prev === 'publicadas' ? 'todas' : 'publicadas'))
                      }
                    />
                    <TarjetaKpi
                      t={t}
                      titulo="Borradores"
                      cifra={rutinasBorrador}
                      subtituloCifra="en pausa"
                      progreso={rutinas.length > 0 ? (rutinasBorrador / rutinas.length) * 100 : 0}
                      badgeTexto={
                        rutinasConPendientes > 0
                          ? `${rutinasConPendientes} con alertas`
                          : 'Sin alertas'
                      }
                      alerta={rutinasConPendientes > 0}
                      detalle={
                        rutinasConPendientes > 0
                          ? `${rutinasConPendientes} con ejercicios sin publicar`
                          : 'Listas para publicar cuando quieras'
                      }
                      icono="create"
                      gradiente={
                        rutinasConPendientes > 0 ? ['#F59E0B', '#D97706'] : ['#64748B', '#475569']
                      }
                      colorTexto={rutinasConPendientes > 0 ? t.avisoTexto : t.textoSecundario}
                      colorSuave={rutinasConPendientes > 0 ? t.avisoSuave : t.superficieSutil}
                      colorAcento={rutinasConPendientes > 0 ? t.aviso : t.bordeFuerte}
                      activo={filtroRutinas === 'borradores'}
                      compacto={esTelefono}
                      onPress={() =>
                        setFiltroRutinas((prev) => (prev === 'borradores' ? 'todas' : 'borradores'))
                      }
                    />
                    <TarjetaKpi
                      t={t}
                      titulo="Por sesión"
                      cifra={promedioEjRutina}
                      subtituloCifra="ej. promedio"
                      progreso={100}
                      badgeTexto={`~${promedioMinRutina} min prom.`}
                      detalle={`${totalEjerciciosRutinas} ejercicios asignados en total`}
                      icono="time"
                      gradiente={['#0D9488', '#0F766E']}
                      colorTexto={t.clinicoTexto}
                      colorSuave={t.clinicoSuave}
                      colorAcento={t.clinico}
                      activo={false}
                      compacto={esTelefono}
                      onPress={() => setFiltroRutinas('todas')}
                    />
                  </>
                )}

                {seccion === 'usuarios' && (
                  <>
                    <TarjetaKpi
                      t={t}
                      titulo="Adultos mayores"
                      cifra={adultosCount}
                      subtituloCifra={`de ${usuarios.length}`}
                      progreso={usuarios.length > 0 ? (adultosCount / usuarios.length) * 100 : 0}
                      badgeTexto="Pacientes"
                      detalle={`${conCondicionesCount} con condiciones médicas`}
                      icono="person"
                      gradiente={['#10B981', '#059669']}
                      colorTexto={t.exitoTexto}
                      colorSuave={t.exitoSuave}
                      colorAcento={t.exito}
                      activo={filtroUsuarios === 'usuario'}
                      compacto={esTelefono}
                      onPress={() =>
                        setFiltroUsuarios((prev) => (prev === 'usuario' ? 'todos' : 'usuario'))
                      }
                    />
                    <TarjetaKpi
                      t={t}
                      titulo="Cuidadores"
                      cifra={cuidadoresCount}
                      subtituloCifra={`${adminsCount} admin(s)`}
                      progreso={
                        usuarios.length > 0 ? (cuidadoresCount / usuarios.length) * 100 : 0
                      }
                      badgeTexto="Red de apoyo"
                      detalle="Acompañamiento familiar y gestión"
                      icono="heart"
                      gradiente={t.moradoGradiente}
                      colorTexto={t.moradoTexto}
                      colorSuave={t.moradoSuave}
                      colorAcento={t.morado}
                      activo={filtroUsuarios === 'cuidador'}
                      compacto={esTelefono}
                      onPress={() =>
                        setFiltroUsuarios((prev) => (prev === 'cuidador' ? 'todos' : 'cuidador'))
                      }
                    />
                    <TarjetaKpi
                      t={t}
                      titulo="Cuentas activas"
                      cifra={usuariosActivos}
                      subtituloCifra={`de ${usuarios.length}`}
                      progreso={
                        usuarios.length > 0 ? (usuariosActivos / usuarios.length) * 100 : 0
                      }
                      badgeTexto={
                        inactivosCount > 0 ? `${inactivosCount} inactiva(s)` : 'Todas activas'
                      }
                      alerta={inactivosCount > 0}
                      detalle={
                        inactivosCount > 0
                          ? 'Pulsa para filtrar cuentas inactivas'
                          : 'Sin cuentas deshabilitadas'
                      }
                      icono="shield-checkmark"
                      gradiente={t.primarioGradiente}
                      colorTexto={t.primarioTexto}
                      colorSuave={t.primarioSuave}
                      colorAcento={t.primario}
                      activo={filtroUsuarios === 'inactivos'}
                      compacto={esTelefono}
                      onPress={() =>
                        setFiltroUsuarios((prev) =>
                          inactivosCount > 0 && prev !== 'inactivos' ? 'inactivos' : 'todos'
                        )
                      }
                    />
                  </>
                )}
              </View>

              {/* Aviso rápido móvil cuando hay ejercicios pendientes de revisión */}
              {!conSidebar && porRevisar > 0 && (
                <Pressable
                  onPress={() => {
                    setSeccion('videos');
                    setFiltroVideos('revisar');
                    setBusqueda('');
                  }}
                  style={[
                    styles.mobileAlertStrip,
                    { backgroundColor: t.avisoSuave, borderColor: t.aviso },
                    WEB_POINTER,
                  ]}
                >
                  <Ionicons name="alert-circle" size={17} color={t.avisoTexto} />
                  <Text style={[styles.mobileAlertTxt, { color: t.avisoTexto }]} numberOfLines={1}>
                    {porRevisar} ejercicio(s) requieren revisión clínica
                  </Text>
                  <Text style={[styles.mobileAlertCta, { color: t.avisoTexto }]}>Ver</Text>
                </Pressable>
              )}

              {/* ── Banner de éxito no bloqueante ── */}
              {mensajeExito ? (
                <View
                  style={[
                    styles.toastExito,
                    { backgroundColor: t.exitoSuave, borderColor: t.exito },
                  ]}
                  accessibilityLiveRegion="polite"
                >
                  <Ionicons name="checkmark-circle" size={20} color={t.exitoTexto} />
                  <Text style={[styles.toastExitoTxt, { color: t.exitoTexto }]}>
                    {mensajeExito}
                  </Text>
                  <Pressable onPress={() => setMensajeExito('')} style={WEB_POINTER}>
                    <Ionicons name="close" size={18} color={t.exitoTexto} />
                  </Pressable>
                </View>
              ) : null}

              {/* ── Barra de herramientas (Buscador + Selector de vista + Filtros) ── */}
              <View
                style={[
                  styles.toolbarCard,
                  { backgroundColor: t.superficie, borderColor: t.borde },
                  t.sombraTarjeta,
                ]}
              >
                <View style={styles.toolbarTop}>
                  <View
                    style={[
                      styles.searchBox,
                      { backgroundColor: t.superficieSutil, borderColor: t.borde },
                    ]}
                  >
                    <Ionicons name="search-outline" size={18} color={t.textoTenue} />
                    <TextInput
                      style={[
                        styles.searchInput,
                        { color: t.texto },
                        Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null,
                      ]}
                      value={busqueda}
                      onChangeText={setBusqueda}
                      placeholder={
                        seccion === 'videos'
                          ? 'Buscar ejercicio, categoría o fuente...'
                          : seccion === 'rutinas'
                          ? 'Buscar rutina por título o categoría...'
                          : 'Buscar usuario por nombre, correo o rol...'
                      }
                      placeholderTextColor={t.textoTenue}
                      accessibilityLabel="Buscar en la sección actual"
                    />
                    {busqueda.length > 0 && (
                      <Pressable onPress={() => setBusqueda('')} style={WEB_POINTER}>
                        <Ionicons name="close-circle" size={18} color={t.textoTenue} />
                      </Pressable>
                    )}
                  </View>

                  {!esTelefono && (
                    <View
                      style={[
                        styles.viewToggle,
                        { backgroundColor: t.superficieSutil, borderColor: t.borde },
                      ]}
                    >
                      <Pressable
                        onPress={() => setVista('tarjetas')}
                        style={[
                          styles.viewToggleBtn,
                          vista === 'tarjetas' && {
                            backgroundColor: t.superficie,
                            ...t.sombraSuave,
                          },
                          WEB_POINTER,
                        ]}
                        accessibilityLabel="Vista en tarjetas"
                      >
                        <Ionicons
                          name="grid-outline"
                          size={16}
                          color={vista === 'tarjetas' ? t.primarioTexto : t.textoTenue}
                        />
                        <Text
                          style={[
                            styles.viewToggleTxt,
                            { color: vista === 'tarjetas' ? t.texto : t.textoTenue },
                          ]}
                        >
                          Tarjetas
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setVista('tabla')}
                        style={[
                          styles.viewToggleBtn,
                          vista === 'tabla' && {
                            backgroundColor: t.superficie,
                            ...t.sombraSuave,
                          },
                          WEB_POINTER,
                        ]}
                        accessibilityLabel="Vista en tabla"
                      >
                        <Ionicons
                          name="reorder-four-outline"
                          size={17}
                          color={vista === 'tabla' ? t.primarioTexto : t.textoTenue}
                        />
                        <Text
                          style={[
                            styles.viewToggleTxt,
                            { color: vista === 'tabla' ? t.texto : t.textoTenue },
                          ]}
                        >
                          Tabla
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>

                {/* Filtros contextuales (horizontal en móvil, envolvente en tableta/desktop) */}
                {seccion === 'videos' && (
                  <View style={{ gap: 8 }}>
                    {esTelefono ? (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.catsScroll}
                      >
                        <PillFiltro
                          t={t}
                          etiqueta={`Todos (${videos.length})`}
                          activo={filtroVideos === 'todos'}
                          onPress={() => setFiltroVideos('todos')}
                        />
                        <PillFiltro
                          t={t}
                          etiqueta={`Por revisar (${porRevisar})`}
                          activo={filtroVideos === 'revisar'}
                          alerta={porRevisar > 0}
                          onPress={() => setFiltroVideos('revisar')}
                        />
                        <PillFiltro
                          t={t}
                          etiqueta={`Publicados (${videosListos})`}
                          activo={filtroVideos === 'publicados'}
                          onPress={() => setFiltroVideos('publicados')}
                        />
                        <View style={[styles.vertDivider, { backgroundColor: t.borde }]} />
                        {([
                          ['todos', 'Todos niveles'],
                          [1, 'Nivel 1'],
                          [2, 'Nivel 2'],
                          [3, 'Nivel 3'],
                        ] as [number | 'todos', string][]).map(([nv, label]) => (
                          <PillFiltro
                            key={String(nv)}
                            t={t}
                            etiqueta={label}
                            activo={filtroNivel === nv}
                            onPress={() => setFiltroNivel(nv)}
                          />
                        ))}
                      </ScrollView>
                    ) : (
                      <View style={styles.filtrosWrap}>
                        <PillFiltro
                          t={t}
                          etiqueta={`Todos (${videos.length})`}
                          activo={filtroVideos === 'todos'}
                          onPress={() => setFiltroVideos('todos')}
                        />
                        <PillFiltro
                          t={t}
                          etiqueta={`Por revisar (${porRevisar})`}
                          activo={filtroVideos === 'revisar'}
                          alerta={porRevisar > 0}
                          onPress={() => setFiltroVideos('revisar')}
                        />
                        <PillFiltro
                          t={t}
                          etiqueta={`Publicados (${videosListos})`}
                          activo={filtroVideos === 'publicados'}
                          onPress={() => setFiltroVideos('publicados')}
                        />
                        <View style={[styles.vertDivider, { backgroundColor: t.borde }]} />
                        {([
                          ['todos', 'Todos los niveles'],
                          [1, 'Nivel 1'],
                          [2, 'Nivel 2'],
                          [3, 'Nivel 3'],
                        ] as [number | 'todos', string][]).map(([nv, label]) => (
                          <PillFiltro
                            key={String(nv)}
                            t={t}
                            etiqueta={label}
                            activo={filtroNivel === nv}
                            onPress={() => setFiltroNivel(nv)}
                          />
                        ))}
                      </View>
                    )}

                    {categoriasDisponibles.length > 2 && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.catsScroll}
                      >
                        {categoriasDisponibles.map((cat) => (
                          <PillFiltro
                            key={cat}
                            t={t}
                            etiqueta={cat}
                            activo={filtroCategoria === cat}
                            onPress={() => setFiltroCategoria(cat)}
                          />
                        ))}
                      </ScrollView>
                    )}
                  </View>
                )}

                {seccion === 'rutinas' && (
                  <ScrollView
                    horizontal={esTelefono}
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={esTelefono ? styles.catsScroll : styles.filtrosWrap}
                  >
                    <PillFiltro
                      t={t}
                      etiqueta={`Todas (${rutinas.length})`}
                      activo={filtroRutinas === 'todas'}
                      onPress={() => setFiltroRutinas('todas')}
                    />
                    <PillFiltro
                      t={t}
                      etiqueta={`Publicadas (${rutinasActivas})`}
                      activo={filtroRutinas === 'publicadas'}
                      onPress={() => setFiltroRutinas('publicadas')}
                    />
                    <PillFiltro
                      t={t}
                      etiqueta={`Borradores (${rutinas.length - rutinasActivas})`}
                      activo={filtroRutinas === 'borradores'}
                      onPress={() => setFiltroRutinas('borradores')}
                    />
                  </ScrollView>
                )}

                {seccion === 'usuarios' && (
                  <ScrollView
                    horizontal={esTelefono}
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={esTelefono ? styles.catsScroll : styles.filtrosWrap}
                  >
                    <PillFiltro
                      t={t}
                      etiqueta={`Todos (${usuarios.length})`}
                      activo={filtroUsuarios === 'todos'}
                      onPress={() => setFiltroUsuarios('todos')}
                    />
                    <PillFiltro
                      t={t}
                      etiqueta={`Adultos mayores (${adultosCount})`}
                      activo={filtroUsuarios === 'usuario'}
                      onPress={() => setFiltroUsuarios('usuario')}
                    />
                    <PillFiltro
                      t={t}
                      etiqueta={`Cuidadores (${cuidadoresCount})`}
                      activo={filtroUsuarios === 'cuidador'}
                      onPress={() => setFiltroUsuarios('cuidador')}
                    />
                    <PillFiltro
                      t={t}
                      etiqueta={`Admins (${adminsCount})`}
                      activo={filtroUsuarios === 'admin'}
                      onPress={() => setFiltroUsuarios('admin')}
                    />
                    <PillFiltro
                      t={t}
                      etiqueta={`Inactivos (${inactivosCount})`}
                      activo={filtroUsuarios === 'inactivos'}
                      onPress={() => setFiltroUsuarios('inactivos')}
                    />
                  </ScrollView>
                )}

                <View style={[styles.toolbarBottom, { borderTopColor: t.borde }]}>
                  <Text style={[styles.conteoTxt, { color: t.textoTenue }]}>
                    Mostrando{' '}
                    <Text style={{ color: t.texto, fontWeight: '700' }}>{mostradosActual}</Text> de{' '}
                    {totalActual}{' '}
                    {seccion === 'videos'
                      ? 'ejercicios'
                      : seccion === 'rutinas'
                      ? 'rutinas'
                      : 'usuarios'}
                  </Text>
                  {hayFiltrosActivos && (
                    <Pressable onPress={limpiarFiltros} style={[styles.btnLimpiar, WEB_POINTER]}>
                      <Ionicons name="close-circle-outline" size={15} color={t.primarioTexto} />
                      <Text style={[styles.btnLimpiarTxt, { color: t.primarioTexto }]}>
                        Limpiar filtros
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>

              {/* ── Contenido principal: Cargando / Vacío / Grid o Tabla ── */}
              {cargando && !refreshing ? (
                <View style={styles.loadingWrap}>
                  <ActivityIndicator size="large" color={t.primario} />
                  <Text style={[styles.loadingTxt, { color: t.textoSecundario }]}>
                    Cargando información del panel...
                  </Text>
                </View>
              ) : mostradosActual === 0 ? (
                <View
                  style={[
                    styles.emptyCard,
                    { backgroundColor: t.superficie, borderColor: t.borde },
                    t.sombraTarjeta,
                  ]}
                >
                  <View style={[styles.emptyIconBox, { backgroundColor: t.superficieSutil }]}>
                    <Ionicons
                      name={
                        seccion === 'videos'
                          ? 'barbell-outline'
                          : seccion === 'rutinas'
                          ? 'list-outline'
                          : 'people-outline'
                      }
                      size={32}
                      color={t.textoTenue}
                    />
                  </View>
                  <Text style={[styles.emptyTitle, { color: t.texto }]}>
                    {totalActual === 0
                      ? `Aún no hay ${
                          seccion === 'videos'
                            ? 'ejercicios'
                            : seccion === 'rutinas'
                            ? 'rutinas'
                            : 'usuarios'
                        }`
                      : 'Sin resultados para este filtro'}
                  </Text>
                  <Text style={[styles.emptySub, { color: t.textoSecundario }]}>
                    {totalActual === 0
                      ? 'Crea el primer registro con el botón superior.'
                      : 'Intenta cambiar los términos de búsqueda o limpiar los filtros.'}
                  </Text>
                  {hayFiltrosActivos && (
                    <Pressable
                      onPress={limpiarFiltros}
                      style={[
                        styles.btnSecundarioTop,
                        { backgroundColor: t.primarioSuave, borderColor: 'transparent', marginTop: 6 },
                        WEB_POINTER,
                      ]}
                    >
                      <Ionicons name="refresh-outline" size={16} color={t.primarioTexto} />
                      <Text style={[styles.btnSecundarioTopTxt, { color: t.primarioTexto }]}>
                        Limpiar filtros
                      </Text>
                    </Pressable>
                  )}
                </View>
              ) : vista === 'tabla' && !esTelefono ? (
                <TablaAdmin
                  t={t}
                  seccion={seccion}
                  videos={videosFiltrados}
                  rutinas={rutinasFiltradas}
                  usuarios={usuariosFiltrados}
                  videosPorId={videosPorId}
                  onEditarVideo={abrirEditarVideo}
                  onEliminarVideo={eliminarVideo}
                  onEditarRutina={abrirEditarRutina}
                  onEliminarRutina={eliminarRutina}
                  onEditarUsuario={abrirEditarUsuario}
                  onEliminarUsuario={eliminarUsuario}
                />
              ) : (
                <View
                  style={[styles.gridWrap, { gap: gapGrid }]}
                  onLayout={(e) => setAnchoGrid(e.nativeEvent.layout.width)}
                >
                  {seccion === 'videos' &&
                    videosFiltrados.map((v) => (
                      <View key={v.id_video} style={[styles.gridCell, { width: anchoTarjeta as any }]}>
                        <TarjetaVideo
                          t={t}
                          video={v}
                          onEditar={() => abrirEditarVideo(v)}
                          onEliminar={() => eliminarVideo(v)}
                          style={{ flexGrow: 1 }}
                        />
                      </View>
                    ))}

                  {seccion === 'rutinas' &&
                    rutinasFiltradas.map((r) => (
                      <View key={r.id_rutina} style={[styles.gridCell, { width: anchoTarjeta as any }]}>
                        <TarjetaRutina
                          t={t}
                          rutina={r}
                          videosPorId={videosPorId}
                          onEditar={() => abrirEditarRutina(r)}
                          onEliminar={() => eliminarRutina(r)}
                          style={{ flexGrow: 1 }}
                        />
                      </View>
                    ))}

                  {seccion === 'usuarios' &&
                    usuariosFiltrados.map((u) => (
                      <View key={u.id_usuario} style={[styles.gridCell, { width: anchoTarjeta as any }]}>
                        <TarjetaUsuario
                          t={t}
                          usuario={u}
                          onEditar={() => abrirEditarUsuario(u)}
                          onEliminar={() => eliminarUsuario(u)}
                          style={{ flexGrow: 1 }}
                        />
                      </View>
                    ))}
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </View>

      {/* ── Modales ── */}
      <ModalVideo
        t={t}
        visible={modalVideo}
        videoEdit={videoEdit}
        fVideo={fVideo}
        setFVideo={setFVideo}
        onClose={() => setModalVideo(false)}
        onGuardar={guardarVideo}
        cargando={guardando}
      />

      <ModalRutina
        t={t}
        visible={modalRutina}
        rutinaEdit={rutinaEdit}
        fRutina={fRutina}
        setFRutina={setFRutina}
        videos={videos}
        videosPorId={videosPorId}
        buscarEjercicio={buscarEjercicio}
        setBuscarEjercicio={setBuscarEjercicio}
        onMoverEjercicio={moverEjercicio}
        onClose={() => setModalRutina(false)}
        onGuardar={guardarRutina}
        cargando={guardando}
      />

      <ModalUsuario
        t={t}
        visible={modalUsuario}
        usuarioEdit={usuarioEdit}
        fUsuario={fUsuario}
        setFUsuario={setFUsuario}
        onClose={() => setModalUsuario(false)}
        onGuardar={guardarUsuario}
        cargando={guardando}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  authGate: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  shell: {
    flex: 1,
    flexDirection: 'row',
  },

  // Sidebar escritorio
  sidebar: {
    width: 252,
    borderRightWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 22,
    gap: 22,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 4,
  },
  brandLogo: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  adminTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  adminTagTxt: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  brandSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  sideGroup: {
    gap: 6,
  },
  sideLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    paddingHorizontal: 10,
    marginBottom: 2,
  },
  sideItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    position: 'relative',
    overflow: 'hidden',
  },
  sideActiveBar: {
    position: 'absolute',
    left: 0,
    top: 8,
    bottom: 8,
    width: 3.5,
    borderRadius: 4,
  },
  sideItemTxt: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '500',
  },
  sideBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  sideBadgeTxt: {
    fontSize: 12,
    fontWeight: '700',
  },
  sideAlertBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  sideAlertTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  sideAlertSub: {
    fontSize: 11.5,
    opacity: 0.85,
  },
  sideFooter: {
    marginTop: 'auto' as any,
    paddingTop: 16,
    borderTopWidth: 1,
    gap: 12,
  },
  sideProfile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sideAvatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideAvatarTxt: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  sideUser: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  sideRole: {
    fontSize: 11.5,
  },
  sideFooterBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  sideMiniBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
  },
  sideMiniBtnTxt: {
    fontSize: 12.5,
    fontWeight: '600',
  },

  // Header móvil y tableta
  mobileHeader: {
    borderBottomWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 10,
  },
  mobileHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  mobileBrand: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  mobileLogo: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  mobileSub: {
    fontSize: 12,
  },
  mobileActions: {
    flexDirection: 'row',
    gap: 7,
  },
  iconCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileSegmentedWrap: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  mobileSegTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 9,
  },
  mobileSegTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  mobileSegCount: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  mobileSegCountTxt: {
    fontSize: 11,
    fontWeight: '800',
  },
  mobileAlertStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  mobileAlertTxt: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
  },
  mobileAlertCta: {
    fontSize: 12.5,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },

  // Área principal
  mainScroll: {
    flexGrow: 1,
  },
mainInner: {
    width: '100%',
    gap: 16,
  },
  heroRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 12,
  },
  heroRowMobile: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  heroIdentidad: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minWidth: 220,
  },
  heroIconBadge: {
    width: 50,
    height: 50,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroIconBadgeSm: {
    width: 42,
    height: 42,
    borderRadius: 12,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyebrowDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  heroEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  heroTitle: {
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  heroSub: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  heroBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  btnSecundarioTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 42,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  btnSecundarioTopTxt: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  btnCtaWrap: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  btnCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  btnCtaTxt: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  // KPIs
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  kpiRowCompact: {
    flexWrap: 'nowrap',
    gap: 8,
  },

  // Toast éxito
  toastExito: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  toastExitoTxt: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
  },

  // Toolbar
  toolbarCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  toolbarTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  searchBox: {
    flex: 1,
    minWidth: 200,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    height: 42,
    paddingHorizontal: 13,
    borderRadius: 11,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    paddingVertical: 6,
  },
  viewToggle: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 11,
    borderWidth: 1,
    gap: 2,
  },
  viewToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  viewToggleTxt: {
    fontSize: 13,
    fontWeight: '600',
  },
  filtrosWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
  },
  vertDivider: {
    width: 1,
    height: 20,
    marginHorizontal: 4,
    alignSelf: 'center',
  },
  catsScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 2,
  },
  pillFiltro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 33,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillFiltroTxt: {
    fontSize: 13,
    fontWeight: '600',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  toolbarBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  conteoTxt: {
    fontSize: 13,
  },
  btnLimpiar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  btnLimpiarTxt: {
    fontSize: 13,
    fontWeight: '700',
  },

  // Grid & states
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
  },
  gridCell: {
    flexDirection: 'column',
  },
  loadingWrap: {
    alignItems: 'center',
    paddingVertical: 56,
    gap: 12,
  },
  loadingTxt: {
    fontSize: 14,
  },
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 44,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconBox: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13.5,
    textAlign: 'center',
  },
});
