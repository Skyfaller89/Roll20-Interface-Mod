"""Gegenstelle zur Mod fuer die Oberflaechentests.

Das Browser-Skript nimmt nur Nachrichten mit dem Schluessel an, den die Mod beim Verbinden schickt.
Die Bruecke beantwortet deshalb "verbinden" wie die echte Mod und unterschreibt die Testnachrichten.
Die Pruefung im Browser-Skript bleibt dabei vollstaendig an.
"""
SCHLUESSEL = 'testschluessel16'
JS = '''(() => {
  const K = '%s';
  window.sign = (t) => (/INI(LEISTE|JRN|SPUR|PING)1:/.test(t) && !/K\\w{16}:\\s*$/.test(t) ? t + 'K' + K + ':' : t);
  const say = (t) => { const d = document.createElement('div'); d.className = 'message whisper'; d.textContent = t; document.querySelector('#textchat .content').append(d); };
  document.addEventListener('click', (e) => {
    if (!e.target.closest || !e.target.closest('#textchat-input button')) return;
    const m = /^!leiste verbinden \\w+ (\\w+)$/.exec(document.querySelector('#textchat-input textarea').value);
    if (m) setTimeout(() => say('(From Interface Update): INIKEY1:' + m[1] + ':' + K + ':'), 0);
  }, true);
})()''' % SCHLUESSEL


def verbinden(page):
    page.add_init_script(JS)
