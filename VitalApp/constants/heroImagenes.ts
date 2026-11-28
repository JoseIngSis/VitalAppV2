// Aquí añades las fotos del banner de inicio. Se cambian solas, en el orden de esta lista.
//
// 1. Copia tus imágenes a:  assets/images/hero/   (por ejemplo hero1.jpg, hero2.jpg)
//    Recomendado: horizontales, ~1600x700 px y menos de 300 KB cada una.
// 2. Agrégalas aquí con require (la ruta debe escribirse completa, no se puede armar con variables):
//
//    export const HERO_IMAGENES = [
//        require('../assets/images/hero/hero1.jpg'),
//        require('../assets/images/hero/hero2.jpg'),
//        require('../assets/images/hero/hero3.jpg'),
//    ];
//
// Mientras la lista esté vacía, el banner muestra el degradado azul de VitalApp.
import { ImageSourcePropType } from 'react-native';

export const HERO_IMAGENES: ImageSourcePropType[] = [];

// Cada cuántos milisegundos cambia la imagen
export const HERO_INTERVALO_MS = 5000;