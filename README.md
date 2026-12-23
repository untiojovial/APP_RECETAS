# ¿Qué comemos?

App web con **2.500 recetas en español** (2.200 variadas y 300 de air fryer), cada una con foto orientativa, nota de salud y nota de sabor, más planificador de menús, lista de la compra y diario de comidas.

No necesita instalación ni servidor: abre `index.html` en el navegador. También es una app de Android (carpeta `android/`).

## Qué hace

- **Buscador.** Escribe `fideos` y salen todas las que llevan fideos. Entiende acentos, plurales y sinónimos (patata/papa, gambas/camarones, fideos/noodles/ramen) y exclusiones (`pollo sin gluten`, `pasta sin queso`).
- **Filtros.** Cocina, tipo de plato, tiempo, nivel, número de ingredientes, dieta y salud. Se puede ordenar por salud, sabor, rapidez, precio o calorías.
- **Para salir del paso.** Recetas de cinco ingredientes o menos, por minutos disponibles. En el otro extremo, «Para cocinar con calma».
- **Menú** semanal, mensual o anual, automático o elegido plato a plato. Reparte legumbre, pescado, verdura y carne, evita repetir y tiene en cuenta la época del año.
- **Compra.** Suma los ingredientes del menú para las personas que seáis, ordenados por pasillo.
- **Diario.** Lo que has comido cada día, con calorías y nutrientes, y el historial completo.
- **Mis recetas.** Un formulario para escribir recetas propias, o para personalizar una copia de cualquiera del recetario. Calcula salud, calorías, coste y dietas mientras escribes, admite foto propia, y la receta sale después en el buscador, el menú y la compra.
- **Exportar e importar.** Cada receta personalizada se exporta a un archivo `.md` que se lee como una receta normal y lleva dentro todos sus datos y la foto. Quien lo importe tendrá la misma receta, y puede cambiarle o ajustarle la foto antes o después de guardarla.

El menú, el diario y las favoritas se guardan en el propio navegador. En la versión publicada como artefacto de Claude se guardan además en la cuenta de cada persona. Las recetas personalizadas no: se quedan siempre en el navegador donde se escriben, y si se borran los datos del navegador se pierden.

## El archivo de una receta

Un `.md` con una cabecera de datos (plato, cocina, raciones, minutos, nivel, sabor, air fryer, comidas del menú y dietas), una tabla de ingredientes, los pasos numerados, el truco y, al final, la foto en JPEG. Al importar se comprueba cada dato y se recalculan salud, calorías y coste, así que un archivo manipulado no puede colar nada raro. Se puede editar a mano: si cambias una cantidad, borra también su casilla de «Gramos» para que se recalcule.

## App de Android

Es la misma web metida en una app, con todo dentro: funciona sin conexión y no pide ningún permiso, ni siquiera el de internet. Añade lo que un navegador no puede hacer: enviar una receta por WhatsApp, correo, etc., guardarla en el móvil, y abrir o recibir un `.md` directamente con la app.

Lo más fácil es abrir la carpeta `android` con Android Studio, que instala lo que falte. Desde la terminal hacen falta Java 17 o posterior y el SDK de Android 36, con `ANDROID_HOME` apuntando a su carpeta:

```
cd android
./gradlew assembleRelease
```

El resultado queda en `android/app/build/outputs/apk/release/app-release.apk`. Funciona desde Android 8.

Menús, diario y recetas propias se guardan en archivos privados de la app y no salen del móvil: si se desinstala, se pierden (las recetas propias se pueden exportar antes). Las pruebas de la parte de Android se pasan con `./gradlew testDebugUnitTest`.

**La firma.** Android solo actualiza una app si la versión nueva lleva la misma firma; si no, hay que desinstalar la anterior y se pierden las recetas propias. Para firmar con tu clave crea `android/firma.properties` (no se sube al repositorio):

```
archivo=/ruta/que-comemos.p12
clave=la-contraseña
alias=quecomemos
```

Sin ese archivo se firma con la clave de depuración de tu ordenador, que sirve para probar. Al sacar una versión nueva, sube `versionCode` en `android/app/build.gradle.kts`.

## De dónde salen los datos

| Qué | Origen | Licencia |
|---|---|---|
| 2.130 recetas | [RecetasDeLaAbuela](https://huggingface.co/datasets/somosnlp/RecetasDeLaAbuela), publicadas en recetasgratis.net | OpenRAIL; cada ficha enlaza la receta original |
| 33 recetas | [turecetario.es](https://turecetario.es) | CC BY-SA 4.0 |
| 337 recetas | Escritas para esta app (`herramientas/airfryer.txt` y `herramientas/asia.txt`) | |
| Letras | Figtree y Lilita One, en `fuentes/` | SIL Open Font License 1.1 |
| Fotos | [WorldCuisines](https://huggingface.co/datasets/worldcuisines/food-kb) (Wikimedia Commons) y [PD12M](https://huggingface.co/datasets/Spawning/PD12M) | CC BY, CC BY-SA, CC0 y dominio público; el crédito está en cada ficha |

Los textos de las recetas pertenecen a sus autores. Para uso personal no hay problema; si quieres publicar la app con fines comerciales, pide permiso o sustituye esas recetas.

## Cómo se calculan las notas

- **Sabor**: valoración media de los usuarios de la web original. Con menos de tres votos es una estimación y la ficha lo indica.
- **Salud**: fórmula parecida a Nutri-Score, con los nutrientes de cada ingrediente (`herramientas/alimentos.txt`). `calculo.js` hace la misma cuenta en el navegador para las recetas personalizadas.
- **Calorías, coste y dietas**: calculados a partir de los ingredientes. Son orientativos: con alergias o celiaquía, comprueba siempre las etiquetas.

## Rehacer los datos

```
python3 herramientas/construir_recetas.py main.csv recetas.jsonl recetas.json
python3 herramientas/empaquetar.py recetas.json fotos.json .
```

`fotos.json` indica qué foto lleva cada receta: `{"fotos":[{"ruta","credito","url"}],"de":[...],"buena":[...]}`.
