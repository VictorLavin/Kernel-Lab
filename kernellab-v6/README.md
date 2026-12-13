# KernelLab v6: frontend + terminal simulada + Jakarta EE + MySQL

```
frontend/   Páginas (index, linux, windows) con HTML, CSS y JavaScript
backend/    Proyecto Maven (WAR): servlets, filtro CORS y DAO con JDBC
database/   schema.sql con las tablas boot_event y boot_issue
```

## Terminal simulada (novedad de la v6)
Debajo del laboratorio hay una terminal (Bash en Linux, Símbolo del sistema en Windows) cuyas respuestas dependen de la configuración activa: `uname`, `lsmod`, `ip a`, `docker run hello-world`, `systemctl --failed`, `neofetch`… en Linux, y `bcdedit`, `systeminfo`, `tasklist`, `wsl -l -v`… en Windows. Si la configuración no arranca, el prompt pasa a `(initramfs)` o al entorno de recuperación. El código está en `frontend/js/terminal.js`.

## macOS (XNU)
`frontend/mac.html` es el laboratorio del kernel de macOS: 39 componentes (SIP, arranque seguro, AMFI, FileVault, APFS, Rosetta 2, DriverKit, jetsam…), arranque simulado con pánico del kernel y una terminal de zsh (`csrutil status`, `diskutil list`, `sysctl`, `kmutil showloaded`…). macOS no tiene ediciones ni versiones LTS como Windows, así que en su lugar hay cuatro perfiles de uso y gestión: Estándar, Empresa (MDM), Educación y Estación de trabajo. Los datos están en `frontend/js/data-mac.js`.

**Si ya tenías creada la base de datos**, añade el valor `macos` al campo `os`:
`ALTER TABLE boot_event MODIFY os ENUM('linux','windows','macos') NOT NULL;`

## Ediciones de Windows
En la página de Windows se elige la edición (Home, Pro, Enterprise, Education o Pro for Workstations). Al elegirla, el simulador apaga y bloquea lo que esa edición no incluye (por ejemplo BitLocker, Windows Sandbox o el servidor de Escritorio remoto en Home, o Credential Guard fuera de Enterprise y Education) y activa lo que trae de serie. Las ediciones están definidas en `frontend/js/data-win.js` (`EDITIONS`) y el arranque muestra por ejemplo «Windows Pro iniciado sin problemas». Es una simplificación de las diferencias reales entre ediciones.

## Cómo ponerlo en marcha
1. **MySQL**: `mysql -u root -p < database/schema.sql` (crea la base `kernellab` y el usuario `kernellab`/`kernellab`, solo para desarrollo).
2. **Backend**: en `backend/` ejecuta `mvn clean package`. Genera `target/kernellab.war`, que ya incluye el frontend.
3. **Tomcat 10.1** (Jakarta EE 10): copia el WAR en `webapps/` y arranca Tomcat.
4. Abre **http://localhost:8080/kernellab/** y pulsa «Simular arranque». El resultado y los errores se guardan en MySQL y aparecen en la sección «Registro de arranques».

También puedes abrir `frontend/index.html` directamente en el navegador: las simulaciones funcionan sin servidor y solo se pierde el guardado. Si cambias el puerto o el contexto de Tomcat, edita `frontend/js/config.js`.

## API
| Método | Ruta | Qué hace |
|---|---|---|
| POST | `/api/boots` | Guarda un arranque y sus problemas (JSON) |
| GET | `/api/boots?os=linux&limit=20` | Últimos arranques con sus problemas |
| GET | `/api/stats?os=windows` | Totales, tiempo medio y problemas más frecuentes |

## Notas
- **Tomcat 9 o Java EE 8 (`javax.*`)**: cambia en el código `jakarta.servlet` por `javax.servlet` y en el `pom.xml` usa `javax:javaee-web-api:8.0.1`.
- La contraseña de `db.properties` y el CORS con `*` son solo para desarrollo. También puedes definir `KERNELLAB_DB_URL`, `KERNELLAB_DB_USER` y `KERNELLAB_DB_PASSWORD` como variables de entorno.
- Las consultas usan `PreparedStatement`, así que los datos que llegan del navegador nunca se concatenan en el SQL.
## Cambios
Seguiré mirando y corrigiendo para hacerlo lo más funcional posible, actualmente no hay una base de datos simulada por lo que para enviar datos deberá según su sistema operativo instalar en su terminal los componentes que permitan conectarse
con la base de datos, tener en cuenta que esto es solo visual y con fines educativos para tocar funciones básicas de un kernell.
