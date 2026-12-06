import React, { useCallback, useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    ActivityIndicator, TextInput, Platform, Share
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from '../constants/config';
import { fetchSeguro } from '../utils/api';
import { avisar, confirmar } from '../utils/dialogos';
import { PantallaCompleta, Columna, Rejilla } from '../components/hero';
import { T } from '../constants/tema';

interface Vinculo {
    id_vinculo: number;
    estado: 'invitacion' | 'pendiente' | 'autorizado';
    codigo: string;
    codigo_expira: string;
    nombre_cuidador: string | null;
    email_cuidador: string | null;
}

const NOMBRE_NIVEL: Record<number, string> = {
    0: 'Consulta médica',
    1: 'Nivel 1 · Suave',
    2: 'Nivel 2 · Moderado',
    3: 'Nivel 3 · Activo'
};

export default function MisDatosScreen() {
    const router = useRouter();
    const [vinculos, setVinculos] = useState<Vinculo[]>([]);
    const [nivel, setNivel] = useState<number | null>(null);
    const [cargando, setCargando] = useState(true);
    const [textoEliminar, setTextoEliminar] = useState('');
    const [ocupado, setOcupado] = useState(false);

    const cargar = async () => {
        try {
            const [resV, resN] = await Promise.all([
                fetchSeguro(`${API_URL}/cuidadores`),
                fetchSeguro(`${API_URL}/valoracion`),
            ]);
            const dataV = await resV.json();
            const dataN = await resN.json();
            if (dataV.success) setVinculos(dataV.vinculos);
            if (dataN.success) setNivel(dataN.nivel);
        } catch (e) {
            console.log('No se pudo cargar la información de privacidad:', e);
        } finally {
            setCargando(false);
        }
    };

    useFocusEffect(useCallback(() => { cargar(); }, []));

    const post = async (ruta: string, body: object = {}) => {
        setOcupado(true);
        try {
            const res = await fetchSeguro(`${API_URL}${ruta}`, { method: 'POST', body: JSON.stringify(body) });
            const data = await res.json();
            if (!data.success && !String(data.message || '').includes('Token JWT')) {
                avisar('No se pudo completar', data.message);
            }
            return data;
        } catch (e: any) {
            avisar('Error de conexión', e.message);
            return { success: false };
        } finally {
            setOcupado(false);
        }
    };

    const generarCodigo = async () => {
        const data = await post('/cuidadores/codigo');
        if (data.success) cargar();
    };

    const decidir = async (v: Vinculo, autorizar: boolean) => {
        const data = await post(`/cuidadores/${v.id_vinculo}/autorizar`, { autorizar });
        if (data.success) cargar();
    };

    const quitarAcceso = (v: Vinculo) => confirmar(
        'Quitar acceso',
        `${v.nombre_cuidador} ya no podrá ver tu progreso.`,
        'Quitar acceso',
        async () => {
            const data = await post(`/cuidadores/${v.id_vinculo}/revocar`);
            if (data.success) cargar();
        }
    );

    const descargarDatos = async () => {
        setOcupado(true);
        try {
            const res = await fetchSeguro(`${API_URL}/mis-datos`);
            const data = await res.json();
            if (!data.success) return avisar('No se pudo obtener tus datos', data.message);
            const json = JSON.stringify(data.datos, null, 2);
            if (Platform.OS === 'web') {
                const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
                const a = document.createElement('a');
                a.href = url;
                a.download = 'mis-datos-vitalapp.json';
                a.click();
                URL.revokeObjectURL(url);
            } else {
                await Share.share({ title: 'Mis datos de VitalApp', message: json });
            }
        } catch (e: any) {
            avisar('Error de conexión', e.message);
        } finally {
            setOcupado(false);
        }
    };

    const retirarConsentimiento = () => confirmar(
        'Retirar consentimiento',
        'Se borrarán tu valoración, tu nivel y tus condiciones médicas, y tus cuidadores dejarán de ver tu progreso. Para volver a usar los ejercicios tendrás que aceptar el aviso y repetir la valoración.',
        'Retirar',
        async () => {
            const data = await post('/consentimiento/revocar');
            if (data.success) avisar('Consentimiento retirado', data.message, () => router.replace('/consentimiento'));
        }
    );

    const eliminarCuenta = () => {
        if (textoEliminar.trim().toUpperCase() !== 'ELIMINAR') {
            return avisar('Confirmación necesaria', 'Escribe la palabra ELIMINAR para confirmar.');
        }
        confirmar(
            'Eliminar cuenta',
            'Se borrarán tu cuenta y todos tus datos. Esta acción no se puede deshacer.',
            'Eliminar',
            async () => {
                setOcupado(true);
                try {
                    const res = await fetchSeguro(`${API_URL}/mis-datos`, {
                        method: 'DELETE',
                        body: JSON.stringify({ confirmacion: 'ELIMINAR' }),
                    });
                    const data = await res.json();
                    if (!data.success) return avisar('No se pudo eliminar', data.message);
                    await AsyncStorage.clear();
                    avisar('Cuenta eliminada', data.message, () => router.replace('/login'));
                } catch (e: any) {
                    avisar('Error de conexión', e.message);
                } finally {
                    setOcupado(false);
                }
            }
        );
    };

    const invitacion = vinculos.find(v => v.estado === 'invitacion');
    const pendientes = vinculos.filter(v => v.estado === 'pendiente');
    const autorizados = vinculos.filter(v => v.estado === 'autorizado');

    const Boton = ({ texto, onPress, color = T.primario, icono }: {
        texto: string; onPress: () => void; color?: string; icono?: string;
    }) => (
        <TouchableOpacity
            style={[styles.boton, { backgroundColor: color }, ocupado && { opacity: 0.65 }]}
            onPress={onPress}
            disabled={ocupado}
            activeOpacity={0.85}
            accessibilityRole="button"
        >
            {icono && <Ionicons name={icono as any} size={24} color="#FFFFFF" />}
            <Text style={styles.botonTexto}>{texto}</Text>
        </TouchableOpacity>
    );

    if (cargando) {
        return (
            <PantallaCompleta>
                <View style={styles.centeredContainer}>
                    <ActivityIndicator size="large" color={T.acento} />
                    <Text style={styles.loadingText}>Cargando privacidad y cuidadores...</Text>
                </View>
            </PantallaCompleta>
        );
    }

    // Columna Izquierda: Nivel de valoración + Cuidadores vinculados
    const columnaCuidadores = (
        <View style={{ gap: 18 }}>
            {/* Mi nivel */}
            <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                    <View style={styles.iconCircleBlue}>
                        <Ionicons name="fitness" size={26} color={T.primario} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>Mi nivel de ejercicio</Text>
                        <Text style={styles.nivelBadgeTexto}>
                            {nivel === null ? 'Aún no tienes valoración' : NOMBRE_NIVEL[nivel]}
                        </Text>
                    </View>
                </View>
                <Boton
                    texto={nivel === null ? 'Hacer la valoración' : 'Repetir la valoración'}
                    icono="clipboard"
                    onPress={() => router.push('/valoracion')}
                />
            </View>

            {/* Mis cuidadores */}
            <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                    <View style={styles.iconCircleBlue}>
                        <Ionicons name="people" size={26} color={T.primario} />
                    </View>
                    <Text style={styles.cardTitle}>Mis cuidadores</Text>
                </View>
                <Text style={styles.texto}>
                    Un familiar puede ver tus ejercicios y tu avance, pero no tus datos médicos ni cambiar nada. Tú decides quién y puedes quitarle el acceso cuando quieras.
                </Text>

                {invitacion ? (
                    <View style={styles.cajaCodigo}>
                        <Text style={styles.codigoInstruccion}>Dale este código a tu cuidador:</Text>
                        <Text style={styles.codigo}>
                            {invitacion.codigo.slice(0, 3)} {invitacion.codigo.slice(3)}
                        </Text>
                        <Text style={styles.textoChico}>
                            Sirve hasta el {new Date(invitacion.codigo_expira).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}
                        </Text>
                    </View>
                ) : (
                    <Boton texto="Invitar a un cuidador" icono="person-add" onPress={generarCodigo} />
                )}

                {pendientes.map(v => (
                    <View key={v.id_vinculo} style={[styles.solicitud, styles.solicitudPendiente]}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <Ionicons name="alert-circle" size={24} color="#B45309" />
                            <Text style={styles.solicitudTitulo}>
                                {v.nombre_cuidador} ({v.email_cuidador}) quiere ver tu progreso.
                            </Text>
                        </View>
                        <View style={styles.fila}>
                            <View style={{ flex: 1 }}>
                                <Boton texto="Autorizar" color="#047857" onPress={() => decidir(v, true)} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Boton texto="Rechazar" color="#475569" onPress={() => decidir(v, false)} />
                            </View>
                        </View>
                    </View>
                ))}

                {autorizados.map(v => (
                    <View key={v.id_vinculo} style={styles.solicitud}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <Ionicons name="checkmark-circle" size={24} color="#047857" />
                            <Text style={styles.solicitudTitulo}>
                                {v.nombre_cuidador} puede ver tu progreso
                            </Text>
                        </View>
                        <Boton texto="Quitar acceso" color="#B91C1C" onPress={() => quitarAcceso(v)} />
                    </View>
                ))}
            </View>
        </View>
    );

    // Columna Derecha: Derechos sobre los datos + Eliminar cuenta
    const columnaDerechos = (
        <View style={{ gap: 18 }}>
            {/* Mis datos y consentimiento */}
            <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                    <View style={styles.iconCircleBlue}>
                        <Ionicons name="shield-checkmark" size={26} color={T.primario} />
                    </View>
                    <Text style={styles.cardTitle}>Mis datos y permisos</Text>
                </View>
                <Text style={styles.texto}>
                    Puedes corregir tus datos en tu perfil, obtener una copia completa de tu información o retirar tu consentimiento.
                </Text>
                <Boton texto="Descargar mis datos" icono="download" onPress={descargarDatos} />
                <View style={{ height: 12 }} />
                <Boton texto="Retirar mi consentimiento" icono="shield-outline" color="#B45309" onPress={retirarConsentimiento} />
            </View>

            {/* Zona de peligro: Eliminar cuenta */}
            <View style={[styles.card, styles.cardPeligro]}>
                <View style={styles.cardHeaderRow}>
                    <View style={styles.iconCircleRed}>
                        <Ionicons name="warning" size={26} color="#B91C1C" />
                    </View>
                    <Text style={[styles.cardTitle, { color: '#991B1B' }]}>Eliminar mi cuenta</Text>
                </View>
                <Text style={styles.texto}>
                    Se borrará todo de forma permanente: perfil, valoraciones, ejercicios y cuidadores. Escribe <Text style={{ fontWeight: '900', color: '#991B1B' }}>ELIMINAR</Text> para confirmar.
                </Text>
                <TextInput
                    style={styles.input}
                    value={textoEliminar}
                    onChangeText={setTextoEliminar}
                    autoCapitalize="characters"
                    placeholder="Escribe ELIMINAR"
                    placeholderTextColor="#64748B"
                />
                <Boton texto="Eliminar mi cuenta" icono="trash" color="#B91C1C" onPress={eliminarCuenta} />
            </View>
        </View>
    );

    return (
        <PantallaCompleta>
            <Columna>
                {/* Cabecera integrada al estilo de Inicio */}
                <View style={styles.headerTop}>
                    <View style={styles.headerTitleGroup}>
                        <TouchableOpacity
                            onPress={() => router.canGoBack() ? router.back() : router.replace('/perfil')}
                            style={styles.backButton}
                            accessibilityRole="button"
                            accessibilityLabel="Volver"
                        >
                            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                        </TouchableOpacity>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.headerTitle}>
                                Privacidad y <Text style={{ color: T.acento }}>Cuidadores</Text>
                            </Text>
                            <Text style={styles.headerSubtitle}>
                                Administra quién puede ver tu avance y controla tus datos personales.
                            </Text>
                        </View>
                    </View>
                </View>

                <Rejilla izquierda={columnaCuidadores} derecha={columnaDerechos} />
            </Columna>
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
        alignItems: 'center',
        marginBottom: 22,
    },
    headerTitleGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        flex: 1,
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

    // Tarjetas claras con alto contraste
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
    cardPeligro: {
        backgroundColor: '#FEF2F2',
        borderWidth: 2,
        borderColor: '#FCA5A5',
    },
    cardHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 12,
    },
    iconCircleBlue: {
        width: 48,
        height: 48,
        borderRadius: 14,
        backgroundColor: '#DBEAFE',
        justifyContent: 'center',
        alignItems: 'center',
    },
    iconCircleRed: {
        width: 48,
        height: 48,
        borderRadius: 14,
        backgroundColor: '#FEE2E2',
        justifyContent: 'center',
        alignItems: 'center',
    },
    cardTitle: {
        fontSize: 22,
        fontWeight: '900',
        color: '#0F172A',
    },
    nivelBadgeTexto: {
        fontSize: 17,
        fontWeight: '800',
        color: T.primario,
        marginTop: 2,
    },
    texto: {
        fontSize: 17,
        lineHeight: 25,
        color: '#334155',
        marginBottom: 16,
        fontWeight: '500',
    },
    textoChico: {
        fontSize: 15,
        lineHeight: 22,
        color: '#475569',
        fontWeight: '600',
        textAlign: 'center',
    },
    boton: {
        flexDirection: 'row',
        gap: 10,
        borderRadius: 14,
        minHeight: 56,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 16,
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    botonTexto: {
        color: '#FFFFFF',
        fontSize: 18,
        fontWeight: '800',
    },
    cajaCodigo: {
        backgroundColor: '#FFFFFF',
        borderWidth: 2,
        borderColor: T.primario,
        borderRadius: 18,
        padding: 18,
        alignItems: 'center',
        gap: 6,
    },
    codigoInstruccion: {
        fontSize: 17,
        fontWeight: '700',
        color: '#1E293B',
    },
    codigo: {
        fontSize: 42,
        fontWeight: '900',
        letterSpacing: 6,
        color: T.primario,
    },
    solicitud: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1.5,
        borderColor: '#CBD5E1',
        borderRadius: 16,
        padding: 16,
        marginTop: 14,
        gap: 12,
    },
    solicitudPendiente: {
        backgroundColor: '#FFFBEB',
        borderColor: '#F59E0B',
    },
    solicitudTitulo: {
        flex: 1,
        fontSize: 17,
        lineHeight: 24,
        fontWeight: '800',
        color: '#0F172A',
    },
    fila: {
        flexDirection: 'row',
        gap: 10,
    },
    input: {
        backgroundColor: '#FFFFFF',
        borderWidth: 2,
        borderColor: '#FCA5A5',
        borderRadius: 14,
        minHeight: 56,
        paddingHorizontal: 16,
        fontSize: 19,
        fontWeight: '800',
        color: '#0F172A',
        marginBottom: 14,
    },
});