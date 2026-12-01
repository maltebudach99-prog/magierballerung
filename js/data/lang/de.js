// Deutsche Texte (Standardsprache und Rückfall für alle anderen Sprachen).
// Schlüssel: bereich.name. Platzhalter {name}; Mehrzahl als { one, other } mit vars.count.
// Nur Anzeige-Texte – IDs und Speicherschlüssel bleiben im Code bzw. in den Datendateien.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  G.langData = G.langData || {};

  G.langData.de = {
    // ----- HUD -----
    'hud.level': 'Stufe {level}',
    'hud.levelPrestige': '🔱{prestige} · Stufe {level}',
    'hud.glueglue': '{amount} Glüglü',
    'hud.xp': 'XP {xp} / {need}',
    'hud.poisoned': 'Vergiftet ({seconds} s)',
    'hud.slowed': 'Verlangsamt ({seconds} s)',
    'hud.hp': 'Leben {hp} / {max}',
    'hud.mana': 'Mana {mana} / {max}',
    'hud.talentPoints': { one: '{count} Talentpunkt frei – [K] Talente', other: '{count} Talentpunkte frei – [K] Talente' },
    'hud.inventory': '🎒 {count}/{capacity} [I]',
    'hud.inventoryFull': '🎒 {count}/{capacity} [I] – voll!',
    'hud.quests': 'QUESTS [J]',
    'hud.questMinutes': '{progress}/{target} Min.',

    // ----- Wellenanzeige -----
    'wave.title': 'Welle {wave}',
    'wave.countdown': 'Start in {seconds} …',
    'wave.remaining': 'Gegner übrig: {count}',
    'wave.bossEnraged': '{name} – wütend!',

    // ----- Einblendungen (Banner) -----
    'banner.mimoFound': '✦ MIMO-Fund! ✦',
    'banner.legendaryFound': 'Legendärer Fund!',
    'banner.recipe': 'Neues Rezept entdeckt!',
    'banner.recipeSub': '{icon} {name} – Crafting mit [H]',
    'banner.mimoCrafted': '✦ MIMO geschmiedet! ✦',
    'banner.bossEnraged': '{name} ist wütend!',
    'banner.bossEnragedSub': 'Neue Angriffe – pass auf!',
    'banner.bossIntro': 'Endboss · {world}',
    'banner.bossDefeated': '{name} besiegt!',
    'banner.bossDefeatedSub': 'Trophäe: +{hp} % Leben, +{damage} % Schaden (dauerhaft)',
    'banner.firstWin': 'Erstsieg in {world}!',
    'banner.firstWinSub': '+{glueglue} Glüglü und ein besonderes Item',
    'banner.bossTalent': '+1 Talentpunkt!',
    'banner.bossTalentSub': 'Erster Sieg über {name} – verteilen mit [K]',
    'banner.companion': 'Neuer Begleiter!',
    'banner.companionSub': '{icon} {name} – ansehen mit [C]',
    'banner.waveBoss': 'Endboss: {name}!',
    'banner.waveMiniboss': 'Mini-Boss: {name}',
    'banner.waveFirst': 'Überlebe!',
    'banner.waveCount': '{count} Gegner',
    'banner.waveDone': 'Welle {wave} geschafft!',
    'banner.waveDoneSub': '+{percent} % Leben',
    'banner.worldUnlocked': 'Neue Welt freigeschaltet!',
    'banner.worldUnlockedSub': '{icon} {name} – Weltkarte mit [M]',
    'banner.worldSwitchSub': 'Welle {wave} · Boss: {boss}',
    'banner.secret': '🏆 Geheimer Erfolg!',
    'banner.challenge': 'Herausforderung geschafft!',
    'banner.questSub': '{name} – {reward}',
    'banner.prestige': '🔱 Prestige {level}!',
    'banner.prestigeSub': '+{points} Prestige-Punkte – Boni mit [P] kaufen',
    'banner.prestigeTitle': 'Neuer Prestige-Titel!',
    'banner.prestigeTitleSub': '„{title}“',
    'banner.levelUp': 'Stufe {level}!',
    'banner.levelUpSub': '+{hp} % Leben, +{damage} % Schaden',
    'banner.levelUpTalents': { one: ', +{count} Talentpunkt', other: ', +{count} Talentpunkte' },
    'banner.newAbility': 'Neue Fähigkeit!',
    'banner.newAbilitySub': '{icon} {name} – Plätze mit [K]',
    'banner.rankUp': '{icon} {name}: Rang {rank}',
    'banner.rankUpDefault': 'Stärker geworden',

    // ----- Kurzmeldungen (Toasts) und Niederlage -----
    'toast.questDone': '{kind} abgeschlossen: {name} ({reward})',
    'quest.kindDaily': 'Tagesquest',
    'quest.kindWeekly': 'Wochenquest',
    'quest.kindChallenge': 'Herausforderung',
    'quest.kindSecret': 'Geheimer Erfolg',
    'toast.classChosen': 'Du spielst jetzt als {name}.',
    'toast.autosaved': 'Automatisch gespeichert.',
    'toast.loaded': 'Spielstand geladen.',
    'toast.migrated': 'Spielstand von Format {version} aktualisiert.',
    'toast.newGame': 'Neues Spiel gestartet.',
    'defeat.text': 'Du bist in Welle {wave} gefallen. Höchste geschaffte Welle: {best}.',

    // ----- Meldungen im Kampf (über der Spielfigur) -----
    'msg.noMana': 'Kein Mana!',
    'msg.dodged': 'Ausgewichen!',
    'msg.blocked': 'Abgewehrt!',
    'msg.lastStand': 'Letzter Widerstand!',
    'msg.noTarget': 'Kein Ziel in Reichweite',
    'msg.noServantsToSacrifice': 'Keine Diener zum Opfern',
    'msg.beastMissing': 'Deine Bestie ist nicht da.',
    'msg.noServantsLonely': 'Keine Diener (Einsamer Schatten)',
    'msg.tooManyAllies': 'Zu viele Verbündete gleichzeitig',
    'msg.inventoryFull': 'Inventar voll!',
    'pickup.glueglue': '+{amount} Glüglü',
    'pickup.mana': '+{amount} Mana',
    'pickup.material': '+{count} {name}',
  };
})();
