/* Ventana emergente de descarga: pasos según el sistema, solo al dar clic. */
(function () {
  var dlg = document.getElementById('dl-dlg');
  if (!dlg || typeof dlg.showModal !== 'function') return; // navegador viejo: el enlace descarga directo
  var P = {
    mac: { t: 'macOS · Apple Silicon', p: [
      'Abre el archivo <b>.dmg</b> que se descargó.',
      'Arrastra <b>TopoVía</b> a la carpeta <b>Aplicaciones</b>.',
      'La primera vez, si macOS dice que no puede verificarla: <b>Ajustes del Sistema → Privacidad y seguridad → «Abrir igualmente»</b>.',
      'Abre tu proyecto con <b>Archivo → Abrir</b> y elige el <b>.top</b>.'] },
    intel: { t: 'macOS · Intel', p: [
      'Abre el archivo <b>.dmg</b> que se descargó.',
      'Arrastra <b>TopoVía</b> a la carpeta <b>Aplicaciones</b>.',
      'La primera vez, si macOS dice que no puede verificarla: <b>Ajustes del Sistema → Privacidad y seguridad → «Abrir igualmente»</b>.',
      'La primera apertura puede tardar uno o dos minutos. Luego abre tu <b>.top</b> con <b>Archivo → Abrir</b>.'] },
    win: { t: 'Windows 10/11', p: [
      'Ejecuta el instalador <b>TopoVia-0.89.0-Windows-x64-Setup.exe</b>.',
      'Si aparece «Windows protegió su PC»: <b>Más información → Ejecutar de todas formas</b>.',
      'Sigue el instalador. TopoVía queda en el menú <b>Inicio</b> y en el escritorio.',
      'Abre tu proyecto con <b>Archivo → Abrir</b> y elige el <b>.top</b>.'] }
  };
  var tit = dlg.querySelector('#dl-tit'), ol = dlg.querySelector('.dl-pasos'), btn = dlg.querySelector('.dl-btn');
  function esMovil() {
    return /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent) ||
      (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches && innerWidth < 900);
  }
  document.querySelectorAll('.plat a[data-so]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var d = P[a.dataset.so]; if (!d) return;
      e.preventDefault();
      var movil = esMovil(); dlg.classList.toggle('es-movil', movil);
      tit.textContent = d.t;
      ol.innerHTML = d.p.map(function (x) { return '<li>' + x + '</li>'; }).join('');
      btn.href = a.href;
      btn.textContent = movil ? 'Descargar de todas formas' : 'Descargar ahora';
      dlg.showModal();
    });
  });
  btn.addEventListener('click', function () { btn.textContent = 'Descargando… sigue los pasos de arriba'; });
  dlg.querySelector('.dl-x').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
})();
