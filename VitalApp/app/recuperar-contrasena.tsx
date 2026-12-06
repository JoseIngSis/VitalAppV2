import { useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { API_URL } from '../constants/config';
import { fetchSeguro } from '../utils/api';
import { avisar } from '../utils/dialogos';

export default function RecuperarContrasenaScreen() {
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [cargando, setCargando] = useState(false);
    const [enviado, setEnviado] = useState(false);

    const solicitarEnlace = async () => {
        if (!email.trim()) {
            avisar('Correo requerido', 'Escribe el correo asociado a tu cuenta.');
            return;
        }
        setCargando(true);
        try {
            const response = await fetchSeguro(`${API_URL}/password/forgot`, {
                method: 'POST',
                body: JSON.stringify({ email: email.trim() }),
            });
            const data = await response.json();
            if (!response.ok || !data.success) {
                avisar('No se pudo enviar el enlace', data.message || 'Inténtalo más tarde.');
                return;
            }
            setEnviado(true);
        } catch (error: any) {
            avisar('Error de conexión', error.message || 'No se pudo contactar al servidor.');
        } finally {
            setCargando(false);
        }
    };

    return (
        <SafeAreaView style={styles.safe}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
                <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                    <View style={styles.card}>
                        <Ionicons name="mail-unread-outline" size={42} color="#60A5FA" />
                        <Text style={styles.title}>Recuperar contraseña</Text>
                        <Text style={styles.description}>
                            {enviado
                                ? 'Si el correo está registrado, recibirás un enlace para crear una contraseña nueva. Revisa también la carpeta de spam.'
                                : 'Escribe el correo de tu cuenta y te enviaremos un enlace seguro para restablecerla.'}
                        </Text>
                        {!enviado && (
                            <>
                                <TextInput
                                    value={email}
                                    onChangeText={setEmail}
                                    placeholder="tu@correo.com"
                                    placeholderTextColor="#94A3B8"
                                    keyboardType="email-address"
                                    autoCapitalize="none"
                                    autoComplete="email"
                                    style={styles.input}
                                    accessibilityLabel="Correo de tu cuenta"
                                />
                                <TouchableOpacity style={styles.primaryButton} onPress={solicitarEnlace} disabled={cargando}>
                                    {cargando
                                        ? <ActivityIndicator color="#FFFFFF" />
                                        : <Text style={styles.primaryText}>Enviar enlace</Text>}
                                </TouchableOpacity>
                            </>
                        )}
                        <TouchableOpacity style={styles.backButton} onPress={() => router.replace('/login')}>
                            <Text style={styles.backText}>Volver al inicio de sesión</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: '#03071E' },
    flex: { flex: 1 },
    content: { flexGrow: 1, justifyContent: 'center', padding: 20 },
    card: {
        width: '100%',
        maxWidth: 460,
        alignSelf: 'center',
        alignItems: 'center',
        padding: 26,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: 'rgba(96,165,250,0.3)',
        backgroundColor: 'rgba(10,18,52,0.9)',
    },
    title: { color: '#FFFFFF', fontSize: 26, fontWeight: '800', textAlign: 'center', marginTop: 16 },
    description: { color: '#CBD5E1', fontSize: 16, lineHeight: 24, textAlign: 'center', marginTop: 10, marginBottom: 22 },
    input: {
        width: '100%',
        minHeight: 52,
        borderRadius: 13,
        borderWidth: 1,
        borderColor: 'rgba(96,165,250,0.35)',
        backgroundColor: 'rgba(20,35,80,0.75)',
        color: '#FFFFFF',
        paddingHorizontal: 15,
        fontSize: 16,
    },
    primaryButton: {
        width: '100%',
        minHeight: 52,
        borderRadius: 13,
        backgroundColor: '#1D4ED8',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 14,
    },
    primaryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
    backButton: { paddingVertical: 16, paddingHorizontal: 8 },
    backText: { color: '#93C5FD', fontSize: 16, fontWeight: '700', textAlign: 'center' },
});
