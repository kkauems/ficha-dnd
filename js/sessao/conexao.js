// Sem internet, o Firestore guarda o que foi gravado e manda quando ela volta, mas a tela fica parada sem avisar.
// Aqui se decide quando dizer isso: o aparelho está sem rede, ou o servidor deixou de responder.
const DEMORA = 4000; // ao entrar, a primeira resposta vem do próprio aparelho: não é queda

/** aoMudar(semRede). Devolve { servidor(respondeu), parar() }. */
export function vigiarRede(aoMudar) {
  let doServidor = true;
  let semRede = false;
  let timer = null;
  const dizer = (v) => { if (v !== semRede) { semRede = v; aoMudar(v); } };
  function ver() {
    clearTimeout(timer);
    if (globalThis.navigator?.onLine === false) dizer(true);
    else if (doServidor) dizer(false);
    else timer = setTimeout(dizer, DEMORA, true);
  }
  for (const t of ['online', 'offline']) globalThis.window?.addEventListener(t, ver);
  ver();
  return {
    servidor(respondeu) { doServidor = respondeu; ver(); },
    parar() {
      clearTimeout(timer);
      for (const t of ['online', 'offline']) globalThis.window?.removeEventListener(t, ver);
      dizer(false);
    },
  };
}
