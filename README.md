# DNAi

**Si la evolución empezara otra vez, ¿volverían a aparecer las patas?**

DNAi es un laboratorio didáctico de vida artificial. Queremos observar en 3D cómo cambia un cuerpo cuando sus descendientes se enfrentan a medios distintos y qué soluciones vuelven a aparecer al repetir la historia.

## Explorar la orilla

[Descarga el proyecto en ZIP](https://github.com/FernandoOleaDev/DNAi/archive/refs/heads/main.zip), descomprímelo y abre uno de estos dos archivos en un navegador de escritorio con WebGL 2. Funcionan sin servidor y sin conexión. Mantén ambos HTML juntos para poder pasar del visor al estudio.

- **[DNAi-3D.html](./DNAi-3D.html)** abre el laboratorio. Pulsa **Ver evolución** para recorrer a los mejores individuos de cada generación. En **Linaje** seguirás los progenitores reales del individuo elegido. **Comparar** sincroniza dos recorridos. Puedes cambiar de cámara, ver el cuerpo físico y explorar la hélice de instrucciones.
- **[Estudio-DNAi.html](./Estudio-DNAi.html)** reúne el estudio interactivo, las preguntas de investigación, los controles del piloto y 29 referencias.

En **Nuevo ensayo** puedes cambiar la semilla, el tamaño de la población, las generaciones y la selección de progenitores. El cálculo se ejecuta en tu equipo. Descarga los datos JSON desde el menú de la semilla antes de cerrar la pestaña para conservar tus resultados.

## Qué se ha simulado

El organismo empieza en el agua y tiene nueve segundos para tocar el alimento en tierra. Se favorece a quien llega antes y, entre quienes fallan, a quien se acerca más. Salirse del recinto invalida el intento. El aspecto no da puntos.

El piloto incluye cuatro pares de ensayos con 24 individuos durante 18 generaciones. Cada par comienza con la misma población y cambia la forma de elegir progenitores, por rendimiento o al azar.

**Límites del piloto.** Diez parámetros heredables regulan la forma y el movimiento de seis módulos articulados. La piel es ilustrativa. El motor calcula los contactos con doce esferas y aproxima el empuje y la resistencia del agua. El desarrollo desde una célula y la aparición de miembros nuevos siguen abiertos. Los resultados describen este modelo.

## Reconstruir los dos HTML

Con Node.js y npm, desde la raíz del proyecto, ejecuta lo siguiente.

```sh
cd laboratorio-local
npm ci
node build.cjs
node estudio/build.cjs
```

El simulador usa MuJoCo y Three.js. El código de la prueba de orilla está en [playa.mjs](./laboratorio-local/playa.mjs), los ensayos en [datos](./laboratorio-local/datos), el visor en [src](./laboratorio-local/src) y las fuentes del estudio en [estudio](./laboratorio-local/estudio).

Para comprobar el visor, desde `laboratorio-local` puedes instalar Playwright con `npm install --no-save playwright`, preparar Chromium con `npx playwright install chromium` y ejecutar `node pruebas/vista.cjs`. Las capturas se guardan en la carpeta temporal del sistema.
