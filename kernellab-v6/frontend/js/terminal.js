// Terminal simulada: las respuestas dependen de la configuración activa en el laboratorio
(() => {
  const el = id => document.getElementById(id);
  const out = el('termOut'), inp = el('termIn'), pr = el('termPrompt');
  if (!out || typeof KernelState === 'undefined') return;
  const WIN = HOOKS.os === 'windows', MAC = HOOKS.os === 'macos', S = () => KernelState.snap();
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pad = (s, n) => String(s).padEnd(n);
  const hist = [];
  let hi = 0, busy = false, wasBad = null;

  const add = (t, c = '') => { out.insertAdjacentHTML('beforeend', `<div class="${c}">${esc(t) || ' '}</div>`); out.scrollTop = out.scrollHeight; };
  const print = r => {
    if (r == null || r === '') return;
    if (typeof r === 'string') return add(r);
    if (r.html) { out.insertAdjacentHTML('beforeend', r.html); out.scrollTop = out.scrollHeight; return; }
    r.forEach(([t, c]) => add(t, c));
  };
  const hl = c => { const n = parseInt(c.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 85 ? '#c9d6df' : c; };
  const host = s => (s.distro ? s.distro.id : 'linux');
  const nf = c => [[`bash: ${c}: orden no encontrada`, 'bad']];
  const info = s => {
    const t = s.t, e = s.c.err.length ? 'no arranca' : s.c.warn.length ? 'arranca con posibles errores' : 'arranca sin problemas';
    return `Tamaño del kernel : ${t.size.toFixed(1)} MB\nTiempo de arranque: ${t.boot.toFixed(2)} s\nRAM del kernel    : ${Math.round(t.ram)} MB\nSeguridad         : ${Math.round(t.sec)}/100\nRendimiento       : ${Math.round(t.perf)}/100\nEstado            : ${e}`;
  };

  // ---------- Linux ----------
  const ALIAS = { bluetooth: 'BT', kvm: 'KVM', btrfs: 'BTRFS', ntfs3: 'NTFS3', fuse: 'FUSE', snd: 'SND', usb_storage: 'USB_STORAGE', drm: 'DRM', ipv6: 'IPV6' };
  const failed = s => {
    const f = new Set(), l = s.distro && s.distro.lsm;
    if (!s.on('SECCOMP')) f.add('docker.service');
    if (!s.on('CGROUPS')) { f.add('docker.service'); f.add('systemd-oomd.service'); }
    if (l && !s.on(l.toUpperCase())) f.add(l === 'selinux' ? 'selinux-autorelabel.service' : 'apparmor.service');
    return [...f];
  };
  const LIN = {
    help: () => 'Comandos: uname, cat, hostname, whoami, ls, pwd, date, echo, lscpu, free, uptime, df, lsblk, lsmod, modprobe,\ndmesg, systemctl, ip, ping, lsusb, sestatus, aa-status, docker, neofetch, kernelinfo, history, clear, reboot.\nPrueba con sudo (sudo dmesg, sudo modprobe kvm). Tab completa y ↑ recupera comandos.',
    uname: (a, s) => { const v = '6.x-kernellab'; return a.includes('-r') ? v : a.includes('-a') ? `Linux ${host(s)} ${v} #1 ${s.on('SMP') ? 'SMP ' : ''}${s.on('PREEMPT') ? 'PREEMPT ' : ''}x86_64 GNU/Linux` : 'Linux'; },
    hostname: (a, s) => host(s),
    whoami: (a, s, sudo) => (sudo ? 'root' : 'usuario'),
    pwd: () => '/home/usuario',
    ls: a => (a[0] === '/' ? 'bin  boot  dev  etc  home  lib  proc  root  sys  tmp  usr  var' : a[0] === '/dev/kvm' ? '' : 'Descargas  Documentos  Escritorio  Imágenes'),
    cat: (a, s) => {
      if (!a[0]) return '';
      const f = { '/etc/os-release': `NAME="${s.distro.n}"\nID=${s.distro.id}\nPRETTY_NAME="${s.distro.n}"`, '/proc/version': `Linux version 6.x-kernellab (kernellab@build) (gcc 13) #1 ${s.on('SMP') ? 'SMP ' : ''}${s.on('PREEMPT') ? 'PREEMPT' : ''}`, '/proc/cmdline': 'root=/dev/nvme0n1p2 ro quiet' };
      return f[a[0]] ?? [[`cat: ${a[0]}: No existe el archivo o el directorio`, 'bad']];
    },
    date: () => new Date().toLocaleString('es-ES'),
    echo: a => a.join(' '),
    lscpu: (a, s) => `Arquitectura:        x86_64\nCPU(s):              ${s.on('SMP') ? 8 : 1}\nHilo(s) por núcleo:  ${s.on('SMP') ? 2 : 1}\nNombre del modelo:   Procesador virtual KernelLab${s.on('NUMA') ? '\nNodo(s) NUMA:        2' : ''}`,
    free: (a, s) => {
      const used = Math.round(s.t.ram + 1100), sw = s.on('SWAP') ? 4096 : 0;
      const r = (...c) => c.map((x, i) => (i ? String(x).padStart(12) : pad(x, 8))).join('');
      return [r('', 'total', 'usado', 'libre', 'compart.', 'búf/caché', 'disponible'), r('Mem:', 16384, used, 16384 - used - 3200, 98, 3200, 16384 - used), r('Inter:', sw, 0, sw)].join('\n');
    },
    uptime: () => ` ${new Date().toTimeString().slice(0, 8)} up 3 min,  1 user,  load average: 0,12, 0,08, 0,03`,
    df: () => 'S.ficheros      Tamaño Usados  Disp Uso% Montado en\n/dev/nvme0n1p2    466G   112G  331G  26% /\ndevtmpfs          7,8G      0  7,8G   0% /dev\ntmpfs             7,8G   1,2M  7,8G   1% /run',
    lsblk: () => 'NAME        MAJ:MIN RM   SIZE RO TYPE MOUNTPOINTS\nnvme0n1     259:0    0 476,9G  0 disk\n├─nvme0n1p1 259:1    0   512M  0 part /boot/efi\n└─nvme0n1p2 259:2    0 476,4G  0 part /',
    lsmod: (a, s) => {
      if (!s.on('MODULES')) return [["lsmod: ERROR: no se pudo abrir '/proc/modules': No existe el archivo o el directorio", 'bad']];
      const m = s.OPT.filter(o => o.t && s.st[o.id] === 'm');
      return 'Module                  Size  Used by\n' + (m.length ? m.map((o, i) => pad(o.id === 'BT' ? 'bluetooth' : o.id.toLowerCase(), 20) + String(1900000 - i * 230000).padStart(8) + '  0').join('\n') : '(ningún módulo cargado)');
    },
    modprobe: (a, s, sudo) => {
      const n = (a[0] || '').toLowerCase();
      if (!n) return 'Uso: modprobe [-opciones] módulo';
      if (!sudo) return [[`modprobe: ERROR: no se pudo insertar '${n}': Operación no permitida`, 'bad']];
      const id = ALIAS[n], v = id && s.st[id];
      if (!s.on('MODULES') || !id || v === 'n') return [[`modprobe: FATAL: Module ${n} not found in directory /lib/modules/6.x-kernellab`, 'bad']];
      return v === 'y' ? [['(integrado en el kernel: no hace falta cargarlo)', 'dim']] : '';
    },
    dmesg: (a, s) => (s.on('PRINTK') ? KernelState.bootLines() : [['dmesg: no se pudo leer el búfer del kernel: Función no implementada', 'bad']]),
    systemctl: (a, s) => {
      if (s.distro && s.distro.init !== 'systemd') return nf('systemctl');
      const f = failed(s);
      if (a.includes('is-system-running')) return f.length ? [['degraded', 'warn']] : 'running';
      if (a.includes('--failed')) return f.length ? [...f.map(u => ['● ' + pad(u, 30) + ' loaded failed failed', 'bad']), [`${f.length} unidades listadas.`, 'dim']] : '0 unidades listadas.';
      return `● ${host(s)}\n    Estado: ${f.length ? 'degraded' : 'running'}\n    Fallidas: ${f.length} unidades\n    Init: systemd`;
    },
    'rc-status': (a, s) => (s.distro.init === 'OpenRC' ? [['Runlevel: default\n sshd        [ iniciado ]\n crond       [ iniciado ]', ''], ...failed(s).map(u => [` ${pad(u.replace('.service', ''), 11)} [ fallido ]`, 'bad'])] : nf('rc-status')),
    service: (a, s) => (s.distro.init === 'SysV init' ? [['[ + ]  cron\n[ + ]  dbus', ''], ...failed(s).map(u => [`[ - ]  ${u.replace('.service', '')}`, 'bad'])] : nf('service')),
    ip: (a, s) => {
      if (!s.on('NET')) return [['Cannot open netlink socket: Address family not supported by protocol', 'bad']];
      let o = '1: lo: <LOOPBACK,UP> mtu 65536\n    inet 127.0.0.1/8 scope host lo\n2: eth0: <BROADCAST,MULTICAST,UP> mtu 1500\n    link/ether 52:54:00:12:34:56';
      if (s.on('INET')) o += '\n    inet 192.168.1.23/24 brd 192.168.1.255 scope global eth0';
      if (s.on('IPV6')) o += '\n    inet6 fe80::5054:ff:fe12:3456/64 scope link';
      if (s.on('WIRELESS')) o += '\n3: wlan0: <BROADCAST,MULTICAST,UP> mtu 1500\n    link/ether 8c:aa:b5:00:11:22';
      return o;
    },
    ping: (a, s) => {
      const ci = a.indexOf('-c'), n = ci >= 0 ? Math.min(5, +a[ci + 1] || 3) : 3, t = a.find((x, i) => !x.startsWith('-') && !(ci >= 0 && i === ci + 1));
      if (!t) return 'ping: falta un destino';
      if (!s.on('NET') || !s.on('INET')) return [['ping: socket: Address family not supported by protocol', 'bad']];
      return `PING ${t} 56(84) bytes of data.\n` + Array.from({ length: n }, (_, i) => `64 bytes from ${t}: icmp_seq=${i + 1} ttl=117 time=${(13.4 + i * 0.7).toFixed(1)} ms`).join('\n');
    },
    lsusb: (a, s) => (s.on('USB') ? 'Bus 001 Device 001: ID 1d6b:0002 Linux Foundation 2.0 root hub\nBus 001 Device 002: ID 046d:c52b Logitech, Inc. Unifying Receiver' + (s.on('USB_STORAGE') ? '\nBus 001 Device 003: ID 0781:5567 SanDisk Cruzer Blade' : '') : [['lsusb: no se encuentra /dev/bus/usb: No existe el archivo o el directorio', 'bad']]),
    getenforce: (a, s) => (s.on('SELINUX') ? 'Enforcing' : 'Disabled'),
    sestatus: (a, s) => (s.on('SELINUX') ? 'SELinux status:    enabled\nCurrent mode:      enforcing' : 'SELinux status:    disabled'),
    'aa-status': (a, s) => (s.on('APPARMOR') ? 'apparmor module is loaded.\n38 profiles are loaded.' : [['apparmor module is not loaded.', 'bad']]),
    docker: (a, s) => {
      if (!s.on('CGROUPS')) return [['docker: Error response from daemon: OCI runtime create failed: cgroups no disponibles (CONFIG_CGROUPS desactivado).', 'bad']];
      if (!s.on('SECCOMP')) return [['docker: Error response from daemon: OCI runtime create failed: seccomp no disponible (CONFIG_SECCOMP desactivado).', 'bad']];
      return a[0] === 'run' ? [['Hello from Docker!\nThis message shows that your installation appears to be working correctly.', 'ok']] : 'CONTAINER ID   IMAGE   COMMAND   STATUS   NAMES';
    },
    neofetch: (a, s) => {
      const d = s.distro, c = hl((LOGOS[d.id] || { color: '#4cc9f0' }).color);
      const ln = [['OS', d.n], ['Kernel', '6.x-kernellab'], ['Init', d.init], ['CPU', `Procesador virtual (${s.on('SMP') ? 8 : 1})`], ['Memoria', `${Math.round(s.t.ram + 1100)} MiB / 16384 MiB`], ['Seguridad', `${Math.round(s.t.sec)}/100`], ['Rendimiento', `${Math.round(s.t.perf)}/100`]];
      const h = `usuario@${d.id}`;
      return { html: `<div class="nf" style="--c:${c}">${typeof logoSvg === 'function' ? logoSvg(d.id, 56) : ''}<pre><b>${esc(h)}</b>\n${'─'.repeat(h.length)}\n${ln.map(([k, v]) => `<span>${k}</span>: ${esc(v)}`).join('\n')}</pre></div>` };
    },
    kernelinfo: (a, s) => info(s),
    rm: a => (a.includes('/') || a.includes('/*') ? [["rm: es peligroso operar recursivamente en «/»", 'bad'], ['rm: use --no-preserve-root para anular esta protección', 'dim']] : ''),
    exit: () => [['logout', 'dim']]
  };

  // ---------- Windows ----------
  const WINH = {
    help: () => 'Comandos: ver, systeminfo, bcdedit, tasklist, driverquery, ipconfig, ping, netsh, wsl, manage-bde, sc, powercfg,\nwhoami, hostname, date, dir, cd, echo, kernelinfo, cls, shutdown /r.\nTab completa y ↑ recupera comandos.',
    ver: () => '\nMicrosoft Windows [Versión 10.0.22631.4602]',
    systeminfo: (a, s) => {
      const o = s.on;
      return [`Nombre de host:                     KERNELLAB-PC`, `Nombre del sistema operativo:       Microsoft Windows 11 ${s.distro.s}`, `Versión del sistema operativo:      10.0.22631 Compilación 22631`, `Tipo de sistema:                    x64-based PC`, `Límites de la edición:              ${s.distro.note}`, `Procesador(es):                     ${o('ALLCORES') ? '8 núcleos lógicos' : '1 núcleo lógico'}`, `Memoria física total:               16.384 MB`, `Memoria física disponible:          ${(16384 - Math.round(s.t.ram + 4200)).toLocaleString('es-ES')} MB`, `Memoria virtual: tamaño máximo:     ${o('PAGEFILE') ? '19.456 MB' : '16.384 MB'}`, `Arranque seguro:                    ${o('SECUREBOOT') ? 'Habilitado' : 'Deshabilitado'}`, `Seguridad basada en virtualización: ${o('VBS') ? 'En ejecución' : 'No habilitada'}`, o('HVCI') ? 'Servicios VBS en ejecución:         Integridad de código protegida por hipervisor (HVCI)' : null, `Requisitos de Hyper-V:              ${o('HYPERV') ? 'Se ha detectado un hipervisor.' : 'Hipervisor no detectado.'}`].filter(Boolean).join('\n');
    },
    bcdedit: (a, s) => ['Administrador de arranque de Windows', '--------------------------------', 'identifier              {bootmgr}', 'description             Windows Boot Manager', '', 'Cargador de arranque de Windows', '-------------------------------', 'identifier              {current}', 'path                    \\Windows\\system32\\winload.efi', 'description             Windows 11', 'systemroot              \\Windows', ...(s.on('ALLCORES') ? [] : ['numproc                 1']), ...(s.on('TESTSIGN') ? ['testsigning             Yes'] : []), ...(s.on('KDEBUG') ? ['debug                   Yes'] : []), `hypervisorlaunchtype    ${s.on('HYPERV') ? 'Auto' : 'Off'}`].join('\n'),
    tasklist: (a, s) => {
      const o = s.on, P = [['System', 4, 24], ['smss.exe', 412, 1100], ...(o('WIN32K') ? [['csrss.exe', 560, 5200]] : []), ['wininit.exe', 640, 6800], ['services.exe', 712, 9400], ['lsass.exe', 728, 18900], ['svchost.exe', 884, 24100], ...(o('DEFENDER') ? [['MsMpEng.exe', 2310, 212000]] : []), ...(o('HYPERV') && o('WSL2') ? [['vmmemWSL', 4120, 1480000]] : []), ...(o('WIN32K') && o('DISPLAY') ? [['explorer.exe', 5120, 96400]] : [])];
      return [pad('Nombre de imagen', 22) + pad('PID', 8) + 'Uso de memoria', '='.repeat(46), ...P.map(([n, p, m]) => pad(n, 22) + pad(p, 8) + m.toLocaleString('es-ES') + ' KB')].join('\n');
    },
    driverquery: (a, s) => {
      const D = [['STORPORT', 'stornvme', 'Controlador estándar NVM Express', 'Kernel'], ['NTFS', 'Ntfs', 'Controlador del sistema de archivos NTFS', 'Sistema de archivos'], ['TCPIP', 'Tcpip', 'Controlador del protocolo TCP/IP', 'Kernel'], ['DISPLAY', 'dxgkrnl', 'Subsistema gráfico LDDM', 'Kernel'], ['USBSTACK', 'usbhub3', 'Concentrador USB SuperSpeed', 'Kernel'], ['HYPERV', 'hvservice', 'Soporte del hipervisor', 'Kernel'], ['DEFENDER', 'WdFilter', 'Filtro antimalware de Microsoft', 'Sistema de archivos'], ['FIREWALL', 'mpsdrv', 'Autorización del firewall', 'Kernel'], ['BITLOCKER', 'fvevol', 'Filtro de cifrado BitLocker', 'Kernel'], ['REFS', 'ReFS', 'Controlador del sistema de archivos ReFS', 'Sistema de archivos'], ['SMBDIRECT', 'smbdirect', 'Controlador SMB Direct (RDMA)', 'Kernel']].filter(d => s.on(d[0]));
      return [pad('Módulo', 12) + pad('Nombre para mostrar', 42) + 'Tipo', '='.repeat(66), ...D.map(d => pad(d[1], 12) + pad(d[2], 42) + d[3])].join('\n');
    },
    ipconfig: (a, s) => {
      if (!s.on('TCPIP')) return [['Error: no se pudo recuperar la configuración de IP: no hay pila TCP/IP.', 'bad']];
      let o = 'Configuración IP de Windows\n\nAdaptador de Ethernet Ethernet:\n   Dirección IPv4. . . . . . . : 192.168.1.23\n   Máscara de subred . . . . . : 255.255.255.0';
      if (s.on('IPV6')) o += '\n   Vínculo: dirección IPv6 local: fe80::5054:ff:fe12:3456%12';
      if (s.on('WIFI')) o += '\n\nAdaptador de LAN inalámbrica Wi-Fi:\n   Estado de los medios. . . . : medios desconectados';
      return o;
    },
    ping: (a, s) => {
      const t = a.find(x => !x.startsWith('-') && !/^\d+$/.test(x));
      if (!t) return 'Uso: ping [-n cantidad] destino';
      if (!s.on('TCPIP')) return [['PING: error general.', 'bad']];
      return `Haciendo ping a ${t} con 32 bytes de datos:\n` + [0, 1, 2, 3].map(i => `Respuesta desde ${t}: bytes=32 tiempo=${12 + i}ms TTL=117`).join('\n');
    },
    netsh: (a, s) => (/advfirewall/i.test(a.join(' ')) ? ['Perfil de dominio', 'Perfil privado', 'Perfil público'].map(p => `${p}\n----------------------------------------------------------------------\nEstado                                ${s.on('FIREWALL') ? 'ACTIVAR' : 'DESACTIVAR'}\n`).join('\n') : 'Uso: netsh advfirewall show allprofiles state'),
    wsl: (a, s) => (s.on('WSL2') ? '  NOMBRE      ESTADO          VERSIÓN\n* Ubuntu      Running         2' : 'El Subsistema de Windows para Linux no está instalado. Puedes instalarlo con wsl --install.'),
    'manage-bde': (a, s) => `Volumen C: [Windows]\n    Estado de conversión:  ${s.on('BITLOCKER') ? 'Cifrado completamente' : 'Descifrado completamente'}\n    Estado de protección:  ${s.on('BITLOCKER') ? 'Protección activada' : 'Protección desactivada'}`,
    sc: (a, s) => (/windefend/i.test(a.join(' ')) ? (s.on('DEFENDER') ? 'NOMBRE_SERVICIO: windefend\n        TIPO               : 10  WIN32_OWN_PROCESS\n        ESTADO             : 4  RUNNING' : [['[SC] EnumQueryServicesStatus:OpenService ERROR 1060:\nEl servicio especificado no existe como servicio instalado.', 'bad']]) : 'Uso: sc query windefend'),
    powercfg: (a, s) => (s.on('FASTSTARTUP') ? 'Los siguientes estados de suspensión están disponibles:\n    Hibernar\n    Inicio rápido' : [['La hibernación no está disponible: el inicio rápido está desactivado.', 'warn']]),
    whoami: () => 'kernellab-pc\\usuario',
    hostname: () => 'KERNELLAB-PC',
    date: () => new Date().toLocaleDateString('es-ES'),
    dir: () => ' El volumen de la unidad C es Windows\n\n Directorio de C:\\Users\\usuario\n\n<DIR>  Descargas\n<DIR>  Documentos\n<DIR>  Escritorio',
    cd: () => '',
    echo: a => a.join(' '),
    kernelinfo: (a, s) => info(s),
    exit: () => ''
  };

  // ---------- macOS ----------
  const mfailed = s => { const f = []; if (!s.on('SANDBOX')) f.push('com.apple.appstoreagent'); if (!s.on('JETSAM')) f.push('com.apple.memorystatus'); if (s.on('KEXT') && s.on('SECBOOT')) f.push('com.apple.kextd'); return f; };
  const bootargs = s => [s.on('VERBOSE') ? '-v' : '', s.on('KDP') ? 'debug=0x144' : ''].filter(Boolean).join(' ');
  const MACH = {
    help: () => 'Comandos: sw_vers, uname, sysctl, csrutil, spctl, fdesetup, diskutil, launchctl, ifconfig, ping, pfctl, nvram, kmutil,\nsystemextensionsctl, profiles, tmutil, mdutil, dtrace, arch, system_profiler, dmesg, fastfetch, kernelinfo, whoami, hostname,\npwd, ls, date, echo, history, clear, reboot. Prueba con sudo (sudo pfctl -s info). Tab completa y ↑ recupera comandos.',
    sw_vers: (a, s) => `ProductName:\t\tmacOS\nProductVersion:\t\t15.x (simulado)\nBuildVersion:\t\tKernelLab\nPerfil:\t\t\t${s.distro.s}`,
    uname: (a, s) => (a.includes('-m') ? 'arm64' : a.includes('-r') ? '24.0.0' : a.includes('-a') ? 'Darwin mac 24.0.0 Darwin Kernel Version 24.0.0 (KernelLab): xnu RELEASE_ARM64 arm64' : 'Darwin'),
    sysctl: (a, s) => {
      const k = a.find(x => !x.startsWith('-'));
      if (!k) return 'Uso: sysctl [-n] variable';
      const T = { 'kern.ostype': 'Darwin', 'kern.osrelease': '24.0.0', 'hw.ncpu': s.on('ASYMCORES') ? '10' : '8', 'hw.memsize': '17179869184', 'machdep.cpu.brand_string': 'Apple M-series (simulado)', 'kern.bootargs': bootargs(s), 'vm.swapusage': s.on('SWAP') ? 'total = 2048,00M  used = 0,00M  free = 2048,00M  (encrypted)' : 'total = 0,00M  used = 0,00M  free = 0,00M' };
      return T[k] === undefined ? [[`sysctl: unknown oid '${k}'`, 'bad']] : (a.includes('-n') ? T[k] : `${k}: ${T[k]}`);
    },
    csrutil: (a, s) => (a[0] === 'status' ? `System Integrity Protection status: ${s.on('SIP') ? 'enabled.' : 'disabled.'}` : [['csrutil: este comando solo se puede ejecutar desde macOS Recovery.', 'warn']]),
    spctl: (a, s) => (a.includes('--status') || a.includes('status') ? (s.on('GATEKEEPER') ? 'assessments enabled' : 'assessments disabled') : 'Uso: spctl --status'),
    fdesetup: (a, s) => (a[0] === 'status' ? `FileVault is ${s.on('FILEVAULT') ? 'On.' : 'Off.'}` : 'Uso: fdesetup status'),
    diskutil: (a, s) => {
      if (a[0] !== 'list') return 'Uso: diskutil list';
      if (!s.on('NVME')) return [['diskutil: no se encuentran discos internos', 'bad']];
      return ['/dev/disk0 (internal, physical):', '   #:                       TYPE NAME                    SIZE       IDENTIFIER', '   0:      GUID_partition_scheme                        *500.3 GB   disk0', '   1:             Apple_APFS_ISC Container disk1         524.3 MB   disk0s1', '   2:                 Apple_APFS Container disk3         494.4 GB   disk0s2', '', '/dev/disk3 (synthesized):', '   0:      APFS Container Scheme -                      +494.4 GB   disk3', `   1:                APFS Volume Macintosh HD${s.on('SSV') ? ' (sellado)' : ''}  11.2 GB     disk3s1`, '   2:                APFS Volume Preboot            6.2 GB      disk3s2', '   3:                APFS Volume Recovery           1.0 GB      disk3s3', s.on('SWAP') ? '   4:                APFS Volume VM                 2.1 GB      disk3s4' : null, '   5:                APFS Volume Macintosh HD - Data 118 GB     disk3s5'].filter(x => x !== null).join('\n');
    },
    launchctl: (a, s) => 'PID\tStatus\tLabel\n412\t0\tcom.apple.Finder\n388\t0\tcom.apple.WindowServer\n-\t0\tcom.apple.coreservicesd' + mfailed(s).map(u => `\n-\t78\t${u}`).join(''),
    ifconfig: (a, s) => (s.on('TCPIP') ? 'lo0: flags=8049<UP,LOOPBACK,RUNNING,MULTICAST> mtu 16384\n\tinet 127.0.0.1 netmask 0xff000000\nen0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500\n\tether 8c:aa:b5:00:11:22\n' + (s.on('IPV6') ? '\tinet6 fe80::8eaa:b5ff:fe00:1122%en0 prefixlen 64 scopeid 0x6\n' : '') + `\tinet 192.168.1.23 netmask 0xffffff00 broadcast 192.168.1.255\n\tstatus: active${s.on('WIFI') ? '' : '  (Ethernet)'}` : [['ifconfig: socket: Protocol not supported', 'bad']]),
    ping: (a, s) => {
      const ci = a.indexOf('-c'), n = ci >= 0 ? Math.min(5, +a[ci + 1] || 3) : 3, t = a.find((x, i) => !x.startsWith('-') && !(ci >= 0 && i === ci + 1));
      if (!t) return 'usage: ping [-c count] host';
      if (!s.on('TCPIP')) return [['ping: socket: Protocol not supported', 'bad']];
      return `PING ${t} (${t}): 56 data bytes\n` + Array.from({ length: n }, (_, i) => `64 bytes from ${t}: icmp_seq=${i} ttl=117 time=${(13.4 + i * 0.7).toFixed(1)} ms`).join('\n');
    },
    pfctl: (a, s, sudo) => (!sudo ? [['pfctl: /dev/pf: Permission denied', 'bad']] : s.on('PF') ? 'Status: Enabled for 0 days 00:03:12           Debug: Urgent' : 'Status: Disabled'),
    '/usr/libexec/ApplicationFirewall/socketfilterfw': (a, s) => `Firewall is ${s.on('APPFW') ? 'enabled. (State = 1)' : 'disabled. (State = 0)'}`,
    nvram: (a, s) => (bootargs(s) ? `boot-args\t${bootargs(s)}` : [["nvram: Error getting variable - 'boot-args': (iokit/common) data was not found", 'bad']]),
    kmutil: (a, s) => (a[0] !== 'showloaded' ? 'Uso: kmutil showloaded' : s.on('KEXT') && s.on('SECBOOT') ? [['Index Refs Address Size Name (Version)\n  1  0  0xfffffe00  0x4000  com.apple.driver.AppleARMPlatform (1.0)', ''], ['kmutil: la extensión de terceros no se cargó: la seguridad total no permite kexts', 'bad']] : 'Index Refs Address Size Name (Version)\n  1  0  0xfffffe00  0x4000  com.apple.driver.AppleARMPlatform (1.0)' + (s.on('KEXT') ? '\n  2  0  0xfffffe40  0x2000  com.example.thirdparty.driver (1.0)' : '')),
    systemextensionsctl: (a, s) => (s.on('DRIVERKIT') ? '1 extension(s)\n*\t*\tcom.example.driverkit\t(1.0)\t[activated enabled]' : '0 extension(s)'),
    profiles: (a, s) => `Enrolled via DEP: ${s.on('MDM') ? 'Yes' : 'No'}\nMDM enrollment: ${s.on('MDM') ? 'Yes (User Approved)' : 'No'}`,
    tmutil: (a, s) => `Snapshots for disk /:${s.on('SNAPSHOTS') ? '\ncom.apple.TimeMachine.2026-11-26-120000.local' : ''}`,
    mdutil: (a, s) => (s.on('SPOTLIGHT') ? '/:\n\tIndexing enabled.' : '/:\n\tIndexing disabled.'),
    dtrace: (a, s) => (s.on('DTRACE') ? '   ID   PROVIDER            MODULE                          FUNCTION NAME\n    1     dtrace                                                     BEGIN\n    2     dtrace                                                     END' : [['dtrace: failed to initialize dtrace: DTrace requires additional privileges', 'bad']]),
    arch: (a, s) => (a[0] === '-x86_64' ? (s.on('ROSETTA') ? (a[1] === 'uname' ? 'x86_64' : '') : [[`arch: posix_spawnp: ${a[1] || 'true'}: Bad CPU type in executable`, 'bad']]) : 'arm64'),
    system_profiler: (a, s) => (a[0] === 'SPHardwareDataType' ? `Hardware:\n\n    Hardware Overview:\n\n      Model Name: Mac (simulado)\n      Chip: Apple M-series (simulado)\n      Total Number of Cores: ${s.on('ASYMCORES') ? '10 (4 de rendimiento y 6 de eficiencia)' : '8'}\n      Memory: 16 GB\n      Secure Boot: ${s.on('SECBOOT') ? 'Full Security' : 'Reduced Security'}` : 'Uso: system_profiler SPHardwareDataType'),
    dmesg: () => KernelState.bootLines(),
    fastfetch: (a, s) => {
      const d = s.distro, c = hl((LOGOS['mac-' + d.id] || { color: '#8e8e93' }).color), h = 'usuario@mac';
      const ln = [['OS', 'macOS 15.x (simulado)'], ['Perfil', d.s], ['Kernel', 'Darwin 24.0.0 (XNU)'], ['CPU', `Apple M-series (${s.on('ASYMCORES') ? 10 : 8})`], ['Memoria', `${Math.round(s.t.ram + 1100)} MiB / 16384 MiB`], ['Seguridad', `${Math.round(s.t.sec)}/100`], ['Rendimiento', `${Math.round(s.t.perf)}/100`]];
      return { html: `<div class="nf" style="--c:${c}">${typeof logoSvg === 'function' ? logoSvg('mac-' + d.id, 56) : ''}<pre><b>${esc(h)}</b>\n${'─'.repeat(h.length)}\n${ln.map(([k, v]) => `<span>${k}</span>: ${esc(v)}`).join('\n')}</pre></div>` };
    },
    whoami: (a, s, sudo) => (sudo ? 'root' : 'usuario'),
    hostname: () => 'mac',
    pwd: () => '/Users/usuario',
    ls: a => (a[0] === '/' ? 'Applications  Library  System  Users  Volumes  bin  dev  etc  private  sbin  tmp  usr  var' : 'Desktop  Documents  Downloads  Library  Movies  Music  Pictures'),
    date: () => new Date().toLocaleString('es-ES'),
    echo: a => a.join(' '),
    kernelinfo: (a, s) => info(s),
    rm: a => (a.includes('/') ? [['rm: "/" is not removable (SIP lo impide)', 'bad']] : ''),
    exit: () => [['logout', 'dim']]
  };
  MACH.neofetch = MACH.fastfetch;

  const TABLE = WIN ? WINH : MAC ? MACH : LIN, NAMES = [...Object.keys(TABLE), 'clear', 'cls', 'history', 'reboot', 'shutdown'];
  const SAFE = WIN ? ['help', 'bcdedit', 'ver', 'dir', 'echo', 'kernelinfo'] : MAC ? ['help', 'csrutil', 'diskutil', 'nvram', 'dmesg', 'ls', 'echo', 'kernelinfo'] : ['help', 'dmesg', 'ls', 'echo', 'kernelinfo'];

  function setPrompt() {
    const s = S(), bad = s.c.err.length > 0;
    pr.textContent = WIN ? (bad ? 'X:\\Windows\\System32>' : 'C:\\Users\\usuario>') : MAC ? (bad ? '-bash-3.2#' : 'usuario@mac ~ %') : (bad ? '(initramfs) #' : `usuario@${host(s)}:~$`);
    el('termTitle').textContent = WIN ? (bad ? 'Entorno de recuperación' : 'Símbolo del sistema') : MAC ? (bad ? 'macOS Recovery' : 'usuario — zsh') : (bad ? 'initramfs' : `usuario@${host(s)}: ~`);
    return bad;
  }

  async function reboot() {
    busy = true;
    add(WIN ? 'Reiniciando el sistema…' : 'Reiniciando el sistema ahora…', 'dim');
    for (const [m, c] of KernelState.bootLines()) { add(m, c); await sleep(35); }
    busy = false;
    wasBad = setPrompt();
  }

  async function run(line) {
    const text = line.trim();
    if (!text || busy) return;
    hist.push(text); hi = hist.length;
    add(`${pr.textContent} ${text}`, 'cmd');
    let parts = text.split(/\s+/), sudo = false;
    if (!WIN && parts[0] === 'sudo') { sudo = true; parts = parts.slice(1); if (!parts.length) return; }
    const name = WIN ? parts[0].toLowerCase() : parts[0], args = parts.slice(1), s = S(), bad = s.c.err.length > 0;
    if (name === 'clear' || name === 'cls') { out.innerHTML = ''; return; }
    if (name === 'history') { hist.forEach((h, i) => add(`${String(i + 1).padStart(4)}  ${h}`)); return; }
    if (name === 'reboot' || name === 'shutdown') return reboot();
    const fn = TABLE[name];
    if (!fn || (bad && !SAFE.includes(name))) {
      return add(MAC ? (bad ? `-bash: ${name}: command not found` : `zsh: command not found: ${name}`) : WIN ? `'${parts[0]}' no se reconoce como un comando interno o externo,\nprograma o archivo por lotes ejecutable.` : bad ? `/bin/sh: ${name}: not found` : `bash: ${name}: orden no encontrada`, 'bad');
    }
    try { print(fn(args, s, sudo)); } catch (e) { add('Error interno del simulador.', 'bad'); }
  }

  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') { const v = inp.value; inp.value = ''; run(v); }
    else if (e.key === 'ArrowUp') { if (hi > 0) inp.value = hist[--hi]; e.preventDefault(); }
    else if (e.key === 'ArrowDown') { inp.value = hi < hist.length - 1 ? hist[++hi] : ((hi = hist.length), ''); e.preventDefault(); }
    else if (e.key === 'Tab') {
      e.preventDefault();
      const w = inp.value.trimStart(), m = NAMES.filter(n => n.startsWith(w));
      if (w && !w.includes(' ') && m.length === 1) inp.value = m[0] + ' ';
    } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); out.innerHTML = ''; }
  });
  el('term').addEventListener('click', e => { if (!getSelection().toString() && e.target.tagName !== 'BUTTON') inp.focus(); });

  const chips = WIN ? ['ver', 'systeminfo', 'bcdedit', 'tasklist', 'driverquery', 'ipconfig', 'wsl -l -v', 'netsh advfirewall show allprofiles state', 'kernelinfo'] : MAC ? ['fastfetch', 'sw_vers', 'csrutil status', 'spctl --status', 'fdesetup status', 'diskutil list', 'ifconfig', 'sudo pfctl -s info', 'kernelinfo'] : ['neofetch', 'uname -a', 'lsmod', 'ip a', 'ping -c 2 8.8.8.8', 'systemctl --failed', 'docker run hello-world', 'sudo dmesg', 'kernelinfo'];
  el('termChips').innerHTML = chips.map(c => `<button type="button">${esc(c)}</button>`).join('');
  el('termChips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { inp.focus(); run(b.textContent); } });

  document.addEventListener('kernelchange', () => {
    const bad = setPrompt();
    if (wasBad !== null && bad !== wasBad) add(bad ? '── con esta configuración el sistema ya no arranca ──' : '── con esta configuración el sistema arranca ──', bad ? 'bad' : 'ok');
    wasBad = bad;
  });
  wasBad = setPrompt();
  add(WIN ? 'KernelLab · Símbolo del sistema simulado. Escribe help o pulsa un comando de arriba.' : MAC ? 'KernelLab · Terminal de macOS simulada (zsh). Escribe help o pulsa un comando de arriba.' : 'KernelLab · Terminal simulada. Escribe help o pulsa un comando de arriba.', 'dim');
})();
