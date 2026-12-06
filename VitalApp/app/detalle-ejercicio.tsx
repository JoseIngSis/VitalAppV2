import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    SafeAreaView,
    Modal,
    ActivityIndicator,
    StatusBar,
    Platform,
    Linking,
    useWindowDimensions
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { usePaletaVital } from '../hooks/usePaletaVital';
import { T } from '../constants/tema';
import VideoPlayer from '../components/VideoPlayer';
import * as Speech from 'expo-speech';
import { getVideoIdForExercise } from '../constants/exercises';
import { API_URL } from '../constants/config';
import { fetchSeguro } from '../utils/api';
import { avisar } from '../utils/dialogos';
import { textoIntensidad, colorIntensidad } from '../utils/textos';
import { evaluarEjercicio, cargarCondiciones } from '../utils/condiciones';

// Señales de alarma para detener el ejercicio (Capítulo 2, ejercicio terapéutico multicomponente)
const SENALES_ALARMA = [
    'Dolor o presión en el pecho',
    'Mareo o sensación de desmayo',
    'Falta de aire fuera de lo normal',
    'Dolor fuerte en una articulación',
    'Latidos muy rápidos o irregulares',
    'Cansancio extremo',
];

// Escala de esfuerzo percibido de Borg simplificada 0–10 (RD04)
const ESCALA_ESFUERZO = [
    { valor: 0, texto: 'Nada' }, { valor: 1, texto: 'Muy ligero' }, { valor: 2, texto: 'Muy ligero' },
    { valor: 3, texto: 'Ligero' }, { valor: 4, texto: 'Ligero' }, { valor: 5, texto: 'Moderado' },
    { valor: 6, texto: 'Moderado' }, { valor: 7, texto: 'Fuerte' }, { valor: 8, texto: 'Fuerte' },
    { valor: 9, texto: 'Muy fuerte' }, { valor: 10, texto: 'Máximo' },
];

// Instrucciones paso a paso según el tipo de ejercicio; se muestran en texto y se leen en voz alta
function obtenerPasos(nombre: string): string[] {
    const n = (nombre || '').toLowerCase();
    let pasos = [
        'Busca un espacio cómodo y seguro donde puedas moverte sin obstáculos.',
        'Sigue los movimientos del instructor en el video a tu propio ritmo.',
        'Respira profundamente y no contengas la respiración.',
        'Si sientes fatiga extrema, pausa el video y descansa.'
    ];
    if (n.includes('respiraci') || n.includes('diafragm') || n.includes('meditaci')) {
        pasos = [
            'Siéntate cómodamente con la espalda recta y los pies apoyados en el suelo.',
            'Inhala lentamente por la nariz durante 4 segundos, llenando el abdomen.',
            'Mantén el aire 2 segundos y exhala suavemente por la boca durante 6 segundos.',
            'Repite el ciclo sin forzar. La calma llega con la práctica constante.'
        ];
    } else if (n.includes('hombro') || n.includes('círculo') || n.includes('circulo') || n.includes('cuello')) {
        pasos = [
            'Siéntate o párate con la espalda recta y los hombros relajados.',
            'Realiza círculos lentos con los hombros hacia atrás, luego hacia adelante.',
            'Mueve la cabeza suavemente de lado a lado sin forzar el cuello.',
            'Si sientes tensión excesiva, reduce el rango de movimiento.'
        ];
    } else if (n.includes('estiramiento') || n.includes('lateral') || n.includes('espalda') || n.includes('relaj')) {
        pasos = [
            'Colócate en una posición cómoda, de pie o sentado.',
            'Realiza el estiramiento suavemente, sin rebotes ni movimientos bruscos.',
            'Mantén cada posición entre 15 y 30 segundos respirando con calma.',
            'Nunca estires hasta sentir dolor; la sensación debe ser de tensión leve.'
        ];
    } else if (n.includes('caminata') || n.includes('marcha') || n.includes('paso') || n.includes('tobillo')) {
        pasos = [
            'Párate cerca de una silla o pared por si necesitas apoyo.',
            'Levanta las rodillas de forma alternada a un ritmo cómodo para ti.',
            'Mantén la espalda erguida y los brazos moviéndose con naturalidad.',
            'Regula tu velocidad según tu nivel de energía del día.'
        ];
    } else if (n.includes('equilibrio') || n.includes('sentadilla')) {
        pasos = [
            'Párate frente a una silla robusta que puedas sujetar si pierdes el equilibrio.',
            'Levanta un pie lentamente y mantén la posición el mayor tiempo posible.',
            'Cambia de pie y repite. Con el tiempo irás mejorando la estabilidad.',
            'No te frustres si al inicio es difícil; el equilibrio mejora con práctica.'
        ];
    } else if (n.includes('yoga') || n.includes('meditaci')) {
        pasos = [
            'Prepara un espacio tranquilo y sin distracciones.',
            'Sigue las posturas del video a tu propio ritmo, sin competir.',
            'La respiración es clave: inhala al estirarte, exhala al relajarte.',
            'Termina la sesión con unos minutos de quietud y gratitud.'
        ];
    } else if (n.includes('brazo') || n.includes('biceps') || n.includes('bíceps') || n.includes('pesas') || n.includes('curl') || n.includes('press') || n.includes('elevaci')) {
        pasos = [
            'Usa pesas ligeras (0.5 a 1 kg). Si no tienes, usa botellas de agua.',
            'Mantén los codos pegados al cuerpo durante todo el movimiento.',
            'Sube el peso en 2 segundos y bájalo en 4 segundos de forma controlada.',
            'Descansa 30 segundos entre cada serie. La forma es más importante que el peso.'
        ];
    }
    return pasos;
}

// Estimación sencilla para ejercicio suave en adultos mayores: unas 3.5 kcal por minuto
function caloriasPorSegundos(segundos: number): number {
    return Math.round((segundos / 60) * 3.5);
}

export default function DetalleEjercicioScreen() {
    const params = useLocalSearchParams();
    const router = useRouter();
    const { p, temaOscuro } = usePaletaVital();
    const { width } = useWindowDimensions();
    const esPantallaGrande = width >= 900;

    const [completado, setCompletado] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [cargando, setCargando] = useState(true);
    const [segundosVistos, setSegundosVistos] = useState(0);
    const [pausado, setPausado] = useState(false);
    const alternarPausa = () => {
        if (!pausado) Speech.stop();
        setPausado(prev => !prev);
    };
    const [seguridadAceptada, setSeguridadAceptada] = useState(!!params.index && params.index !== '0');
    const [detenido, setDetenido] = useState(false);
    const [alarmaVisible, setAlarmaVisible] = useState(false);
    const [esfuerzoVisible, setEsfuerzoVisible] = useState(false);

    const getParamString = (value: string | string[] | undefined): string => {
        if (Array.isArray(value)) return value[0] || '';
        return value || '';
    };

    const routineData = params.routine ? JSON.parse(getParamString(params.routine)) : null;
    const currentIndex = parseInt(getParamString(params.index)) || 0;

    const ejercicio = {
        id: getParamString(params.id),
        nombre: getParamString(params.nombre) || 'Ejercicio',
        descripcion: getParamString(params.descripcion),
        duracion: parseInt(getParamString(params.duracion)) || 60,
        dificultad: getParamString(params.dificultad) || 'Normal',
        url: decodeURIComponent(getParamString(params.url)),
        idVideo: parseInt(getParamString(params.id_video)) || null,
        contraindicaciones: getParamString(params.contraindicaciones),
        fuente: getParamString(params.fuente),
        categoria: getParamString(params.categoria)
    };

    const [condiciones, setCondiciones] = useState<string[]>([]);
    useEffect(() => {
        cargarCondiciones().then(setCondiciones).catch(() => setCondiciones([]));
    }, []);
    const avisoSalud = evaluarEjercicio(ejercicio.categoria, condiciones);
    const pasos = obtenerPasos(ejercicio.nombre);

    const [hablando, setHablando] = useState(false);
    const escucharInstrucciones = () => {
        if (hablando) {
            Speech.stop();
            setHablando(false);
            return;
        }
        const texto = [`${ejercicio.nombre}.`, ...pasos.map((paso, i) => `Paso ${i + 1}. ${paso}`)].join(' ');
        setHablando(true);
        Speech.speak(texto, {
            language: 'es-MX',
            rate: 0.85,
            onDone: () => setHablando(false),
            onStopped: () => setHablando(false),
            onError: () => setHablando(false),
        });
    };
    useEffect(() => () => { Speech.stop(); }, []);

    const registrarSesion = async (completada: boolean, esfuerzo: number | null, comentarios: string | null) => {
        try {
            await fetchSeguro(`${API_URL}/ejercicio-realizado`, {
                method: 'POST',
                body: JSON.stringify({
                    id_video: ejercicio.idVideo,
                    nombre_ejercicio: ejercicio.nombre,
                    duracion_segundos: Math.round(segundosVistos),
                    calorias_quemadas: completada ? caloriasPorSegundos(segundosVistos) : null,
                    nivel_esfuerzo: esfuerzo,
                    completado: completada ? 1 : 0,
                    comentarios,
                }),
            });
        } catch (error) {
            console.log('No se pudo registrar la sesión en la BD:', error);
        }
    };

    const detenerEjercicio = () => {
        Speech.stop();
        setDetenido(true);
        setAlarmaVisible(true);
    };

    const terminarDetenido = async (conSintomas: boolean) => {
        await registrarSesion(false, null, conSintomas ? 'Detenida por señal de alarma' : 'Detenida por el usuario');
        setAlarmaVisible(false);
        if (conSintomas) {
            avisar(
                'Descansa y busca ayuda',
                'Siéntate en un lugar seguro y avisa a un familiar. Si tienes dolor en el pecho, falta de aire o te sientes a punto de desmayarte, llama al 911.',
                () => router.back()
            );
        } else {
            router.back();
        }
    };

    const guardarEsfuerzo = async (valor: number) => {
        setEsfuerzoVisible(false);
        await registrarSesion(true, valor, null);
        setCelebrationVisible(true);
    };

    const TIEMPO_MINIMO = Math.max(15, Math.floor(ejercicio.duracion / 3));
    const [celebrationVisible, setCelebrationVisible] = useState(false);

    const irAlSiguiente = () => {
        if (routineData && currentIndex < routineData.exercises.length - 1) {
            const nextIndex = currentIndex + 1;
            const nextExercise = routineData.exercises[nextIndex];
            const nextVideoId = nextExercise.url || getVideoIdForExercise(nextExercise.name);
            router.replace({
                pathname: '/detalle-ejercicio',
                params: {
                    id: (nextIndex + 1).toString(),
                    nombre: nextExercise.name,
                    descripcion: `Parte de la rutina: ${routineData.title}`,
                    duracion: nextExercise.duracion || '300',
                    dificultad: 'Fácil',
                    url: encodeURIComponent(nextVideoId),
                    id_video: nextExercise.id_video || '',
                    fuente: nextExercise.fuente || '',
                    contraindicaciones: nextExercise.contraindicaciones || '',
                    categoria: nextExercise.categoria || '',
                    routine: JSON.stringify(routineData),
                    index: nextIndex.toString()
                }
            });
        } else {
            router.back();
        }
    };

    const handleCompletar = async (forzar = false) => {
        if (!forzar && segundosVistos < TIEMPO_MINIMO) {
            avisar(
                'Tiempo insuficiente', 
                `Para asegurar la efectividad del ejercicio, se requiere una duración mínima de ${TIEMPO_MINIMO} segundos.`);
            return;
        }

        setCompletado(true);
        setEsfuerzoVisible(true);
    };

    const getYouTubeId = (url: string) => {
        if (!url) return null;
        const cleanUrl = url.trim();
        if (cleanUrl.length === 11) return cleanUrl;
        
        const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
        const match = cleanUrl.match(regExp);
        if (match && match[2].length === 11) {
            return match[2];
        }
        
        if (cleanUrl.includes('v=')) return cleanUrl.split('v=')[1].split('&')[0].substring(0, 11);
        if (cleanUrl.includes('youtu.be/')) return cleanUrl.split('youtu.be/')[1].split('?')[0].substring(0, 11);
        if (cleanUrl.includes('embed/')) return cleanUrl.split('embed/')[1].split('?')[0].substring(0, 11);
        
        return null;
    };

    const videoId = getYouTubeId(ejercicio.url) || getVideoIdForExercise(ejercicio.nombre);

    useEffect(() => {
        let interval: any;
        if ((Platform.OS === 'web' || !videoId) && !cargando && seguridadAceptada && !detenido && !pausado) {
            interval = setInterval(() => {
                setSegundosVistos(prev => prev + 1);
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [cargando, videoId, seguridadAceptada, detenido, pausado]);

    useEffect(() => {
        if (!videoId) setCargando(false);
    }, [videoId]);

    const colorAcento = temaOscuro ? T.acento : T.primario;
    const intensidadEstilo = colorIntensidad(ejercicio.dificultad, temaOscuro);

    // En PC (width >= 900) usamos ancho tipo Modo Teatro de YouTube (hasta 1200px)
    const anchoContenedor = esPantallaGrande ? 1200 : T.anchoMax;

    return (
        <SafeAreaView style={styles.safeArea}>
            <StatusBar barStyle="light-content" backgroundColor={T.fondo} />
            
            {/* Cabecera oscura con botón de regreso circular */}
            <View style={styles.topHeader}>
                <View style={[styles.headerInner, { maxWidth: anchoContenedor }]}>
                    <TouchableOpacity
                        onPress={() => {
                            if (router.canGoBack()) {
                                router.back();
                            } else {
                                router.replace('/(tabs)/ejercicios');
                            }
                        }}
                        style={styles.backButton}
                        accessibilityRole="button"
                        accessibilityLabel="Volver"
                    >
                        <Ionicons name="arrow-back" size={26} color="#FFFFFF" />
                    </TouchableOpacity>
                    <Text style={styles.topHeaderTitle} numberOfLines={1}>{ejercicio.nombre}</Text>
                    <View style={{ width: 48 }} />
                </View>
            </View>

            <ScrollView 
                style={styles.container} 
                showsVerticalScrollIndicator={true}
                bounces={true}
                overScrollMode="always"
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={[styles.scrollContent, { flexGrow: 1, paddingBottom: 130 }]}
            >
                <View style={[styles.webContainer, { maxWidth: anchoContenedor }]}>
                    {/* Aviso por enfermedad */}
                    {!!avisoSalud.aviso && (
                        <View
                            style={[styles.avisoSalud, avisoSalud.evitar ? styles.avisoSaludRojo : styles.avisoSaludAmarillo]}
                            accessibilityRole="alert"
                        >
                            <Ionicons
                                name={avisoSalud.evitar ? 'warning' : 'alert-circle'}
                                size={30}
                                color={avisoSalud.evitar ? '#991B1B' : '#854D0E'}
                            />
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.avisoSaludTitulo, { color: avisoSalud.evitar ? '#991B1B' : '#854D0E' }]}>
                                    {avisoSalud.evitar ? 'No recomendado para tu salud' : 'Precaución'}
                                </Text>
                                <Text style={[styles.avisoSaludTexto, { color: avisoSalud.evitar ? '#7F1D1D' : '#713F12' }]}>
                                    {avisoSalud.aviso}
                                </Text>
                            </View>
                        </View>
                    )}

                    {/* Reproductor grande tipo YouTube o aviso previo */}
                    {!seguridadAceptada ? (
                        <View style={[styles.contentSection, { backgroundColor: p.cardBg, borderColor: colorAcento, borderWidth: 2, marginTop: 10, maxWidth: 680, alignSelf: 'center', width: '92%' }]}>
                            <View style={styles.sectionHeader}>
                                <Ionicons name="shield-checkmark" size={30} color={colorAcento} />
                                <Text style={[styles.sectionTitle, { color: p.textoPrincipal }]}>Antes de empezar</Text>
                            </View>
                            <Text style={[styles.sectionText, { color: p.textoPrincipal, fontWeight: '700' }]}>1. Calentamiento (3 a 5 minutos)</Text>
                            <Text style={[styles.sectionText, { color: p.textoSecundario, marginBottom: 12 }]}>
                                Marcha suave en tu lugar, gira los hombros y mueve los tobillos. Ten una silla firme cerca.
                            </Text>
                            {!!ejercicio.contraindicaciones && (
                                <>
                                    <Text style={[styles.sectionText, { color: p.textoPrincipal, fontWeight: '700' }]}>2. No hagas este ejercicio si…</Text>
                                    <Text style={[styles.sectionText, { color: p.textoSecundario, marginBottom: 12 }]}>{ejercicio.contraindicaciones}</Text>
                                </>
                            )}
                            <Text style={[styles.sectionText, { color: temaOscuro ? '#FCA5A5' : '#B91C1C', fontWeight: '800', marginBottom: 4 }]}>
                                {ejercicio.contraindicaciones ? '3' : '2'}. Detente de inmediato si sientes:
                            </Text>
                            {SENALES_ALARMA.map(senal => (
                                <Text key={senal} style={[styles.sectionText, { color: p.textoPrincipal }]}>•  {senal}</Text>
                            ))}
                            <TouchableOpacity
                                style={styles.botonCalente}
                                onPress={() => setSeguridadAceptada(true)}
                                activeOpacity={0.85}
                            >
                                <Text style={{ color: '#FFFFFF', fontSize: 20, fontWeight: '800' }}>Ya calenté, empezar</Text>
                            </TouchableOpacity>
                        </View>
                    ) : detenido ? (
                        <View style={[styles.contentSection, { backgroundColor: p.cardBg, borderColor: p.cardBorder, alignItems: 'center', marginTop: 10 }]}>
                            <Ionicons name="hand-left" size={48} color={temaOscuro ? '#F87171' : '#DC2626'} />
                            <Text style={[styles.sectionTitle, { color: p.textoPrincipal, textAlign: 'center', marginTop: 8 }]}>Ejercicio detenido</Text>
                        </View>
                    ) : videoId ? (
                        <>
                            <View style={[styles.videoCard, esPantallaGrande && styles.videoCardTheater]}>
                                <View style={[styles.videoContainer, esPantallaGrande && styles.videoContainerTheater]}>
                                    <VideoPlayer 
                                        videoId={videoId} 
                                        playing={!pausado}
                                        onEnd={() => { if (!completado) handleCompletar(false); }} 
                                        onProgress={(segundos) => setSegundosVistos(segundos)}
                                        onReady={() => setCargando(false)}
                                    />

                                    {cargando && (
                                        <View style={styles.loadingOverlay}>
                                            <ActivityIndicator size="large" color={T.acento} />
                                            <Text style={styles.loadingText}>Cargando tu video...</Text>
                                        </View>
                                    )}
                                </View>
                            </View>

                            {/* Enlace por si el video no carga */}
                            <TouchableOpacity 
                                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: -8, marginBottom: 20, gap: 8 }}
                                onPress={() => {
                                    if (typeof window !== 'undefined') {
                                        window.open(`https://www.youtube.com/watch?v=${videoId}`, '_blank');
                                    } else {
                                        Linking.openURL(`https://www.youtube.com/watch?v=${videoId}`);
                                    }
                                }}
                            >
                                <Ionicons name="open-outline" size={18} color={T.textoSobreFondoSuave} />
                                <Text style={{ color: T.textoSobreFondoSuave, fontSize: 17, textDecorationLine: 'underline', fontWeight: '600' }}>
                                    ¿Problemas con el video? Ábrelo en YouTube
                                </Text>
                            </TouchableOpacity>
                        </>
                    ) : (
                        <View style={[styles.contentSection, { backgroundColor: p.cardBg, borderColor: colorAcento, alignItems: 'center', marginTop: 10 }]}>
                            <Ionicons name="barbell" size={48} color={colorAcento} style={{ marginBottom: 10 }} />
                            <Text style={[styles.sectionTitle, { color: p.textoPrincipal, textAlign: 'center' }]}>Ejercicio sin video</Text>
                            <Text style={[styles.sectionText, { color: p.textoSecundario, textAlign: 'center', marginTop: 5 }]}>
                                Sigue las instrucciones paso a paso que aparecen más abajo. El temporizador avanzará automáticamente.
                            </Text>
                        </View>
                    )}

                    {/* Debajo del video: en PC se divide en 2 columnas como YouTube (Info a la izquierda, Pasos a la derecha) */}
                    <View style={esPantallaGrande ? styles.columnasPC : undefined}>
                        {/* Columna Izquierda: Título, métricas, descripción y botón completar */}
                        <View style={esPantallaGrande ? styles.columnaIzquierdaPC : undefined}>
                            <View style={styles.heroSection}>
                                <Text style={styles.heroTitle}>{ejercicio.nombre}</Text>
                                
                                <View style={styles.badgesRow}>
                                    <View style={styles.badge}>
                                        <Ionicons name="time" size={20} color={T.acento} />
                                        <Text style={styles.badgeText}>{Math.floor(ejercicio.duracion / 60)} min</Text>
                                    </View>
                                    <View style={[styles.badge, { backgroundColor: intensidadEstilo.fondo, borderColor: 'transparent' }]}>
                                        <Ionicons name="bar-chart" size={20} color={intensidadEstilo.texto} />
                                        <Text style={[styles.badgeText, { color: intensidadEstilo.texto }]}>{textoIntensidad(ejercicio.dificultad)}</Text>
                                    </View>
                                </View>
                            </View>

                            {/* Métricas dinámicas */}
                            <View style={styles.metricsGrid}>
                                <View style={[styles.metricCard, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
                                    <Text style={[styles.metricValue, { color: temaOscuro ? T.acento : T.primarioOscuro }]}>
                                        {ejercicio.duracion >= 60 
                                            ? `${Math.floor(ejercicio.duracion / 60)}:${String(ejercicio.duracion % 60).padStart(2, '0')}`
                                            : `${ejercicio.duracion}s`}
                                    </Text>
                                    <Text style={[styles.metricLabel, { color: p.textoSecundario }]}>Duración</Text>
                                </View>
                                <View style={[styles.metricCard, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
                                    <Text style={[styles.metricValue, { color: temaOscuro ? T.acento : T.primarioOscuro }]}>
                                        {Math.max(5, Math.floor(ejercicio.duracion / 60) * 4)}
                                    </Text>
                                    <Text style={[styles.metricLabel, { color: p.textoSecundario }]}>Cal. estimadas</Text>
                                </View>
                                <View style={[styles.metricCard, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
                                    <Text style={[styles.metricValue, { color: temaOscuro ? '#34D399' : '#059669', fontSize: 22 }]}>
                                        {Math.floor(TIEMPO_MINIMO / 60) > 0 
                                            ? `${Math.floor(TIEMPO_MINIMO / 60)}:${String(TIEMPO_MINIMO % 60).padStart(2, '0')}`
                                            : `${TIEMPO_MINIMO}s`}
                                    </Text>
                                    <Text style={[styles.metricLabel, { color: p.textoSecundario }]}>Mín. requerido</Text>
                                </View>
                            </View>

                            {/* Descripción */}
                            <View style={[styles.contentSection, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
                                <View style={styles.sectionHeader}>
                                    <Ionicons name="information-circle" size={28} color={colorAcento} />
                                    <Text style={[styles.sectionTitle, { color: p.textoPrincipal }]}>¿De qué trata?</Text>
                                </View>
                                <Text style={[styles.sectionText, { color: p.textoSecundario }]}>
                                    {ejercicio.descripcion || 'Este ejercicio está cuidadosamente diseñado para cuidar tus articulaciones y mejorar tu calidad de vida diaria.'}
                                </Text>
                                {!!ejercicio.fuente && (
                                    <Text style={[styles.sectionText, { color: p.textoSecundario, fontStyle: 'italic', marginTop: 8 }]}>
                                        Fuente: {ejercicio.fuente}
                                    </Text>
                                )}
                            </View>

                            {/* Precauciones */}
                            <View style={styles.warningCard}>
                                <View style={styles.warningHeader}>
                                    <Ionicons name="warning" size={28} color={T.aviso.icono} />
                                    <Text style={styles.warningTitle}>Precaución Importante</Text>
                                </View>
                                <Text style={styles.warningText}>
                                    Si en algún momento sientes dolor agudo o mareos, detén el ejercicio inmediatamente. Siempre escucha a tu cuerpo.
                                </Text>
                            </View>
                        </View>

                        {/* Columna Derecha: Instrucciones paso a paso y botón completar */}
                        <View style={esPantallaGrande ? styles.columnaDerechaPC : undefined}>
                            <View style={[styles.contentSection, { backgroundColor: p.cardBg, borderColor: p.cardBorder }]}>
                                <View style={styles.sectionHeader}>
                                    <Ionicons name="list" size={28} color={colorAcento} />
                                    <Text style={[styles.sectionTitle, { color: p.textoPrincipal, flex: 1 }]}>Instrucciones paso a paso</Text>
                                </View>
                                <TouchableOpacity
                                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 56, borderRadius: 14, borderWidth: 2, borderColor: colorAcento, backgroundColor: p.pillBg, marginBottom: 14 }}
                                    onPress={escucharInstrucciones}
                                    accessibilityLabel={hablando ? 'Detener la lectura' : 'Escuchar las instrucciones'}
                                >
                                    <Ionicons name={hablando ? 'volume-mute' : 'volume-high'} size={28} color={colorAcento} />
                                    <Text style={{ fontSize: 19, fontWeight: '800', color: colorAcento }}>
                                        {hablando ? 'Detener lectura' : 'Escuchar instrucciones'}
                                    </Text>
                                </TouchableOpacity>
                                
                                <View style={styles.stepsContainer}>
                                    {pasos.map((paso, index) => (
                                        <View key={index} style={styles.stepItem}>
                                            <View style={[styles.stepNumberCircle, { backgroundColor: p.pillBg }]}>
                                                <Text style={[styles.stepNumberText, { color: colorAcento }]}>{index + 1}</Text>
                                            </View>
                                            <Text style={[styles.stepText, { color: p.textoSecundario }]}>{paso}</Text>
                                        </View>
                                    ))}
                                </View>
                            </View>

                            {seguridadAceptada && !detenido && (
                                <>
                                    <TouchableOpacity 
                                        style={[
                                            styles.mainButton, 
                                            completado && styles.mainButtonSuccess,
                                            (!completado && segundosVistos < TIEMPO_MINIMO) && { opacity: 0.85 }
                                        ]}
                                        onPress={() => {
                                            if (completado) {
                                                if (routineData) irAlSiguiente();
                                                else if (router.canGoBack()) router.back();
                                                else router.replace('/(tabs)/ejercicios');
                                            } else {
                                                handleCompletar(false);
                                            }
                                        }}
                                        activeOpacity={0.8}
                                    >
                                        <LinearGradient
                                            colors={completado ? ['#059669', '#10B981'] : (segundosVistos < TIEMPO_MINIMO ? ['#475569', '#64748B'] : [T.primario, '#1D4ED8'])}
                                            style={styles.buttonGradient}
                                        >
                                            <Ionicons 
                                                name={completado ? "checkmark-circle" : (segundosVistos < TIEMPO_MINIMO ? "time-outline" : (routineData ? "arrow-forward-circle" : "checkmark-done-circle"))} 
                                                size={28} 
                                                color="#FFFFFF" 
                                            />
                                            <Text style={styles.mainButtonText}>
                                                {completado
                                                    ? (routineData && currentIndex < routineData.exercises.length - 1 ? 'Siguiente ejercicio' : 'Ejercicio completado')
                                                    : segundosVistos < TIEMPO_MINIMO 
                                                        ? `Tiempo restante (${TIEMPO_MINIMO - segundosVistos}s)`
                                                        : (routineData ? 'Siguiente ejercicio' : 'Marcar como completado')
                                                }
                                            </Text>
                                        </LinearGradient>
                                    </TouchableOpacity>

                                    {!completado && segundosVistos < TIEMPO_MINIMO && (
                                        <TouchableOpacity 
                                            style={{ marginTop: 15, alignItems: 'center', marginBottom: 20 }}
                                            onPress={() => handleCompletar(true)}
                                        >
                                            <Text style={{ color: T.textoSobreFondoSuave, fontSize: 18, textDecorationLine: 'underline', fontWeight: '600' }}>
                                                Ya terminé (Saltar temporizador)
                                            </Text>
                                        </TouchableOpacity>
                                    )}
                                </>
                            )}
                        </View>
                    </View>
                </View>
            </ScrollView>

            {/* Botón de paro: siempre visible mientras el ejercicio está en curso */}
            {seguridadAceptada && !detenido && !completado && (
                <View style={styles.barraDetener}>
                    {pausado && (
                        <Text style={styles.textoPausa} accessibilityLiveRegion="polite">
                            En pausa. Descansa y toca «Continuar» cuando estés listo.
                        </Text>
                    )}
                    <View style={[styles.filaBotonesControl, { maxWidth: anchoContenedor }]}>
                        <TouchableOpacity
                            style={[styles.botonPausa, pausado && styles.botonContinuar]}
                            onPress={alternarPausa}
                            accessibilityRole="button"
                            accessibilityLabel={pausado ? 'Continuar el ejercicio' : 'Pausar el ejercicio'}
                        >
                            <Ionicons name={pausado ? 'play-circle' : 'pause-circle'} size={34} color="#FFFFFF" />
                            <Text style={styles.botonDetenerTexto}>{pausado ? 'Continuar' : 'Pausa'}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.botonDetener, { flex: 1, width: 'auto' }]}
                            onPress={detenerEjercicio}
                            accessibilityRole="button"
                            accessibilityLabel="Detener el ejercicio"
                        >
                            <Ionicons name="stop-circle" size={34} color="#FFFFFF" />
                            <Text style={styles.botonDetenerTexto}>DETENER</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            )}

            {/* Modal de señales de alarma al detener */}
            <Modal visible={alarmaVisible} transparent animationType="fade">
                <View style={styles.celebrationOverlay}>
                    <View style={[styles.celebrationCard, { backgroundColor: p.modalBg, borderColor: p.cardBorder, borderWidth: 1, padding: 24 }]}>
                        <Ionicons name="alert-circle" size={56} color="#DC2626" style={{ alignSelf: 'center' }} />
                        <Text style={[styles.celebrationTitle, { color: p.textoPrincipal }]}>¿Cómo te sientes?</Text>
                        <Text style={[styles.sectionText, { color: p.textoSecundario, marginBottom: 8 }]}>¿Tienes alguno de estos síntomas?</Text>
                        {SENALES_ALARMA.map(senal => (
                            <Text key={senal} style={[styles.sectionText, { color: p.textoPrincipal }]}>•  {senal}</Text>
                        ))}
                        <TouchableOpacity
                            style={[styles.botonDetener, { marginTop: 18 }]}
                            onPress={() => terminarDetenido(true)}
                        >
                            <Text style={styles.botonDetenerTexto}>Sí, me siento mal</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.botonDetener, { backgroundColor: '#475569', marginTop: 12 }]}
                            onPress={() => terminarDetenido(false)}
                        >
                            <Text style={styles.botonDetenerTexto}>No, solo quiero terminar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Modal de esfuerzo percibido + enfriamiento al completar */}
            <Modal visible={esfuerzoVisible} transparent animationType="fade">
                <View style={styles.celebrationOverlay}>
                    <View style={[styles.celebrationCard, { backgroundColor: p.modalBg, borderColor: p.cardBorder, borderWidth: 1, padding: 24 }]}>
                        <Text style={[styles.celebrationTitle, { color: p.textoPrincipal }]}>¿Qué tan pesado fue?</Text>
                        <Text style={[styles.sectionText, { color: p.textoSecundario, textAlign: 'center', marginBottom: 12 }]}>
                            0 es nada de esfuerzo y 10 es el máximo que puedes dar.
                        </Text>
                        <View style={styles.gridEsfuerzo}>
                            {ESCALA_ESFUERZO.map(e => (
                                <TouchableOpacity
                                    key={e.valor}
                                    style={[styles.botonEsfuerzo, { borderColor: p.boxBorder, backgroundColor: e.valor >= 7 ? '#FEE2E2' : e.valor >= 5 ? '#FEF3C7' : '#DCFCE7' }]}
                                    onPress={() => guardarEsfuerzo(e.valor)}
                                >
                                    <Text style={styles.botonEsfuerzoNumero}>{e.valor}</Text>
                                    <Text style={styles.botonEsfuerzoTexto}>{e.texto}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <Text style={[styles.sectionText, { color: p.textoPrincipal, marginTop: 14, fontWeight: '700' }]}>
                            Enfriamiento: camina despacio 2 a 3 minutos y respira profundo antes de sentarte.
                        </Text>
                    </View>
                </View>
            </Modal>

            {/* Modal de Video Pantalla Completa */}
            <Modal
                visible={modalVisible}
                transparent={false}
                animationType="slide"
                onRequestClose={() => setModalVisible(false)}
            >
                <SafeAreaView style={styles.fullscreenContainer}>
                    <TouchableOpacity 
                        style={styles.closeFullscreenBtn}
                        onPress={() => setModalVisible(false)}
                    >
                        <Ionicons name="close" size={32} color="#FFFFFF" />
                    </TouchableOpacity>
                    {Platform.OS === 'web' ? (
                        <iframe
                            src={`https://www.youtube.com/embed/${videoId}?playsinline=1`}
                            style={{ width: '100%', height: '100%', border: 'none' }}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                        />
                    ) : (
                        <WebView
                            style={styles.fullscreenVideo}
                            javaScriptEnabled={true}
                            domStorageEnabled={true}
                            allowsFullscreenVideo={true}
                            source={{ uri: `https://www.youtube.com/embed/${videoId}?playsinline=1` }}
                        />
                    )}
                </SafeAreaView>
            </Modal>

            {/* Modal de Celebración */}
            <Modal
                visible={celebrationVisible}
                transparent={true}
                animationType="fade"
            >
                <View style={styles.celebrationOverlay}>
                    <View style={[styles.celebrationCard, { backgroundColor: p.modalBg, borderColor: p.cardBorder, borderWidth: 1 }]}>
                        <LinearGradient
                            colors={['#059669', '#10B981']}
                            style={styles.celebrationHeader}
                        >
                            <Ionicons name="trophy" size={80} color="#FFFFFF" />
                        </LinearGradient>
                        
                        <View style={styles.celebrationContent}>
                            <Text style={[styles.celebrationTitle, { color: p.textoPrincipal }]}>¡Excelente Trabajo!</Text>
                            <Text style={[styles.celebrationSubtitle, { color: p.textoSecundario }]}>
                                Has completado: {ejercicio.nombre}
                            </Text>
                            
                            <View style={styles.statsRow}>
                                <View style={styles.miniStat}>
                                    <Text style={styles.miniStatValue}>+{Math.round(segundosVistos / 60)}</Text>
                                    <Text style={[styles.miniStatLabel, { color: p.textoSecundario }]}>Min</Text>
                                </View>
                                <View style={styles.miniStat}>
                                    <Text style={styles.miniStatValue}>+{caloriasPorSegundos(segundosVistos)}</Text>
                                    <Text style={[styles.miniStatLabel, { color: p.textoSecundario }]}>Kcal</Text>
                                </View>
                            </View>

                            <TouchableOpacity 
                                style={styles.continueButton}
                                onPress={() => {
                                    setCelebrationVisible(false);
                                    irAlSiguiente();
                                }}
                            >
                                <Text style={styles.continueButtonText}>
                                    {routineData && currentIndex < routineData.exercises.length - 1 
                                        ? 'Siguiente Ejercicio' 
                                        : 'Finalizar Rutina'}
                                </Text>
                                <Ionicons name="arrow-forward" size={24} color="#FFFFFF" />
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    avisoSalud: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 2, borderRadius: 16, padding: 16, marginHorizontal: 20, marginTop: 10, marginBottom: 6 },
    avisoSaludRojo: { backgroundColor: '#FEE2E2', borderColor: '#DC2626' },
    avisoSaludAmarillo: { backgroundColor: '#FEF9C3', borderColor: '#CA8A04' },
    avisoSaludTitulo: { fontSize: 20, fontWeight: '800', marginBottom: 4 },
    avisoSaludTexto: { fontSize: 18, fontWeight: '600', lineHeight: 26 },
    filaBotonesControl: { flexDirection: 'row', gap: 12, width: '100%', alignSelf: 'center' },
    botonPausa: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
        minHeight: 64, borderRadius: 18, backgroundColor: T.primario,
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    botonContinuar: { backgroundColor: '#047857' },
    textoPausa: { fontSize: 19, fontWeight: '700', color: '#FFFFFF', textAlign: 'center', marginBottom: 10 },
    barraDetener: {
        paddingHorizontal: 20,
        paddingVertical: 12,
        backgroundColor: T.fondo,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.12)',
    },
    botonDetener: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        backgroundColor: '#DC2626',
        borderRadius: 16,
        minHeight: 64,
        width: '100%',
        alignSelf: 'center',
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    botonDetenerTexto: {
        color: '#FFFFFF',
        fontSize: 22,
        fontWeight: '800',
    },
    botonCalente: {
        backgroundColor: T.primario,
        borderRadius: 16,
        minHeight: 60,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 18,
        ...Platform.select({
            web: { cursor: 'pointer', boxShadow: '0 6px 20px rgba(37,99,235,0.35)' } as any,
        }),
    },
    gridEsfuerzo: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        justifyContent: 'center',
    },
    botonEsfuerzo: {
        width: 84,
        minHeight: 64,
        borderRadius: 12,
        borderWidth: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 4,
    },
    botonEsfuerzoNumero: {
        fontSize: 24,
        fontWeight: '800',
        color: '#1E293B',
    },
    botonEsfuerzoTexto: {
        fontSize: 18,
        fontWeight: '600',
        color: '#334155',
        textAlign: 'center',
    },
    safeArea: {
        flex: 1,
        backgroundColor: T.fondo,
        ...Platform.select({
            web: {
                backgroundImage: `linear-gradient(180deg, ${T.fondoClaro} 0%, ${T.fondo} 55%)`,
            } as any,
        }),
    },
    topHeader: {
        paddingHorizontal: 20,
        paddingVertical: 14,
        backgroundColor: 'transparent',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.12)',
    },
    headerInner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        alignSelf: 'center',
    },
    backButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.12)',
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    topHeaderTitle: {
        fontSize: 22,
        fontWeight: '800',
        color: '#FFFFFF',
        flex: 1,
        textAlign: 'center',
        marginHorizontal: 10,
    },
    container: {
        flex: 1,
    },
    scrollContent: {
        paddingTop: 14,
        paddingBottom: 40,
    },
    webContainer: {
        width: '100%',
        alignSelf: 'center',
    },
    videoCard: {
        marginHorizontal: 20,
        borderRadius: 24,
        overflow: 'hidden',
        backgroundColor: '#000000',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.15)',
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.25,
                shadowRadius: 16,
            },
            android: {
                elevation: 8,
            },
            web: {
                boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
            }
        }),
        marginBottom: 18,
    },
    videoCardTheater: {
        borderRadius: 20,
    },
    videoContainer: {
        width: '100%',
        aspectRatio: 16 / 9,
        position: 'relative',
    },
    videoContainerTheater: {
        maxHeight: 620,
    },
    columnasPC: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
    },
    columnaIzquierdaPC: {
        flex: 1,
    },
    columnaDerechaPC: {
        flex: 1,
    },
    loadingOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: '#0F172A',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 5,
    },
    loadingText: {
        marginTop: 12,
        color: '#F8FAFC',
        fontSize: 18,
        fontWeight: '600',
    },
    heroSection: {
        paddingHorizontal: 20,
        marginBottom: 20,
    },
    heroTitle: {
        fontSize: 30,
        fontWeight: '900',
        color: '#FFFFFF',
        marginBottom: 14,
        lineHeight: 36,
    },
    badgesRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(96,165,250,0.18)',
        borderWidth: 1,
        borderColor: 'rgba(96,165,250,0.35)',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 16,
        gap: 8,
    },
    badgeText: {
        fontSize: 18,
        fontWeight: '700',
        color: T.acento,
    },
    metricsGrid: {
        flexDirection: 'row',
        paddingHorizontal: 20,
        gap: 12,
        marginBottom: 20,
    },
    metricCard: {
        flex: 1,
        padding: 18,
        borderRadius: T.radio,
        alignItems: 'center',
        borderWidth: 1,
    },
    metricValue: {
        fontSize: 30,
        fontWeight: '900',
        marginBottom: 4,
    },
    metricLabel: {
        fontSize: 17,
        fontWeight: '600',
        textAlign: 'center',
    },
    contentSection: {
        marginHorizontal: 20,
        padding: 22,
        borderRadius: T.radio,
        marginBottom: 16,
        borderWidth: 1,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 14,
        gap: 10,
    },
    sectionTitle: {
        fontSize: 22,
        fontWeight: '800',
    },
    sectionText: {
        fontSize: 18,
        lineHeight: 28,
        fontWeight: '400',
    },
    stepsContainer: {
        marginTop: 8,
    },
    stepItem: {
        flexDirection: 'row',
        marginBottom: 18,
    },
    stepNumberCircle: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 14,
        marginTop: 2,
    },
    stepNumberText: {
        fontSize: 18,
        fontWeight: '800',
    },
    stepText: {
        flex: 1,
        fontSize: 18,
        lineHeight: 28,
    },
    warningCard: {
        backgroundColor: T.aviso.fondo,
        marginHorizontal: 20,
        padding: 20,
        borderRadius: T.radio,
        marginBottom: 22,
        borderWidth: 1.5,
        borderColor: T.aviso.borde,
    },
    warningHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
        gap: 10,
    },
    warningTitle: {
        fontSize: 20,
        fontWeight: '800',
        color: T.aviso.texto,
    },
    warningText: {
        fontSize: 18,
        color: T.aviso.texto,
        lineHeight: 26,
        fontWeight: '600',
    },
    celebrationOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.75)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    celebrationCard: {
        width: '100%',
        maxWidth: 420,
        borderRadius: 28,
        overflow: 'hidden',
        alignItems: 'center',
        elevation: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.35,
        shadowRadius: 20,
    },
    celebrationHeader: {
        width: '100%',
        paddingVertical: 40,
        alignItems: 'center',
    },
    celebrationContent: {
        padding: 32,
        alignItems: 'center',
        width: '100%',
    },
    celebrationTitle: {
        fontSize: 28,
        fontWeight: '900',
        textAlign: 'center',
        marginBottom: 8,
    },
    celebrationSubtitle: {
        fontSize: 18,
        textAlign: 'center',
        marginBottom: 24,
    },
    statsRow: {
        flexDirection: 'row',
        gap: 32,
        marginBottom: 32,
    },
    miniStat: {
        alignItems: 'center',
    },
    miniStatValue: {
        fontSize: 24,
        fontWeight: '900',
        color: '#10B981',
    },
    miniStatLabel: {
        fontSize: 18,
        fontWeight: '700',
    },
    continueButton: {
        backgroundColor: '#059669',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 18,
        paddingHorizontal: 32,
        borderRadius: 20,
        width: '100%',
        gap: 12,
    },
    continueButtonText: {
        color: '#FFFFFF',
        fontSize: 18,
        fontWeight: '800',
    },
    mainButton: {
        marginHorizontal: 20,
        borderRadius: T.radio,
        overflow: 'hidden',
        ...Platform.select({
            ios: {
                shadowColor: '#2563EB',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.25,
                shadowRadius: 16,
            },
            android: {
                elevation: 6,
            },
            web: {
                boxShadow: '0 6px 20px rgba(37, 99, 235, 0.35)',
                cursor: 'pointer',
            } as any
        }),
    },
    mainButtonSuccess: {
        shadowColor: '#059669',
    },
    buttonGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 20,
        paddingHorizontal: 24,
        gap: 12,
    },
    mainButtonText: {
        color: '#FFFFFF',
        fontSize: 20,
        fontWeight: '800',
    },
    fullscreenContainer: {
        flex: 1,
        backgroundColor: '#000000',
    },
    fullscreenVideo: {
        flex: 1,
    },
    closeFullscreenBtn: {
        position: 'absolute',
        top: 40,
        left: 20,
        zIndex: 20,
        backgroundColor: 'rgba(255,255,255,0.2)',
        padding: 12,
        borderRadius: 20,
    },
});