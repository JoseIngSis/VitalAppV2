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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { API_URL } from '../constants/config';
import { fetchSeguro } from '../utils/api';
import { avisar } from '../utils/dialogos';

export default function ResetPasswordScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{ token?: string | string[] }>();
    const token = Array.isArray(params.token) ? params.token[0] : params.token;
    const [password, setPassword] = useState('');
    const [confirmacion, setConfirmacion] = useState('');
    const [cargando, setCargando] = useState(false);

    const cambiarContrasena = async () => {
        if (!token) {
            avisar('Enlace inválido', 'Solicita un nuevo enlace de recuperación.');
            return;
        }
        if (password.length < 8) {
            avisar('Contraseña muy corta', 'Usa al menos 8 caracteres.');
            return;
        }
        if (password !== confirmacion) {
            avisar('Las contraseñas no coinciden', 'Confirma la contraseña exactamente como la escribiste.');
            return;
        }
        setCargando(true);
        try {
            const response = await fetchSeguro(`${API_URL}/password/reset`, {
                method: 'POST',
                body: JSON.stringify({ token, password }),
            });
            const data = await response.json();
            if (!response.ok || !data.success) {
                avisar('No se pudo cambiar la contraseña', data.message || 'Solicita un nuevo enlace.');
                return;
            }
            avisar('Contraseña actualizada', 'Ya puedes iniciar sesión con tu nueva contraseña.', () => router.replace('/login'));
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
                        <Ionicons name="key-outline" size={42} color="#60A5FA" />
                        <Text style={styles.title}>Crear contraseña nueva</Text>
                        <Text style={styles.description}>El enlace es de un solo uso y vence después de una hora.</Text>
                        <TextInput
                            value={password}
                            onChangeText={setPassword}
                            placeholder="Nueva contraseña (mínimo 8 caracteres)"
                            placeholderTextColor="#94A3B8"
                            secureTextEntry
                            autoComplete="new-password"
                            style={styles.input}
                            accessibilityLabel="Nueva contraseña"
                        />
                        <TextInput
                            value={confirmacion}
                            onChangeText={setConfirmacion}
                            placeholder="Confirma la contraseña"
                            placeholderTextColor="#94A3B8"
                            secureTextEntry
                            autoComplete="new-password"
                            style={styles.input}
                            accessibilityLabel="Confirma la contraseña"
                        />
                        <TouchableOpacity style={styles.primaryButton} onPress={cambiarContrasena} disabled={cargando}>
                            {cargando
                                ? <ActivityIndicator color="#FFFFFF" />
                                : <Text style={styles.primaryText}>Guardar contraseña</Text>}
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
        marginBottom: 12,
    },
    primaryButton: {
        width: '100%',
        minHeight: 52,
        borderRadius: 13,
        backgroundColor: '#1D4ED8',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 4,
    },
    primaryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
});
