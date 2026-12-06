import React, { useState, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator,
    Platform,
    useWindowDimensions
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MenuInferior from '../components/MenuInferior';
import { PantallaCompleta, Columna, Rejilla } from '../components/hero';
import { T } from '../constants/tema';
import { API_URL } from '../constants/config';
import { fetchSeguro } from '../utils/api';
import { metaDiasSemana, META_DIAS_POR_DEFECTO } from '../utils/metas';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';

// --- Componente de gráfica de pastel (donut) dinámica ---
function DonutChart({ size = 116, strokeWidth = 11, percentage = 0, color = '#2563EB', label = '', value = '' }: {
    size?: number; strokeWidth?: number; percentage?: number; color?: string; label?: string; value?: string;
}) {
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (circumference * Math.min(percentage, 100)) / 100;
    const center = size / 2;

    return (
        <View style={{ alignItems: 'center' }}>
            <Svg width={size} height={size}>
                <Circle cx={center} cy={center} r={radius} stroke="#CBD5E1" strokeWidth={strokeWidth} fill="none" />
                <Circle
                    cx={center} cy={center} r={radius}
                    stroke={color} strokeWidth={strokeWidth} fill="none"
                    strokeDasharray={`${circumference}`}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    rotation="-90" origin={`${center}, ${center}`}
                />
                <SvgText x={center} y={center - 5} textAnchor="middle" fontSize={size * 0.22} fontWeight="900" fill="#0F172A">
                    {value}
                </SvgText>
                <SvgText x={center} y={center + 15} textAnchor="middle" fontSize={Math.max(14, size * 0.12)} fontWeight="700" fill="#475569">
                    {label}
                </SvgText>
            </Svg>
        </View>
    );
}

export default function EstadisticasScreen() {
    const router = useRouter();
    const { width } = useWindowDimensions();
    const esPantallaAncha = width >= 900;

    const [cargando, setCargando] = useState(true);
    const [periodoSeleccionado, setPeriodoSeleccionado] = useState('semana');
    const [estadisticas, setEstadisticas] = useState({
        totalEjercicios: 0,
        completados: 0,
        racha: 0,
        puntos: 0,
        calorias: 0,
        minutos: 0,
        progresoSemanal: [0, 0, 0, 0, 0, 0, 0],
        esfuerzoPromedio: null as number | null,
        detenidas: 0,
        metaDias: META_DIAS_POR_DEFECTO,
        logros: [
            { id: 1, nombre: 'Primer paso', icono: '🌟', desbloqueado: false, condicion: 1, tipo: 'ejercicios' },
            { id: 2, nombre: '5 días seguidos', icono: '🔥', desbloqueado: false, condicion: 5, tipo: 'racha' },
            { id: 3, nombre: '10 ejercicios', icono: '🎯', desbloqueado: false, condicion: 10, tipo: 'ejercicios' },
            { id: 4, nombre: '25 ejercicios', icono: '💎', desbloqueado: false, condicion: 25, tipo: 'ejercicios' },
            { id: 5, nombre: '50 ejercicios', icono: '👑', desbloqueado: false, condicion: 50, tipo: 'ejercicios' },
        ]
    });

    useFocusEffect(
        useCallback(() => {
            cargarEstadisticas();
        }, [])
    );

    const cargarEstadisticas = async () => {
        try {
            setCargando(true);

            let progresoSemanal = [0, 0, 0, 0, 0, 0, 0];
            let totalEjercicios = 0;
            let racha = 0;
            let calorias = 0;
            let minutos = 0;
            let esfuerzoPromedio: number | null = null;
            let detenidas = 0;

            try {
                const res = await fetchSeguro(`${API_URL}/progreso`);
                const data = await res.json();
                if (data.success) {
                    totalEjercicios = data.totales.completadas;
                    racha = data.racha;
                    calorias = data.totales.calorias;
                    minutos = data.totales.minutos;
                    esfuerzoPromedio = data.totales.esfuerzo_promedio;
                    detenidas = data.totales.detenidas;
                    progresoSemanal = data.semana;
                }
            } catch (error) {
                console.log('Sin conexión: no se pudo leer el progreso de la BD:', error);
            }

            let metaDias = META_DIAS_POR_DEFECTO;
            try {
                const resRec = await fetchSeguro(`${API_URL}/recordatorios`);
                const dataRec = await resRec.json();
                if (dataRec.success) metaDias = metaDiasSemana(dataRec.recordatorios);
            } catch (error) {
                console.log('No se pudieron leer los recordatorios para la meta:', error);
            }

            const hydrationStr = await AsyncStorage.getItem('userHydration');
            const hydration = parseInt(hydrationStr || '0');

            const logrosActualizados = [
                { id: 1, nombre: 'Primer paso', icono: '🌟', desbloqueado: totalEjercicios >= 1, condicion: 1, tipo: 'ejercicios' },
                { id: 2, nombre: '5 días seguidos', icono: '🔥', desbloqueado: racha >= 5, condicion: 5, tipo: 'racha' },
                { id: 3, nombre: '10 ejercicios', icono: '🎯', desbloqueado: totalEjercicios >= 10, condicion: 10, tipo: 'ejercicios' },
                { id: 4, nombre: '25 ejercicios', icono: '💎', desbloqueado: totalEjercicios >= 25, condicion: 25, tipo: 'ejercicios' },
                { id: 5, nombre: '50 ejercicios', icono: '👑', desbloqueado: totalEjercicios >= 50, condicion: 50, tipo: 'ejercicios' },
                { id: 6, nombre: 'Hidratación Ideal', icono: '💧', desbloqueado: hydration >= 8, condicion: 8, tipo: 'hidratación' },
                { id: 7, nombre: 'Maestro del Bienestar', icono: '🏆', desbloqueado: totalEjercicios >= 100, condicion: 100, tipo: 'ejercicios' },
                { id: 8, nombre: 'Racha Dorada', icono: '✨', desbloqueado: racha >= 15, condicion: 15, tipo: 'racha' },
                { id: 9, nombre: 'Súper Atleta', icono: '⚡', desbloqueado: totalEjercicios >= 75, condicion: 75, tipo: 'ejercicios' },
            ];

            setEstadisticas({
                totalEjercicios,
                completados: totalEjercicios,
                racha,
                puntos: (totalEjercicios * 10) + (hydration * 5),
                calorias,
                minutos,
                progresoSemanal,
                esfuerzoPromedio,
                detenidas,
                metaDias,
                logros: logrosActualizados
            });

        } catch (error) {
            console.log('Error cargando estadísticas:', error);
        } finally {
            setCargando(false);
        }
    };

    const diasConEjercicioSemana = (estadisticas.progresoSemanal || []).filter((n: number) => n > 0).length;
    const porcentajeCompletado = estadisticas.metaDias > 0
        ? Math.min((diasConEjercicioSemana / estadisticas.metaDias) * 100, 100)
        : 0;
    const diasSemana = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
    const maxProgreso = Math.max(...estadisticas.progresoSemanal, 1);

    if (cargando) {
        return (
            <PantallaCompleta menu={<MenuInferior />}>
                <View style={styles.centeredContainer}>
                    <ActivityIndicator size="large" color={T.acento} />
                    <Text style={styles.loadingText}>Cargando tu progreso...</Text>
                </View>
            </PantallaCompleta>
        );
    }

    const logrosDesbloqueados = estadisticas.logros.filter(l => l.desbloqueado).length;

    // Bloque Izquierdo: Resumen en frases y Estado de Meta
    const columnaIzquierda = (
        <View style={{ gap: 18 }}>
            {/* Tarjeta de Estado de Meta */}
            <View style={styles.card}>
                <View style={styles.progressHeader}>
                    <View style={styles.visualIndicator}>
                        <Ionicons name="heart" size={30} color="#DC2626" />
                    </View>
                    <View style={{ flex: 1, marginLeft: 14 }}>
                        <Text style={styles.cardTitle}>Estado de Meta</Text>
                        <Text style={styles.cardSubtitle}>
                            {diasConEjercicioSemana >= estadisticas.metaDias
                                ? '¡Cumpliste tu meta de la semana!'
                                : `${diasConEjercicioSemana} de ${estadisticas.metaDias} días con ejercicio esta semana`}
                        </Text>
                    </View>
                    <View style={styles.percentageCircle}>
                        <Text style={styles.percentageText}>{Math.round(porcentajeCompletado)}%</Text>
                    </View>
                </View>

                <View style={styles.progressBarContainer}>
                    <LinearGradient
                        colors={porcentajeCompletado >= 100 ? ['#059669', '#10B981'] : [T.primario, '#60A5FA']}
                        style={[styles.progressBar, { width: `${Math.min(porcentajeCompletado, 100)}%` }]}
                    />
                </View>
            </View>

            {/* Resumen en frases con números grandes */}
            <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                    <Ionicons name="reader-outline" size={24} color={T.primario} />
                    <Text style={styles.cardTitle}>Tu resumen</Text>
                </View>
                {[
                    {
                        icono: 'calendar',
                        color: '#1D4ED8',
                        numero: `${diasConEjercicioSemana} de ${estadisticas.metaDias}`,
                        frase: `Esta semana hiciste ejercicio ${diasConEjercicioSemana} de ${estadisticas.metaDias} días.`,
                        extra: diasConEjercicioSemana >= estadisticas.metaDias
                            ? '¡Cumpliste tu meta de la semana!'
                            : diasConEjercicioSemana > 0
                                ? `Te faltan ${estadisticas.metaDias - diasConEjercicioSemana} ${estadisticas.metaDias - diasConEjercicioSemana === 1 ? 'día' : 'días'} para tu meta.`
                                : 'Hoy es un buen día para empezar.',
                    },
                    {
                        icono: 'flame',
                        color: '#B45309',
                        numero: `${estadisticas.racha} ${estadisticas.racha === 1 ? 'día' : 'días'}`,
                        frase: estadisticas.racha === 1
                            ? 'Llevas 1 día seguido haciendo ejercicio.'
                            : `Llevas ${estadisticas.racha} días seguidos haciendo ejercicio.`,
                    },
                    {
                        icono: 'time',
                        color: '#047857',
                        numero: `${estadisticas.minutos} min`,
                        frase: `En total llevas ${estadisticas.minutos} ${estadisticas.minutos === 1 ? 'minuto' : 'minutos'} de ejercicio.`,
                    },
                    {
                        icono: 'checkmark-done',
                        color: '#6D28D9',
                        numero: `${estadisticas.completados}`,
                        frase: `Has completado ${estadisticas.completados} ${estadisticas.completados === 1 ? 'ejercicio' : 'ejercicios'}.`,
                    },
                    ...(estadisticas.esfuerzoPromedio !== null ? [{
                        icono: 'happy',
                        color: '#0E7490',
                        numero: comoTeSientes(estadisticas.esfuerzoPromedio).palabra,
                        frase: `En promedio, los ejercicios te han parecido ${comoTeSientes(estadisticas.esfuerzoPromedio).frase}.`,
                    }] : []),
                ].map((item, i) => (
                    <View key={i} style={[styles.resumenFila, i === 0 && { borderTopWidth: 0, paddingTop: 6 }]}>
                        <View style={[styles.resumenIcono, { backgroundColor: item.color + '1A' }]}>
                            <Ionicons name={item.icono as any} size={28} color={item.color} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.resumenNumero, { color: item.color }]}>{item.numero}</Text>
                            <Text style={styles.resumenFrase}>{item.frase}</Text>
                            {item.extra ? <Text style={styles.resumenExtra}>{item.extra}</Text> : null}
                        </View>
                    </View>
                ))}
            </View>

            {/* Esfuerzo percibido y sesiones detenidas */}
            <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                    <Ionicons name="pulse" size={24} color={T.primario} />
                    <Text style={styles.cardTitle}>Cómo te has sentido</Text>
                </View>
                <Text style={styles.esfuerzoText}>
                    Esfuerzo promedio:{' '}
                    <Text style={{ fontWeight: '900', color: '#0F172A' }}>
                        {estadisticas.esfuerzoPromedio === null ? 'sin datos aún' : `${estadisticas.esfuerzoPromedio} de 10`}
                    </Text>
                </Text>
                {estadisticas.detenidas > 0 && (
                    <View style={styles.avisoDetenidas}>
                        <Ionicons name="information-circle" size={22} color="#854D0E" />
                        <Text style={styles.avisoDetenidasText}>
                            Detuviste {estadisticas.detenidas} {estadisticas.detenidas === 1 ? 'ejercicio' : 'ejercicios'} antes de terminar. Si fue por sentirte mal, coméntalo con tu médico.
                        </Text>
                    </View>
                )}
            </View>
        </View>
    );

    // Bloque Derecho: Gráficas Donut y Actividad Semanal
    const columnaDerecha = (
        <View style={{ gap: 18 }}>
            {/* Gráficas de Pastel Dinámicas */}
            <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                    <Ionicons name="pie-chart" size={24} color={T.primario} />
                    <Text style={styles.cardTitle}>Resumen General</Text>
                </View>
                <View style={styles.donutGrid}>
                    <View style={styles.donutItem}>
                        <DonutChart
                            percentage={Math.min(estadisticas.racha * 10, 100)}
                            color="#D97706"
                            value={`${estadisticas.racha}`}
                            label="días"
                        />
                        <View style={[styles.donutLabel, { backgroundColor: '#FEF3C7' }]}>
                            <Ionicons name="flame" size={16} color="#B45309" />
                            <Text style={[styles.donutLabelText, { color: '#92400E' }]}>Racha</Text>
                        </View>
                    </View>

                    <View style={styles.donutItem}>
                        <DonutChart
                            percentage={Math.min(estadisticas.puntos / 5, 100)}
                            color={T.primario}
                            value={`${estadisticas.puntos}`}
                            label="pts"
                        />
                        <View style={[styles.donutLabel, { backgroundColor: '#DBEAFE' }]}>
                            <Ionicons name="star" size={16} color={T.primario} />
                            <Text style={[styles.donutLabelText, { color: '#1E40AF' }]}>Puntos</Text>
                        </View>
                    </View>

                    <View style={styles.donutItem}>
                        <DonutChart
                            percentage={Math.min(estadisticas.calorias / 3, 100)}
                            color="#DC2626"
                            value={`${estadisticas.calorias}`}
                            label="kcal"
                        />
                        <View style={[styles.donutLabel, { backgroundColor: '#FEE2E2' }]}>
                            <Ionicons name="fitness" size={16} color="#DC2626" />
                            <Text style={[styles.donutLabelText, { color: '#991B1B' }]}>Calorías</Text>
                        </View>
                    </View>

                    <View style={styles.donutItem}>
                        <DonutChart
                            percentage={Math.min(estadisticas.minutos / 0.6, 100)}
                            color="#059669"
                            value={`${estadisticas.minutos}`}
                            label="min"
                        />
                        <View style={[styles.donutLabel, { backgroundColor: '#D1FAE5' }]}>
                            <Ionicons name="time" size={16} color="#047857" />
                            <Text style={[styles.donutLabelText, { color: '#065F46' }]}>Minutos</Text>
                        </View>
                    </View>
                </View>
            </View>

            {/* Gráfico de actividad semanal */}
            <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                    <Ionicons name="bar-chart" size={24} color={T.primario} />
                    <Text style={styles.cardTitle}>Actividad Semanal</Text>
                </View>

                {estadisticas.progresoSemanal.every(v => v === 0) ? (
                    <View style={styles.emptyChartBox}>
                        <Ionicons name="analytics-outline" size={48} color="#94A3B8" />
                        <Text style={styles.emptyChartText}>
                            Completa ejercicios para ver tu gráfico semanal
                        </Text>
                    </View>
                ) : (
                    <View style={styles.barsContainer}>
                        {estadisticas.progresoSemanal.map((valor, index) => (
                            <View key={index} style={styles.barWrapper}>
                                <Text style={styles.barValue}>
                                    {valor > 0 ? valor : ''}
                                </Text>
                                <View style={styles.barOuterContainer}>
                                    <LinearGradient
                                        colors={valor > 0 ? [T.primario, '#60A5FA'] : ['#CBD5E1', '#CBD5E1']}
                                        style={[styles.bar, { height: `${Math.max((valor / maxProgreso) * 100, 8)}%` }]}
                                    />
                                </View>
                                <Text style={[styles.barLabel, valor > 0 && styles.barLabelActive]}>
                                    {diasSemana[index]}
                                </Text>
                            </View>
                        ))}
                    </View>
                )}
            </View>
        </View>
    );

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
                        <View>
                            <Text style={styles.headerTitle}>
                                Mi <Text style={{ color: T.acento }}>Progreso</Text>
                            </Text>
                            <Text style={styles.headerSubtitle}>
                                Sigue avanzando cada día, estás haciendo un gran trabajo.
                            </Text>
                        </View>
                    </View>

                    {/* Selector de período */}
                    <View style={styles.periodSelector}>
                        {['semana', 'mes', 'año'].map((periodo) => {
                            const activo = periodoSeleccionado === periodo;
                            return (
                                <TouchableOpacity
                                    key={periodo}
                                    style={[styles.periodButton, activo && styles.periodButtonActive]}
                                    onPress={() => setPeriodoSeleccionado(periodo)}
                                    activeOpacity={0.85}
                                >
                                    <Text style={[styles.periodText, activo && styles.periodTextActive]}>
                                        {periodo.charAt(0).toUpperCase() + periodo.slice(1)}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>

                {/* Rejilla de 2 columnas en pantalla ancha, 1 columna en móvil */}
                <View style={{ marginBottom: 18 }}>
                    <Rejilla izquierda={columnaIzquierda} derecha={columnaDerecha} />
                </View>

                {/* Sección de Logros a todo el ancho de la columna */}
                <View style={styles.card}>
                    <View style={styles.achievementsHeader}>
                        <View style={styles.cardHeaderRow}>
                            <Ionicons name="trophy" size={26} color="#D97706" />
                            <Text style={styles.cardTitle}>Mis Logros</Text>
                        </View>
                        <View style={styles.achievementCount}>
                            <Text style={styles.achievementCountText}>
                                {logrosDesbloqueados} de {estadisticas.logros.length}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.achievementsGrid}>
                        {estadisticas.logros.map((logro) => (
                            <View
                                key={logro.id}
                                style={[
                                    styles.achievementItem,
                                    esPantallaAncha && { flexBasis: '31%', flexGrow: 1 },
                                    !logro.desbloqueado && styles.achievementLocked
                                ]}
                            >
                                <View style={[styles.achievementIconCircle, !logro.desbloqueado && styles.achievementIconCircleLocked]}>
                                    <Text style={styles.achievementIcon}>{logro.icono}</Text>
                                </View>
                                <View style={styles.achievementInfo}>
                                    <Text style={[
                                        styles.achievementName,
                                        !logro.desbloqueado && styles.achievementNameLocked
                                    ]}>
                                        {logro.nombre}
                                    </Text>
                                    <Text style={styles.achievementStatus}>
                                        {logro.desbloqueado
                                            ? '✅ Desbloqueado'
                                            : `Meta: ${logro.condicion} ${logro.tipo === 'ejercicios' ? 'ejercicios' : (logro.tipo === 'racha' ? 'días seguidos' : 'vasos de agua')}`}
                                    </Text>
                                </View>
                                {logro.desbloqueado && (
                                    <Ionicons name="checkmark-circle" size={28} color="#16A34A" />
                                )}
                            </View>
                        ))}
                    </View>
                </View>
            </Columna>
        </PantallaCompleta>
    );
}

// Esfuerzo percibido (0–10) en palabras sencillas
function comoTeSientes(promedio: number) {
    if (promedio <= 2) return { palabra: 'Muy ligero', frase: 'muy ligeros' };
    if (promedio <= 4) return { palabra: 'Ligero', frase: 'ligeros' };
    if (promedio <= 6) return { palabra: 'Moderado', frase: 'moderados' };
    if (promedio <= 8) return { palabra: 'Fuerte', frase: 'fuertes' };
    return { palabra: 'Muy fuerte', frase: 'muy fuertes' };
}

const styles = StyleSheet.create({
    centeredContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 140,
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
        rowGap: 16,
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 22,
    },
    headerTitleGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        flex: 1,
        minWidth: 260,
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
    headerSubtitle: {
        fontSize: 17,
        color: '#D5DDF2',
        marginTop: 2,
        fontWeight: '500',
    },
    periodSelector: {
        flexDirection: 'row',
        backgroundColor: 'rgba(255, 255, 255, 0.12)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
        borderRadius: 16,
        padding: 4,
        gap: 4,
    },
    periodButton: {
        paddingVertical: 10,
        paddingHorizontal: 18,
        borderRadius: 12,
        minHeight: 44,
        justifyContent: 'center',
        alignItems: 'center',
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    periodButtonActive: {
        backgroundColor: T.primario,
    },
    periodText: {
        fontSize: 16,
        color: '#D5DDF2',
        fontWeight: '700',
    },
    periodTextActive: {
        color: '#FFFFFF',
        fontWeight: '800',
    },

    // Tarjetas claras con alto contraste (mismo estilo que Inicio y Ejercicios)
    card: {
        backgroundColor: '#EEF1F6',
        borderRadius: 22,
        padding: 22,
        ...Platform.select({
            web: { boxShadow: '0 6px 20px rgba(0, 0, 0, 0.22)' } as any,
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.22, shadowRadius: 12 },
            android: { elevation: 5 },
        }),
    },
    cardHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 14,
    },
    cardTitle: {
        fontSize: 22,
        fontWeight: '900',
        color: '#0F172A',
    },
    cardSubtitle: {
        fontSize: 16,
        color: '#334155',
        fontWeight: '600',
        marginTop: 2,
    },

    // Estado de Meta
    progressHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 18,
    },
    visualIndicator: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: '#FEE2E2',
        justifyContent: 'center',
        alignItems: 'center',
    },
    percentageCircle: {
        backgroundColor: '#DBEAFE',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
    },
    percentageText: {
        fontSize: 18,
        fontWeight: '900',
        color: '#1E40AF',
    },
    progressBarContainer: {
        height: 16,
        backgroundColor: '#CBD5E1',
        borderRadius: 8,
        overflow: 'hidden',
    },
    progressBar: {
        height: '100%',
        borderRadius: 8,
    },

    // Resumen en frases
    resumenFila: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingVertical: 14,
        borderTopWidth: 1,
        borderTopColor: '#CBD5E1',
    },
    resumenIcono: {
        width: 54,
        height: 54,
        borderRadius: 27,
        alignItems: 'center',
        justifyContent: 'center',
    },
    resumenNumero: {
        fontSize: 28,
        fontWeight: '900',
        lineHeight: 34,
    },
    resumenFrase: {
        fontSize: 17,
        lineHeight: 24,
        color: '#1E293B',
        fontWeight: '600',
    },
    resumenExtra: {
        fontSize: 15,
        lineHeight: 22,
        color: '#475569',
        marginTop: 2,
        fontWeight: '600',
    },

    // Esfuerzo percibido
    esfuerzoText: {
        fontSize: 18,
        lineHeight: 26,
        color: '#1E293B',
        fontWeight: '600',
    },
    avisoDetenidas: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        marginTop: 12,
        backgroundColor: '#FEF9C3',
        borderWidth: 1,
        borderColor: '#FACC15',
        borderRadius: 12,
        padding: 12,
    },
    avisoDetenidasText: {
        flex: 1,
        fontSize: 16,
        lineHeight: 22,
        color: '#713F12',
        fontWeight: '700',
    },

    // Gráficas Donut
    donutGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-around',
        rowGap: 20,
        columnGap: 12,
        paddingTop: 6,
    },
    donutItem: {
        alignItems: 'center',
        minWidth: 130,
        gap: 10,
    },
    donutLabel: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 999,
    },
    donutLabelText: {
        fontSize: 15,
        fontWeight: '800',
    },

    // Actividad Semanal (Barras)
    emptyChartBox: {
        alignItems: 'center',
        paddingVertical: 36,
    },
    emptyChartText: {
        color: '#475569',
        fontSize: 17,
        marginTop: 10,
        fontWeight: '700',
        textAlign: 'center',
    },
    barsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        height: 180,
        paddingTop: 24,
        paddingHorizontal: 8,
    },
    barWrapper: {
        flex: 1,
        alignItems: 'center',
        height: '100%',
        justifyContent: 'flex-end',
    },
    barValue: {
        fontSize: 14,
        fontWeight: '800',
        color: '#0F172A',
        marginBottom: 6,
        height: 18,
    },
    barOuterContainer: {
        width: 28,
        height: 110,
        backgroundColor: '#E2E8F0',
        borderRadius: 14,
        justifyContent: 'flex-end',
        overflow: 'hidden',
    },
    bar: {
        width: '100%',
        borderRadius: 14,
    },
    barLabel: {
        marginTop: 8,
        fontSize: 15,
        fontWeight: '700',
        color: '#64748B',
    },
    barLabelActive: {
        color: T.primario,
        fontWeight: '900',
    },

    // Logros
    achievementsHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    achievementCount: {
        backgroundColor: '#FEF3C7',
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 999,
    },
    achievementCountText: {
        fontSize: 16,
        fontWeight: '900',
        color: '#92400E',
    },
    achievementsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    achievementItem: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        backgroundColor: '#FFFFFF',
        padding: 16,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#CBD5E1',
    },
    achievementLocked: {
        backgroundColor: '#E2E8F0',
        opacity: 0.78,
    },
    achievementIconCircle: {
        width: 52,
        height: 52,
        borderRadius: 26,
        backgroundColor: '#FEF3C7',
        justifyContent: 'center',
        alignItems: 'center',
    },
    achievementIconCircleLocked: {
        backgroundColor: '#CBD5E1',
    },
    achievementIcon: {
        fontSize: 26,
    },
    achievementInfo: {
        flex: 1,
    },
    achievementName: {
        fontSize: 18,
        fontWeight: '900',
        color: '#0F172A',
        marginBottom: 2,
    },
    achievementNameLocked: {
        color: '#475569',
    },
    achievementStatus: {
        fontSize: 15,
        fontWeight: '600',
        color: '#334155',
    },
});