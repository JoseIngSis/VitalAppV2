import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  useWindowDimensions
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MenuInferior from '../components/MenuInferior';
import { PantallaCompleta, Columna } from '../components/hero';
import { T } from '../constants/tema';
import { API_URL } from '../constants/config';
import { fetchSeguro } from '../utils/api';
import { cargarCondiciones as cargarCondicionesUsuario } from '../utils/condiciones';
import { avisar } from '../utils/dialogos';

// "valor" es lo que se guarda (no cambia: lo usan utils/condiciones.ts y los datos existentes);
// "nombre" y "detalle" son el texto sencillo que ve la persona
const CONDICIONES_SALUD = [
  { valor: 'Hipertensión', nombre: 'Presión alta', detalle: 'También llamada hipertensión', icono: 'pulse' },
  { valor: 'Problemas de corazón', nombre: 'Problemas del corazón', detalle: 'Por ejemplo, infarto, arritmia o insuficiencia', icono: 'heart' },
  { valor: 'Diabetes', nombre: 'Azúcar alta en la sangre', detalle: 'También llamada diabetes', icono: 'water' },
  { valor: 'Artritis', nombre: 'Dolor e inflamación de articulaciones', detalle: 'También llamada artritis', icono: 'hand-left' },
  { valor: 'Osteoporosis', nombre: 'Huesos frágiles', detalle: 'También llamada osteoporosis', icono: 'body' },
  { valor: 'Cáncer', nombre: 'Cáncer', detalle: 'En tratamiento o en recuperación', icono: 'medkit' },
];

// Condiciones del corazón y la circulación: se recomienda consultar al médico (RD06)
const CONDICIONES_CARDIACAS = ['Hipertensión', 'Problemas de corazón'];

export default function EnfermedadesScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const esPantallaAncha = width >= 900;

  const [selectedConditions, setSelectedConditions] = useState<string[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      cargarCondiciones();
    }, [])
  );

  const cargarCondiciones = async () => {
    setLoading(true);
    try {
      const idUsuario = await AsyncStorage.getItem('userId');
      setUserId(idUsuario);
      // Se leen de la BD para mostrar las condiciones de esta cuenta (no las de otra sesión)
      setSelectedConditions(await cargarCondicionesUsuario());
    } catch (error) {
      console.log('Error cargando condiciones:', error);
    } finally {
      setLoading(false);
    }
  };

  // Sí agrega la condición; No la quita. Todas en No equivale a "Ninguna".
  const responder = (valor: string, tiene: boolean) => {
    setSelectedConditions((prev) => {
      const sinNinguna = prev.filter((c) => c !== 'Ninguna');
      if (tiene) return sinNinguna.includes(valor) ? sinNinguna : [...sinNinguna, valor];
      return sinNinguna.filter((c) => c !== valor);
    });
  };

  const tieneCardiaca = selectedConditions.some((c) => CONDICIONES_CARDIACAS.includes(c));

  const guardarCondiciones = async () => {
    const elegidas = selectedConditions.filter((c) => c !== 'Ninguna');
    const condiciones = elegidas.length > 0 ? elegidas : ['Ninguna'];
    try {
      await AsyncStorage.setItem('userConditions', JSON.stringify(condiciones));
      if (userId) {
        try {
          const res = await fetchSeguro(`${API_URL}/user/${userId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ condiciones_medicas: condiciones.join(', ') })
          });
          const data = await res.json();
          // RN01: sin consentimiento el backend no guarda datos de salud
          if (!data.success) {
            avisar('No se guardó', data.message || 'No se pudieron guardar tus condiciones.');
            return;
          }
        } catch (error) {
          console.log('No se pudo sincronizar condiciones con el backend:', error);
        }
      }
      if (Platform.OS === 'web') {
        window.alert('Tus condiciones de salud han sido actualizadas.');
        router.push('/home');
      } else {
        Alert.alert(
          'Guardado',
          'Tus condiciones de salud han sido actualizadas.',
          [{ text: 'OK', onPress: () => router.push('/home') }]
        );
      }
    } catch (error) {
      console.log('Error guardando condiciones:', error);
      avisar('Error', 'No se pudieron guardar tus condiciones. Intenta de nuevo.');
    }
  };

  if (loading) {
    return (
      <PantallaCompleta menu={<MenuInferior />}>
        <View style={styles.centeredContainer}>
          <ActivityIndicator size="large" color={T.acento} />
          <Text style={styles.loadingText}>Cargando tu información de salud...</Text>
        </View>
      </PantallaCompleta>
    );
  }

  const condicionesActivas = selectedConditions.filter((c) => c !== 'Ninguna').length;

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
              <Text style={styles.headerTitle} accessibilityRole="header">
                Mi <Text style={{ color: T.acento }}>Salud</Text>
              </Text>
              <Text style={styles.headerSubtitle}>
                Responde Sí o No. Así te recomendaremos ejercicios más seguros para ti.
              </Text>
            </View>
          </View>

          <View style={styles.countBadge}>
            <Text style={styles.countText}>
              {condicionesActivas === 0
                ? 'Sin condiciones'
                : `${condicionesActivas} ${condicionesActivas === 1 ? 'marcada' : 'marcadas'}`}
            </Text>
          </View>
        </View>

        {/* Banner de privacidad sobre fondo oscuro */}
        <View style={styles.privacidadBanner}>
          <Ionicons name="lock-closed" size={24} color={T.acento} />
          <Text style={styles.privacidadTexto}>
            Tu cuidador no ve esta información; se guarda protegida en tu cuenta.
          </Text>
        </View>

        {/* Rejilla de tarjetas de condiciones (2 columnas en pantalla ancha, 1 en celular) */}
        <View style={styles.grid}>
          {CONDICIONES_SALUD.map((c) => {
            const tiene = selectedConditions.includes(c.valor);
            return (
              <View
                key={c.valor}
                style={[
                  styles.filaCard,
                  esPantallaAncha && { flexBasis: '48%', flexGrow: 1 }
                ]}
                accessibilityRole="radiogroup"
                accessibilityLabel={c.nombre}
              >
                <View style={styles.filaEncabezado}>
                  <View style={styles.iconoCirculo}>
                    <Ionicons name={c.icono as any} size={26} color={T.primario} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.filaNombre}>{c.nombre}</Text>
                    <Text style={styles.filaDetalle}>{c.detalle}</Text>
                  </View>
                </View>

                <View style={styles.filaBotones}>
                  {[true, false].map((opcion) => {
                    const elegido = tiene === opcion;
                    return (
                      <TouchableOpacity
                        key={String(opcion)}
                        style={[
                          styles.botonSiNo,
                          elegido && (opcion ? styles.botonSiElegido : styles.botonNoElegido),
                        ]}
                        onPress={() => responder(c.valor, opcion)}
                        activeOpacity={0.85}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: elegido }}
                        aria-checked={elegido}
                        accessibilityLabel={`${c.nombre}: ${opcion ? 'Sí' : 'No'}`}
                      >
                        {elegido && <Ionicons name="checkmark-circle" size={24} color="#FFFFFF" />}
                        <Text style={[styles.textoSiNo, { color: elegido ? '#FFFFFF' : '#1E293B' }]}>
                          {opcion ? 'Sí' : 'No'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>

        {/* RD06: ante condiciones del corazón o presión alta, consultar al médico */}
        {tieneCardiaca && (
          <View style={styles.avisoMedico} accessibilityRole="alert">
            <Ionicons name="medical" size={30} color="#991B1B" />
            <Text style={styles.avisoMedicoTexto}>
              Por tu presión o tu corazón, consulta a tu médico antes de hacer ejercicio y pregúntale qué esfuerzo es seguro para ti. Si sientes dolor en el pecho, mareo o falta de aire, detente.
            </Text>
          </View>
        )}

        {/* Botones de acción finales */}
        <View style={[styles.accionesRow, esPantallaAncha && { flexDirection: 'row-reverse' }]}>
          <TouchableOpacity
            style={[styles.saveButton, esPantallaAncha && { flex: 2 }]}
            onPress={guardarCondiciones}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Ionicons name="checkmark-done" size={26} color="#FFFFFF" />
            <Text style={styles.saveButtonText}>Guardar mis respuestas</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.backButtonBottom, esPantallaAncha && { flex: 1 }]}
            onPress={() => router.push('/home')}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Text style={styles.backButtonText}>Volver a inicio</Text>
          </TouchableOpacity>
        </View>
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
    flexWrap: 'wrap',
    rowGap: 14,
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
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
  privacidadBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    marginBottom: 20,
  },
  privacidadTexto: {
    flex: 1,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '600',
    color: '#D5DDF2',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 20,
  },
  filaCard: {
    width: '100%',
    backgroundColor: '#EEF1F6',
    borderRadius: 22,
    padding: 20,
    justifyContent: 'space-between',
    ...Platform.select({
      web: { boxShadow: '0 6px 20px rgba(0, 0, 0, 0.22)' } as any,
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.22, shadowRadius: 12 },
      android: { elevation: 5 },
    }),
  },
  filaEncabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  iconoCirculo: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filaNombre: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    lineHeight: 26,
  },
  filaDetalle: {
    fontSize: 16,
    lineHeight: 22,
    color: '#334155',
    marginTop: 2,
    fontWeight: '500',
  },
  filaBotones: {
    flexDirection: 'row',
    gap: 12,
  },
  botonSiNo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 58,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#94A3B8',
    backgroundColor: '#FFFFFF',
    ...Platform.select({ web: { cursor: 'pointer' } as any }),
  },
  botonSiElegido: {
    backgroundColor: T.primario,
    borderColor: T.primario,
  },
  botonNoElegido: {
    backgroundColor: '#334155',
    borderColor: '#334155',
  },
  textoSiNo: {
    fontSize: 21,
    fontWeight: '800',
  },
  avisoMedico: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    padding: 18,
    borderRadius: 18,
    backgroundColor: '#FEE2E2',
    borderWidth: 2,
    borderColor: '#FCA5A5',
    marginBottom: 20,
  },
  avisoMedicoTexto: {
    flex: 1,
    fontSize: 18,
    lineHeight: 26,
    color: '#7F1D1D',
    fontWeight: '700',
  },
  accionesRow: {
    gap: 12,
    marginTop: 4,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 62,
    borderRadius: 16,
    backgroundColor: '#047857',
    paddingHorizontal: 24,
    ...Platform.select({
      web: { cursor: 'pointer', boxShadow: '0 6px 20px rgba(4, 120, 87, 0.35)' } as any,
    }),
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  backButtonBottom: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 62,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    paddingHorizontal: 20,
    ...Platform.select({ web: { cursor: 'pointer' } as any }),
  },
  backButtonText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});