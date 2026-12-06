import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Switch,
    Alert,
    ActivityIndicator,
    Modal,
    TextInput,
    Platform
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MenuInferior from '../components/MenuInferior';
import { PantallaCompleta, Columna, Rejilla } from '../components/hero';
import { T } from '../constants/tema';
import { usePaletaVital } from '../hooks/usePaletaVital';
import { API_URL } from '../constants/config';
import { fetchSeguro } from '../utils/api';
import { avisar } from '../utils/dialogos';
import {
    solicitarPermisoNotificaciones,
    estadoPermisoNotificaciones,
    reproducirCampanaAlarma,
    pronunciarAvisoVoz,
    mostrarNotificacionSistema,
    obtenerVolumenAlarma,
    guardarVolumenAlarma,
    normalizarHora24,
    formatearHora12
} from '../utils/alarmaService';

interface Recordatorio {
    id: number;
    hora: string;
    activo: boolean;
    dias: string[];
    label: string;
}

export default function RecordatoriosScreen() {
    const router = useRouter();
    const { p, temaOscuro } = usePaletaVital();
    const [cargando, setCargando] = useState(true);
    const [notificacionesActivas, setNotificacionesActivas] = useState(true);
    const [recordatorios, setRecordatorios] = useState<Recordatorio[]>([]);
    const [modalVisible, setModalVisible] = useState(false);

    const [horaInput, setHoraInput] = useState('09');
    const [minutosInput, setMinutosInput] = useState('00');
    const [periodoInput, setPeriodoInput] = useState<'AM' | 'PM'>('AM');
    const [nuevaEtiqueta, setNuevaEtiqueta] = useState('');
    const [diasSeleccionados, setDiasSeleccionados] = useState<string[]>(['L', 'M', 'X', 'J', 'V']);
    const [permisoNativo, setPermisoNativo] = useState<string>('default');

    const [volumen, setVolumen] = useState<number>(0.8);
    const [probando, setProbando] = useState(false);

    const TODOS_DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

    useEffect(() => {
        setPermisoNativo(estadoPermisoNotificaciones());
        obtenerVolumenAlarma().then(setVolumen);
    }, []);

    const cambiarVolumen = async (delta: number) => {
        const nuevo = Math.round(Math.max(0.1, Math.min(1.0, volumen + delta)) * 10) / 10;
        setVolumen(nuevo);
        await guardarVolumenAlarma(nuevo);
    };

    const probarAlarma = async () => {
        if (probando) return;
        setProbando(true);
        if (Platform.OS === 'web' && typeof (window as any).probarAlarmaVitalApp === 'function') {
            (window as any).probarAlarmaVitalApp('Rutina Vital de prueba');
        } else {
            await reproducirCampanaAlarma(volumen);
            await pronunciarAvisoVoz('Hola. Esta es una prueba de tu recordatorio de VitalApp a este volumen.', volumen);
            mostrarNotificacionSistema('Prueba de recordatorio ⏰', 'Tu alarma y notificaciones en pantalla están listas.');
        }
        setTimeout(() => setProbando(false), 2500);
    };

    const activarPermisosNativos = async () => {
        const ok = await solicitarPermisoNotificaciones();
        setPermisoNativo(estadoPermisoNotificaciones());
        if (ok) {
            avisar('Notificaciones activas', 'Ahora recibirás avisos en tu pantalla cuando sea hora de tu ejercicio.');
            if (Platform.OS === 'web' && typeof (window as any).probarAlarmaVitalApp === 'function') {
                (window as any).probarAlarmaVitalApp('Aviso en pantalla activado');
            }
        } else {
            avisar('Permisos pendientes', 'Puedes activar las notificaciones desde el icono del candado en la barra de tu navegador.');
        }
    };

    useFocusEffect(
        useCallback(() => {
            cargarRecordatorios();
        }, [])
    );

    const subirRecordatorios = async (lista: Recordatorio[]) => {
        try {
            await fetchSeguro(`${API_URL}/recordatorios`, {
                method: 'PUT',
                body: JSON.stringify({ recordatorios: lista }),
            });
        } catch (error) {
            console.log('No se pudieron guardar los recordatorios en la BD:', error);
        }
    };

    const cargarRecordatorios = async () => {
        try {
            setCargando(true);
            const guardados = await AsyncStorage.getItem('recordatorios');
            const notifGuardadas = await AsyncStorage.getItem('notifications');
            const locales: Recordatorio[] | null = guardados ? JSON.parse(guardados) : null;

            let lista: Recordatorio[] | null = null;
            try {
                const res = await fetchSeguro(`${API_URL}/recordatorios`);
                const data = await res.json();
                if (data.success && data.recordatorios.length > 0) lista = data.recordatorios;
            } catch (error) {
                console.log('Sin conexión, usando recordatorios guardados en el teléfono:', error);
            }

            if (!lista) {
                lista = locales ?? [
                    { id: 1, hora: '09:00', activo: true, dias: ['L', 'M', 'X', 'J', 'V'], label: 'Rutina matutina' },
                    { id: 2, hora: '18:00', activo: true, dias: ['L', 'M', 'X', 'J', 'V'], label: 'Ejercicio vespertino' },
                ];
                await subirRecordatorios(lista);
            }

            const listaNormalizada = lista.map(r => ({
                ...r,
                hora: normalizarHora24(r.hora),
            }));

            setRecordatorios(listaNormalizada);
            await AsyncStorage.setItem('recordatorios', JSON.stringify(listaNormalizada));

            if (notifGuardadas !== null) {
                setNotificacionesActivas(notifGuardadas === 'true');
            }
        } catch (error) {
            console.log('Error cargando recordatorios:', error);
        } finally {
            setCargando(false);
        }
    };

    const guardarRecordatorios = async (nuevos: Recordatorio[]) => {
        const limpios = nuevos.map(r => ({ ...r, hora: normalizarHora24(r.hora) }));
        setRecordatorios(limpios);
        await AsyncStorage.setItem('recordatorios', JSON.stringify(limpios));
        await subirRecordatorios(limpios);
    };

    const toggleRecordatorio = async (id: number) => {
        const nuevos = recordatorios.map(r =>
            r.id === id ? { ...r, activo: !r.activo } : r
        );
        await guardarRecordatorios(nuevos);
    };

    const toggleNotificacionesGlobal = async (valor: boolean) => {
        setNotificacionesActivas(valor);
        await AsyncStorage.setItem('notifications', valor.toString());
    };

    const toggleDia = (dia: string) => {
        if (diasSeleccionados.includes(dia)) {
            setDiasSeleccionados(diasSeleccionados.filter(d => d !== dia));
        } else {
            setDiasSeleccionados([...diasSeleccionados, dia]);
        }
    };

    const abrirModalNuevo = () => {
        const ahora = new Date();
        let h = ahora.getHours();
        const p: 'AM' | 'PM' = h >= 12 ? 'PM' : 'AM';
        h = h % 12;
        if (h === 0) h = 12;
        setHoraInput(String(h).padStart(2, '0'));
        setMinutosInput(String(ahora.getMinutes()).padStart(2, '0'));
        setPeriodoInput(p);
        setNuevaEtiqueta('');
        setDiasSeleccionados(['L', 'M', 'X', 'J', 'V']);
        setModalVisible(true);
    };

    const agregarRecordatorio = async () => {
        const hNum = parseInt(horaInput, 10);
        const mNum = parseInt(minutosInput, 10);

        if (isNaN(hNum) || hNum < 1 || hNum > 12) {
            avisar('Hora inválida', 'La hora debe ser un número del 1 al 12.');
            return;
        }
        if (isNaN(mNum) || mNum < 0 || mNum > 59) {
            avisar('Minutos inválidos', 'Los minutos deben estar entre 00 y 59.');
            return;
        }

        let h24 = hNum;
        if (periodoInput === 'PM' && h24 !== 12) h24 += 12;
        if (periodoInput === 'AM' && h24 === 12) h24 = 0;

        const hora24Final = `${String(h24).padStart(2, '0')}:${String(mNum).padStart(2, '0')}`;

        if (diasSeleccionados.length === 0) {
            avisar('Selecciona días', 'Debes seleccionar al menos un día para el recordatorio.');
            return;
        }

        const nuevoId = recordatorios.length > 0 ? Math.max(...recordatorios.map(r => r.id)) + 1 : 1;
        const nuevo: Recordatorio = {
            id: nuevoId,
            hora: hora24Final,
            activo: true,
            dias: diasSeleccionados,
            label: nuevaEtiqueta.trim() || 'Recordatorio de ejercicio'
        };

        const nuevos = [...recordatorios, nuevo];
        await guardarRecordatorios(nuevos);

        setModalVisible(false);
        avisar('¡Recordatorio programado!', `Se activará a las ${String(hNum).padStart(2, '0')}:${String(mNum).padStart(2, '0')} ${periodoInput}.`);
    };

    const eliminarRecordatorio = (id: number) => {
        if (Platform.OS === 'web') {
            if (window.confirm('¿Eliminar este recordatorio?')) {
                const nuevos = recordatorios.filter(r => r.id !== id);
                guardarRecordatorios(nuevos);
            }
        } else {
            Alert.alert(
                'Eliminar recordatorio',
                '¿Estás seguro de que quieres eliminar este recordatorio?',
                [
                    { text: 'Cancelar', style: 'cancel' },
                    {
                        text: 'Eliminar',
                        style: 'destructive',
                        onPress: async () => {
                            const nuevos = recordatorios.filter(r => r.id !== id);
                            await guardarRecordatorios(nuevos);
                        }
                    }
                ]
            );
        }
    };

    if (cargando) {
        return (
            <PantallaCompleta menu={<MenuInferior />}>
                <View style={styles.centeredContainer}>
                    <ActivityIndicator size="large" color={T.acento} />
                    <Text style={styles.loadingText}>Cargando recordatorios...</Text>
                </View>
            </PantallaCompleta>
        );
    }

    const cardDinamica = [styles.card, { backgroundColor: p.cardBg, borderWidth: 1, borderColor: p.cardBorder }];

    const columnaConfiguracion = (
        <View style={{ gap: 18 }}>
            {/* Interruptor global */}
            <View style={cardDinamica}>
                <View style={styles.globalRow}>
                    <View style={[styles.iconCircleBlue, { backgroundColor: p.iconBgBlue }]}>
                        <Ionicons name="notifications" size={28} color={temaOscuro ? T.acento : T.primario} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.cardTitle, { color: p.textoPrincipal }]}>Notificaciones</Text>
                        <Text style={[styles.cardSub, { color: p.textoSecundario }]}>Recibir avisos diarios en estos horarios</Text>
                    </View>
                    <Switch
                        value={notificacionesActivas}
                        onValueChange={toggleNotificacionesGlobal}
                        trackColor={{ false: '#CBD5E1', true: '#93C5FD' }}
                        thumbColor={notificacionesActivas ? T.primario : '#F8FAFC'}
                    />
                </View>
            </View>

            {/* Banner de avisos en pantalla */}
            <TouchableOpacity
                style={styles.cardAviso}
                onPress={activarPermisosNativos}
                activeOpacity={0.85}
                accessibilityRole="button"
            >
                <View style={styles.iconCircleAmber}>
                    <Ionicons name="desktop-outline" size={26} color="#B45309" />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={styles.avisoTitulo}>
                        {permisoNativo === 'granted' ? 'Avisos en pantalla activados ✓' : 'Activar avisos en pantalla'}
                    </Text>
                    <Text style={styles.avisoSub}>
                        {permisoNativo === 'granted'
                            ? 'Toca aquí para ver una prueba de cómo aparecerá tu recordatorio'
                            : 'Recibe avisos visuales aunque estés en otra pestaña o ventana'}
                    </Text>
                </View>
                <Ionicons name="play-circle" size={28} color="#D97706" />
            </TouchableOpacity>

            {/* Tarjeta de Sonido y Voz */}
            <View style={cardDinamica}>
                <View style={styles.soundHeaderRow}>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.cardTitle, { color: p.textoPrincipal }]}>Sonido y Voz</Text>
                        <Text style={[styles.cardSub, { color: p.textoSecundario }]}>Ajusta el volumen y prueba tu aviso</Text>
                    </View>
                    <TouchableOpacity
                        style={[styles.btnProbar, probando && styles.btnProbarActivo]}
                        onPress={probarAlarma}
                        activeOpacity={0.85}
                    >
                        <Ionicons
                            name={probando ? 'volume-high' : 'volume-medium'}
                            size={20}
                            color="#FFFFFF"
                        />
                        <Text style={styles.btnProbarTxt}>
                            {probando ? 'Sonando...' : 'Probar'}
                        </Text>
                    </TouchableOpacity>
                </View>

                <View style={[styles.volumenBox, { backgroundColor: p.boxBg, borderColor: p.boxBorder }]}>
                    <Text style={[styles.volumenLabel, { color: p.textoPrincipal }]}>Volumen de la voz y campana:</Text>
                    <View style={styles.volumenControles}>
                        <TouchableOpacity
                            style={[styles.btnVolumenPaso, { backgroundColor: p.cardBg, borderColor: p.boxBorder }]}
                            onPress={() => cambiarVolumen(-0.1)}
                            activeOpacity={0.75}
                        >
                            <Ionicons name="volume-low" size={20} color={p.textoPrincipal} />
                            <Text style={[styles.btnVolumenTxt, { color: p.textoPrincipal }]}>Bajar</Text>
                        </TouchableOpacity>

                        <View style={[styles.volumenBarraContenedor, { backgroundColor: p.divisor }]}>
                            <View style={[styles.volumenBarraRelleno, { width: `${Math.round(volumen * 100)}%` }]} />
                            <Text style={[styles.volumenPorcentajeTxt, { color: temaOscuro ? '#FFFFFF' : '#0F172A' }]}>
                                {Math.round(volumen * 100)}%
                            </Text>
                        </View>

                        <TouchableOpacity
                            style={[styles.btnVolumenPaso, { backgroundColor: p.cardBg, borderColor: p.boxBorder }]}
                            onPress={() => cambiarVolumen(0.1)}
                            activeOpacity={0.75}
                        >
                            <Ionicons name="volume-high" size={20} color={temaOscuro ? T.acento : T.primario} />
                            <Text style={[styles.btnVolumenTxt, { color: temaOscuro ? T.acento : T.primario }]}>Subir</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>

            {/* Consejo Vital */}
            <View style={styles.motivationCard}>
                <View style={styles.motivationHeader}>
                    <Ionicons name="bulb" size={26} color="#B45309" />
                    <Text style={styles.motivationTitle}>Consejo Vital</Text>
                </View>
                <Text style={styles.motivationText}>
                    La constancia es la clave del éxito. Establece horarios fijos para tus ejercicios y tu cuerpo se acostumbrará a la rutina.
                </Text>
            </View>
        </View>
    );

    const columnaHorarios = (
        <View style={{ gap: 16 }}>
            <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Horarios programados</Text>
                <View style={styles.countPill}>
                    <Text style={styles.countPillText}>
                        {recordatorios.length} {recordatorios.length === 1 ? 'horario' : 'horarios'}
                    </Text>
                </View>
            </View>

            {recordatorios.length === 0 ? (
                <View style={styles.emptyCard}>
                    <View style={styles.emptyIconCircle}>
                        <Ionicons name="alarm-outline" size={50} color={T.acento} />
                    </View>
                    <Text style={styles.emptyText}>Sin recordatorios</Text>
                    <Text style={styles.emptySubtext}>Toca el botón «Nuevo horario» arriba para programar uno</Text>
                    <TouchableOpacity style={styles.emptyBtn} onPress={abrirModalNuevo}>
                        <Ionicons name="add-circle" size={22} color="#FFFFFF" />
                        <Text style={styles.emptyBtnText}>Crear mi primer recordatorio</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                recordatorios.map((recordatorio) => {
                    const horaInfo = formatearHora12(recordatorio.hora);
                    const esManana = horaInfo.periodo === 'AM';

                    return (
                        <View
                            key={recordatorio.id}
                            style={[
                                styles.reminderCard,
                                { backgroundColor: p.cardBg, borderWidth: 1, borderColor: p.cardBorder },
                                !recordatorio.activo && styles.reminderCardInactive
                            ]}
                        >
                            <View style={styles.reminderTop}>
                                <View style={styles.reminderTimeContainer}>
                                    <View style={[
                                        styles.timeIconCircle,
                                        { backgroundColor: recordatorio.activo ? (esManana ? '#FEF3C7' : '#DBEAFE') : p.divisor }
                                    ]}>
                                        <Ionicons
                                            name={esManana ? 'sunny' : 'moon'}
                                            size={24}
                                            color={recordatorio.activo ? (esManana ? '#D97706' : T.primario) : p.textoSecundario}
                                        />
                                    </View>
                                    <View>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                            <Text style={[
                                                styles.reminderTime,
                                                { color: recordatorio.activo ? p.textoPrincipal : p.textoSecundario }
                                            ]}>
                                                {horaInfo.hora12}
                                            </Text>
                                            <View style={[styles.periodoBadge, esManana ? styles.periodoBadgeAM : styles.periodoBadgePM]}>
                                                <Text style={[styles.periodoBadgeTxt, esManana ? styles.periodoBadgeTxtAM : styles.periodoBadgeTxtPM]}>
                                                    {horaInfo.periodo}
                                                </Text>
                                            </View>
                                        </View>
                                        <Text style={[styles.hora24Subtxt, { color: p.textoSecundario }]}>
                                            {esManana ? 'Mañana' : 'Tarde / Noche'} ({horaInfo.hora24} hrs)
                                        </Text>
                                    </View>
                                </View>

                                <View style={styles.reminderActions}>
                                    <Switch
                                        value={recordatorio.activo}
                                        onValueChange={() => toggleRecordatorio(recordatorio.id)}
                                        trackColor={{ false: '#CBD5E1', true: '#93C5FD' }}
                                        thumbColor={recordatorio.activo ? T.primario : '#F8FAFC'}
                                    />
                                    <TouchableOpacity
                                        onPress={() => eliminarRecordatorio(recordatorio.id)}
                                        style={styles.deleteBtn}
                                        accessibilityLabel={`Eliminar ${recordatorio.label}`}
                                    >
                                        <Ionicons name="trash-outline" size={22} color="#DC2626" />
                                    </TouchableOpacity>
                                </View>
                            </View>

                            <Text style={[
                                styles.reminderLabel,
                                { color: recordatorio.activo ? p.textoPrincipal : p.textoSecundario }
                            ]}>
                                {recordatorio.label}
                            </Text>

                            <View style={styles.diasContainer}>
                                {TODOS_DIAS.map((dia, index) => {
                                    const activoDia = recordatorio.dias.includes(dia);
                                    return (
                                        <View
                                            key={`${recordatorio.id}-${dia}-${index}`}
                                            style={[
                                                styles.diaBadge,
                                                { backgroundColor: p.divisor },
                                                activoDia && (recordatorio.activo ? styles.diaBadgeActive : styles.diaBadgeInactive)
                                            ]}
                                        >
                                            <Text style={[
                                                styles.diaText,
                                                { color: activoDia ? '#FFFFFF' : p.textoSecundario }
                                            ]}>
                                                {dia}
                                            </Text>
                                        </View>
                                    );
                                })}
                            </View>
                        </View>
                    );
                })
            )}
        </View>
    );

    return (
        <PantallaCompleta menu={<MenuInferior />}>
            <Columna>
                {/* Cabecera */}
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
                        <View style={{ flex: 1 }}>
                            <Text style={styles.headerTitle}>
                                Mis <Text style={{ color: T.acento }}>Recordatorios</Text>
                            </Text>
                            <Text style={styles.headerSubtitle}>
                                Programa tus horarios de ejercicio con avisos visuales y de voz.
                            </Text>
                        </View>
                    </View>

                    <TouchableOpacity
                        onPress={abrirModalNuevo}
                        style={styles.newButton}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                    >
                        <Ionicons name="add-circle" size={24} color="#FFFFFF" />
                        <Text style={styles.newButtonText}>Nuevo horario</Text>
                    </TouchableOpacity>
                </View>

                <Rejilla izquierda={columnaConfiguracion} derecha={columnaHorarios} />
            </Columna>

            {/* Modal Nuevo Recordatorio */}
            <Modal
                visible={modalVisible}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: p.modalBg, borderWidth: 1, borderColor: p.cardBorder }]}>
                        <View style={styles.modalHeader}>
                            <Text style={[styles.modalTitle, { color: p.textoPrincipal }]}>Nuevo Recordatorio</Text>
                            <TouchableOpacity onPress={() => setModalVisible(false)} style={[styles.modalCloseBtn, { backgroundColor: p.boxBg }]}>
                                <Ionicons name="close" size={26} color={p.textoPrincipal} />
                            </TouchableOpacity>
                        </View>

                        <Text style={[styles.modalLabel, { color: p.textoPrincipal }]}>Hora y momento del día</Text>
                        <View style={styles.horaSelectorRow}>
                            <View style={styles.inputHoraWrap}>
                                <Text style={[styles.subInputLabel, { color: p.textoSecundario }]}>Hora</Text>
                                <TextInput
                                    style={[styles.horaNumberInput, { backgroundColor: p.inputBg, borderColor: p.boxBorder, color: p.textoPrincipal }]}
                                    placeholder="09"
                                    placeholderTextColor={p.placeholder}
                                    value={horaInput}
                                    onChangeText={(txt) => setHoraInput(txt.replace(/\D/g, '').slice(0, 2))}
                                    keyboardType="numeric"
                                    maxLength={2}
                                />
                            </View>

                            <Text style={[styles.dosPuntosTxt, { color: p.textoPrincipal }]}>:</Text>

                            <View style={styles.inputHoraWrap}>
                                <Text style={[styles.subInputLabel, { color: p.textoSecundario }]}>Minutos</Text>
                                <TextInput
                                    style={[styles.horaNumberInput, { backgroundColor: p.inputBg, borderColor: p.boxBorder, color: p.textoPrincipal }]}
                                    placeholder="00"
                                    placeholderTextColor={p.placeholder}
                                    value={minutosInput}
                                    onChangeText={(txt) => setMinutosInput(txt.replace(/\D/g, '').slice(0, 2))}
                                    keyboardType="numeric"
                                    maxLength={2}
                                />
                            </View>

                            <View style={styles.periodoToggleWrap}>
                                <TouchableOpacity
                                    style={[
                                        styles.btnPeriodo,
                                        { backgroundColor: p.boxBg, borderColor: p.boxBorder },
                                        periodoInput === 'AM' && styles.btnPeriodoActivoAM
                                    ]}
                                    onPress={() => setPeriodoInput('AM')}
                                    activeOpacity={0.85}
                                >
                                    <Ionicons
                                        name="sunny"
                                        size={20}
                                        color={periodoInput === 'AM' ? '#FFFFFF' : '#D97706'}
                                    />
                                    <Text style={[styles.btnPeriodoTxt, { color: periodoInput === 'AM' ? '#FFFFFF' : p.textoPrincipal }]}>
                                        a. m.
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[
                                        styles.btnPeriodo,
                                        { backgroundColor: p.boxBg, borderColor: p.boxBorder },
                                        periodoInput === 'PM' && styles.btnPeriodoActivoPM
                                    ]}
                                    onPress={() => setPeriodoInput('PM')}
                                    activeOpacity={0.85}
                                >
                                    <Ionicons
                                        name="moon"
                                        size={20}
                                        color={periodoInput === 'PM' ? '#FFFFFF' : (temaOscuro ? T.acento : T.primario)}
                                    />
                                    <Text style={[styles.btnPeriodoTxt, { color: periodoInput === 'PM' ? '#FFFFFF' : p.textoPrincipal }]}>
                                        p. m.
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        <View style={[styles.previewBox, { backgroundColor: p.pillBg, borderColor: p.inputBorder }]}>
                            <Ionicons name="information-circle" size={22} color={p.pillText} />
                            <Text style={[styles.previewTxt, { color: p.textoPrincipal }]}>
                                Programando para las{' '}
                                <Text style={{ fontWeight: '900', color: p.pillText }}>
                                    {horaInput || '12'}:{minutosInput || '00'} {periodoInput}
                                </Text>{' '}
                                ({periodoInput === 'AM' ? 'en la mañana' : 'en la tarde / noche'})
                            </Text>
                        </View>

                        <Text style={[styles.modalLabel, { color: p.textoPrincipal }]}>Nombre del recordatorio</Text>
                        <TextInput
                            style={[styles.modalInput, { backgroundColor: p.inputBg, borderColor: p.boxBorder, color: p.textoPrincipal }]}
                            placeholder="Ej: Ejercicio de brazos, Rutina matutina..."
                            placeholderTextColor={p.placeholder}
                            value={nuevaEtiqueta}
                            onChangeText={setNuevaEtiqueta}
                        />

                        <Text style={[styles.modalLabel, { color: p.textoPrincipal }]}>Días que se repetirá</Text>
                        <View style={styles.modalDias}>
                            {TODOS_DIAS.map((dia, index) => {
                                const activo = diasSeleccionados.includes(dia);
                                return (
                                    <TouchableOpacity
                                        key={`modal-${dia}-${index}`}
                                        style={[
                                            styles.modalDiaBadge,
                                            { backgroundColor: p.divisor },
                                            activo && styles.modalDiaBadgeActive
                                        ]}
                                        onPress={() => toggleDia(dia)}
                                        activeOpacity={0.85}
                                    >
                                        <Text style={[styles.modalDiaText, { color: activo ? '#FFFFFF' : p.textoPrincipal }]}>
                                            {dia}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        <TouchableOpacity style={styles.modalSaveBtn} onPress={agregarRecordatorio} activeOpacity={0.85}>
                            <Ionicons name="checkmark-circle" size={24} color="#FFFFFF" />
                            <Text style={styles.modalSaveBtnText}>Guardar Recordatorio</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </PantallaCompleta>
    );
}

const styles = StyleSheet.create({
    centeredContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 140 },
    loadingText: { marginTop: 16, fontSize: 20, fontWeight: '700', color: '#FFFFFF' },
    headerTop: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 },
    headerTitleGroup: { flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1, minWidth: 260 },
    backButton: {
        width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(255, 255, 255, 0.12)',
        borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)', justifyContent: 'center', alignItems: 'center',
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    headerTitle: { fontSize: 32, fontWeight: '900', color: '#FFFFFF' },
    headerSubtitle: { fontSize: 17, color: '#D5DDF2', marginTop: 2, fontWeight: '500', lineHeight: 24 },
    newButton: {
        flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: T.primario,
        paddingHorizontal: 20, paddingVertical: 13, borderRadius: 14, minHeight: 50,
        ...Platform.select({ web: { cursor: 'pointer', boxShadow: '0 6px 20px rgba(37, 99, 235, 0.35)' } as any }),
    },
    newButtonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
    card: {
        borderRadius: 22, padding: 20,
        ...Platform.select({
            web: { boxShadow: '0 6px 20px rgba(0, 0, 0, 0.22)' } as any,
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.22, shadowRadius: 12 },
            android: { elevation: 5 },
        }),
    },
    globalRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    iconCircleBlue: { width: 52, height: 52, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
    iconCircleAmber: { width: 52, height: 52, borderRadius: 16, backgroundColor: '#FEF3C7', justifyContent: 'center', alignItems: 'center' },
    cardTitle: { fontSize: 20, fontWeight: '900' },
    cardSub: { fontSize: 16, fontWeight: '500', marginTop: 2 },
    cardAviso: {
        flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#FFFBEB',
        borderWidth: 1.5, borderColor: '#FCD34D', borderRadius: 22, padding: 18,
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    avisoTitulo: { fontSize: 18, fontWeight: '900', color: '#78350F' },
    avisoSub: { fontSize: 15, color: '#92400E', lineHeight: 21, marginTop: 2, fontWeight: '600' },
    soundHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 },
    btnProbar: {
        flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: T.primario,
        paddingHorizontal: 16, paddingVertical: 11, borderRadius: 12, minHeight: 46,
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    btnProbarActivo: { backgroundColor: '#047857' },
    btnProbarTxt: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
    volumenBox: { borderRadius: 16, padding: 14, borderWidth: 1 },
    volumenLabel: { fontSize: 16, fontWeight: '700', marginBottom: 10 },
    volumenControles: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    btnVolumenPaso: {
        flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1,
        paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, minHeight: 44,
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    btnVolumenTxt: { fontSize: 15, fontWeight: '800' },
    volumenBarraContenedor: { flex: 1, height: 36, borderRadius: 10, overflow: 'hidden', justifyContent: 'center', alignItems: 'center', position: 'relative' },
    volumenBarraRelleno: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#3B82F6' },
    volumenPorcentajeTxt: { fontSize: 15, fontWeight: '900', zIndex: 1 },
    motivationCard: { backgroundColor: '#FEF3C7', borderWidth: 1.5, borderColor: '#F59E0B', borderRadius: 22, padding: 20 },
    motivationHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
    motivationTitle: { fontSize: 20, fontWeight: '900', color: '#78350F' },
    motivationText: { fontSize: 17, lineHeight: 25, color: '#78350F', fontWeight: '600' },
    sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
    sectionTitle: { fontSize: 22, fontWeight: '900', color: '#FFFFFF' },
    countPill: {
        backgroundColor: 'rgba(255, 255, 255, 0.12)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)',
        paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999,
    },
    countPillText: { color: T.acento, fontSize: 15, fontWeight: '800' },
    emptyCard: {
        alignItems: 'center', paddingVertical: 44, paddingHorizontal: 24,
        backgroundColor: 'rgba(255, 255, 255, 0.08)', borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.16)',
    },
    emptyIconCircle: {
        width: 96, height: 96, borderRadius: 48, backgroundColor: 'rgba(56, 189, 248, 0.15)',
        justifyContent: 'center', alignItems: 'center', marginBottom: 16,
    },
    emptyText: { fontSize: 22, fontWeight: '900', color: '#FFFFFF', marginBottom: 6 },
    emptySubtext: { fontSize: 17, color: '#D5DDF2', textAlign: 'center', marginBottom: 20 },
    emptyBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: T.primario, paddingHorizontal: 22, paddingVertical: 14, borderRadius: 14, minHeight: 52 },
    emptyBtnText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
    reminderCard: {
        borderRadius: 22, padding: 20,
        ...Platform.select({
            web: { boxShadow: '0 6px 20px rgba(0, 0, 0, 0.22)' } as any,
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.22, shadowRadius: 12 },
            android: { elevation: 5 },
        }),
    },
    reminderCardInactive: { opacity: 0.72 },
    reminderTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    reminderTimeContainer: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    timeIconCircle: { width: 48, height: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    reminderTime: { fontSize: 30, fontWeight: '900' },
    periodoBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
    periodoBadgeAM: { backgroundColor: '#FEF3C7' },
    periodoBadgePM: { backgroundColor: '#DBEAFE' },
    periodoBadgeTxt: { fontSize: 14, fontWeight: '900' },
    periodoBadgeTxtAM: { color: '#B45309' },
    periodoBadgeTxtPM: { color: '#1E40AF' },
    hora24Subtxt: { fontSize: 14, fontWeight: '600', marginTop: 2 },
    reminderActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    deleteBtn: {
        width: 42, height: 42, borderRadius: 12, backgroundColor: '#FEE2E2', justifyContent: 'center', alignItems: 'center',
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    reminderLabel: { fontSize: 19, fontWeight: '800', marginBottom: 14 },
    diasContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    diaBadge: { width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },
    diaBadgeActive: { backgroundColor: T.primario },
    diaBadgeInactive: { backgroundColor: '#64748B' },
    diaText: { fontSize: 15, fontWeight: '800' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(9, 19, 38, 0.78)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalContent: { width: '100%', maxWidth: 500, borderRadius: 26, padding: 24 },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
    modalTitle: { fontSize: 24, fontWeight: '900' },
    modalCloseBtn: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
    modalLabel: { fontSize: 17, fontWeight: '800', marginBottom: 8 },
    horaSelectorRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginBottom: 14 },
    inputHoraWrap: { alignItems: 'center' },
    subInputLabel: { fontSize: 14, fontWeight: '700', marginBottom: 4 },
    horaNumberInput: { width: 72, height: 60, borderRadius: 16, borderWidth: 2, fontSize: 26, fontWeight: '900', textAlign: 'center' },
    dosPuntosTxt: { fontSize: 30, fontWeight: '900', paddingBottom: 14 },
    periodoToggleWrap: { flex: 1, flexDirection: 'row', gap: 8 },
    btnPeriodo: { flex: 1, height: 60, borderRadius: 16, borderWidth: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    btnPeriodoActivoAM: { backgroundColor: '#D97706', borderColor: '#D97706' },
    btnPeriodoActivoPM: { backgroundColor: T.primario, borderColor: T.primario },
    btnPeriodoTxt: { fontSize: 17, fontWeight: '800' },
    previewBox: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 18 },
    previewTxt: { flex: 1, fontSize: 15, lineHeight: 21, fontWeight: '600' },
    modalInput: { height: 54, borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 16, fontSize: 17, fontWeight: '600', marginBottom: 18 },
    modalDias: { flexDirection: 'row', justifyContent: 'space-between', gap: 6, marginBottom: 22 },
    modalDiaBadge: { flex: 1, height: 46, borderRadius: 23, justifyContent: 'center', alignItems: 'center' },
    modalDiaBadgeActive: { backgroundColor: T.primario },
    modalDiaText: { fontSize: 16, fontWeight: '800' },
    modalSaveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 58, borderRadius: 16, backgroundColor: T.primario },
    modalSaveBtnText: { color: '#FFFFFF', fontSize: 19, fontWeight: '800' },
});