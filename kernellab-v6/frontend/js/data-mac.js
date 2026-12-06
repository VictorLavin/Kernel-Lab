// KernelLab macOS: kernel XNU (Mach + BSD). Mismos conceptos que data.js, con componentes y ajustes de macOS
const CATS = {
  cpu: ['Núcleo y CPU', '⚙️', 'Planificador XNU', '#4cc9f0'],
  mem: ['Memoria', '🧠', 'Mach VM', '#c77dff'],
  fs: ['Almacenamiento', '🗂️', 'VFS y APFS', '#ffb454'],
  net: ['Red', '🌐', 'Pila BSD', '#7ee0b0'],
  sec: ['Seguridad', '🛡️', 'SIP, AMFI y Sandbox', '#ff7a9c'],
  drv: ['Drivers', '🔌', 'IOKit y DriverKit', '#6ea8ff'],
  dbg: ['Depuración', '🐞', 'Diagnóstico del kernel', '#9fb3c4']
};

// [id, categoría, nombre, descripción, requiere[], tristate(0), mensaje si falta (crítico), [huella MB, arranque s, RAM MB, seguridad, rendimiento]]
const O = [
  ['ASYMCORES', 'cpu', 'Núcleos de rendimiento y eficiencia', 'Reparte las tareas entre núcleos P (rápidos) y E (eficientes) del chip Apple silicon.', [], 0, '', [.4, .1, 4, 0, 16]],
  ['GCD', 'cpu', 'Grand Central Dispatch', 'Reparte el trabajo de las apps entre núcleos con colas de tareas.', [], 0, '', [.3, .05, 3, 0, 10]],
  ['ROSETTA', 'cpu', 'Rosetta 2', 'Ejecuta apps compiladas para Intel en Apple silicon.', [], 0, '', [1.2, .05, 8, -1, -3]],
  ['LAUNCHD', 'cpu', 'launchd', 'Proceso 1: arranca y vigila todos los servicios del sistema.', [], 0, 'launchd (PID 1) terminó inesperadamente', [.6, .2, 6, 0, 0]],
  ['MEMCOMP', 'mem', 'Compresión de memoria', 'Comprime las páginas poco usadas antes de enviarlas al disco.', [], 0, '', [.2, 0, 6, 0, 4]],
  ['SWAP', 'mem', 'Intercambio dinámico (swap)', 'Usa el SSD cuando se acaba la memoria unificada.', [], 0, '', [.1, 0, 0, 0, 0]],
  ['JETSAM', 'mem', 'jetsam (presión de memoria)', 'Cierra procesos para liberar memoria cuando hace falta.', [], 0, '', [.2, .05, 2, 0, 2]],
  ['APFS', 'fs', 'APFS', 'Sistema de archivos del volumen de macOS.', [], 0, 'no se puede montar el volumen raíz (APFS)', [2.4, .2, 8, 0, 0]],
  ['SSV', 'fs', 'Volumen del sistema firmado (SSV)', 'El sistema, de solo lectura, queda sellado criptográficamente.', ['APFS'], 0, '', [.5, .3, 3, 8, -1]],
  ['FILEVAULT', 'fs', 'FileVault', 'Cifrado de todo el disco.', ['APFS'], 0, '', [.6, .25, 3, 9, -3]],
  ['SNAPSHOTS', 'fs', 'Instantáneas APFS', 'Copias instantáneas del volumen (Time Machine y actualizaciones).', ['APFS'], 0, '', [.3, .05, 2, 0, 0]],
  ['SPOTLIGHT', 'fs', 'Spotlight (indexado)', 'Indexa los archivos para buscarlos al instante.', [], 0, '', [.5, .1, 12, 0, -2]],
  ['TCPIP', 'net', 'Pila TCP/IP (BSD)', 'IPv4, TCP y UDP heredados de BSD.', [], 0, '', [2, .3, 10, -2, 0]],
  ['IPV6', 'net', 'IPv6', 'Direcciones de 128 bits.', ['TCPIP'], 0, '', [.7, .1, 3, -1, 0]],
  ['APPFW', 'net', 'Firewall de aplicaciones', 'Controla qué apps aceptan conexiones entrantes.', ['TCPIP'], 0, '', [.5, .1, 3, 5, -1]],
  ['PF', 'net', 'Firewall pf', 'Filtro de paquetes de BSD, configurable a bajo nivel.', ['TCPIP'], 0, '', [.9, .1, 4, 6, -2]],
  ['WIFI', 'net', 'Wi-Fi', 'Redes inalámbricas.', ['TCPIP'], 0, '', [1, .15, 4, -2, 0]],
  ['BLUETOOTH', 'net', 'Bluetooth', 'Teclados, ratones y auriculares.', [], 0, '', [.8, .1, 3, -2, 0]],
  ['SSH', 'net', 'Inicio de sesión remoto (SSH)', 'Permite entrar al equipo desde otro por la red.', ['TCPIP'], 0, '', [.3, .05, 2, -4, 0]],
  ['SIP', 'sec', 'System Integrity Protection', 'Protege los archivos y procesos del sistema incluso de root.', [], 0, '', [.3, .1, 2, 10, -1]],
  ['SECBOOT', 'sec', 'Arranque seguro (seguridad total)', 'Solo arranca software firmado por Apple.', [], 0, '', [0, .2, 0, 8, 0]],
  ['AMFI', 'sec', 'AMFI', 'Comprueba la firma del código antes de ejecutarlo.', [], 0, '', [.4, .1, 3, 7, -2]],
  ['GATEKEEPER', 'sec', 'Gatekeeper', 'Solo deja abrir apps firmadas y notarizadas.', [], 0, '', [.3, .05, 2, 5, 0]],
  ['XPROTECT', 'sec', 'XProtect', 'Antimalware integrado.', [], 0, '', [.8, .2, 20, 5, -2]],
  ['SANDBOX', 'sec', 'App Sandbox (Seatbelt)', 'Aísla cada app y limita lo que puede tocar.', [], 0, '', [.7, .1, 4, 7, -2]],
  ['TCC', 'sec', 'Privacidad y consentimiento (TCC)', 'Pide permiso para la cámara, el micrófono y las carpetas.', [], 0, '', [.3, .05, 3, 5, 0]],
  ['PAC', 'sec', 'Autenticación de punteros (PAC)', 'Firma los punteros para frenar exploits (Apple silicon).', [], 0, '', [0, 0, 0, 6, -1]],
  ['MDM', 'sec', 'Gestión remota (MDM)', 'Un administrador configura y vigila el equipo a distancia.', [], 0, '', [.6, .2, 8, 4, -1]],
  ['IOKIT', 'drv', 'IOKit', 'Marco de drivers orientado a objetos del kernel.', [], 0, 'IOKit no pudo construir el árbol de dispositivos', [3, .3, 12, 0, 0]],
  ['NVME', 'drv', 'Almacenamiento (AppleANS/NVMe)', 'Driver del SSD donde está el sistema.', [], 0, 'no se encuentra el controlador de almacenamiento (AppleANS3/NVMe)', [.5, .1, 2, 0, 5]],
  ['GPU', 'drv', 'Gráficos (Metal y AGX)', 'Aceleración de vídeo y del escritorio.', [], 0, '', [6, .4, 60, 0, 8]],
  ['THUNDERBOLT', 'drv', 'Thunderbolt / USB4', 'Pantallas, discos y docks de alta velocidad.', [], 0, '', [1.5, .2, 6, -2, 0]],
  ['DRIVERKIT', 'drv', 'Extensiones de sistema (DriverKit)', 'Drivers de terceros fuera del kernel, más seguros.', [], 0, '', [.8, .1, 5, 1, -1]],
  ['KEXT', 'drv', 'Extensiones de kernel (kexts)', 'Drivers de terceros dentro del kernel (obsoleto).', [], 0, '', [.5, .1, 4, -6, 0]],
  ['HYPERVISOR', 'drv', 'Hypervisor.framework', 'Máquinas virtuales aceleradas por hardware.', [], 0, '', [1, .1, 10, -2, 6]],
  ['KDP', 'dbg', 'Depuración del kernel (boot-arg debug)', 'Permite conectar un depurador al kernel.', [], 0, '', [1.2, .6, 15, -6, -6]],
  ['DTRACE', 'dbg', 'DTrace', 'Trazado dinámico del sistema; SIP lo restringe.', [], 0, '', [.8, .05, 5, -2, -2]],
  ['PANICLOG', 'dbg', 'Informes de pánico', 'Guarda un informe cuando el kernel falla.', [], 0, '', [.2, 0, 2, 0, 0]],
  ['VERBOSE', 'dbg', 'Arranque detallado (-v)', 'Muestra el texto del arranque en lugar del logo.', [], 0, '', [0, .1, 0, 0, 0]]
];

// macOS no tiene ediciones ni LTS como Windows: estos son perfiles de uso y gestión.
// no = funciones que no aplican o restringe el perfil (se apagan y se bloquean); add = funciones que activa de serie
const EDITIONS = [
  { id: 'std', n: 'macOS', s: 'Estándar', c: '#aab2bc', note: 'Mac personal, sin gestión remota', no: ['MDM'], add: [], lt: 'No aplica en un Mac personal', nl: 'No aplica' },
  { id: 'ent', n: 'macOS Empresa', s: 'Empresa', c: '#f5c518', note: 'Mac gestionado con MDM (Apple Business Manager)', no: [], add: ['MDM', 'FILEVAULT', 'GATEKEEPER', 'XPROTECT', 'APPFW'] },
  { id: 'edu', n: 'macOS Educación', s: 'Educación', c: '#2fb344', note: 'Mac gestionado con Apple School Manager y restricciones', no: ['KEXT', 'KDP', 'DTRACE', 'SSH'], add: ['MDM', 'TCC', 'XPROTECT', 'APPFW'], lt: 'Restringido por el perfil de Educación', nl: 'Restringe' },
  { id: 'wks', n: 'macOS Estación de trabajo', s: 'Estación de trabajo', c: '#ef4444', note: 'Mac Studio o Mac Pro: muchos núcleos, mucha GPU y memoria unificada', no: [], add: ['ASYMCORES', 'THUNDERBOLT', 'GPU', 'HYPERVISOR', 'SSH'] }
];

const BASE = ['ASYMCORES', 'GCD', 'ROSETTA', 'LAUNCHD', 'MEMCOMP', 'SWAP', 'JETSAM', 'APFS', 'SSV', 'FILEVAULT', 'SNAPSHOTS', 'SPOTLIGHT', 'TCPIP', 'IPV6', 'APPFW', 'WIFI', 'BLUETOOTH', 'SIP', 'SECBOOT', 'AMFI', 'GATEKEEPER', 'XPROTECT', 'SANDBOX', 'TCC', 'PAC', 'IOKIT', 'NVME', 'GPU', 'THUNDERBOLT', 'DRIVERKIT', 'HYPERVISOR', 'PANICLOG'];
const PRE = {
  desktop: { n: 'Escritorio', on: BASE, m: [] },
  dev: { n: 'Desarrollador', on: [...BASE, 'SSH', 'PF', 'DTRACE', 'VERBOSE'], m: [] },
  hard: { n: 'Blindado', on: ['ASYMCORES', 'GCD', 'LAUNCHD', 'MEMCOMP', 'SWAP', 'JETSAM', 'APFS', 'SSV', 'FILEVAULT', 'SNAPSHOTS', 'TCPIP', 'IPV6', 'APPFW', 'PF', 'SIP', 'SECBOOT', 'AMFI', 'GATEKEEPER', 'XPROTECT', 'SANDBOX', 'TCC', 'PAC', 'IOKIT', 'NVME', 'GPU', 'DRIVERKIT', 'PANICLOG'], m: [] },
  min: { n: 'Mínimo', on: ['LAUNCHD', 'APFS', 'IOKIT', 'NVME', 'TCPIP', 'GPU'], m: [] }
};

const INFO = {
  cpu: 'El planificador de XNU reparte los hilos entre núcleos P y E, y launchd (PID 1) arranca todo lo demás. Sin launchd, el sistema no llega ni al login.',
  mem: 'Mach VM gestiona la memoria unificada con compresión, swap y jetsam, que cierra procesos cuando falta memoria.',
  fs: 'APFS guarda el sistema y los datos; el volumen firmado (SSV) lo sella y FileVault lo cifra. Sin APFS no hay volumen raíz que montar.',
  net: 'La pila BSD aporta TCP/IP; el firewall de aplicaciones, pf, Wi-Fi y SSH amplían o limitan lo que el Mac ofrece a la red.',
  sec: 'SIP, el arranque seguro, AMFI, Gatekeeper y el sandbox forman capas que comprueban la firma y aíslan cada programa. MDM permite gestionarlo todo a distancia.',
  drv: 'IOKit carga los drivers del SSD, la GPU y Thunderbolt; DriverKit saca los de terceros del kernel y las kexts son la vía antigua y menos segura.',
  dbg: 'El depurador del kernel, DTrace y el arranque detallado ayudan a desarrollar y diagnosticar, pero debilitan la seguridad y ralentizan el arranque.'
};

const EDGES = [['cpu', 'mem'], ['cpu', 'sec'], ['cpu', 'drv'], ['cpu', 'dbg'], ['mem', 'fs'], ['mem', 'net'], ['mem', 'dbg'], ['fs', 'drv'], ['fs', 'sec'], ['net', 'drv'], ['net', 'sec']];

const HOOKS = {
  os: 'macos',
  pfx: '',
  panic: 'Pánico del kernel (kernel panic)',
  edNote: 'macOS no tiene ediciones ni versiones LTS: estos son perfiles de uso y gestión.',
  lbl: { n: 'off', y: 'on' },
  labels: { size: 'Huella del kernel', ram: 'RAM residente' },
  B: { size: 16, boot: 2.2, ram: 70, sec: 45, perf: 45 },
  warn: on => {
    const w = [];
    if (!on('SANDBOX')) w.push('Sin App Sandbox, las apps de la App Store pueden fallar al abrirse.');
    if (!on('JETSAM')) w.push('Sin jetsam, el sistema no libera memoria y puede quedarse sin RAM.');
    if (!on('MEMCOMP') && !on('SWAP')) w.push('Sin compresión ni swap, la memoria se agota enseguida.');
    if (on('KEXT') && on('SECBOOT')) w.push('Las kexts de terceros no se cargan con el arranque seguro total.');
    if (!on('SIP')) w.push('ℹ SIP desactivada: cualquier proceso con root puede modificar el sistema.');
    if (!on('SECBOOT')) w.push('ℹ Sin arranque seguro total, se acepta software que Apple no ha firmado.');
    if (!on('AMFI')) w.push('ℹ Sin AMFI se puede ejecutar código sin firmar.');
    if (!on('GATEKEEPER')) w.push('ℹ Sin Gatekeeper se abren apps sin notarizar.');
    if (!on('XPROTECT')) w.push('ℹ Sin XProtect no hay antimalware integrado.');
    if (!on('TCC')) w.push('ℹ Sin TCC las apps acceden a la cámara y a tus carpetas sin pedir permiso.');
    if (!on('FILEVAULT')) w.push('ℹ Sin FileVault el disco no está cifrado.');
    if (on('SSH')) w.push('ℹ SSH activo: el Mac acepta conexiones remotas.');
    if (on('KDP')) w.push('ℹ Depuración del kernel activa: arranque más lento y menos seguro.');
    if (!on('GPU')) w.push('ℹ Sin Metal ni driver gráfico el escritorio no tiene aceleración.');
    if (!on('TCPIP')) w.push('ℹ Sin pila TCP/IP no hay red.');
    return w;
  },
  arch: on => ({
    user: ['👤 Espacio de usuario', 'launchd, Finder y tus aplicaciones'],
    sys: ['Llamadas al sistema (BSD y trampas Mach)', on('SANDBOX') ? 'Con App Sandbox' : 'Sin App Sandbox'],
    hw: ['🖥️ Hardware', (on('ASYMCORES') ? 'Núcleos P y E en uso' : 'Núcleos simétricos') + (on('NVME') ? ', SSD NVMe detectado' : ', SSD sin driver')]
  }),
  boot: ({ on, get, t, p, L, err, warn, distro: d }) => {
    p(`${d.n}: Darwin Kernel (KernelLab) xnu RELEASE_ARM64`);
    p(on('SECBOOT') ? 'iBoot: seguridad total, kernelcache firmado verificado' : 'iBoot: seguridad reducida, se omiten comprobaciones de firma', on('SECBOOT') ? '' : 'warn');
    const args = [on('VERBOSE') ? '-v' : '', on('KDP') ? 'debug=0x144' : ''].filter(Boolean).join(' ');
    if (args) p(`boot-args: ${args}`, on('KDP') ? 'warn' : '');
    p(on('ASYMCORES') ? 'cpu: planificador de núcleos P y E activo' : 'cpu: planificación simétrica de núcleos');
    p(`Mach VM: ${Math.round(t.ram)} MB reservados por el kernel`);
    if (on('MEMCOMP')) p('vm_compressor: compresión de memoria activa');
    if (on('SWAP')) p('dynamic_pager: swap dinámico en el volumen VM');
    if (on('JETSAM')) p('memorystatus: jetsam activo');
    p(on('SIP') ? 'System Integrity Protection: activada' : 'System Integrity Protection: DESACTIVADA', on('SIP') ? '' : 'warn');
    p(on('AMFI') ? 'AMFI: comprobación de firmas activa' : 'AMFI desactivado: se permite código sin firmar', on('AMFI') ? '' : 'warn');
    if (on('SANDBOX')) p('Sandbox: política (Seatbelt) cargada');
    if (on('PAC')) p('PAC: autenticación de punteros activa');
    if (on('GPU')) p('AGX: GPU inicializada (Metal)');
    if (on('THUNDERBOLT')) p('AppleThunderboltHAL: controlador USB4 listo');
    if (on('HYPERVISOR')) p('hv: Hypervisor.framework disponible');
    if (on('TCPIP')) p('BSD: pila TCP/IP iniciada' + (on('IPV6') ? ' (IPv4 e IPv6)' : '')); else p('BSD: sin pila de red', 'warn');
    if (on('KEXT')) p(on('SECBOOT') ? 'kextd: kexts de terceros bloqueadas por la seguridad total' : 'kextd: kexts de terceros cargadas', on('SECBOOT') ? 'warn' : '');
    if (on('DRIVERKIT')) p('sysextd: extensiones de sistema (DriverKit) listas');
    if (on('MDM')) p('mdmclient: perfil de gestión aplicado');
    [['IOKIT', 'IOKit: árbol de dispositivos construido'], ['NVME', 'AppleANS3NVMeController: SSD detectado'], ['APFS', 'apfs: volumen raíz montado' + (on('SSV') ? ' (sellado)' : '')], ['LAUNCHD', 'launchd[1]: iniciado como PID 1']]
      .forEach(([id, m]) => p(on(id) ? m : 'panic: ' + get(id).k, on(id) ? '' : 'bad'));
    if (err.length) L.push([`panic(cpu 0 caller 0xfffffe00): ${err[0]}`, 'bad'], ['Your computer restarted because of a problem. (el arranque se detiene)', 'bad']);
    else L.push(['loginwindow: sesión lista', ''], warn.length ? [`⚠ macOS listo con avisos en ${t.boot.toFixed(2)} s`, 'warn'] : [`✔ macOS listo en ${t.boot.toFixed(2)} s`, 'ok']);
  },
  ok: ({ distro: d }) => `${d.n} iniciado sin problemas`,
  exp: (OPT, st, on) => {
    const C = {
      VERBOSE: ['sudo nvram boot-args="-v"', 'sudo nvram -d boot-args'],
      FILEVAULT: ['sudo fdesetup enable', 'sudo fdesetup disable'],
      GATEKEEPER: ['sudo spctl --global-enable', 'sudo spctl --global-disable'],
      APPFW: ['sudo /usr/libexec/ApplicationFirewall/socketfilterfw --setglobalstate on', 'sudo /usr/libexec/ApplicationFirewall/socketfilterfw --setglobalstate off'],
      SSH: ['sudo systemsetup -setremotelogin on', 'sudo systemsetup -setremotelogin off']
    };
    return { name: 'kernellab-macos.sh', text: '#!/bin/sh\n# Generado por KernelLab. Es solo una simulación educativa.\n# Quita la siguiente línea únicamente si entiendes cada comando.\nexit 0\n' + OPT.map(o => (C[o.id] ? C[o.id][on(o.id) ? 0 : 1] : `# ${o.id}: ${on(o.id) ? 'activado' : 'desactivado'}`)).join('\n') + '\n' };
  }
};
