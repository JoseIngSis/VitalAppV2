import React, { useCallback, useEffect, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView,
    StatusBar, ActivityIndicator, TextInput, RefreshControl, Platform,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../hooks/useTheme';
import { API_URL } from '../constants/config';
import { fetchSeguro } from '../utils/api';
import { avisar } from '../utils/dialogos';
import {
    descargarReportePdf,
    imprimirReporte,
    type DatosReportePdf,
    type PeriodoKey,
    type ResumenPeriodoReporte,
    type SesionReporte,
} from '../utils/reportePdf';

interface Adulto {
    id_vinculo: number;
    id_adulto: number;
    nombre: string;
    estado: 'pendiente' | 'autorizado';
    nivel_funcional: number | null;
}

type Sesion = SesionReporte;
type ResumenPeriodo = ResumenPeriodoReporte;

interface Progreso {
    adulto?: { id_usuario: number; nombre: string; edad: number | null; nivel_funcional: number | null } | null;
    totales: { completadas: number; detenidas: number; minutos: number; calorias?: number; esfuerzo_promedio: number | null };
    semana: number[];
    racha: number;
    ultima_alarma: string | null;
    sesiones: Sesion[];
    periodos?: {
        dia: ResumenPeriodo;
        semana: ResumenPeriodo;
        mes: ResumenPeriodo;
    };
}

const NOMBRE_NIVEL: Record<number, string> = {
    0: 'Consulta médica',
    1: 'Nivel 1 · Suave',
    2: 'Nivel 2 · Moderado',
    3: 'Nivel 3 · Activo',
};

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const ETIQUETA_PERIODO: Record<PeriodoKey, string> = {
    dia: 'Día (Hoy)',
    semana: 'Esta semana',
    mes: 'Este mes',
};

// Pantalla del cuidador o familiar (RF12): menú de adultos mayores, progreso día/semana/mes y exportación PDF
export default function CuidadorScreen() {
    const router = useRouter();
    const { colors } = useTheme();
    const [nombre, setNombre] = useState('');
    const [codigo, setCodigo] = useState('');
    const [busqueda, setBusqueda] = useState('');
    const [mostrarVincular, setMostrarVincular] = useState(false);
    const [adultos, setAdultos] = useState<Adulto[]>([]);
    const [seleccionado, setSeleccionado] = useState<Adulto | null>(null);
    const [periodo, setPeriodo] = useState<PeriodoKey>('dia');
    const [progreso, setProgreso] = useState<Progreso | null>(null);
    const [cargando, setCargando] = useState(true);
    const [enviando, setEnviando] = useState(false);
    const [generandoPdf, setGenerandoPdf] = useState(false);

    const cargarAdultos = useCallback(async (silencioso = false) => {
        try {
            const rol = await AsyncStorage.getItem('userRol');
            if (rol && rol !== 'cuidador') {
                router.replace(rol === 'admin' ? '/admin' : '/home');
                return;
            }
            setNombre((await AsyncStorage.getItem('userName')) || '');
            const res = await fetchSeguro(`${API_URL}/cuidador/adultos`);
            const data = await res.json();
            if (data.success) {
                setAdultos(data.adultos);
            } else if (!silencioso && data.message && !String(data.message).includes('Token JWT')) {
                avisar('No se pudo cargar', data.message);
            }
        } catch (e) {
            console.log('No se pudo cargar la lista de adultos:', e);
        } finally {
            if (!silencioso) setCargando(false);
        }
    }, [router]);

    useFocusEffect(useCallback(() => { cargarAdultos(); }, [cargarAdultos]));

    // Actualiza automáticamente mientras haya solicitudes pendientes para reflejar la autorización al instante
    useEffect(() => {
        const hayPendientes = adultos.some(a => a.estado === 'pendiente');
        if (!hayPendientes || seleccionado) return;
        const timer = setInterval(() => {
            cargarAdultos(true);
        }, 8000);
        return () => clearInterval(timer);
    }, [adultos, seleccionado, cargarAdultos]);

    const vincular = async () => {
        const codigoLimpio = codigo.replace(/\D/g, '').slice(0, 6);
        if (codigoLimpio.length !== 6) {
            avisar('Código incompleto', 'El código tiene 6 números. Pídeselo al adulto mayor.');
            return;
        }
        setEnviando(true);
        try {
            const res = await fetchSeguro(`${API_URL}/cuidador/vincular`, {
                method: 'POST',
                body: JSON.stringify({ codigo: codigoLimpio }),
            });
            const data = await res.json();
            avisar(data.success ? 'Solicitud enviada' : 'No se pudo vincular', data.message);
            if (data.success) {
                setCodigo('');
                setMostrarVincular(false);
                cargarAdultos();
            }
        } catch (e: any) {
            avisar('Error de conexión', e.message);
        } finally {
            setEnviando(false);
        }
    };

    const verProgreso = async (adulto: Adulto) => {
        if (adulto.estado !== 'autorizado') return;
        setSeleccionado(adulto);
        setPeriodo('dia');
        setProgreso(null);
        try {
            const res = await fetchSeguro(`${API_URL}/cuidador/adultos/${adulto.id_adulto}/progreso`);
            const data = await res.json();
            if (data.success) {
                setProgreso(data);
            } else {
                avisar('Sin acceso', data.message);
                setSeleccionado(null);
                cargarAdultos();
            }
        } catch (e: any) {
            avisar('Error de conexión', e.message);
            setSeleccionado(null);
        }
    };

    const construirDatosReporte = (): DatosReportePdf | null => {
        if (!seleccionado || !progreso) return null;
        return {
            tituloReporte: 'VitalApp · Reporte de Seguimiento',
            subtituloReporte: 'Informe visual de actividad física para cuidador / familiar',
            nombreArchivo: `reporte-vitalapp-${seleccionado.nombre}`,
            adultoNombre: seleccionado.nombre,
            edad: progreso.adulto?.edad ?? null,
            nivelFuncional: seleccionado.nivel_funcional,
            cuidadorNombre: nombre || 'Cuidador',
            racha: progreso.racha,
            ultimaAlarma: progreso.ultima_alarma,
            semana: progreso.semana,
            totales: progreso.totales,
            sesiones: progreso.sesiones,
            periodos: progreso.periodos,
            periodoActivo: periodo,
        };
    };

    const descargarPDF = async () => {
        const datos = construirDatosReporte();
        if (!datos) return;
        setGenerandoPdf(true);
        try {
            await descargarReportePdf(datos);
        } catch (e: any) {
            avisar('No se pudo generar el PDF', e?.message || 'Inténtalo de nuevo.');
        } finally {
            setGenerandoPdf(false);
        }
    };

    const imprimirPDF = async () => {
        const datos = construirDatosReporte();
        if (!datos) return;
        setGenerandoPdf(true);
        try {
            await imprimirReporte(datos);
        } catch (e: any) {
            avisar('No se pudo imprimir', e?.message || 'Inténtalo de nuevo.');
        } finally {
            setGenerandoPdf(false);
        }
    };

    const cerrarSesion = async () => {
        await Promise.all(
            ['userId', 'userName', 'userEmail', 'userAge', 'userRol', 'jwtToken', 'csrfToken', 'userConditions'].map(k => AsyncStorage.removeItem(k))
        );
        router.replace('/login');
    };

    const alarmaReciente = progreso?.ultima_alarma
        && (Date.now() - new Date(progreso.ultima_alarma).getTime()) < 7 * 86400000;

    const tarjeta = [styles.tarjeta, { backgroundColor: colors.card, borderColor: colors.cardBorder }];

    if (seleccionado) {
        const datosPeriodo = progreso?.periodos?.[periodo];
        const totales = datosPeriodo?.totales ?? {
            completadas: progreso?.totales.completadas ?? 0,
            detenidas: progreso?.totales.detenidas ?? 0,
            minutos: progreso?.totales.minutos ?? 0,
            calorias: progreso?.totales.calorias ?? 0,
            esfuerzo_promedio: progreso?.totales.esfuerzo_promedio ?? null,
        };
        const sesionesPeriodo = datosPeriodo?.sesiones ?? progreso?.sesiones ?? [];
        const maxSemana = Math.max(1, ...(progreso?.semana || [0]));

        return (
            <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]}>
                <StatusBar barStyle="light-content" backgroundColor="#0F172A" />
                <LinearGradient
                    colors={['#0F172A', '#1E3A8A']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.heroFull}
                >
                    <View style={styles.webContainer}>
                        <View style={styles.topBarDetalle}>
                            <TouchableOpacity style={styles.volverHero} onPress={() => setSeleccionado(null)} activeOpacity={0.8}>
                                <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
                                <Text style={styles.volverHeroTexto}>Menú de adultos</Text>
                            </TouchableOpacity>

                            {progreso && (
                                <View style={styles.pdfActionsRow}>
                                    <TouchableOpacity
                                        style={styles.btnImprimir}
                                        onPress={imprimirPDF}
                                        disabled={generandoPdf}
                                        activeOpacity={0.85}
                                    >
                                        <Ionicons name="print-outline" size={18} color="#FFFFFF" />
                                        <Text style={styles.btnPdfTexto}>Imprimir</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.btnPdf}
                                        onPress={descargarPDF}
                                        disabled={generandoPdf}
                                        activeOpacity={0.85}
                                    >
                                        {generandoPdf ? (
                                            <ActivityIndicator size="small" color="#FFFFFF" />
                                        ) : (
                                            <Ionicons name="download-outline" size={18} color="#FFFFFF" />
                                        )}
                                        <Text style={styles.btnPdfTexto}>Descargar PDF</Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>

                        <View style={styles.perfilHeroRow}>
                            <View style={styles.avatarGrande}>
                                <Text style={styles.avatarGrandeTxt}>{seleccionado.nombre.charAt(0).toUpperCase()}</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.heroTitulo}>{seleccionado.nombre}</Text>
                                <View style={styles.perfilMetaRow}>
                                    {progreso?.adulto?.edad ? (
                                        <View style={styles.heroChip}>
                                            <Ionicons name="person-outline" size={13} color="#BFDBFE" />
                                            <Text style={styles.heroChipTxt}>{progreso.adulto.edad} años</Text>
                                        </View>
                                    ) : null}
                                    {seleccionado.nivel_funcional !== null && (
                                        <View style={styles.heroChip}>
                                            <Ionicons name="fitness-outline" size={13} color="#BFDBFE" />
                                            <Text style={styles.heroChipTxt}>{NOMBRE_NIVEL[seleccionado.nivel_funcional]}</Text>
                                        </View>
                                    )}
                                </View>
                            </View>
                            {progreso && (
                                <View style={styles.rachaBadge}>
                                    <Ionicons name="flame" size={18} color="#F97316" />
                                    <Text style={styles.rachaBadgeTxt}>{progreso.racha} días</Text>
                                </View>
                            )}
                        </View>
                    </View>
                </LinearGradient>

                <ScrollView
                    style={[{ flex: 1, width: '100%' }, Platform.OS === 'web' ? ({ scrollBehavior: 'smooth' } as any) : null]}
                    contentContainerStyle={[styles.contenido, { flexGrow: 1, paddingBottom: 80 }]}
                    showsVerticalScrollIndicator={true}
                    bounces={true}
                    overScrollMode="always"
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={styles.webContainer}>
                        {!progreso ? (
                            <ActivityIndicator size="large" color="#2563EB" style={{ marginTop: 40 }} />
                        ) : (
                            <>
                                {alarmaReciente && (
                                    <View style={styles.alerta}>
                                        <Ionicons name="alert-circle" size={28} color="#B91C1C" />
                                        <Text style={styles.alertaTexto}>
                                            El {new Date(progreso.ultima_alarma!).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })} detuvo
                                            un ejercicio porque se sintió mal. Pregúntale cómo está.
                                        </Text>
                                    </View>
                                )}

                                <View style={[styles.periodoTabs, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                                    {([
                                        { key: 'dia', label: 'Día (Hoy)', icon: 'today-outline' },
                                        { key: 'semana', label: 'Semana', icon: 'calendar-outline' },
                                        { key: 'mes', label: 'Mes', icon: 'calendar-number-outline' },
                                    ] as { key: PeriodoKey; label: string; icon: any }[]).map(p => {
                                        const activo = periodo === p.key;
                                        return (
                                            <TouchableOpacity
                                                key={p.key}
                                                style={[styles.periodoTab, activo && styles.periodoTabActivo]}
                                                onPress={() => setPeriodo(p.key)}
                                                activeOpacity={0.8}
                                            >
                                                <Ionicons name={p.icon} size={17} color={activo ? '#FFFFFF' : colors.textSecondary} />
                                                <Text style={[
                                                    styles.periodoTabTxt,
                                                    { color: activo ? '#FFFFFF' : colors.textSecondary },
                                                ]}>
                                                    {p.label}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>

                                <Text style={[styles.periodoCaption, { color: colors.textSecondary }]}>
                                    Resumen de actividad · <Text style={{ fontWeight: '800', color: colors.text }}>{ETIQUETA_PERIODO[periodo]}</Text>
                                </Text>

                                <View style={styles.filaResumen}>
                                    {[
                                        { valor: totales.completadas, texto: 'Completados', icono: 'checkmark-circle', color: '#059669', bg: '#ECFDF5' },
                                        { valor: `${totales.minutos} min`, texto: 'Tiempo activo', icono: 'time', color: '#2563EB', bg: '#EFF6FF' },
                                        { valor: `${totales.calorias ?? 0} kcal`, texto: 'Calorías', icono: 'flame', color: '#EA580C', bg: '#FFF7ED' },
                                        { valor: totales.esfuerzo_promedio !== null ? `${totales.esfuerzo_promedio}/10` : '—', texto: 'Esfuerzo prom.', icono: 'pulse', color: '#7C3AED', bg: '#F5F3FF' },
                                    ].map(d => (
                                        <View key={d.texto} style={[styles.dato, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                                            <View style={[styles.datoIconWrap, { backgroundColor: colors.isDark ? 'rgba(255,255,255,0.08)' : d.bg }]}>
                                                <Ionicons name={d.icono as any} size={22} color={d.color} />
                                            </View>
                                            <Text style={[styles.datoValor, { color: colors.text }]}>{d.valor}</Text>
                                            <Text style={[styles.datoTexto, { color: colors.textSecondary }]}>{d.texto}</Text>
                                        </View>
                                    ))}
                                </View>

                                {/* Gráficas visibles del progreso del adulto mayor */}
                                <View style={tarjeta}>
                                    <Text style={[styles.tarjetaTitulo, { color: colors.text }]}>Actividad diaria de esta semana</Text>
                                    <View style={styles.barras}>
                                        {progreso.semana.map((n, i) => (
                                            <View key={i} style={styles.barraCol}>
                                                <Text style={[styles.barraNum, { color: colors.text }]}>{n}</Text>
                                                <View style={[styles.barra, { height: 10 + (n / maxSemana) * 90, backgroundColor: n > 0 ? '#2563EB' : colors.cardBorder }]} />
                                                <Text style={[styles.barraDia, { color: colors.textSecondary }]}>{DIAS[i]}</Text>
                                            </View>
                                        ))}
                                    </View>
                                </View>

                                {(() => {
                                    const totalSes = (totales.completadas || 0) + (totales.detenidas || 0);
                                    const pctOk = totalSes > 0 ? Math.round(((totales.completadas || 0) / totalSes) * 100) : 0;
                                    const pDia = progreso.periodos?.dia?.totales;
                                    const pSem = progreso.periodos?.semana?.totales;
                                    const pMes = progreso.periodos?.mes?.totales;
                                    const maxMinComp = Math.max(1, pDia?.minutos || 0, pSem?.minutos || 0, pMes?.minutos || 0);
                                    return (
                                        <View style={tarjeta}>
                                            <Text style={[styles.tarjetaTitulo, { color: colors.text }]}>Cumplimiento y comparativa por período</Text>
                                            <View style={styles.cumplimientoRow}>
                                                <Text style={[styles.texto, { color: colors.text, fontWeight: '700' }]}>
                                                    Tasa de cumplimiento ({ETIQUETA_PERIODO[periodo]})
                                                </Text>
                                                <Text style={[styles.texto, { color: '#059669', fontWeight: '800' }]}>
                                                    {pctOk}% ({totales.completadas}/{totalSes})
                                                </Text>
                                            </View>
                                            <View style={[styles.barraProgresoFondo, { backgroundColor: colors.cardBorder }]}>
                                                <View style={[styles.barraProgresoRelleno, { width: `${pctOk}%`, backgroundColor: '#059669' }]} />
                                            </View>

                                            {[
                                                { lbl: 'Hoy', min: pDia?.minutos ?? 0, comp: pDia?.completadas ?? 0 },
                                                { lbl: 'Semana', min: pSem?.minutos ?? 0, comp: pSem?.completadas ?? 0 },
                                                { lbl: 'Mes', min: pMes?.minutos ?? 0, comp: pMes?.completadas ?? 0 },
                                            ].map(item => (
                                                <View key={item.lbl} style={styles.compFila}>
                                                    <Text style={[styles.compLbl, { color: colors.textSecondary }]}>{item.lbl}</Text>
                                                    <View style={[styles.compTrack, { backgroundColor: colors.isDark ? '#1E293B' : '#F1F5F9' }]}>
                                                        <View
                                                            style={[
                                                                styles.compFill,
                                                                { width: `${item.min > 0 ? Math.max(6, Math.round((item.min / maxMinComp) * 100)) : 0}%` },
                                                            ]}
                                                        />
                                                    </View>
                                                    <Text style={[styles.compVal, { color: colors.text }]}>
                                                        {item.min}m · {item.comp} ses.
                                                    </Text>
                                                </View>
                                            ))}
                                        </View>
                                    );
                                })()}

                                <View style={tarjeta}>
                                    <View style={styles.cardHeaderRow}>
                                        <Text style={[styles.tarjetaTitulo, { color: colors.text, marginBottom: 0 }]}>
                                            Ejercicios · {ETIQUETA_PERIODO[periodo]}
                                        </Text>
                                        <View style={styles.countPill}>
                                            <Text style={styles.countPillTxt}>{sesionesPeriodo.length}</Text>
                                        </View>
                                    </View>
                                    {sesionesPeriodo.length === 0 ? (
                                        <View style={styles.emptySesiones}>
                                            <Ionicons name="calendar-clear-outline" size={34} color={colors.textSecondary} />
                                            <Text style={[styles.texto, { color: colors.textSecondary, textAlign: 'center', marginTop: 8 }]}>
                                                No hay ejercicios registrados en {ETIQUETA_PERIODO[periodo].toLowerCase()}.
                                            </Text>
                                        </View>
                                    ) : sesionesPeriodo.map((s, i) => (
                                        <View key={i} style={[styles.sesion, { borderBottomColor: colors.cardBorder }]}>
                                            <View style={[styles.sesionIconWrap, { backgroundColor: s.completado ? '#DCFCE7' : '#FEE2E2' }]}>
                                                <Ionicons
                                                    name={s.completado ? 'checkmark-circle' : 'hand-left'}
                                                    size={22}
                                                    color={s.completado ? '#059669' : '#DC2626'}
                                                />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={[styles.texto, { color: colors.text, fontWeight: '700' }]}>{s.ejercicio}</Text>
                                                <Text style={[styles.textoChico, { color: colors.textSecondary }]}>
                                                    {new Date(s.fecha_hora_inicio).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}
                                                    {s.duracion_segundos ? ` · ${Math.max(1, Math.round(s.duracion_segundos / 60))} min` : ''}
                                                    {s.completado
                                                        ? (s.nivel_esfuerzo !== null ? ` · esfuerzo ${s.nivel_esfuerzo}/10` : '')
                                                        : ` · ${s.comentarios || 'Detenido'}`}
                                                </Text>
                                            </View>
                                            <View style={[styles.estadoBadge, { backgroundColor: s.completado ? '#DCFCE7' : '#FEE2E2' }]}>
                                                <Text style={[styles.estadoBadgeTxt, { color: s.completado ? '#15803D' : '#B91C1C' }]}>
                                                    {s.completado ? 'Completado' : 'Detenido'}
                                                </Text>
                                            </View>
                                        </View>
                                    ))}
                                </View>
                            </>
                        )}
                    </View>
                </ScrollView>
            </SafeAreaView>
        );
    }

    const adultosFiltrados = adultos.filter(a =>
        !busqueda.trim() || a.nombre.toLowerCase().includes(busqueda.trim().toLowerCase())
    );

    const autorizados = adultos.filter(a => a.estado === 'autorizado').length;
    const pendientes = adultos.length - autorizados;

    return (
        <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]}>
            <StatusBar barStyle="light-content" backgroundColor="#0F172A" />
            <LinearGradient
                colors={['#0F172A', '#1E3A8A']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.heroFull}
            >
                <View style={styles.webContainer}>
                    <View style={styles.encabezado}>
                        <View style={{ flex: 1 }}>
                            <View style={styles.heroBadgeWrap}>
                                <View style={styles.heroDot} />
                                <Text style={styles.heroBadge}>MÓDULO CUIDADOR</Text>
                            </View>
                            <Text style={styles.heroTitulo}>Hola{nombre ? `, ${nombre}` : ''}</Text>
                            <Text style={styles.heroSub}>
                                Selecciona un adulto mayor para revisar su actividad diaria, semanal, mensual y descargar su reporte PDF.
                            </Text>
                        </View>
                        <TouchableOpacity onPress={cerrarSesion} style={styles.botonSalirHero} accessibilityLabel="Cerrar sesión">
                            <Ionicons name="log-out-outline" size={18} color="#FCA5A5" />
                            <Text style={styles.botonSalirTxt}>Salir</Text>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.heroKpiRow}>
                        <View style={styles.heroKpiBox}>
                            <Text style={styles.heroKpiNum}>{autorizados}</Text>
                            <Text style={styles.heroKpiLbl}>Autorizados</Text>
                        </View>
                        <View style={styles.heroKpiBox}>
                            <Text style={styles.heroKpiNum}>{pendientes}</Text>
                            <Text style={styles.heroKpiLbl}>Pendientes</Text>
                        </View>
                        <TouchableOpacity
                            style={styles.heroKpiAction}
                            onPress={() => setMostrarVincular(v => !v)}
                            activeOpacity={0.85}
                        >
                            <Ionicons name={mostrarVincular ? 'close-circle' : 'person-add'} size={20} color="#FFFFFF" />
                            <Text style={styles.heroKpiActionTxt}>
                                {mostrarVincular ? 'Cerrar' : 'Vincular adulto'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </LinearGradient>

            <ScrollView
                style={[{ flex: 1, width: '100%' }, Platform.OS === 'web' ? ({ scrollBehavior: 'smooth' } as any) : null]}
                contentContainerStyle={[styles.contenido, { flexGrow: 1, paddingBottom: 80 }]}
                showsVerticalScrollIndicator={true}
                bounces={true}
                overScrollMode="always"
                keyboardShouldPersistTaps="handled"
                refreshControl={<RefreshControl refreshing={false} onRefresh={cargarAdultos} />}
            >
                <View style={styles.webContainer}>
                    {mostrarVincular && (
                        <View style={[...tarjeta, styles.vincularCard]}>
                            <Text style={[styles.tarjetaTitulo, { color: colors.text }]}>Vincular a un adulto mayor</Text>
                            <Text style={[styles.texto, { color: colors.textSecondary, marginBottom: 14 }]}>
                                Pídele al adulto mayor que abra su perfil, toque «Privacidad y cuidadores» y te comparta su código de 6 números.
                            </Text>
                            <TextInput
                                style={[styles.inputCodigo, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.inputText }]}
                                value={codigo}
                                onChangeText={t => setCodigo(t.replace(/\D/g, '').slice(0, 6))}
                                keyboardType="number-pad"
                                placeholder="000000"
                                placeholderTextColor={colors.textSecondary}
                                maxLength={12}
                            />
                            <TouchableOpacity style={styles.botonPrincipal} onPress={vincular} disabled={enviando}>
                                {enviando ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.botonPrincipalTexto}>Enviar solicitud</Text>}
                            </TouchableOpacity>
                        </View>
                    )}

                    <View style={styles.menuHeaderRow}>
                        <Text style={[styles.tarjetaTitulo, { color: colors.text, marginBottom: 0 }]}>
                            Menú de adultos mayores
                        </Text>
                        <View style={styles.menuHeaderRight}>
                            <TouchableOpacity
                                style={[styles.btnActualizar, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}
                                onPress={() => cargarAdultos()}
                                activeOpacity={0.8}
                            >
                                <Ionicons name="refresh" size={16} color="#2563EB" />
                                <Text style={styles.btnActualizarTxt}>Actualizar</Text>
                            </TouchableOpacity>
                            <Text style={[styles.textoChico, { color: colors.textSecondary }]}>
                                {adultosFiltrados.length} {adultosFiltrados.length === 1 ? 'registro' : 'registros'}
                            </Text>
                        </View>
                    </View>

                    {adultos.length > 2 && (
                        <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                            <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
                            <TextInput
                                style={[styles.searchInput, { color: colors.text }]}
                                value={busqueda}
                                onChangeText={setBusqueda}
                                placeholder="Buscar adulto mayor por nombre..."
                                placeholderTextColor={colors.textSecondary}
                            />
                        </View>
                    )}

                    {cargando ? (
                        <ActivityIndicator size="large" color="#2563EB" style={{ marginTop: 24 }} />
                    ) : adultosFiltrados.length === 0 ? (
                        <View style={[...tarjeta, { alignItems: 'center', paddingVertical: 36 }]}>
                            <Ionicons name="people-outline" size={50} color={colors.textSecondary} />
                            <Text style={[styles.texto, { color: colors.textSecondary, marginTop: 12, textAlign: 'center' }]}>
                                {adultos.length === 0
                                    ? 'Aún no tienes adultos mayores vinculados. Toca «Vincular adulto» arriba para agregar uno con su código.'
                                    : 'No se encontraron coincidencias.'}
                            </Text>
                        </View>
                    ) : (
                        <View style={styles.listaAdultos}>
                            {adultosFiltrados.map(a => {
                                const autorizado = a.estado === 'autorizado';
                                return (
                                    <TouchableOpacity
                                        key={a.id_vinculo}
                                        style={[...tarjeta, styles.filaAdulto, !autorizado && { opacity: 0.75 }]}
                                        onPress={() => verProgreso(a)}
                                        disabled={!autorizado}
                                        activeOpacity={0.82}
                                    >
                                        <View style={[styles.avatarMenu, { backgroundColor: autorizado ? '#DBEAFE' : '#FEF3C7' }]}>
                                            <Text style={[styles.avatarMenuTxt, { color: autorizado ? '#1D4ED8' : '#B45309' }]}>
                                                {a.nombre.charAt(0).toUpperCase()}
                                            </Text>
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <View style={styles.filaNombreRow}>
                                                <Text style={[styles.nombreAdulto, { color: colors.text }]}>{a.nombre}</Text>
                                                <View style={[styles.estadoPill, { backgroundColor: autorizado ? '#DCFCE7' : '#FEF3C7' }]}>
                                                    <Text style={[styles.estadoPillTxt, { color: autorizado ? '#15803D' : '#B45309' }]}>
                                                        {autorizado ? 'Autorizado' : 'Pendiente'}
                                                    </Text>
                                                </View>
                                            </View>
                                            {autorizado && a.nivel_funcional !== null && (
                                                <Text style={[styles.nivelTag, { color: '#2563EB' }]}>
                                                    {NOMBRE_NIVEL[a.nivel_funcional]}
                                                </Text>
                                            )}
                                            <Text style={[styles.textoChico, { color: colors.textSecondary }]}>
                                                {autorizado ? 'Toca para ver Día, Semana, Mes y descargar PDF' : 'Esperando que el adulto mayor autorice tu vínculo'}
                                            </Text>
                                        </View>
                                        {autorizado && (
                                            <View style={styles.chevronCircle}>
                                                <Ionicons name="chevron-forward" size={20} color="#2563EB" />
                                            </View>
                                        )}
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1 },
    contenido: { padding: 20, paddingBottom: 48 },
    webContainer: { width: '100%', maxWidth: 920, alignSelf: 'center' },
    heroFull: {
        paddingTop: Platform.OS === 'web' ? 22 : 16,
        paddingBottom: 22,
        paddingHorizontal: 20,
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
        ...Platform.select({
            web: { boxShadow: '0 10px 28px rgba(15, 23, 42, 0.25)' },
            ios: { shadowColor: '#0F172A', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 14 },
            android: { elevation: 8 },
        }),
    },
    heroBadgeWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
    heroDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#34D399' },
    heroBadge: { color: '#93C5FD', fontSize: 11, fontWeight: '800', letterSpacing: 1.3 },
    heroTitulo: { color: '#FFFFFF', fontSize: 28, fontWeight: '900', letterSpacing: -0.4 },
    heroSub: { color: '#CBD5E1', fontSize: 14, marginTop: 4, lineHeight: 20, maxWidth: 620 },
    encabezado: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    botonSalirHero: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: 'rgba(239, 68, 68, 0.16)',
        borderWidth: 1, borderColor: 'rgba(252, 165, 165, 0.35)',
        paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12,
    },
    botonSalirTxt: { color: '#FECACA', fontSize: 14, fontWeight: '700' },
    heroKpiRow: { flexDirection: 'row', gap: 10, marginTop: 18, flexWrap: 'wrap' },
    heroKpiBox: {
        flex: 1, minWidth: 110,
        backgroundColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)',
        borderRadius: 16, paddingVertical: 10, paddingHorizontal: 14,
    },
    heroKpiNum: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
    heroKpiLbl: { color: '#BFDBFE', fontSize: 12, fontWeight: '600', marginTop: 1 },
    heroKpiAction: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        backgroundColor: '#2563EB', borderRadius: 16, paddingHorizontal: 18, paddingVertical: 12,
        borderWidth: 1, borderColor: 'rgba(147, 197, 253, 0.4)',
        ...Platform.select({ web: { cursor: 'pointer' as any } }),
    },
    heroKpiActionTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
    vincularCard: { borderWidth: 1.5, borderColor: '#93C5FD' },
    menuHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    searchBox: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, minHeight: 46, marginBottom: 14,
    },
    searchInput: { flex: 1, fontSize: 16, paddingVertical: 8 },
    listaAdultos: { gap: 4 },
    filaAdulto: {
        flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 86,
        ...Platform.select({
            web: { boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)', cursor: 'pointer' as any },
            ios: { shadowColor: '#0F172A', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6 },
            android: { elevation: 2 },
        }),
    },
    filaNombreRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
    nombreAdulto: { fontSize: 18, fontWeight: '800' },
    estadoPill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
    estadoPillTxt: { fontSize: 12, fontWeight: '800' },
    chevronCircle: {
        width: 36, height: 36, borderRadius: 18, backgroundColor: '#EFF6FF',
        justifyContent: 'center', alignItems: 'center',
    },
    topBarDetalle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 },
    pdfActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    volverHero: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12,
    },
    volverHeroTexto: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
    btnImprimir: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)',
        paddingHorizontal: 13, paddingVertical: 10, borderRadius: 14,
        ...Platform.select({ web: { cursor: 'pointer' as any } }),
    },
    btnPdf: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        backgroundColor: '#DC2626', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14,
        ...Platform.select({
            web: { boxShadow: '0 4px 12px rgba(220, 38, 38, 0.35)', cursor: 'pointer' as any },
            ios: { shadowColor: '#DC2626', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
            android: { elevation: 4 },
        }),
    },
    btnPdfTexto: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
    menuHeaderRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    btnActualizar: {
        flexDirection: 'row', alignItems: 'center', gap: 5,
        borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6,
        ...Platform.select({ web: { cursor: 'pointer' as any } }),
    },
    btnActualizarTxt: { color: '#2563EB', fontSize: 13, fontWeight: '700' },
    cumplimientoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    barraProgresoFondo: { height: 12, borderRadius: 6, overflow: 'hidden', marginBottom: 14 },
    barraProgresoRelleno: { height: '100%', borderRadius: 6 },
    compFila: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
    compLbl: { width: 58, fontSize: 13, fontWeight: '700' },
    compTrack: { flex: 1, height: 12, borderRadius: 6, overflow: 'hidden' },
    compFill: { height: '100%', borderRadius: 6, backgroundColor: '#2563EB' },
    compVal: { width: 92, textAlign: 'right', fontSize: 12, fontWeight: '700' },
    perfilHeroRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    perfilMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
    heroChip: {
        flexDirection: 'row', alignItems: 'center', gap: 5,
        backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999,
    },
    heroChipTxt: { color: '#E0F2FE', fontSize: 12, fontWeight: '700' },
    avatarGrande: {
        width: 58, height: 58, borderRadius: 29, backgroundColor: '#DBEAFE',
        justifyContent: 'center', alignItems: 'center',
        borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)',
    },
    avatarGrandeTxt: { fontSize: 24, fontWeight: '900', color: '#1D4ED8' },
    rachaBadge: {
        flexDirection: 'row', alignItems: 'center', gap: 5,
        backgroundColor: '#FFF7ED', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999,
    },
    rachaBadgeTxt: { color: '#C2410C', fontWeight: '800', fontSize: 14 },
    periodoTabs: {
        flexDirection: 'row', borderWidth: 1, borderRadius: 16, padding: 5, marginBottom: 10, gap: 6,
    },
    periodoTab: {
        flex: 1, flexDirection: 'row', gap: 6, paddingVertical: 11, borderRadius: 12,
        alignItems: 'center', justifyContent: 'center',
    },
    periodoTabActivo: {
        backgroundColor: '#2563EB',
        ...Platform.select({
            web: { boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)' },
            ios: { shadowColor: '#2563EB', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.25, shadowRadius: 6 },
            android: { elevation: 3 },
        }),
    },
    periodoTabTxt: { fontSize: 15, fontWeight: '800' },
    periodoCaption: { fontSize: 14, marginBottom: 14, textAlign: 'center' },
    tarjeta: { borderWidth: 1, borderRadius: 20, padding: 18, marginBottom: 14 },
    tarjetaTitulo: { fontSize: 19, fontWeight: '800', marginBottom: 12 },
    cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    countPill: { backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
    countPillTxt: { color: '#1D4ED8', fontSize: 13, fontWeight: '800' },
    emptySesiones: { alignItems: 'center', paddingVertical: 24 },
    texto: { fontSize: 16, lineHeight: 23 },
    textoChico: { fontSize: 14, lineHeight: 20, marginTop: 2 },
    nivelTag: { fontSize: 14, fontWeight: '700', marginTop: 2 },
    inputCodigo: {
        borderWidth: 2, borderRadius: 14, minHeight: 60, fontSize: 28, fontWeight: '800',
        textAlign: 'center', letterSpacing: 10, marginBottom: 12,
    },
    botonPrincipal: { backgroundColor: '#1D4ED8', borderRadius: 16, minHeight: 54, justifyContent: 'center', alignItems: 'center' },
    botonPrincipalTexto: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
    avatarMenu: { width: 52, height: 52, borderRadius: 26, justifyContent: 'center', alignItems: 'center' },
    avatarMenuTxt: { fontSize: 21, fontWeight: '900' },
    alerta: {
        flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: '#FEE2E2',
        borderColor: '#FCA5A5', borderWidth: 2, borderRadius: 16, padding: 14, marginBottom: 14,
    },
    alertaTexto: { flex: 1, fontSize: 15, lineHeight: 21, color: '#7F1D1D', fontWeight: '700' },
    filaResumen: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
    dato: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: 18, padding: 16, alignItems: 'center' },
    datoIconWrap: { width: 42, height: 42, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
    datoValor: { fontSize: 24, fontWeight: '900', marginTop: 2 },
    datoTexto: { fontSize: 13, textAlign: 'center', marginTop: 2, fontWeight: '600' },
    barras: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 140, marginTop: 8 },
    barraCol: { alignItems: 'center', flex: 1 },
    barraNum: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
    barra: { width: 26, borderRadius: 8 },
    barraDia: { fontSize: 14, marginTop: 6, fontWeight: '600' },
    sesion: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1 },
    sesionIconWrap: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    estadoBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
    estadoBadgeTxt: { fontSize: 12, fontWeight: '800' },
});
