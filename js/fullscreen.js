// Bouton plein écran : agrandit le jeu et le bascule à l'horizontale quand le navigateur le permet.
(() => {
  const root = document.documentElement, button = document.getElementById('bFull'), tip = document.getElementById('fullTip');
  const current = () => document.fullscreenElement || document.webkitFullscreenElement;
  const enter = root.requestFullscreen || root.webkitRequestFullscreen;
  const installed = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  let timer;
  const say = (text) => {
    tip.textContent = text; tip.hidden = false;
    clearTimeout(timer); timer = setTimeout(() => { tip.hidden = true; }, 7000);
  };
  // iPhone : pas de plein écran dans le navigateur, il faut passer par l'écran d'accueil
  const fallback = () => say(installed
    ? 'Tourne ton téléphone à l\'horizontale.'
    : 'Pour le plein écran sur iPhone : touche Partager, puis « Sur l\'écran d\'accueil », et lance le jeu depuis cette icône. Puis tourne le téléphone.');
  if (installed) button.hidden = true;
  button.addEventListener('click', async () => {
    button.blur();
    if (current()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    if (!enter) { fallback(); return; }
    try { await enter.call(root, { navigationUI: 'hide' }); } catch { fallback(); return; }
    try { await screen.orientation.lock('landscape'); } catch {
      if (innerHeight > innerWidth) say('Tourne ton téléphone à l\'horizontale.');
    }
  });
  tip.addEventListener('click', () => { tip.hidden = true; });
})();
