import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    TextInput,
    Alert,
    ActivityIndicator,
    Switch,
    Platform,
    Modal,
    Image
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MenuInferior from '../components/MenuInferior';
import { PantallaCompleta, Columna, Rejilla } from '../components/hero';
import { T } from '../constants/tema';
import { API_URL } from '../constants/config';
import { fetchSeguro } from '../utils/api';
import { usePaletaVital } from '../hooks/usePaletaVital';
import { avisar, confirmar } from '../utils/dialogos';
import { OPCIONES_TAMANO, TamanoLetra, leerTamanoLetra, guardarTamanoLetra } from '../utils/tamanoLetra';

export default function PerfilScreen() {
    const router = useRouter();
    const { p, temaOscuro, toggleTheme } = usePaletaVital();
    const [editando, setEditando] = useState(false);
    const [cargando, setCargando] = useState(true);
    const [guardando, setGuardando] = useState(false);
    const [usuario, setUsuario] = useState({
        id: '',
        nombre: '',
        email: '',
        edad: '',
        peso: '',
        ejerciciosCompletados: 0,
        rachaDias: 0
    });
    const [notificaciones, setNotificaciones] = useState(true);
    const [mostrarMensaje, setMostrarMensaje] = useState('');
    const [mensajeError, setMensajeError] = useState('');
    const [mfaEnabled, setMfaEnabled] = useState(false);
    const [mfaModalVisible, setMfaModalVisible] = useState(false);
    const [mfaQrCode, setMfaQrCode] = useState('');
    const [mfaSecret, setMfaSecret] = useState('');
    const [mfaTokenInput, setMfaTokenInput] = useState('');
    const [mfaLoading, setMfaLoading] = useState(false);

    const [tamanoLetra, setTamanoLetra] = useState<TamanoLetra>('normal');
    const [verAvanzadas, setVerAvanzadas] = useState(false);

    useEffect(() => {
        leerTamanoLetra().then(setTamanoLetra);
    }, []);

    const elegirTamano = async (clave: TamanoLetra) => {
        setTamanoLetra(clave);
        await guardarTamanoLetra(clave);
    };

    useFocusEffect(
        useCallback(() => {
            cargarDatos();
        }, [])
    );

    const cargarDatos = async () => {
        try {
            setCargando(true);
            const id = await AsyncStorage.getItem('userId');
            const nombre = await AsyncStorage.getItem('userName');
            const email = await AsyncStorage.getItem('userEmail');
            const edad = await AsyncStorage.getItem('userAge');

            let ejerciciosBD = 0;
            let rachaBD = 0;
            try {
                const resProg = await fetchSeguro(`${API_URL}/progreso`);
                const dataProg = await resProg.json();
                if (dataProg.success) {
                    ejerciciosBD = Number(dataProg.totales?.completadas) || 0;
                    rachaBD = Number(dataProg.racha) || 0;
                }
            } catch (error) {
                console.log('No se pudo leer el progreso de la BD:', error);
            }

            const notifGuardadas = await AsyncStorage.getItem('notifications');

            let edadBackend = edad || '';
            let pesoBackend = await AsyncStorage.getItem('userWeight') || '';
            let nombreBackend = nombre || 'Usuario';
            let emailBackend = email || '';

            if (id) {
                try {
                    const response = await fetchSeguro(`${API_URL}/user/${id}`);
                    const data = await response.json();
                    if (data.success && data.user) {
                        edadBackend = data.user.edad?.toString() || edadBackend;
                        pesoBackend = data.user.peso?.toString() || pesoBackend;
                        nombreBackend = data.user.nombre || nombreBackend;
                        emailBackend = data.user.email || emailBackend;
                        if (data.user.mfa_enabled !== undefined) {
                            setMfaEnabled(!!data.user.mfa_enabled);
                        }

                        await AsyncStorage.setItem('userAge', edadBackend);
                        if (pesoBackend) await AsyncStorage.setItem('userWeight', pesoBackend);
                    }
                } catch (backendError) {
                    console.log('Backend no disponible, usando datos locales');
                }
            }

            setUsuario({
                id: id || '',
                nombre: nombreBackend,
                email: emailBackend,
                edad: edadBackend,
                peso: pesoBackend,
                ejerciciosCompletados: ejerciciosBD,
                rachaDias: rachaBD
            });

            if (notifGuardadas !== null) setNotificaciones(notifGuardadas === 'true');
        } catch (error) {
            console.log('Error cargando datos del perfil:', error);
        } finally {
            setCargando(false);
        }
    };

    const guardarCambios = async () => {
        if (!usuario.nombre.trim()) {
            setMensajeError('El nombre no puede estar vacío');
            setTimeout(() => setMensajeError(''), 3000);
            return;
        }

        setGuardando(true);
        try {
            await AsyncStorage.setItem('userName', usuario.nombre);
            await AsyncStorage.setItem('userEmail', usuario.email);
            await AsyncStorage.setItem('userAge', usuario.edad);
            if (usuario.peso) await AsyncStorage.setItem('userWeight', usuario.peso.toString());

            if (usuario.id) {
                try {
                    const response = await fetchSeguro(`${API_URL}/user/${usuario.id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            nombre: usuario.nombre,
                            email: usuario.email,
                            peso: parseFloat(usuario.peso) || 0
                        })
                    });
                    const data = await response.json();
                    if (!data.success) {
                        console.log('Backend update warning:', data.message);
                    }
                } catch (backendError) {
                    console.log('Backend no disponible, datos guardados localmente');
                }
            }

            setEditando(false);
            setMostrarMensaje('Perfil guardado correctamente.');
            setTimeout(() => setMostrarMensaje(''), 3000);
        } catch (error) {
            console.error('Error guardando perfil:', error);
            setMensajeError('Error al guardar los cambios');
            setTimeout(() => setMensajeError(''), 3000);
        } finally {
            setGuardando(false);
        }
    };

    const toggleTemaOscuro = async (valor: boolean) => {
        await toggleTheme(valor);
    };

    const toggleNotificaciones = async (valor: boolean) => {
        setNotificaciones(valor);
        await AsyncStorage.setItem('notifications', valor.toString());
    };

    const handleLogout = () => {
        confirmar(
            '¿Cerrar sesión?',
            'Para volver a entrar necesitarás tu correo y tu contraseña.',
            'Sí, cerrar sesión',
            async () => {
                await Promise.all(['userId', 'userSession', 'jwtToken', 'csrfToken', 'userName', 'userEmail', 'userAge', 'userRol', 'userConditions']
                    .map(k => AsyncStorage.removeItem(k)));
                router.replace('/login');
            }
        );
    };

    const handleSetupMfa = async () => {
        if (mfaEnabled) {
            avisar('Aviso', 'La verificación en dos pasos ya está activada.');
            return;
        }
        setMfaLoading(true);
        try {
            const response = await fetchSeguro(`${API_URL}/mfa/setup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({})
            });
            const data = await response.json();
            if (data.success) {
                setMfaQrCode(data.qrCode);
                setMfaSecret(data.secret);
                setMfaModalVisible(true);
            } else {
                avisar('Error', data.message || 'No se pudo iniciar la configuración.');
            }
        } catch (error: any) {
            avisar('Error', error.message);
        } finally {
            setMfaLoading(false);
        }
    };

    const handleVerifyMfa = async () => {
        if (!mfaTokenInput || mfaTokenInput.length !== 6) {
            avisar('Error', 'Ingresa un código válido de 6 dígitos.');
            return;
        }
        setMfaLoading(true);
        try {
            const response = await fetchSeguro(`${API_URL}/mfa/enable`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: mfaTokenInput })
            });
            const data = await response.json();
            if (data.success) {
                setMfaEnabled(true);
                setMfaModalVisible(false);
                setMfaTokenInput('');
                avisar('¡Listo!', 'La verificación en dos pasos quedó activada.');
            } else {
                avisar('Error', data.message || 'Código incorrecto.');
            }
        } catch (error: any) {
            avisar('Error', error.message);
        } finally {
            setMfaLoading(false);
        }
    };

    const handleDisableMfa = () => {
        if (Platform.OS === 'web') {
            const confirmed = window.confirm('¿Estás seguro de que deseas desactivar la autenticación de dos factores?');
            if (confirmed) ejecutarDesactivarMfa();
        } else {
            Alert.alert(
                'Desactivar Seguridad de 2 Pasos',
                '¿Estás seguro de que deseas desactivar la autenticación de dos factores?',
                [
                    { text: 'Cancelar', style: 'cancel' },
                    { text: 'Desactivar', style: 'destructive', onPress: ejecutarDesactivarMfa }
                ]
            );
        }
    };

    const ejecutarDesactivarMfa = async () => {
        setMfaLoading(true);
        try {
            const response = await fetchSeguro(`${API_URL}/mfa/disable`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({})
            });
            const data = await response.json();
            if (data.success) {
                setMfaEnabled(false);
                avisar('Verificación desactivada', 'La verificación en dos pasos quedó desactivada.');
            } else {
                avisar('Error', data.message || 'No se pudo desactivar.');
            }
        } catch (error: any) {
            avisar('Error', error.message);
        } finally {
            setMfaLoading(false);
        }
    };

    if (cargando) {
        return (
            <PantallaCompleta menu={<MenuInferior />}>
                <View style={styles.centeredContainer}>
                    <ActivityIndicator size="large" color={T.acento} />
                    <Text style={styles.loadingText}>Cargando tu perfil...</Text>
                </View>
            </PantallaCompleta>
        );
    }

    const iniciales = (usuario.nombre || 'U')
        .split(' ')
        .filter(Boolean)
        .map(n => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);

    const cardDinamica = [styles.card, { backgroundColor: p.cardBg, borderWidth: 1, borderColor: p.cardBorder }];

    // Columna Izquierda: Identidad, Resumen, Privacidad e Insignias
    const columnaIzquierda = (
        <View style={{ gap: 18 }}>
            {/* Tarjeta de Identidad y Estadísticas */}
            <View style={cardDinamica}>
                <View style={styles.avatarRow}>
                    <View style={styles.avatar}>
                        <Text style={styles.avatarText}>{iniciales}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.avatarName, { color: p.textoPrincipal }]}>{usuario.nombre}</Text>
                        <Text style={[styles.avatarEmail, { color: p.textoSecundario }]}>
                            {usuario.email || 'Sin correo registrado'}
                        </Text>
                        {usuario.edad ? (
                            <View style={[styles.edadPill, { backgroundColor: p.pillBg }]}>
                                <Ionicons name="calendar-outline" size={15} color={p.pillText} />
                                <Text style={[styles.edadPillText, { color: p.pillText }]}>{usuario.edad} años</Text>
                            </View>
                        ) : null}
                    </View>
                </View>

                <View style={[styles.statsRow, { backgroundColor: p.boxBg, borderColor: p.boxBorder }]}>
                    <View style={styles.statItem}>
                        <Text style={[styles.statNumber, { color: temaOscuro ? T.acento : T.primario }]}>
                            {usuario.ejerciciosCompletados}
                        </Text>
                        <Text style={[styles.statLabel, { color: p.textoSecundario }]}>Rutinas</Text>
                    </View>
                    <View style={[styles.statDivider, { backgroundColor: p.divisor }]} />
                    <View style={styles.statItem}>
                        <Text style={[styles.statNumber, { color: temaOscuro ? '#FBBF24' : '#B45309' }]}>
                            {usuario.rachaDias}
                        </Text>
                        <Text style={[styles.statLabel, { color: p.textoSecundario }]}>Días racha</Text>
                    </View>
                    <View style={[styles.statDivider, { backgroundColor: p.divisor }]} />
                    <View style={styles.statItem}>
                        <Text style={[styles.statNumber, { color: temaOscuro ? '#34D399' : '#047857' }]}>
                            {usuario.peso || '--'}
                        </Text>
                        <Text style={[styles.statLabel, { color: p.textoSecundario }]}>Peso (kg)</Text>
                    </View>
                </View>
            </View>

            {/* Botón destacado: Privacidad y cuidadores */}
            <TouchableOpacity
                style={[styles.botonDestacado, { backgroundColor: p.destacadoBg, borderColor: p.destacadoBorder }]}
                onPress={() => router.push('/mis-datos')}
                accessibilityRole="button"
                activeOpacity={0.85}
            >
                <View style={[styles.botonDestacadoIcono, { backgroundColor: p.iconBgBlue }]}>
                    <Ionicons name="people" size={30} color={temaOscuro ? T.acento : T.primario} />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.botonDestacadoTitulo, { color: p.textoPrincipal }]}>
                        Privacidad y cuidadores
                    </Text>
                    <Text style={[styles.botonDestacadoTexto, { color: p.textoSecundario }]}>
                        Quién puede ver tu avance, tus datos y tu nivel
                    </Text>
                </View>
                <Ionicons name="chevron-forward" size={26} color={temaOscuro ? T.acento : T.primario} />
            </TouchableOpacity>

            {/* Mis Insignias */}
            <View style={cardDinamica}>
                <View style={styles.cardHeaderBetween}>
                    <Text style={[styles.cardTitle, { color: p.textoPrincipal }]}>Mis Insignias</Text>
                    <TouchableOpacity onPress={() => router.push('/estadisticas')}>
                        <Text style={[styles.linkText, { color: temaOscuro ? T.acento : T.primario }]}>Ver todas</Text>
                    </TouchableOpacity>
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingVertical: 4 }}>
                    {[
                        { emoji: '🌟', titulo: 'Inicio', desbloqueada: usuario.ejerciciosCompletados >= 1, fondo: '#FEF3C7' },
                        { emoji: '🔥', titulo: 'Constante', desbloqueada: usuario.rachaDias >= 5, fondo: '#FEE2E2' },
                        { emoji: '🎯', titulo: 'Experto', desbloqueada: usuario.ejerciciosCompletados >= 10, fondo: '#DBEAFE' },
                        { emoji: '👑', titulo: 'Maestro', desbloqueada: usuario.ejerciciosCompletados >= 25, fondo: '#D1FAE5' },
                    ].map((ins) => (
                        <View key={ins.titulo} style={styles.badgeItem}>
                            <View style={[
                                styles.badgeCircle,
                                { backgroundColor: ins.desbloqueada ? ins.fondo : (temaOscuro ? '#1E293B' : '#E2E8F0') }
                            ]}>
                                <Text style={[styles.badgeEmoji, !ins.desbloqueada && { opacity: 0.35 }]}>{ins.emoji}</Text>
                            </View>
                            <Text style={[
                                styles.badgeLabel,
                                { color: ins.desbloqueada ? p.textoPrincipal : p.textoSecundario },
                                ins.desbloqueada && { fontWeight: '800' }
                            ]}>
                                {ins.titulo}
                            </Text>
                        </View>
                    ))}
                </ScrollView>
            </View>
        </View>
    );

    // Columna Derecha: Información Personal, Ajustes y Seguridad
    const columnaDerecha = (
        <View style={{ gap: 18 }}>
            {/* Información Personal */}
            <View style={cardDinamica}>
                <View style={styles.cardHeaderBetween}>
                    <Text style={[styles.cardTitle, { color: p.textoPrincipal }]}>Información Personal</Text>
                    {editando && (
                        <TouchableOpacity onPress={() => setEditando(false)}>
                            <Text style={{ color: '#F87171', fontWeight: '800', fontSize: 16 }}>Cancelar</Text>
                        </TouchableOpacity>
                    )}
                </View>

                <View style={styles.inputGroup}>
                    <Text style={[styles.label, { color: p.textoSecundario }]}>Nombre completo</Text>
                    <TextInput
                        style={[
                            styles.input,
                            {
                                backgroundColor: editando ? p.inputBg : p.inputDisabledBg,
                                borderColor: editando ? p.inputBorder : p.boxBorder,
                                color: p.textoPrincipal,
                            }
                        ]}
                        value={usuario.nombre}
                        onChangeText={(text) => setUsuario({ ...usuario, nombre: text })}
                        editable={editando}
                        placeholder="Tu nombre completo"
                        placeholderTextColor={p.placeholder}
                    />
                </View>

                <View style={styles.inputGroup}>
                    <Text style={[styles.label, { color: p.textoSecundario }]}>Correo electrónico</Text>
                    <TextInput
                        style={[
                            styles.input,
                            {
                                backgroundColor: editando ? p.inputBg : p.inputDisabledBg,
                                borderColor: editando ? p.inputBorder : p.boxBorder,
                                color: p.textoPrincipal,
                            }
                        ]}
                        value={usuario.email}
                        onChangeText={(text) => setUsuario({ ...usuario, email: text })}
                        editable={editando}
                        keyboardType="email-address"
                        placeholder="tu@email.com"
                        placeholderTextColor={p.placeholder}
                    />
                </View>

                <View style={styles.inputGroup}>
                    <Text style={[styles.label, { color: p.textoSecundario }]}>Peso Actual (kg)</Text>
                    <TextInput
                        style={[
                            styles.input,
                            {
                                backgroundColor: editando ? p.inputBg : p.inputDisabledBg,
                                borderColor: editando ? p.inputBorder : p.boxBorder,
                                color: p.textoPrincipal,
                            }
                        ]}
                        value={usuario.peso.toString()}
                        onChangeText={(text) => setUsuario({ ...usuario, peso: text })}
                        editable={editando}
                        keyboardType="numeric"
                        placeholder="70.5"
                        placeholderTextColor={p.placeholder}
                    />
                </View>
            </View>

            {/* Ajustes de la App */}
            <View style={cardDinamica}>
                <Text style={[styles.cardTitle, { color: p.textoPrincipal, marginBottom: 14 }]}>Ajustes de la App</Text>

                <View style={[styles.settingItem, { borderBottomColor: p.divisor }]}>
                    <View style={[styles.settingIcon, { backgroundColor: p.iconBgBlue }]}>
                        <Ionicons name="notifications" size={24} color={temaOscuro ? T.acento : T.primario} />
                    </View>
                    <Text style={[styles.settingText, { color: p.textoPrincipal }]}>Notificaciones</Text>
                    <Switch
                        value={notificaciones}
                        onValueChange={toggleNotificaciones}
                        trackColor={{ false: '#CBD5E1', true: '#93C5FD' }}
                        thumbColor={notificaciones ? T.primario : '#F8FAFC'}
                    />
                </View>

                <View style={[styles.settingItem, { borderBottomColor: p.divisor }]}>
                    <View style={[styles.settingIcon, { backgroundColor: p.iconBgPurple }]}>
                        <Ionicons name="moon" size={24} color={temaOscuro ? '#D8B4FE' : '#7E22CE'} />
                    </View>
                    <Text style={[styles.settingText, { color: p.textoPrincipal }]}>Tema Oscuro</Text>
                    <Switch
                        value={temaOscuro}
                        onValueChange={toggleTemaOscuro}
                        trackColor={{ false: '#CBD5E1', true: '#D8B4FE' }}
                        thumbColor={temaOscuro ? '#9333EA' : '#F8FAFC'}
                    />
                </View>

                {/* Tamaño de letra */}
                <View style={[styles.bloqueTamano, { borderBottomColor: p.divisor }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                        <View style={[styles.settingIcon, { backgroundColor: p.iconBgBlue }]}>
                            <Ionicons name="text" size={24} color={temaOscuro ? T.acento : T.primario} />
                        </View>
                        <Text style={[styles.settingText, { color: p.textoPrincipal }]}>Tamaño de letra</Text>
                    </View>
                    <View style={styles.filaTamano} accessibilityRole="radiogroup" accessibilityLabel="Tamaño de letra">
                        {OPCIONES_TAMANO.map((o) => {
                            const elegido = tamanoLetra === o.clave;
                            return (
                                <TouchableOpacity
                                    key={o.clave}
                                    style={[
                                        styles.opcionTamano,
                                        { backgroundColor: p.boxBg, borderColor: p.boxBorder },
                                        elegido && styles.opcionTamanoActiva
                                    ]}
                                    onPress={() => elegirTamano(o.clave)}
                                    accessibilityRole="radio"
                                    accessibilityState={{ checked: elegido }}
                                    aria-checked={elegido}
                                    accessibilityLabel={`Letra ${o.nombre.toLowerCase()}`}
                                >
                                    <Text style={{ fontSize: Math.round(18 * o.factor), fontWeight: '900', color: elegido ? '#FFFFFF' : p.textoPrincipal }}>
                                        Aa
                                    </Text>
                                    <Text style={[styles.opcionTamanoTexto, { color: elegido ? '#FFFFFF' : p.textoSecundario }]}>
                                        {o.nombre}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>

                <TouchableOpacity
                    style={[styles.settingItem, { borderBottomWidth: 0, paddingBottom: 4 }]}
                    onPress={() => router.push('/recordatorios')}
                    activeOpacity={0.75}
                >
                    <View style={[styles.settingIcon, { backgroundColor: p.iconBgAmber }]}>
                        <Ionicons name="alarm" size={24} color={temaOscuro ? '#FBBF24' : '#B45309'} />
                    </View>
                    <Text style={[styles.settingText, { color: p.textoPrincipal }]}>Recordatorios de ejercicio</Text>
                    <Ionicons name="chevron-forward" size={24} color={p.textoSecundario} />
                </TouchableOpacity>
            </View>

            {/* Opciones avanzadas (plegadas): verificación en dos pasos */}
            <View style={cardDinamica}>
                <TouchableOpacity
                    style={styles.cardHeaderBetween}
                    onPress={() => setVerAvanzadas(prev => !prev)}
                    activeOpacity={0.8}
                >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <Ionicons name="shield-half" size={24} color={temaOscuro ? T.acento : T.primario} />
                        <Text style={[styles.cardTitle, { color: p.textoPrincipal }]}>Seguridad avanzada</Text>
                    </View>
                    <Ionicons name={verAvanzadas ? 'chevron-up' : 'chevron-down'} size={24} color={p.textoSecundario} />
                </TouchableOpacity>

                {verAvanzadas && (
                    <View style={{ marginTop: 12, gap: 12 }}>
                        <Text style={[styles.mfaDesc, { color: p.textoSecundario }]}>
                            La verificación en dos pasos pide un código temporal desde una app autenticadora al iniciar sesión.
                        </Text>
                        {mfaEnabled ? (
                            <TouchableOpacity
                                style={[styles.mfaButton, { backgroundColor: '#B91C1C' }]}
                                onPress={handleDisableMfa}
                                disabled={mfaLoading}
                            >
                                <Ionicons name="shield-outline" size={22} color="#FFFFFF" />
                                <Text style={styles.mfaButtonText}>
                                    {mfaLoading ? 'Procesando...' : 'Desactivar verificación en dos pasos'}
                                </Text>
                            </TouchableOpacity>
                        ) : (
                            <TouchableOpacity
                                style={[styles.mfaButton, { backgroundColor: T.primario }]}
                                onPress={handleSetupMfa}
                                disabled={mfaLoading}
                            >
                                <Ionicons name="shield-checkmark" size={22} color="#FFFFFF" />
                                <Text style={styles.mfaButtonText}>
                                    {mfaLoading ? 'Iniciando...' : 'Activar verificación en dos pasos'}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>
                )}
            </View>

            {/* Botón Cerrar Sesión */}
            <TouchableOpacity
                style={styles.logoutButton}
                onPress={handleLogout}
                activeOpacity={0.85}
                accessibilityRole="button"
            >
                <Ionicons name="log-out-outline" size={24} color="#FFFFFF" />
                <Text style={styles.logoutText}>Cerrar sesión</Text>
            </TouchableOpacity>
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
                                Mi <Text style={{ color: T.acento }}>Perfil</Text>
                            </Text>
                            <Text style={styles.headerSubtitle}>
                                Administra tus datos personales, tamaño de letra y preferencias.
                            </Text>
                        </View>
                    </View>

                    <TouchableOpacity
                        onPress={() => editando ? guardarCambios() : setEditando(true)}
                        style={[styles.editButton, editando && styles.saveHeaderButton]}
                        activeOpacity={0.85}
                        disabled={guardando}
                    >
                        {guardando ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                            <>
                                <Ionicons
                                    name={editando ? 'checkmark-circle' : 'create'}
                                    size={22}
                                    color="#FFFFFF"
                                />
                                <Text style={styles.editButtonText}>
                                    {editando ? 'Guardar cambios' : 'Editar perfil'}
                                </Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>

                {/* Mensajes de feedback */}
                {mostrarMensaje !== '' && (
                    <View style={styles.bannerOk}>
                        <Ionicons name="checkmark-circle" size={22} color="#065F46" />
                        <Text style={styles.bannerOkText}>{mostrarMensaje}</Text>
                    </View>
                )}
                {mensajeError !== '' && (
                    <View style={styles.bannerError}>
                        <Ionicons name="warning" size={22} color="#991B1B" />
                        <Text style={styles.bannerErrorText}>{mensajeError}</Text>
                    </View>
                )}

                <Rejilla izquierda={columnaIzquierda} derecha={columnaDerecha} />
            </Columna>

            {/* Modal de configuración MFA (2FA) */}
            <Modal
                visible={mfaModalVisible}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setMfaModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: p.modalBg, borderWidth: 1, borderColor: p.cardBorder }]}>
                        <View style={styles.cardHeaderBetween}>
                            <Text style={[styles.cardTitle, { color: p.textoPrincipal }]}>Verificación en 2 pasos</Text>
                            <TouchableOpacity onPress={() => setMfaModalVisible(false)}>
                                <Ionicons name="close-circle" size={30} color={p.textoSecundario} />
                            </TouchableOpacity>
                        </View>

                        <Text style={[styles.mfaDesc, { color: p.textoSecundario }]}>
                            1. Escanea este código QR con tu aplicación autenticadora (Google Authenticator o Authy):
                        </Text>

                        {mfaQrCode ? (
                            <View style={{ backgroundColor: '#FFFFFF', padding: 12, borderRadius: 16, alignSelf: 'center', marginVertical: 12 }}>
                                <Image
                                    source={{ uri: mfaQrCode }}
                                    style={{ width: 180, height: 180 }}
                                    resizeMode="contain"
                                />
                            </View>
                        ) : null}

                        {mfaSecret ? (
                            <Text style={[styles.mfaSecretTxt, { backgroundColor: p.boxBg, color: p.textoPrincipal }]}>
                                Clave manual: {mfaSecret}
                            </Text>
                        ) : null}

                        <Text style={[styles.mfaDesc, { color: p.textoSecundario, marginTop: 10 }]}>
                            2. Escribe el código de 6 dígitos que aparece en tu app:
                        </Text>

                        <TextInput
                            style={[styles.mfaInput, { backgroundColor: p.inputBg, borderColor: p.inputBorder, color: p.textoPrincipal }]}
                            value={mfaTokenInput}
                            onChangeText={(txt) => setMfaTokenInput(txt.replace(/\D/g, '').slice(0, 6))}
                            keyboardType="numeric"
                            maxLength={6}
                            placeholder="000000"
                            placeholderTextColor={p.placeholder}
                        />

                        <TouchableOpacity
                            style={[styles.mfaButton, { backgroundColor: '#047857', marginTop: 8 }]}
                            onPress={handleVerifyMfa}
                            disabled={mfaLoading}
                        >
                            <Ionicons name="checkmark-circle" size={22} color="#FFFFFF" />
                            <Text style={styles.mfaButtonText}>
                                {mfaLoading ? 'Verificando...' : 'Confirmar y activar'}
                            </Text>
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
    editButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: T.primario,
        paddingHorizontal: 20,
        paddingVertical: 13,
        borderRadius: 14,
        minHeight: 50,
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    saveHeaderButton: {
        backgroundColor: '#047857',
    },
    editButtonText: {
        color: '#FFFFFF',
        fontSize: 17,
        fontWeight: '800',
    },
    bannerOk: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: '#D1FAE5',
        borderWidth: 1,
        borderColor: '#10B981',
        borderRadius: 14,
        padding: 14,
        marginBottom: 18,
    },
    bannerOkText: {
        color: '#065F46',
        fontSize: 17,
        fontWeight: '800',
    },
    bannerError: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: '#FEE2E2',
        borderWidth: 1,
        borderColor: '#EF4444',
        borderRadius: 14,
        padding: 14,
        marginBottom: 18,
    },
    bannerErrorText: {
        color: '#991B1B',
        fontSize: 17,
        fontWeight: '800',
    },
    card: {
        borderRadius: 22,
        padding: 22,
        ...Platform.select({
            web: { boxShadow: '0 6px 20px rgba(0, 0, 0, 0.22)' } as any,
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.22, shadowRadius: 12 },
            android: { elevation: 5 },
        }),
    },
    cardHeaderBetween: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    cardTitle: {
        fontSize: 21,
        fontWeight: '900',
    },
    linkText: {
        fontWeight: '800',
        fontSize: 16,
    },
    avatarRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        marginBottom: 20,
    },
    avatar: {
        width: 76,
        height: 76,
        borderRadius: 38,
        backgroundColor: T.primario,
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarText: {
        fontSize: 28,
        fontWeight: '900',
        color: '#FFFFFF',
    },
    avatarName: {
        fontSize: 23,
        fontWeight: '900',
    },
    avatarEmail: {
        fontSize: 16,
        fontWeight: '500',
        marginTop: 2,
    },
    edadPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        alignSelf: 'flex-start',
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 999,
        marginTop: 6,
    },
    edadPillText: {
        fontSize: 14,
        fontWeight: '800',
    },
    statsRow: {
        flexDirection: 'row',
        borderRadius: 16,
        paddingVertical: 14,
        borderWidth: 1,
    },
    statItem: {
        flex: 1,
        alignItems: 'center',
    },
    statNumber: {
        fontSize: 26,
        fontWeight: '900',
    },
    statLabel: {
        fontSize: 15,
        fontWeight: '700',
        marginTop: 2,
    },
    statDivider: {
        width: 1,
    },
    botonDestacado: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        borderWidth: 2,
        borderRadius: 22,
        padding: 18,
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    botonDestacadoIcono: {
        width: 54,
        height: 54,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
    botonDestacadoTitulo: {
        fontSize: 19,
        fontWeight: '900',
    },
    botonDestacadoTexto: {
        fontSize: 15,
        marginTop: 2,
        fontWeight: '500',
    },
    badgeItem: {
        alignItems: 'center',
        gap: 6,
        minWidth: 74,
    },
    badgeCircle: {
        width: 62,
        height: 62,
        borderRadius: 31,
        justifyContent: 'center',
        alignItems: 'center',
    },
    badgeEmoji: {
        fontSize: 28,
    },
    badgeLabel: {
        fontSize: 15,
        fontWeight: '600',
    },
    inputGroup: {
        marginBottom: 14,
    },
    label: {
        fontSize: 16,
        fontWeight: '800',
        marginBottom: 6,
    },
    input: {
        borderWidth: 1.5,
        borderRadius: 14,
        minHeight: 52,
        paddingHorizontal: 16,
        fontSize: 18,
        fontWeight: '700',
    },
    settingItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 14,
        borderBottomWidth: 1,
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    settingIcon: {
        width: 44,
        height: 44,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    settingText: {
        flex: 1,
        fontSize: 18,
        fontWeight: '800',
    },
    bloqueTamano: {
        paddingVertical: 14,
        borderBottomWidth: 1,
    },
    filaTamano: {
        flexDirection: 'row',
        gap: 10,
    },
    opcionTamano: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: 14,
        borderWidth: 2,
        gap: 4,
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    opcionTamanoActiva: {
        backgroundColor: T.primario,
        borderColor: T.primario,
    },
    opcionTamanoTexto: {
        fontSize: 15,
        fontWeight: '800',
    },
    mfaDesc: {
        fontSize: 16,
        lineHeight: 23,
        fontWeight: '500',
    },
    mfaSecretTxt: {
        fontSize: 15,
        fontWeight: '800',
        textAlign: 'center',
        padding: 10,
        borderRadius: 10,
    },
    mfaInput: {
        borderWidth: 2,
        borderRadius: 14,
        minHeight: 56,
        fontSize: 26,
        fontWeight: '900',
        letterSpacing: 8,
        textAlign: 'center',
        marginVertical: 10,
    },
    mfaButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        minHeight: 54,
        borderRadius: 14,
        paddingHorizontal: 16,
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    mfaButtonText: {
        color: '#FFFFFF',
        fontSize: 17,
        fontWeight: '800',
    },
    logoutButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        minHeight: 58,
        borderRadius: 16,
        backgroundColor: '#B91C1C',
        ...Platform.select({ web: { cursor: 'pointer' } as any }),
    },
    logoutText: {
        color: '#FFFFFF',
        fontSize: 19,
        fontWeight: '800',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(9, 19, 38, 0.78)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContent: {
        width: '100%',
        maxWidth: 460,
        borderRadius: 24,
        padding: 24,
    },
});