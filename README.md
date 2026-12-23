# Cancionero

Programa de escritorio (Windows ahora, Mac después) para **buscar y comparar cifrados**, verlos en formato *real book*, armar **listas**, tocar con **audio** y **exportar**.

## Secciones
1. **Buscador** – canción + artista + filtros. Consulta varias páginas (Cifra Club, Ultimate Guitar, AcordesWeb, La Cuerda), compara los acordes, y arma el cifrado con nuestro formato: forma grande arriba, partes **A estrofa · B estribillo · C puente · D pre‑coro · E post‑coro · F solo/instrumental · Z final**, subrayado **naranja** (dudo de la alteración) y **rojo** (dudo del acorde). Se guarda en el banco o con *Guardar como…*.
2. **Cifrado y listas** – banco (con buscador interno, favoritos y etiquetas), listas `.cli`, explorador de archivos, vista *Cifrado / Cifrado y letra / Solo letra*, 12 tipos de letra, tamaño, 1‑3 columnas, transponer, prompter, pantalla completa y **dos reproductores** (audio original y pista de acompañamiento) con bucle A–B, velocidad y tono. Seguimiento: *Marcar parte aquí* guarda en qué segundo empieza cada parte y la hoja la resalta mientras suena.
3. **Exportación** – canción abierta, lista, favoritos, selección o **todo el proyecto (backup .zip, con o sin audios)**. Formatos: PDF, texto, ChordPro, `.can`, `.cli`. Desde Listas y Favoritos hay botones de acceso directo.

Tema **claro/oscuro** para todo el programa (botón arriba a la derecha, `Ctrl+T`). Las rutas (banco, exportaciones, audios) se cambian en *Ajustes y rutas*.

## Cómo se arma un cifrado (reglas fijas)
- **Letras de las partes:** A estrofa · B estribillo · C puente · D pre‑coro · E post‑coro · F solo/instrumental · Z final. Nunca cambian. Si hay dos estribillos con acordes distintos, el segundo es **B´** (variación), no otra letra.
- **Tonalidad:** si es de bemoles se escribe con `b` y si es de sostenidos con `#`, sin mezclar (Eb, Ab, Bb… / F#, C#, G#…).
- **Capo:** si la fuente trae capo, el cifrado principal queda en el **tono real** (sirve para piano y demás instrumentos) y hay una versión **con capo** (formas de guitarra). En el visor: Capo −/+ y el botón del capo de la fuente. Al exportar se elige sin capo, con capo o ambas.
- **Letra completa**, parte por parte y en el orden de la canción (el estribillo aparece cada vez que se canta).
- **Búsqueda tolerante:** funciona con una sola de las dos cajas (canción o artista), corrige errores de ortografía (por ejemplo artistas en inglés escritos en español) y no se confunde con apóstrofos (I'm = Im).
- **Listas:** un cifrado se pasa de una lista a otra, o a "sin lista", desde el visor o desde la lista. La barra izquierda muestra las listas y los últimos cifrados.

## Formatos propios
- `.can` – una canción como proyecto (JSON): título, artista, tono, BPM, compás, cifrado, letra por parte, etiquetas, favorito, rutas de audio, marcas de seguimiento.
- `.cli` – una lista (JSON): nombre y canciones en orden (con tono y nota por canción).
- Backup – `.zip` con `canciones/*.can`, `listas/*.cli`, `ajustes.json`, `manifiesto.json` y `audios/` (opcional).
- Se pueden importar `.can`, `.cli`, texto, ChordPro y **PDF** (se lee el texto), solos o por carpeta, y restaurar backups.
- Audios: mp3, wav, flac, ogg, m4a, aac, opus, wma, aiff.

## Primeros pasos (sin experiencia en GitHub)
1. Creá una cuenta en github.com y un repositorio nuevo, vacío, llamado `cancionero`.
2. Instalá **Git** (git-scm.com) y, en la carpeta de este proyecto, abrí una terminal y ejecutá:
   ```
   git init
   git add .
   git commit -m "Primera versión"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/cancionero.git
   git push -u origin main
   ```
3. **Windows:** en GitHub, pestaña *Actions* → `build_win` → *Run workflow*. Al terminar, el instalador `.exe` está en *Artifacts* → `Cancionero-windows`. Si en vez de eso subís una etiqueta (`git tag v0.1.0` y `git push origin v0.1.0`), el instalador también aparece en *Releases*.
4. **Mac (para más adelante):** pestaña *Actions* → `build_mac` → *Run workflow* → `Cancionero-mac` (.dmg sin firmar).

## Desarrollo
```
npm install
npm start        # abre el programa
npm test         # pruebas del motor, búsqueda, guardado, exportación y backups
```
Estructura: `src/main` (programa: búsqueda, guardado, exportación, backups), `src/renderer` (pantallas y motor de cifrados), `src/preload.js` (puente seguro), `tests/`.
`src/renderer/engine.js` no depende de nada y es la pieza que compara las páginas y arma el cifrado.
`tests/ui_test.py` prueba la interfaz completa en un navegador real (solo desarrollo: `pip install playwright`).

## Límites de esta primera versión
- La búsqueda en internet no se pudo probar contra los sitios reales al armar el proyecto (solo con páginas simuladas). Si falla algo, el *Registro* de la sección Buscador y el archivo `registro.txt` (carpeta de datos del programa) dicen por qué.
- Cambiar el **tono del audio** cambia también la velocidad (motor básico del navegador). Separarlos requiere un motor de audio (por ejemplo SoundTouch): está en la hoja de ruta.
- No viene con **analizador de espectro**: ver la sección siguiente.
- Seguimiento de letra por **parte** (no por línea todavía).
- Mac sin firmar.

## Hoja de ruta
1. Analizador de audio (compases y cambios de acorde) con `essentia.js` dentro del programa.
2. Tono de audio independiente de la velocidad (SoundTouch).
3. Seguimiento de letra línea por línea (marcar con una tecla mientras suena).
4. Diagramas de acordes (guitarra) y teclado.
5. Metrónomo por BPM, pedal para pasar de página, más fuentes de búsqueda, firma de Mac.

## Aviso
El programa trae contenido de páginas públicas para tu uso personal (estudio y ensayo). Las letras y los cifrados pertenecen a sus autores: no los redistribuyas.
