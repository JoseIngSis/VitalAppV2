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
    const [cargando, setCargando] = useState(true);
    const [notificacionesActivas, setNotificacionesActivas] = useState(true);
    const [recordatorios, setRecordatorios] = useState<Recordatorio[]>([]);
    const [modalVisible, setModalVisible] = useState(false);

    // Campos del formulario con selector AM / PM claro
    const [horaInput, setHoraInput] = useState('09');
    const [minutosInput, setMinutosInput] = useState('00');
    const [periodoInput, setPeriodoInput] = useState<'AM' | 'PM'>('AM');
    const [nuevaEtiqueta, setNuevaEtiqueta] = useState('');
    const [diasSeleccionados, setDiasSeleccionados] = useState<string[]>(['L', 'M', 'X', 'J', 'V']);
    const [permisoNativo, setPermisoNativo] = useState<string>('default');

    // Volumen para alarma y voz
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

    // Columna Izquierda: Ajustes de notificación, avisos en pantalla, volumen y consejo
    const columnaConfiguracion = (
        <View style={{ gap: 18 }}>
            {/* Interruptor global */}
            <View style={styles.card}>
                <View style={styles.globalRow}>
                    <View style={styles.iconCircleBlue}>
                        <Ionicons name="notifications" size={28} color={T.primario} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>Notificaciones</Text>
                        <Text style={styles.cardSub}>Recibir avisos diarios en estos horarios</Text>
                    </View>
                    <Switch
                        value={notificacionesActivas}
                        onValueChange={toggleNotificacionesGlobal}
                        trackColor={{ false: '#CBD5E1', true: '#93C5FD' }}
                        thumbColor={notificacionesActivas ? T.primario : '#F8FAFC'}
                    />
                </View>
            </View>

            {/* Banner de permisos / avisos en pantalla */}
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

            {/* Tarjeta de Sonido y Voz con Control de Volumen */}
            <View style={styles.card}>
                <View style={styles.soundHeaderRow}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>Sonido y Voz</Text>
                        <Text style={styles.cardSub}>Ajusta el volumen y prueba tu aviso</Text>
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

                <View style={styles.volumenBox}>
                    <Text style={styles.volumenLabel}>Volumen de la voz y campana:</Text>
                    <View style={styles.volumenControles}>
                        <TouchableOpacity
                            style={styles.btnVolumenPaso}
                            onPress={() => cambiarVolumen(-0.1)}
                            activeOpacity={0.75}
                        >
                            <Ionicons name="volume-low" size={20} color="#1E293B" />
                            <Text style={styles.btnVolumenTxt}>Bajar</Text>
                        </TouchableOpacity>

                        <View style={styles.volumenBarraContenedor}>
                            <View style={[styles.volumenBarraRelleno, { width: `${Math.round(volumen * 100)}%` }]} />
                            <Text style={styles.volumenPorcentajeTxt}>
                                {Math.round(volumen * 100)}%
                            </Text>
                        </View>

                        <TouchableOpacity
                            style={styles.btnVolumenPaso}
                            onPress={() => cambiarVolumen(0.1)}
                            activeOpacity={0.75}
                        >
                            <Ionicons name="volume-high" size={20} color={T.primario} />
                            <Text style={[styles.btnVolumenTxt, { color: T.primario }]}>Subir</Text>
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

    // Columna Derecha: Lista de horarios programados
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
                    <Text style={styles.emptySubtext}>Toca el botón «+ Nuevo» arriba para programar uno</Text>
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
                            style={[styles.reminderCard, !recordatorio.activo && styles.reminderCardInactive]}
                        >
                            <View style={styles.reminderTop}>
                                <View style={styles.reminderTimeContainer}>
                                    <View style={[
                                        styles.timeIconCircle,
                                        { backgroundColor: recordatorio.activo ? (esManana ? '#FEF3C7' : '#DBEAFE') : '#E2E8F0' }
                                    ]}>
                                        <Ionicons
                                            name={esManana ? 'sunny' : 'moon'}
                                            size={24}
                                            color={recordatorio.activo ? (esManana ? '#D97706' : T.primario) : '#64748B'}
                                        />
                                    </View>
                                    <View>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                            <Text style={[styles.reminderTime, !recordatorio.activo && styles.textInactive]}>
                                                {horaInfo.hora12}
                                            </Text>
                                            <View style={[styles.periodoBadge, esManana ? styles.periodoBadgeAM : styles.periodoBadgePM]}>
                                                <Text style={[styles.periodoBadgeTxt, esManana ? styles.periodoBadgeTxtAM : styles.periodoBadgeTxtPM]}>
                                                    {horaInfo.periodo}
                                                </Text>
                                            </View>
                                        </View>
                                        <Text style={styles.hora24Subtxt}>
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

                            <Text style={[styles.reminderLabel, !recordatorio.activo && styles.textInactive]}>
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
                                                activoDia && (recordatorio.activo ? styles.diaBadgeActive : styles.diaBadgeInactive)
                                            ]}
                                        >
                                            <Text style={[
                                                styles.diaText,
                                                activoDia && (recordatorio.activo ? styles.diaTextActive : styles.diaTextInactive)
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

                {/* Rejilla de 2 columnas en escritorio/tablet, 1 en móvil */}
                <Rejilla izquierda={columnaConfiguracion} derecha={columnaHorarios} />
            </Columna>

            {/* Modal para agregar recordatorio con SELECTOR AM / PM */}
            <Modal
                visible={modalVisible}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Nuevo Recordatorio</Text>
                            <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalCloseBtn}>
                                <Ionicons name="close" size={26} color="#334155" />
                            </TouchableOpacity>
                        </View>

                        {/* SELECTOR DE HORA Y PERÍODO AM/PM */}
                        <Text style={styles.modalLabel}>Hora y momento del día</Text>
                        <View style={styles.horaSelectorRow}>
                            <View style={styles.inputHoraWrap}>
                                <Text style={styles.subInputLabel}>Hora</Text>
                                <TextInput
                                    style={styles.horaNumberInput}
                                    placeholder="09"
                                    placeholderTextColor="#94A3B8"
                                    value={horaInput}
                                    onChangeText={(txt) => setHoraInput(txt.replace(/\D/g, '').slice(0, 2))}
                                    keyboardType="numeric"
                                    maxLength={2}
                                />
                            </View>

                            <Text style={styles.dosPuntosTxt}>:</Text>

                            <View style={styles.inputHoraWrap}>
                                <Text style={styles.subInputLabel}>Minutos</Text>
                                <TextInput
                                    style={styles.horaNumberInput}
                                    placeholder="00"
                                    placeholderTextColor="#94A3B8"
                                    value={minutosInput}
                                    onChangeText={(txt) => setMinutosInput(txt.replace(/\D/g, '').slice(0, 2))}
                                    keyboardType="numeric"
                                    maxLength={2}
                                />
                            </View>

                            {/* Botones AM / PM Grandes y Claros */}
                            <View style={styles.periodoToggleWrap}>
                                <TouchableOpacity
                                    style={[styles.btnPeriodo, periodoInput === 'AM' && styles.btnPeriodoActivoAM]}
                                    onPress={() => setPeriodoInput('AM')}
                                    activeOpacity={0.85}
                                >
                                    <Ionicons
                                        name="sunny"
                                        size={20}
                                        color={periodoInput === 'AM' ? '#FFFFFF' : '#D97706'}
                                    />
                                    <Text style={[styles.btnPeriodoTxt, periodoInput === 'AM' && styles.btnPeriodoTxtActivo]}>
                                        a. m.
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[styles.btnPeriodo, periodoInput === 'PM' && styles.btnPeriodoActivoPM]}
                                    onPress={() => setPeriodoInput('PM')}
                                    activeOpacity={0.85}
                                >
                                    <Ionicons
                                        name="moon"
                                        size={20}
                                        color={periodoInput === 'PM' ? '#FFFFFF' : T.primario}
                                    />
                                    <Text style={[styles.btnPeriodoTxt, periodoInput === 'PM' && styles.btnPeriodoTxtActivo]}>
                                        p. m.
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        {/* Vista previa clara */}
                        <View style={styles.previewBox}>
                            <Ionicons name="information-circle" size={22} color={T.primario} />
                            <Text style={styles.previewTxt}>
                                Programando para las{' '}
                                <Text style={{ fontWeight: '900', color: '#0F172A' }}>
                                    {horaInput || '12'}:{minutosInput || '00'} {periodoInput}
                                </Text>{' '}
                                ({periodoInput === 'AM' ? 'en la mañana' : 'en la tarde / noche'})
                            </Text>
                        </View>

                        {/* Nombre del recordatorio */}
                        <Text style={styles.modalLabel}>Nombre del recordatorio</Text>
                        <TextInput
                            style={styles.modalInput}
                            placeholder="Ej: Ejercicio de brazos, Rutina matutina..."
                            placeholderTextColor="#64748B"
                            value={nuevaEtiqueta}
                            onChangeText={setNuevaEtiqueta}
                        />

                        {/* Días de la semana */}
                        <Text style={styles.modalLabel}>Días que se repetirá</Text>
                        <View style={styles.modalDias}>
                            {TODOS_DIAS.map((dia, index) => {
                                const activo = diasSeleccionados.includes(dia);
                                return (
                                    <TouchableOpacity
                                        key={`modal-${dia}-${index}`}
                                        style={[styles.modalDiaBadge, activo && styles.modalDiaBadgeActive]}
                                        onPress={() => toggleDia(dia)}
                                        activeOpacity={0.85}
                                    >
                                        <Text style={[styles.modalDiaText, activo && styles.modalDiaTextActive]}>
                                            {dia}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* Botón Guardar */}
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
        rowGap: 14,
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
        lineHeight: 24,
    },
    newButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: T.primario,
        paddingHorizontal: 20,
        paddingVertical: 13,
        borderRadius: 14,
        minHeight: 50,
        ...Platform.select({
            web: { cursor: 'pointer', boxShadow: '0 6px 20px rgba(37, 99, 235, 0.35)' } as any,
        }),
    },
    newButtonText: {
        color: '#FFFFFF',
        fontSize: 17,
        fontWeight: '800',
    },

    // Tarjetas claras con alto contraste
    card: {
        backgroundColor: '#EEF1F6',
        borderRadius: 22,
        padding: 20,
        ...Platform.select({
            web: { boxShadow: '0 6px 20px rgba(0, 0, 0, 0.22)' } as any,
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.22, shadowRadius: 12 },
            android: { elevation: 5 },
        }),
    },
    globalRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
    },
    iconCircleBlue: {
        width: 52,
        height: 52,
        borderRadius: 16,
        backgroundColor: '#DBEAFE',
        justifyContent: 'center',
        alignItems: 'center',
    },
    iconCircleAmber: {
        width: 52,
        height: 52,
        borderRadius: 16,
        backgroundColor: '#FEF3C7',
        justifyContent: 'center',
        alignItems: 'center',
    },
    cardTitle: {
        fontSize: 20,
        fontWeight: '900',
        color: '#0F172A',
    },
    cardSub: {
        fontSize: 16,
        color: '#334155',
        fontWeight: '500',
        marginTop: 2,
    },

    // Banner aviso en pantalla
    cardAviso: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        backgroundColor: '#FFFBEB',
        borderWidth: 1.5,
        borderColor: '#FCD34D',
        borderRadius: 22,
        padding: 18,
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    avisoTitulo: {
        fontSize: 18,
        fontWeight: '900',
        color: '#78350F',
    },
    avisoSub: {
        fontSize: 15,
        color: '#92400E',
        lineHeight: 21,
        marginTop: 2,
        fontWeight: '600',
    },

    // Sonido y volumen
    soundHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 16,
    },
    btnProbar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: T.primario,
        paddingHorizontal: 16,
        paddingVertical: 11,
        borderRadius: 12,
        minHeight: 46,
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    btnProbarActivo: {
        backgroundColor: '#047857',
    },
    btnProbarTxt: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '800',
    },
    volumenBox: {
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 14,
        borderWidth: 1,
        borderColor: '#CBD5E1',
    },
    volumenLabel: {
        fontSize: 16,
        fontWeight: '700',
        color: '#1E293B',
        marginBottom: 10,
    },
    volumenControles: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    btnVolumenPaso: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: '#F1F5F9',
        borderWidth: 1,
        borderColor: '#CBD5E1',
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 12,
        minHeight: 44,
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    btnVolumenTxt: {
        fontSize: 15,
        fontWeight: '800',
        color: '#1E293B',
    },
    volumenBarraContenedor: {
        flex: 1,
        height: 36,
        backgroundColor: '#E2E8F0',
        borderRadius: 10,
        overflow: 'hidden',
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative',
    },
    volumenBarraRelleno: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        backgroundColor: '#93C5FD',
    },
    volumenPorcentajeTxt: {
        fontSize: 15,
        fontWeight: '900',
        color: '#0F172A',
        zIndex: 1,
    },

    // Consejo Vital
    motivationCard: {
        backgroundColor: '#FEF3C7',
        borderWidth: 1.5,
        borderColor: '#F59E0B',
        borderRadius: 22,
        padding: 20,
    },
    motivationHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 8,
    },
    motivationTitle: {
        fontSize: 20,
        fontWeight: '900',
        color: '#78350F',
    },
    motivationText: {
        fontSize: 17,
        lineHeight: 25,
        color: '#78350F',
        fontWeight: '600',
    },

    // Encabezado lista de horarios
    sectionHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 4,
    },
    sectionTitle: {
        fontSize: 22,
        fontWeight: '900',
        color: '#FFFFFF',
    },
    countPill: {
        backgroundColor: 'rgba(255, 255, 255, 0.12)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 999,
    },
    countPillText: {
        color: T.acento,
        fontSize: 15,
        fontWeight: '800',
    },

    // Estado vacío
    emptyCard: {
        alignItems: 'center',
        paddingVertical: 44,
        paddingHorizontal: 24,
        backgroundColor: 'rgba(255, 255, 255, 0.08)',
        borderRadius: 22,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.16)',
    },
    emptyIconCircle: {
        width: 96,
        height: 96,
        borderRadius: 48,
        backgroundColor: 'rgba(56, 189, 248, 0.15)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    emptyText: {
        fontSize: 22,
        fontWeight: '900',
        color: '#FFFFFF',
        marginBottom: 6,
    },
    emptySubtext: {
        fontSize: 17,
        color: '#D5DDF2',
        textAlign: 'center',
        marginBottom: 20,
    },
    emptyBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: T.primario,
        paddingHorizontal: 22,
        paddingVertical: 14,
        borderRadius: 14,
        minHeight: 52,
    },
    emptyBtnText: {
        color: '#FFFFFF',
        fontSize: 17,
        fontWeight: '800',
    },

    // Tarjetas de recordatorio
    reminderCard: {
        backgroundColor: '#EEF1F6',
        borderRadius: 22,
        padding: 20,
        ...Platform.select({
            web: { boxShadow: '0 6px 20px rgba(0, 0, 0, 0.22)' } as any,
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.22, shadowRadius: 12 },
            android: { elevation: 5 },
        }),
    },
    reminderCardInactive: {
        opacity: 0.72,
    },
    reminderTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    reminderTimeContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    timeIconCircle: {
        width: 48,
        height: 48,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
    },
    reminderTime: {
        fontSize: 30,
        fontWeight: '900',
        color: '#0F172A',
    },
    periodoBadge: {
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 8,
    },
    periodoBadgeAM: {
        backgroundColor: '#FEF3C7',
    },
    periodoBadgePM: {
        backgroundColor: '#DBEAFE',
    },
    periodoBadgeTxt: {
        fontSize: 14,
        fontWeight: '900',
    },
    periodoBadgeTxtAM: {
        color: '#B45309',
    },
    periodoBadgeTxtPM: {
        color: '#1E40AF',
    },
    hora24Subtxt: {
        fontSize: 14,
        fontWeight: '600',
        color: '#475569',
        marginTop: 2,
    },
    reminderActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    deleteBtn: {
        width: 42,
        height: 42,
        borderRadius: 12,
        backgroundColor: '#FEE2E2',
        justifyContent: 'center',
        alignItems: 'center',
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    reminderLabel: {
        fontSize: 19,
        fontWeight: '800',
        color: '#1E293B',
        marginBottom: 14,
    },
    textInactive: {
        color: '#64748B',
    },
    diasContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    diaBadge: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: '#CBD5E1',
        justifyContent: 'center',
        alignItems: 'center',
    },
    diaBadgeActive: {
        backgroundColor: T.primario,
    },
    diaBadgeInactive: {
        backgroundColor: '#94A3B8',
    },
    diaText: {
        fontSize: 15,
        fontWeight: '800',
        color: '#475569',
    },
    diaTextActive: {
        color: '#FFFFFF',
    },
    diaTextInactive: {
        color: '#FFFFFF',
    },

    // Modal Nuevo Recordatorio
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(9, 19, 38, 0.78)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContent: {
        width: '100%',
        maxWidth: 500,
        backgroundColor: '#FFFFFF',
        borderRadius: 26,
        padding: 24,
        ...Platform.select({
            web: { boxShadow: '0 20px 50px rgba(0, 0, 0, 0.45)' } as any,
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.35, shadowRadius: 20 },
            android: { elevation: 12 },
        }),
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 18,
    },
    modalTitle: {
        fontSize: 24,
        fontWeight: '900',
        color: '#0F172A',
    },
    modalCloseBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#F1F5F9',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalLabel: {
        fontSize: 17,
        fontWeight: '800',
        color: '#1E293B',
        marginBottom: 8,
    },
    horaSelectorRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 10,
        marginBottom: 14,
    },
    inputHoraWrap: {
        alignItems: 'center',
    },
    subInputLabel: {
        fontSize: 14,
        fontWeight: '700',
        color: '#475569',
        marginBottom: 4,
    },
    horaNumberInput: {
        width: 72,
        height: 60,
        borderRadius: 16,
        backgroundColor: '#F1F5F9',
        borderWidth: 2,
        borderColor: '#CBD5E1',
        fontSize: 26,
        fontWeight: '900',
        color: '#0F172A',
        textAlign: 'center',
    },
    dosPuntosTxt: {
        fontSize: 30,
        fontWeight: '900',
        color: '#0F172A',
        paddingBottom: 14,
    },
    periodoToggleWrap: {
        flex: 1,
        flexDirection: 'row',
        gap: 8,
    },
    btnPeriodo: {
        flex: 1,
        height: 60,
        borderRadius: 16,
        borderWidth: 2,
        borderColor: '#CBD5E1',
        backgroundColor: '#F8FAFC',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    btnPeriodoActivoAM: {
        backgroundColor: '#D97706',
        borderColor: '#D97706',
    },
    btnPeriodoActivoPM: {
        backgroundColor: T.primario,
        borderColor: T.primario,
    },
    btnPeriodoTxt: {
        fontSize: 17,
        fontWeight: '800',
        color: '#1E293B',
    },
    btnPeriodoTxtActivo: {
        color: '#FFFFFF',
    },
    previewBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: '#EFF6FF',
        borderWidth: 1,
        borderColor: '#BFDBFE',
        borderRadius: 14,
        padding: 12,
        marginBottom: 18,
    },
    previewTxt: {
        flex: 1,
        fontSize: 15,
        lineHeight: 21,
        color: '#1E3A8A',
        fontWeight: '600',
    },
    modalInput: {
        height: 54,
        borderRadius: 14,
        backgroundColor: '#F1F5F9',
        borderWidth: 1.5,
        borderColor: '#CBD5E1',
        paddingHorizontal: 16,
        fontSize: 17,
        fontWeight: '600',
        color: '#0F172A',
        marginBottom: 18,
    },
    modalDias: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 6,
        marginBottom: 22,
    },
    modalDiaBadge: {
        flex: 1,
        height: 46,
        borderRadius: 23,
        backgroundColor: '#E2E8F0',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalDiaBadgeActive: {
        backgroundColor: T.primario,
    },
    modalDiaText: {
        fontSize: 16,
        fontWeight: '800',
        color: '#334155',
    },
    modalDiaTextActive: {
        color: '#FFFFFF',
    },
    modalSaveBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        minHeight: 58,
        borderRadius: 16,
        backgroundColor: T.primario,
    },
    modalSaveBtnText: {
        color: '#FFFFFF',
        fontSize: 19,
        fontWeight: '800',
    },
});