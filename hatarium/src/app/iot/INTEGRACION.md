# Integración IoT: pendientes del backend

- El estado mostrado procede del backend. Su resolvedor considera dispositivo inactivo, estado OFFLINE, lectura ausente o desactualizada, pero no evalúa explícitamente una intensidad de señal igual a cero. Debe acordarse con el responsable del backend cómo aplicar esa condición; el frontend no introduce un umbral alternativo.
- La creación automática de citas veterinarias por anomalías IoT y la notificación al veterinario dependen de funcionalidades del backend que aún no están implementadas. El frontend no crea citas ni notificaciones veterinarias como sustituto.
