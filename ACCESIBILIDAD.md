# Accesibilidad

Diseñado en alineación con WCAG 2.x nivel AA (ISO/IEC 40500) e ISO 9241-110/210. No se ha hecho una auditoría externa.

- **Teclado al 100 %**: todas las acciones tienen tecla y botón, con foco visible (contorno de 3 px). `Tab` nunca se captura. Las teclas del juego se ignoran dentro de controles de formulario y diálogos.
- **Menús y HUD en HTML** (no solo en el canvas). Las barras usan `role="progressbar"` con `aria-valuetext` («55 de 100, medio»), y una región `aria-live="polite"` anuncia avisos y consejos.
- **Nunca solo color**: cada barra tiene ícono, nombre, número, un patrón rayado y el símbolo ⚠ cuando está baja. El personaje activo lleva una estrella además del color, y los objetos del escenario tienen etiqueta de texto.
- **Contraste** de al menos 4,5:1 en los textos (texto café oscuro sobre crema, botón primario #a8430b con texto blanco), más un modo de alto contraste.
- **Opciones**: volumen de música y de efectos por separado, silencio total (`M`), velocidad lenta, reducción de movimiento (por defecto según `prefers-reduced-motion`) y tamaño de texto en 3 niveles. Se aplican al instante y son reversibles.
- **Sin destellos**: las estrellas titilan a menos de 1 Hz.
- **Objetivos táctiles** de al menos 44×44 px.
- **Pausa automática** al ocultar la pestaña. En pausa el tiempo no corre.

## Pendiente de verificar a mano
- Pruebas con lectores de pantalla (NVDA, VoiceOver).
- Safari real (las pruebas E2E solo cubren Chromium).
