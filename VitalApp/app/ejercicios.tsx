import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    TextInput,
    Platform,
    Image
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from '../constants/config';
import { fetchSeguro } from '../utils/api';
import { textoIntensidad, colorIntensidad, textoDuracion } from '../utils/textos';
import { evaluarEjercicio, cargarCondiciones as cargarCondicionesUsuario, resumenCondiciones } from '../utils/condiciones';
import MenuInferior from '../components/MenuInferior';
import { getVideoIdForExercise } from '../constants/exercises';
import { PantallaCompleta, Columna } from '../components/hero';
import { T } from '../constants/tema';

interface Ejercicio {
    id: number;
    nombre: string;
    descripcion: string;
    duracion: number;
    dificultad: string;
    categoria: string;
    url?: string;
    contraindicaciones?: string;
    fuente?: string;
    bloqueado?: boolean;
    nivelRequerido?: number;
}

export default function EjerciciosScreen() {
    const [ejercicios, setEjercicios] = useState<Ejercicio[]>([]);
    const [filtrados, setFiltrados] = useState<Ejercicio[]>([]);
    const [busqueda, setBusqueda] = useState('');
    const [cargando, setCargando] = useState(true);
    const [userConditions, setUserConditions] = useState<string[]>([]);
    const [showOnlyRecommended, setShowOnlyRecommended] = useState(false);
    const [avisoNivel, setAvisoNivel] = useState<{ requiereValoracion: boolean; mensaje: string } | null>(null);
    const router = useRouter();

    useEffect(() => {
        cargarEjercicios();
        cargarCondiciones();
    }, []);

    const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('Todas');

    const categorias = ['Todas', 'Cardio', 'Zumba', 'Baile', 'Fuerza', 'Flexibilidad', 'Equilibrio', 'Movilidad', 'Silla', 'Relajación', 'Respiración', 'Pilates', 'Yoga'];

    useEffect(() => {
        let filtradosTemp = ejercicios;

        if (busqueda.trim() !== '') {
            filtradosTemp = filtradosTemp.filter(e =>
                e.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
                e.categoria.toLowerCase().includes(busqueda.toLowerCase())
            );
        }

        if (categoriaSeleccionada !== 'Todas') {
            filtradosTemp = filtradosTemp.filter(e =>
                e.categoria.toLowerCase() === categoriaSeleccionada.toLowerCase()
            );
        }

        setFiltrados(filtradosTemp);
    }, [busqueda, categoriaSeleccionada, ejercicios]);

    const cargarCondiciones = async () => {
        setUserConditions(await cargarCondicionesUsuario());
    };

    const cargarEjercicios = async () => {
        try {
            const userId = await AsyncStorage.getItem('userId');
            const response = await fetchSeguro(`${API_URL}/exercises/user/${userId}`);
            const data = await response.json();

            if (data.requiere_valoracion) {
                setAvisoNivel({ requiereValoracion: true, mensaje: 'Antes de ver ejercicios necesitamos conocer tu nivel. Responde la valoración inicial.' });
            } else if (data.nivel === 0) {
                setAvisoNivel({ requiereValoracion: false, mensaje: data.message });
            } else {
                setAvisoNivel(null);
            }

            const ejerciciosMapeados = (data.exercises || []).map((e: any) => ({
                id: e.id_video || e.id,
                nombre: e.nombre_video || e.nombre,
                descripcion: e.descripcion,
                duracion: e.duracion_min ? e.duracion_min * 60 : (e.duracion || 0),
                dificultad: e.dificultad,
                categoria: e.categoria || 'Variado',
                url: e.link_video || e.url || '',
                contraindicaciones: e.contraindicaciones || '',
                fuente: e.fuente_documental || '',
                bloqueado: e.bloqueado || false,
                nivelRequerido: e.nivel_funcional || 1
            }));

            setEjercicios(ejerciciosMapeados);
            setFiltrados(ejerciciosMapeados);
        } catch (error) {
            console.error('Error:', error);
            setEjercicios([]);
            setFiltrados([]);
        } finally {
            setCargando(false);
        }
    };

    const verDetalle = (ejercicio: Ejercicio) => {
        if (ejercicio.bloqueado) return;
        router.push({
            pathname: '/detalle-ejercicio',
            params: {
                id: ejercicio.id.toString(),
                nombre: ejercicio.nombre,
                descripcion: ejercicio.descripcion || 'Sin descripción',
                duracion: ejercicio.duracion.toString(),
                dificultad: ejercicio.dificultad,
                url: encodeURIComponent(ejercicio.url || ''),
                id_video: ejercicio.id.toString(),
                contraindicaciones: ejercicio.contraindicaciones || '',
                fuente: ejercicio.fuente || '',
                categoria: ejercicio.categoria || ''
            }
        });
    };

    const getVideoId = (ejercicio: Ejercicio): string => {
        const url = ejercicio.url || '';
        if (url) {
            if (url.includes('v=')) return url.split('v=')[1].split('&')[0].substring(0, 11);
            if (url.includes('youtu.be/')) return url.split('youtu.be/')[1].split('?')[0].substring(0, 11);
            if (url.includes('embed/')) return url.split('embed/')[1].split('?')[0].substring(0, 11);
        }
        return getVideoIdForExercise(ejercicio.nombre);
    };

    const getCategoryIcon = (categoria: string) => {
        switch ((categoria || '').toLowerCase()) {
            case 'cardio': return 'heart-outline';
            case 'zumba': return 'musical-notes-outline';
            case 'baile': return 'musical-note-outline';
            case 'fuerza': return 'barbell-outline';
            case 'flexibilidad': return 'body-outline';
            case 'estiramiento': return 'leaf-outline';
            case 'equilibrio': return 'accessibility-outline';
            case 'movilidad': return 'walk-outline';
            case 'respiracion': return 'leaf-outline';
            case 'piernas': return 'walk-outline';
            case 'abdominales': return 'body-outline';
            case 'silla': return 'person-outline';
            default: return 'fitness-outline';
        }
    };

    const conditionSummary = userConditions.length > 0
        ? resumenCondiciones(userConditions)
        : 'Ninguna condición registrada';

    const getNivelLabel = (nivel: number) => {
        switch (nivel) {
            case 1: return 'Nivel 1 — Riesgo alto';
            case 2: return 'Nivel 2 — Riesgo medio';
            case 3: return 'Nivel 3 — Riesgo bajo';
            default: return `Nivel ${nivel}`;
        }
    };

    const getExerciseAdvice = (ejercicio: Ejercicio) => evaluarEjercicio(ejercicio.categoria, userConditions);

    const getDificultadColor = (dificultad: string) => {
        const c = colorIntensidad(dificultad, false);
        return { bg: c.fondo, text: c.texto };
    };

    const visibleEjercicios = showOnlyRecommended
        ? filtrados.filter((ej) => !evaluarEjercicio(ej.categoria, userConditions).evitar)
        : filtrados;

    if (cargando) {
        return (
            <PantallaCompleta menu={<MenuInferior />}>
                <View style={styles.centeredContainer}>
                    <ActivityIndicator size="large" color={T.acento} />
                    <Text style={styles.loadingText}>Preparando tus rutinas...</Text>
                </View>
            </PantallaCompleta>
        );
    }

    return (
        <PantallaCompleta menu={<MenuInferior />}>
            <Columna>
                {/* Cabecera integrada al estilo de Inicio */}
                <View style={styles.headerTop}>
                    <View style={styles.headerTitleGroup}>
                        <TouchableOpacity 
                            onPress={() => router.push('/home')} 
                            style={styles.backButton}
                            accessibilityRole="button"
                            accessibilityLabel="Volver al inicio"
                        >
                            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                        </TouchableOpacity>
                        <Text style={styles.headerTitle}>
                            Explorar <Text style={{ color: T.acento }}>Ejercicios</Text>
                        </Text>
                    </View>
                    <View style={styles.countBadge}>
                        <Text style={styles.countText}>
                            {visibleEjercicios.length} {visibleEjercicios.length === 1 ? 'ejercicio' : 'ejercicios'}
                        </Text>
                    </View>
                </View>

                {/* Banner de condiciones médicas */}
                <View style={styles.conditionBanner}>
                    <Ionicons name="shield-checkmark-outline" size={22} color={T.acento} />
                    <Text style={styles.conditionBannerText}>
                        {userConditions.length > 0 
                            ? `Condiciones registradas: ${conditionSummary}` 
                            : 'Marca tus condiciones en «Mi salud» para ver recomendaciones y ejercicios no recomendados.'}
                    </Text>
                </View>
                
                {/* Buscador */}
                <View style={styles.searchContainer}>
                    <Ionicons name="search" size={24} color="#475569" style={styles.searchIcon} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Buscar por nombre o categoría..."
                        placeholderTextColor="#64748B"
                        value={busqueda}
                        onChangeText={setBusqueda}
                        clearButtonMode="while-editing"
                    />
                </View>

                {/* Filtro de Categorías */}
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.categoryScroll}
                    contentContainerStyle={styles.categoryContent}
                >
                    {categorias.map((cat) => {
                        const activa = categoriaSeleccionada === cat;
                        return (
                            <TouchableOpacity
                                key={cat}
                                style={[
                                    styles.categoryChip,
                                    activa && styles.categoryChipActive
                                ]}
                                onPress={() => setCategoriaSeleccionada(cat)}
                            >
                                <Text style={[
                                    styles.categoryChipText,
                                    activa && styles.categoryChipTextActive
                                ]}>
                                    {cat}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>

                {/* Botón de filtro de seguridad */}
                <View style={styles.recommendToggleRow}>
                    <TouchableOpacity
                        style={[
                            styles.recommendToggle,
                            showOnlyRecommended && styles.recommendToggleActive,
                        ]}
                        onPress={() => setShowOnlyRecommended((prev) => !prev)}
                    >
                        <Ionicons
                            name={showOnlyRecommended ? 'eye' : 'eye-off'}
                            size={20}
                            color="#FFFFFF"
                        />
                        <Text style={styles.recommendToggleText}>
                            {showOnlyRecommended ? 'Mostrar todos' : 'Ocultar no recomendados'}
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Contenido principal: Aviso / Vacío / Rejilla de Tarjetas */}
                {avisoNivel ? (
                    <View style={styles.emptyContainer}>
                        <View style={styles.emptyIconCircle}>
                            <Ionicons name={avisoNivel.requiereValoracion ? 'clipboard-outline' : 'medkit-outline'} size={54} color={T.acento} />
                        </View>
                        <Text style={styles.emptyText}>
                            {avisoNivel.requiereValoracion ? 'Falta tu valoración' : 'Consulta a tu médico'}
                        </Text>
                        <Text style={styles.emptySubtext}>{avisoNivel.mensaje}</Text>
                        <TouchableOpacity
                            style={styles.primaryButton}
                            onPress={() => router.push('/valoracion')}
                        >
                            <Text style={styles.primaryButtonText}>
                                {avisoNivel.requiereValoracion ? 'Hacer la valoración' : 'Repetir la valoración'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                ) : visibleEjercicios.length === 0 ? (
                    <View style={styles.emptyContainer}>
                        <View style={styles.emptyIconCircle}>
                            <Ionicons name="search-outline" size={54} color={T.acento} />
                        </View>
                        <Text style={styles.emptyText}>No encontramos nada</Text>
                        <Text style={styles.emptySubtext}>Prueba buscando con otras palabras o cambia de categoría</Text>
                    </View>
                ) : (
                    <View style={styles.grid}>
                        {visibleEjercicios.map((ejercicio) => {
                            const videoId = getVideoId(ejercicio);
                            const thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : null;
                            const estaBloqueado = ejercicio.bloqueado === true;

                            return (
                                <TouchableOpacity
                                    key={ejercicio.id}
                                    style={[styles.tarjetaEjercicio, estaBloqueado && styles.tarjetaBloqueada]}
                                    onPress={() => verDetalle(ejercicio)}
                                    activeOpacity={estaBloqueado ? 1 : 0.92}
                                >
                                    {thumbnailUrl && (
                                        <View style={styles.thumbnailContainer}>
                                            <Image
                                                source={{ uri: thumbnailUrl }}
                                                style={[styles.thumbnailImage, estaBloqueado && { opacity: 0.35 }]}
                                                resizeMode="cover"
                                            />
                                            {estaBloqueado ? (
                                                <View style={styles.lockOverlay}>
                                                    <View style={styles.lockCircle}>
                                                        <Ionicons name="lock-closed" size={32} color="#FFFFFF" />
                                                    </View>
                                                </View>
                                            ) : (
                                                <View style={styles.playOverlay}>
                                                    <View style={styles.playButton}>
                                                        <Ionicons name="play" size={30} color="#FFFFFF" />
                                                    </View>
                                                </View>
                                            )}
                                            <View style={styles.durationBadge}>
                                                <Ionicons name="time-outline" size={14} color="#FFFFFF" />
                                                <Text style={styles.durationBadgeText}>
                                                    {Math.round(ejercicio.duracion / 60)} min
                                                </Text>
                                            </View>
                                            <View style={styles.categoryBadge}>
                                                <Ionicons name={getCategoryIcon(ejercicio.categoria)} size={14} color="#FFFFFF" />
                                                <Text style={styles.categoryBadgeText}>{ejercicio.categoria}</Text>
                                            </View>
                                        </View>
                                    )}

                                    <View style={[styles.cardContent, estaBloqueado && { opacity: 0.6 }]}>
                                        <View style={styles.tarjetaHeader}>
                                            <View style={styles.tarjetaIconContainer}>
                                                <Ionicons
                                                    name={estaBloqueado ? 'lock-closed' : getCategoryIcon(ejercicio.categoria)}
                                                    size={26}
                                                    color={estaBloqueado ? '#64748B' : T.primario}
                                                />
                                            </View>
                                            <View style={styles.tarjetaInfo}>
                                                <Text style={[styles.ejercicioNombre, estaBloqueado && { color: '#64748B' }]} numberOfLines={2}>
                                                    {ejercicio.nombre}
                                                </Text>
                                                <Text style={styles.ejercicioDescripcion} numberOfLines={2}>
                                                    {ejercicio.descripcion}
                                                </Text>
                                            </View>
                                        </View>

                                        {estaBloqueado && (
                                            <View style={styles.lockedBanner}>
                                                <Ionicons name="lock-closed" size={20} color="#854D0E" />
                                                <Text style={styles.lockedBannerText}>
                                                    Requiere {getNivelLabel(ejercicio.nivelRequerido || 2)}. Mejora tu nivel para desbloquear.
                                                </Text>
                                            </View>
                                        )}
                                        
                                        {!estaBloqueado && (() => {
                                            const { aviso, evitar } = getExerciseAdvice(ejercicio);
                                            if (!aviso) return null;
                                            return evitar ? (
                                                <View style={[styles.warningBanner, { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' }]}>
                                                    <Ionicons name="warning-outline" size={22} color="#991B1B" />
                                                    <Text style={styles.warningText}>{aviso}</Text>
                                                </View>
                                            ) : (
                                                <View style={[styles.warningBanner, { backgroundColor: '#FEF9C3', borderColor: '#FACC15' }]}>
                                                    <Ionicons name="alert-circle-outline" size={22} color="#854D0E" />
                                                    <Text style={[styles.warningText, { color: '#713F12' }]}>{aviso}</Text>
                                                </View>
                                            );
                                        })()}

                                        <View style={styles.divider} />

                                        <View style={styles.ejercicioFooter}>
                                            <View style={styles.footerBadge}>
                                                <Ionicons name="time-outline" size={20} color="#1E293B" />
                                                <Text style={styles.footerText}>
                                                    {textoDuracion(ejercicio.duracion)}
                                                </Text>
                                            </View>
                                            <View style={[styles.footerBadge, { backgroundColor: estaBloqueado ? '#E2E8F0' : getDificultadColor(ejercicio.dificultad).bg }]}>
                                                <Ionicons name="bar-chart-outline" size={20} color={estaBloqueado ? '#64748B' : getDificultadColor(ejercicio.dificultad).text} />
                                                <Text style={[styles.dificultad, { color: estaBloqueado ? '#64748B' : getDificultadColor(ejercicio.dificultad).text }]}>
                                                    {textoIntensidad(ejercicio.dificultad)}
                                                </Text>
                                            </View>
                                        </View>

                                        {estaBloqueado ? (
                                            <View style={styles.bloqueadoBadge}>
                                                <Ionicons name="lock-closed" size={22} color="#FFFFFF" />
                                                <Text style={styles.bloqueadoText}>Bloqueado</Text>
                                            </View>
                                        ) : (
                                            <View style={styles.verVideoBadge}>
                                                <Ionicons name="play-circle" size={24} color="#FFFFFF" />
                                                <Text style={styles.verVideoText}>VER EJERCICIO</Text>
                                            </View>
                                        )}
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                )}
            </Columna>
        </PantallaCompleta>
    );
}

const styles = StyleSheet.create({
    centeredContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 120,
    },
    loadingText: {
        marginTop: 16,
        fontSize: 20,
        fontWeight: '700',
        color: '#FFFFFF',
    },
    headerTop: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        rowGap: 12,
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 18,
    },
    headerTitleGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
    },
    backButton: {
        width: 48,
        height: 48,
        borderRadius: 14,
        backgroundColor: 'rgba(255, 255, 255, 0.12)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
        justifyContent: 'center',
        alignItems: 'center',
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    headerTitle: {
        fontSize: 32,
        fontWeight: '900',
        color: '#FFFFFF',
    },
    countBadge: {
        backgroundColor: 'rgba(255, 255, 255, 0.12)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 999,
    },
    countText: {
        color: T.acento,
        fontSize: 16,
        fontWeight: '800',
    },
    conditionBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 18,
        paddingVertical: 14,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 255, 255, 0.10)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.18)',
        marginBottom: 18,
    },
    conditionBannerText: {
        flex: 1,
        color: '#D5DDF2',
        fontSize: 17,
        fontWeight: '600',
        lineHeight: 24,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        paddingHorizontal: 18,
        height: 58,
        marginBottom: 16,
    },
    searchIcon: {
        marginRight: 12,
    },
    searchInput: {
        flex: 1,
        fontSize: 18,
        color: '#0F172A',
        fontWeight: '600',
        height: '100%',
    },
    categoryScroll: {
        marginBottom: 14,
    },
    categoryContent: {
        gap: 10,
        paddingVertical: 4,
    },
    categoryChip: {
        paddingHorizontal: 18,
        paddingVertical: 11,
        borderRadius: 999,
        backgroundColor: 'rgba(255, 255, 255, 0.12)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
        minHeight: 46,
        justifyContent: 'center',
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    categoryChipActive: {
        backgroundColor: T.primario,
        borderColor: T.primario,
    },
    categoryChipText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '700',
    },
    categoryChipTextActive: {
        color: '#FFFFFF',
        fontWeight: '800',
    },
    recommendToggleRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        marginBottom: 22,
    },
    recommendToggle: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: T.acento,
        paddingHorizontal: 16,
        paddingVertical: 10,
        minHeight: 48,
        backgroundColor: 'rgba(255, 255, 255, 0.10)',
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    recommendToggleActive: {
        backgroundColor: T.primario,
        borderColor: T.primario,
    },
    recommendToggleText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '700',
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 64,
        paddingHorizontal: 24,
        backgroundColor: 'rgba(255, 255, 255, 0.08)',
        borderRadius: 24,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.15)',
    },
    emptyIconCircle: {
        width: 104,
        height: 104,
        borderRadius: 52,
        backgroundColor: 'rgba(56, 189, 248, 0.15)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
    emptyText: {
        fontSize: 24,
        fontWeight: '900',
        color: '#FFFFFF',
        marginBottom: 8,
        textAlign: 'center',
    },
    emptySubtext: {
        fontSize: 18,
        color: '#D5DDF2',
        textAlign: 'center',
        lineHeight: 26,
        maxWidth: 480,
    },
    primaryButton: {
        marginTop: 22,
        backgroundColor: T.primario,
        borderRadius: 14,
        minHeight: 54,
        paddingHorizontal: 28,
        justifyContent: 'center',
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    primaryButtonText: {
        color: '#FFFFFF',
        fontSize: 18,
        fontWeight: '800',
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 18,
    },
    tarjetaEjercicio: {
        flexGrow: 1,
        flexBasis: 300,
        minWidth: 260,
        backgroundColor: '#EEF1F6',
        borderRadius: 22,
        overflow: 'hidden',
        ...Platform.select({
            web: { cursor: 'pointer' } as any,
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.25,
                shadowRadius: 14,
            },
            android: { elevation: 6 },
        }),
    },
    tarjetaBloqueada: {
        opacity: 0.85,
    },
    thumbnailContainer: {
        width: '100%',
        height: 180,
        position: 'relative',
        backgroundColor: '#0F172A',
    },
    thumbnailImage: {
        width: '100%',
        height: '100%',
    },
    playOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(9, 19, 38, 0.30)',
    },
    playButton: {
        width: 62,
        height: 62,
        borderRadius: 31,
        backgroundColor: T.primario,
        justifyContent: 'center',
        alignItems: 'center',
        paddingLeft: 4,
    },
    lockOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(9, 19, 38, 0.55)',
    },
    lockCircle: {
        width: 62,
        height: 62,
        borderRadius: 31,
        backgroundColor: '#475569',
        justifyContent: 'center',
        alignItems: 'center',
    },
    durationBadge: {
        position: 'absolute',
        bottom: 12,
        right: 12,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(9, 19, 38, 0.85)',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
        gap: 5,
    },
    durationBadgeText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '700',
    },
    categoryBadge: {
        position: 'absolute',
        top: 12,
        left: 12,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: T.primario,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
        gap: 5,
    },
    categoryBadgeText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '700',
    },
    cardContent: {
        padding: 18,
        flex: 1,
    },
    tarjetaHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        marginBottom: 12,
    },
    tarjetaIconContainer: {
        width: 46,
        height: 46,
        borderRadius: 12,
        backgroundColor: '#DBEAFE',
        justifyContent: 'center',
        alignItems: 'center',
    },
    tarjetaInfo: {
        flex: 1,
    },
    ejercicioNombre: {
        fontSize: 20,
        fontWeight: '900',
        color: '#0F172A',
        marginBottom: 4,
    },
    ejercicioDescripcion: {
        fontSize: 16,
        lineHeight: 22,
        color: '#334155',
    },
    lockedBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: '#FEF9C3',
        borderColor: '#FACC15',
        borderWidth: 1,
        borderRadius: 12,
        padding: 10,
        marginBottom: 12,
    },
    lockedBannerText: {
        flex: 1,
        fontSize: 15,
        fontWeight: '700',
        color: '#713F12',
    },
    warningBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderRadius: 12,
        borderWidth: 1,
        padding: 10,
        marginBottom: 12,
    },
    warningText: {
        flex: 1,
        fontSize: 15,
        lineHeight: 21,
        color: '#991B1B',
        fontWeight: '700',
    },
    divider: {
        height: 1,
        backgroundColor: '#CBD5E1',
        marginVertical: 12,
    },
    ejercicioFooter: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 14,
        marginTop: 'auto',
    },
    footerBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: '#E2E8F0',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 10,
    },
    footerText: {
        fontSize: 15,
        fontWeight: '700',
        color: '#1E293B',
    },
    dificultad: {
        fontSize: 15,
        fontWeight: '700',
    },
    verVideoBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: T.primario,
        borderRadius: 12,
        paddingVertical: 13,
        minHeight: 50,
    },
    verVideoText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '800',
        letterSpacing: 0.8,
    },
    bloqueadoBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: '#64748B',
        borderRadius: 12,
        paddingVertical: 13,
        minHeight: 50,
    },
    bloqueadoText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '800',
    },
});