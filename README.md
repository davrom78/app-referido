# App Referido — DR Company California
Pantallas de la App Referido (planilla de vendedores e app de Yenny). No guarda datos: todo vive en la hoja central y se pide al servidor con link secreto + PIN.

## Historial
- 12/09/2026: autocompletar de ciudades en el campo Ciudad (referidos, "Cita que saqué yo" y citas de Yenny). Misma lista y estilo que drcompany.online (`src/data/site.ts`) más ciudades de Orange y San Diego; opción "Otra ciudad o estado" para escribir libre; si la escriben en minúsculas la corrige. Lista en `comun.js` (CIUDADES). Caché del service worker subido a referido-v4.
- 12/09/2026: campo "¿Cómo la conocen sus amigos? (apodo)" en la persona visitada (ej. María Georgina Nuñez → "Georgina" o "la Güera"). Se guarda pegado al nombre entre comillas (`María Georgina Nuñez "la Güera"`) porque el servidor (Apps Script de la hoja "App Referido - DR Company California") no tiene columna de apodo; la app de Yenny lo detecta y muestra el tip «te hablo de parte de [apodo], tu amiga». Si se quiere columna propia, hay que cambiar el Apps Script. Caché v5.
