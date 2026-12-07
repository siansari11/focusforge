/**
 * Anleitungen – Deutsch. Gleiche ids, Reihenfolge und `showMe`-Ziele wie
 * guides.en.ts. Ton: freundlich, ruhig, kurze Sätze, keine Fachwörter, „Sie“.
 */
import type { GuideSet } from './guides'

export const de: GuideSet = {
  intro: {
    title: 'Hallo! Was möchten Sie tun?',
    text: 'Tippen Sie unten ein paar Wörter ein – zum Beispiel „erinnern“, „heute“ oder „warten“ – oder wählen Sie ein Thema. Jede Anleitung ist kurz, mit Beispiel und einem „Zeig es mir“-Knopf, der auf die richtige Stelle zeigt.'
  },
  categories: {
    start: 'Hier anfangen',
    plan: 'Den Tag planen',
    track: 'Den Überblick behalten',
    focus: 'Konzentriert bleiben',
    look: 'Zurückblicken',
    devices: 'Handy, Computer & Ihre Daten'
  },
  concepts: [
    { term: 'Aufgabe', emoji: '📝', text: 'Alles, was Sie erledigen möchten, ob groß oder klein. „Briefmarken kaufen“ ist eine Aufgabe. „Bericht schreiben“ auch.' },
    { term: 'Unteraufgabe', emoji: '🪜', text: 'Ein kleiner Schritt in einer größeren Aufgabe. „Bericht schreiben“ könnte „Zahlen sammeln“ und „Zusammenfassung schreiben“ enthalten.' },
    { term: 'Projekt', emoji: '📁', text: 'Ein Ordner für Aufgaben, die zusammengehören, zum Beispiel „Garten“ oder „Jobsuche“. Jedes Projekt hat eine eigene Farbe.' },
    { term: 'Thema', emoji: '🗂️', text: 'Eine Beschriftung für ein größeres Vorhaben, etwa „Steuererklärung 2025“ – ähnlich wie ein Schlagwort. Aufgaben mit demselben Thema werden auf dem Board und der Themen-Seite zusammen angezeigt.' },
    { term: 'Status', emoji: '🚦', text: 'Wo eine Aufgabe steht: Zu erledigen, In Arbeit, Wartend (auf jemanden), Blockiert (etwas steht im Weg), In Prüfung, Erledigt.' },
    { term: 'Erinnerung', emoji: '⏰', text: 'Ein kleiner Stups zu einer Zeit, die Sie wählen – damit Sie nicht alles im Kopf behalten müssen.' },
    { term: 'Pomodoro', emoji: '🍅', text: '25 Minuten konzentriert arbeiten, dann 5 Minuten Pause. Benannt nach einer Küchenuhr in Tomatenform.' },
    { term: 'Kanban-Board', emoji: '🗃️', text: 'Ihre Aufgaben als Karten in Spalten, wie Klebezettel an der Wand. Eine Karte wandert nach rechts, wenn sie fertig wird.' },
    { term: 'Eingang', emoji: '📥', text: 'Der Platz für schnell Notiertes. Sortieren Sie es in einen Tag oder ein Projekt, wenn Sie Zeit haben.' }
  ],
  guides: [
    {
      id: 'first-task',
      category: 'start',
      emoji: '✍️',
      title: 'Meine erste Aufgabe aufschreiben',
      keywords: 'neu hinzufügen anlegen aufgabe notieren schreiben anfangen beginnen todo',
      story: [
        'Stellen Sie sich FocusForge wie ein Notizbuch vor, das nie verloren geht. Der erste Schritt ist einfach, etwas aufzuschreiben – es muss nicht perfekt sein.',
        'Was aufgeschrieben ist, darf der Kopf loslassen. Allein das fühlt sich oft leichter an.'
      ],
      steps: ['Öffnen Sie links „Heute“.', 'Klicken Sie auf die Zeile „Aufgabe hinzufügen…“.', 'Schreiben Sie, was zu tun ist, und drücken Sie Enter.'],
      example: 'Schreiben Sie „Zahnarzt anrufen“ und drücken Sie Enter. Die Aufgabe erscheint sofort in Ihrer Liste.',
      showMe: [{ route: '/list/today', target: 'quick-add', title: 'Hier eintippen', text: 'Schreiben Sie Ihre Aufgabe hier hinein und drücken Sie Enter.' }]
    },
    {
      id: 'plan-day',
      category: 'plan',
      emoji: '📅',
      title: 'Etwas für heute oder einen anderen Tag planen',
      keywords: 'datum tag planen termin morgen wann fällig frist kalender demnächst',
      story: [
        'Nicht alles muss heute passieren. Einer Aufgabe einen Tag zu geben ist wie einen Brief auf den richtigen Stapel zu legen: Er wartet ruhig, bis sein Tag kommt.',
        '„Erledigen am“ ist der Tag, an dem Sie daran arbeiten möchten. „Frist“ ist der letzte mögliche Tag.'
      ],
      steps: ['Klicken Sie auf eine Aufgabe, um rechts die Details zu öffnen.', 'Wählen Sie bei „Erledigen am“ einen Tag – oder drücken Sie „Heute“.', 'Wenn Sie möchten: Setzen Sie eine „Frist“. Verspätete Aufgaben werden rot, damit sie auffallen.'],
      example: 'Öffnen Sie „Reisepass verlängern“ und setzen Sie „Erledigen am“ auf nächsten Montag. Am Montag steht die Aufgabe von selbst unter „Heute“.',
      showMe: [{ route: '/list/upcoming', target: 'lists', title: 'Demnächst', text: '„Demnächst“ zeigt alle Aufgaben mit Datum, nach Tagen sortiert.' }]
    },
    {
      id: 'subtasks',
      category: 'plan',
      emoji: '🪜',
      title: 'Eine große Sache in kleine Schritte teilen',
      keywords: 'unteraufgabe schritte aufteilen zerlegen checkliste teile',
      story: [
        'Große Aufgaben fühlen sich schwer an, weil wir sie auf einmal sehen. In kleine Schritte geteilt, ist der erste ganz leicht.',
        'Jeden Schritt können Sie einzeln abhaken – und sehen, wie der Fortschritt wächst.'
      ],
      steps: ['Klicken Sie auf die große Aufgabe, um sie zu öffnen.', 'Tippen Sie unter „Unteraufgaben“ einen Schritt ein und drücken Sie Enter. Wiederholen.', 'Klicken Sie auf einen Schritt, um ihn einzeln zu öffnen: mit Datum, Erinnerung oder sogar eigenen Schritten.'],
      example: '„Keller ausräumen“ → „Kisten sortieren“, „Alte Farbe zum Wertstoffhof bringen“, „Boden fegen“.'
    },
    {
      id: 'reminder',
      category: 'track',
      emoji: '⏰',
      title: 'Mich an etwas erinnern lassen',
      keywords: 'erinnern erinnerung wecker benachrichtigung hinweis später merken kalender',
      story: [
        'Eine Erinnerung ist wie ein freundlicher Mensch, der Ihnen im richtigen Moment auf die Schulter tippt. Einmal eingestellt, dürfen Sie es vergessen.',
        'Die App zeigt zu dieser Zeit eine Benachrichtigung. Soll die Erinnerung auch bei geschlossener App kommen, tragen Sie sie mit einem Klick in Ihren Kalender ein.'
      ],
      steps: [
        'Öffnen Sie die Aufgabe.',
        'Wählen Sie unter „Erinnerung“ eine schnelle Option wie „Morgen 9:00“ – oder ein beliebiges Datum mit Uhrzeit.',
        'Wenn Sie möchten: Drücken Sie „Zu Google Kalender hinzufügen“, dann erinnert Sie auch Ihr Handy.'
      ],
      example: 'Aufgabe „Rezept in der Apotheke abholen“ → Erinnerung „Morgen 9:00“.',
      showMe: [{ route: '/list/reminders', target: 'lists', title: 'Alle Erinnerungen', text: 'Die Liste „Erinnerungen“ zeigt alle gesetzten Erinnerungen, die nächste zuerst.' }]
    },
    {
      id: 'waiting',
      category: 'track',
      emoji: '⏳',
      title: 'Ich warte auf eine Antwort',
      keywords: 'warten wartend antwort rückmeldung jemand nachfassen nachhaken brief email behörde',
      story: [
        'Manches liegt eine Weile nicht in Ihrer Hand – ein Brief vom Amt, eine Antwort von Bekannten. So etwas gerät leicht in Vergessenheit.',
        'Setzen Sie die Aufgabe auf „Wartend“, notieren Sie, auf wen Sie warten, und wählen Sie einen Tag zum Nachfragen. Die App erinnert Sie dann.'
      ],
      steps: ['Öffnen Sie die Aufgabe und stellen Sie den „Status“ auf „Wartend“.', 'Schreiben Sie unter „Warten auf“, wer oder was – z. B. „Antwort vom Finanzamt“.', 'Wählen Sie unter „Nachfassen am“, wann Sie wieder nachsehen möchten.'],
      example: 'Sie haben Unterlagen an die Rentenversicherung geschickt. Status „Wartend“, warten auf „Rentenversicherung“, nachfassen „In 3 Tagen“.',
      showMe: [{ route: '/list/waiting', target: 'lists', title: 'Wartend & blockiert', text: 'Alles, worauf Sie warten, ist hier gesammelt.' }]
    },
    {
      id: 'blocked',
      category: 'track',
      emoji: '⛔',
      title: 'Etwas hängt fest',
      keywords: 'blockiert hängt fest problem geht nicht hindernis fehlt angehalten',
      story: [
        'Manchmal geht es nicht weiter – ein Dokument fehlt, oder Sie brauchen erst Hilfe. Das ist ganz normal.',
        'Wenn Sie die Aufgabe als „Blockiert“ markieren und den Grund notieren, ist die Sorge aus dem Kopf – und Sie sehen auf einen Blick, was zu klären ist.'
      ],
      steps: ['Öffnen Sie die Aufgabe und stellen Sie den „Status“ auf „Blockiert“.', 'Schreiben Sie unter „Blockiert durch“, was im Weg ist.', 'Wenn Sie möchten: Setzen Sie „Nachfassen am“, um später wieder draufzuschauen.'],
      example: '„Für den Kurs anmelden“ ist blockiert durch „Zeugnis noch nicht übersetzt“.'
    },
    {
      id: 'done',
      category: 'start',
      emoji: '✅',
      title: 'Etwas als erledigt markieren (oder rückgängig machen)',
      keywords: 'erledigt fertig abhaken abschließen rückgängig abbrechen entfernen löschen',
      story: ['Abhaken ist das Schönste! Erledigte Aufgaben wandern ins „Logbuch“ – nichts geht verloren.', 'Doch anders entschieden? Haken wieder entfernen, und die Aufgabe ist zurück.'],
      steps: ['Klicken Sie auf das runde Kästchen vor einer Aufgabe.', 'Zum Rückgängigmachen öffnen Sie das „Logbuch“ und klicken erneut auf das Kästchen.', 'Wird etwas nicht mehr gebraucht? Status „Abgebrochen“ – es bleibt gespeichert, aber aus dem Weg.'],
      example: 'Sie haben beim Zahnarzt angerufen – Haken dran. Fühlt sich gut an, oder?'
    },
    {
      id: 'timer',
      category: 'focus',
      emoji: '🍅',
      title: 'Mit dem Tomaten-Timer konzentriert arbeiten',
      keywords: 'timer pomodoro fokus konzentrieren arbeiten starten pause tomate',
      story: [
        'Wenn eine Aufgabe zu groß wirkt, versprechen Sie sich nur 25 Minuten. Mehr nicht. Wenn der Timer klingelt, ruhen Sie 5 Minuten aus.',
        'Viele merken: Ist der Anfang gemacht, ist die Aufgabe viel leichter als gedacht.'
      ],
      steps: ['Drücken Sie das kleine ▶ neben einer Aufgabe – oder öffnen Sie den Tab „Timer“.', 'Arbeiten Sie an dieser einen Sache, bis es klingelt.', 'Machen Sie Pause: aufstehen, strecken, etwas trinken.'],
      example: 'Drücken Sie ▶ neben „Kisten sortieren“. 25 Minuten später haben Sie sich eine Tasse Tee verdient.',
      showMe: [{ route: '/timer', target: 'timer-start', title: 'Hier starten', text: 'Mit diesem großen Knopf starten Sie 25 Minuten Fokus.' }]
    },
    {
      id: 'sounds',
      category: 'focus',
      emoji: '🌧️',
      title: 'Ruhige Hintergrundgeräusche abspielen',
      keywords: 'klang klänge geräusch musik regen vögel ruhig entspannen hintergrund',
      story: ['Sanfte Geräusche wie Regen oder Vogelgezwitscher dämpfen den Lärm um Sie herum und helfen beim Ankommen.'],
      steps: ['Öffnen Sie den Tab „Klänge“.', 'Klicken Sie auf einen Klang, um ihn zu starten. Sie können mehrere mischen.', 'Mit dem Schieberegler machen Sie ihn lauter oder leiser.'],
      example: 'Regen und ein wenig Kaminfeuer – ein gemütlicher Nachmittag für den Papierkram.'
    },
    {
      id: 'topic',
      category: 'plan',
      emoji: '🗂️',
      title: 'Ein großes Thema mit allen Schritten zusammenhalten',
      keywords: 'thema gruppe großes projekt bahn schritte zusammen sammeln',
      story: [
        'Ein Thema ist wie eine beschriftete Kiste, etwa „Steuererklärung 2025“. Alles, was dazugehört, kommt in diese Kiste.',
        'Auf dem Board bekommt jedes Thema eine eigene Zeile, und der Tab „Themen“ zeigt, was heute bei jedem Thema ansteht.'
      ],
      steps: ['Öffnen Sie eine Aufgabe und suchen Sie das Feld „Thema“.', 'Wählen Sie ein Thema – oder „+ Neues Thema…“ und geben Sie einen Namen ein, wie bei einem Schlagwort.', 'Geben Sie den anderen Aufgaben dasselbe Thema. Ihre Unteraufgaben gehören automatisch dazu.', 'Öffnen Sie den Tab „Themen“, um jedes Thema und das Heutige zu sehen.'],
      example: 'Thema „Umzug“ mit den Schritten „Transporter buchen“, „Adresse bei der Bank ändern“, „Küche einpacken“.',
      showMe: [{ target: 'tab-topics', title: 'Themen', text: 'Alle Ihre Themen, Tag für Tag.' }]
    },
    {
      id: 'board',
      category: 'track',
      emoji: '🗃️',
      title: 'Meine Aufgaben als Karten auf einem Board sehen',
      keywords: 'kanban board karten spalten bahnen jira gruppieren status ziehen',
      story: [
        'Stellen Sie sich Klebezettel an einer Wand vor, in Spalten: „Zu erledigen“, „In Arbeit“, „Erledigt“. Wenn Sie etwas anfangen, wandert der Zettel weiter. Das ist ein Kanban-Board.',
        'Die Karten lassen sich auch nach Thema oder Projekt gruppieren – jedes bekommt eine eigene Zeile oder Spalte.'
      ],
      steps: ['Schalten Sie über Ihrer Liste von „Liste“ auf „Kanban“ um.', 'Ziehen Sie eine Karte in eine andere Spalte, um den Status zu ändern.', 'Mit „Gruppieren nach“ sortieren Sie die Karten nach Thema oder Projekt.'],
      example: 'Ziehen Sie „Brief schreiben“ von „Zu erledigen“ nach „In Arbeit“, wenn Sie sich zum Schreiben hinsetzen.',
      showMe: [{ route: '/list/all', target: 'view-mode', title: 'Ansicht wechseln', text: 'Klicken Sie auf „Kanban“, um Ihre Aufgaben als Karten zu sehen.' }]
    },
    {
      id: 'project',
      category: 'plan',
      emoji: '📁',
      title: 'Aufgaben für einen Lebensbereich zusammenhalten',
      keywords: 'projekt ordner bereich kategorie gruppe farbe',
      story: ['Projekte sind wie farbige Ordner: „Zuhause“, „Gesundheit“, „Jobsuche“. Ein kurzer Blick zeigt, wie weit Sie bei jedem sind.'],
      steps: ['Klicken Sie unten links auf „Projekt hinzufügen“ und geben Sie einen Namen ein.', 'Öffnen Sie eine Aufgabe und wählen Sie unter „Projekt“ das Projekt aus.', 'Klicken Sie links auf das Projekt, um nur seine Aufgaben zu sehen.'],
      example: 'Projekt „Garten“ mit „Samen kaufen“, „Zaun reparieren“, „Tomaten pflanzen“.'
    },
    {
      id: 'week',
      category: 'look',
      emoji: '📊',
      title: 'Auf meine Woche zurückblicken',
      keywords: 'woche zusammenfassung rückblick bericht fortschritt diagramm statistik',
      story: [
        'Am Ende der Woche tut es gut, kurz innezuhalten und zu sehen, was Sie geschafft haben – oft mehr, als es sich angefühlt hat.',
        'Der Tab „Woche“ sagt Ihnen in einfachen Worten, was erledigt ist, wohin die Zeit ging und was noch wartet.'
      ],
      steps: ['Öffnen Sie den Tab „Woche“.', 'Lesen Sie die kurze Zusammenfassung oben. Mit „Kopieren“ fügen Sie sie überall ein.', 'Mit „‹ Zurück“ sehen Sie frühere Wochen.'],
      example: '„Sie haben 6 Aufgaben erledigt … 2 Aufgaben warten – prüfen Sie die Nachfassungen vor nächster Woche.“',
      showMe: [{ target: 'tab-summary', title: 'Ihre Woche', text: 'Öffnen Sie diesen Tab für Ihren Wochenrückblick.' }]
    },
    {
      id: 'devices',
      category: 'devices',
      emoji: '📱',
      title: 'Auf Handy und Computer nutzen',
      keywords: 'handy smartphone computer installieren app synchronisieren google microsoft outlook hotmail onedrive geräte startbildschirm',
      story: [
        'Sie können die App wie jede andere App auf den Startbildschirm Ihres Handys legen. Wenn Sie sich mit Google oder Microsoft (Outlook, Hotmail, Arbeit oder Schule) anmelden, zeigen Handy und Computer dieselben Aufgaben.',
        'Ihre Aufgaben liegen in einem Ordner in Ihrem eigenen Google Drive oder OneDrive – niemand sonst kann sie sehen.'
      ],
      steps: [
        'Öffnen Sie auf dem Handy die Webadresse der App und wählen Sie „Zum Startbildschirm hinzufügen“ (Android: Menü ⋮; iPhone: Teilen-Knopf).',
        'Öffnen Sie die Einstellungen → Synchronisierung und melden Sie sich mit Google oder Microsoft an.',
        'Machen Sie dasselbe auf Ihren anderen Geräten.'
      ],
      example: 'Morgens am Computer eine Aufgabe eintragen – mittags ist sie auf Ihrem Handy.',
      showMe: [{ target: 'tab-settings', title: 'Einstellungen', text: 'Die Google-Synchronisierung finden Sie in den Einstellungen.' }]
    },
    {
      id: 'language',
      category: 'devices',
      emoji: '🌍',
      title: 'Die Sprache ändern',
      keywords: 'sprache deutsch englisch english language übersetzen',
      story: ['FocusForge spricht Deutsch und Englisch. Sie können jederzeit wechseln; sonst ändert sich nichts.'],
      steps: ['Öffnen Sie die „Einstellungen“.', 'Wählen Sie unter „Sprache“ Deutsch oder English.'],
      example: 'Wählen Sie „English“ – alle Knöpfe und Hilfetexte erscheinen auf Englisch.',
      showMe: [{ route: '/settings', target: 'settings-language', title: 'Sprache', text: 'Hier wählen Sie Ihre Sprache.' }]
    },
    {
      id: 'backup',
      category: 'devices',
      emoji: '💾',
      title: 'Eine Sicherung meiner Daten machen',
      keywords: 'sicherung backup exportieren speichern kopie daten wiederherstellen importieren datei sicher',
      story: ['Eine Sicherung ist eine Kopie all Ihrer Aufgaben in einer Datei – wie eine Fotokopie Ihres Notizbuchs. Gut zu haben, für alle Fälle.'],
      steps: ['Öffnen Sie die „Einstellungen“ und scrollen Sie zu „Ihre Daten“.', 'Drücken Sie „Sicherung (JSON)“ und bewahren Sie die Datei gut auf.', 'Zum Zurückholen nutzen Sie „Sicherung wiederherstellen“.'],
      example: 'Machen Sie einmal im Monat eine Sicherung und speichern Sie sie auf einem USB-Stick.'
    }
  ]
}
