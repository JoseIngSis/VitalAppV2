import { Stack, usePathname } from "expo-router";
import { useWindowDimensions, Platform, View } from "react-native";
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  ThemeProvider,
  DefaultTheme,
  DarkTheme,
} from "@react-navigation/native";
import { sesionTerminada } from "../utils/api";
import { leerTamanoLetra, aplicarTamanoLetra } from "../utils/tamanoLetra";
import AlarmaGlobal from "../components/AlarmaGlobal";

// Pantallas que ocupan el 100% del ancho en escritorio
const PANTALLAS_ANCHAS = [
  "login",
  "consentimiento",
  "valoracion",
  "cuidador",
  "home",
  "ejercicios",
  "estadisticas",
  "enfermedades",
  "recordatorios",
  "mis-datos",
  "perfil",
  "detalle-ejercicio",
  "admin",
];

const RUTAS_PUBLICAS = ["/", "/login", "/recuperar-contrasena", "/reset-password"];

// Mismos fondos que hooks/useTheme.ts (claro / oscuro)
const FONDO_CLARO = "#F8FAFC";
const FONDO_OSCURO = "#0F172A";

export default function RootLayout() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const pathname = usePathname();
  const [fondo, setFondo] = useState(FONDO_CLARO);

  useEffect(() => {
    AsyncStorage.getItem("darkMode")
      .then((v) => setFondo(v === "true" ? FONDO_OSCURO : FONDO_CLARO))
      .catch(() => {});
    leerTamanoLetra()
      .then(aplicarTamanoLetra)
      .catch(() => {});
  }, [pathname]);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.body.style.backgroundColor = fondo;
      const styleId = "vitalapp-global-web-scroll";
      if (!document.getElementById(styleId)) {
        const style = document.createElement("style");
        style.id = styleId;
        style.textContent = `
          html, body {
            margin: 0;
            padding: 0;
            width: 100%;
            height: 100%;
            overflow: hidden;
            touch-action: pan-y;
            -webkit-overflow-scrolling: touch;
          }
          #root {
            width: 100%;
            height: 100%;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            touch-action: pan-y;
          }
          /* Scroll fluido y visible para web y móvil */
          div[style*="overflow-y: auto"],
          div[style*="overflow: auto"],
          [data-radix-scroll-area-viewport] {
            touch-action: pan-y !important;
            -webkit-overflow-scrolling: touch !important;
            overscroll-behavior-y: contain !important;
            scroll-behavior: smooth;
          }
          ::-webkit-scrollbar {
            width: 8px;
            height: 8px;
          }
          ::-webkit-scrollbar-track {
            background: transparent;
          }
          ::-webkit-scrollbar-thumb {
            background: rgba(148, 163, 184, 0.5);
            border-radius: 999px;
          }
          ::-webkit-scrollbar-thumb:hover {
            background: rgba(37, 99, 235, 0.75);
          }
        `;
        document.head.appendChild(style);
      }
    }
  }, [fondo]);

  // Sin sesión no se muestran pantallas privadas: se vuelve al login con un aviso
  useEffect(() => {
    if (RUTAS_PUBLICAS.includes(pathname)) return;
    AsyncStorage.getItem("jwtToken")
      .then((token) => {
        if (!token) setTimeout(() => sesionTerminada(), 0);
      })
      .catch(() => {});
  }, [pathname]);

  // En la web, si se cierra sesión o se cambia de cuenta en otra pestaña, sincronizar esta pestaña
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const alCambiar = (e: StorageEvent) => {
      if (RUTAS_PUBLICAS.includes(window.location.pathname)) return;
      if (e.key === "jwtToken" && !e.newValue) {
        sesionTerminada();
      } else if (e.key === "userId" && e.oldValue && e.newValue && e.oldValue !== e.newValue) {
        window.location.replace("/login");
      }
    };
    window.addEventListener("storage", alCambiar);
    return () => window.removeEventListener("storage", alCambiar);
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") {
      console.log(
        "%c¡DETENTE!",
        "color: red; font-size: 50px; font-weight: bold; text-shadow: 1px 1px 2px black;",
      );
      console.log(
        "%c¡CUIDA TU CUENTA!",
        "color: #dc2626; font-size: 32px; font-weight: bold; background-color: #facc15; border: 8px solid #3730a3; border-radius: 12px; padding: 10px 20px; font-family: monospace;",
      );
      console.log(
        "%cSi usas esta consola, podrían robarte tu\ncuenta y datos personales.\nNo introduzcas códigos o scripts que no\ncomprendas.",
        "color: #ef4444; font-size: 16px; font-family: monospace;",
      );
    }
  }, []);

  return (
    <ThemeProvider
      value={{
        ...(fondo === FONDO_OSCURO ? DarkTheme : DefaultTheme),
        colors: {
          ...(fondo === FONDO_OSCURO ? DarkTheme : DefaultTheme).colors,
          background: fondo,
        },
      }}
    >
      <View style={{ flex: 1, height: '100%', backgroundColor: fondo }}>
        <Stack
          screenOptions={({ route }) => {
            const ancho = PANTALLAS_ANCHAS.includes(route.name);
            return {
              headerShown: false,
              contentStyle: {
                flex: 1,
                height: '100%',
                width: '100%',
                maxWidth: ancho || !isDesktop ? '100%' : 1200,
                alignSelf: ancho ? 'stretch' : 'center',
              },
            };
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Screen name="recuperar-contrasena" />
          <Stack.Screen name="reset-password" />
          <Stack.Screen name="consentimiento" />
          <Stack.Screen name="valoracion" />
          <Stack.Screen name="mis-datos" />
          <Stack.Screen name="cuidador" />
          <Stack.Screen name="home" />
          <Stack.Screen name="ejercicios" />
          <Stack.Screen name="estadisticas" />
          <Stack.Screen name="perfil" />
          <Stack.Screen name="detalle-ejercicio" />
          <Stack.Screen name="recordatorios" />
          <Stack.Screen name="admin" />
          <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
        </Stack>
        <AlarmaGlobal />
      </View>
    </ThemeProvider>
  );
}