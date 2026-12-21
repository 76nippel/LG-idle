// Zentrale Spielkonstanten. Balancing hier anpassen.
window.LG = window.LG || {};
LG.config = {
  saveKey: 'lgrr-idle-save-v1',
  autosaveSec: 10,
  offlineBaseHours: 8,       // so lange läuft das Training ohne Flutlicht-Upgrade offline weiter
  offlineHoursPerLight: 4,   // + Stunden je Flutlicht-Stufe
  costGrowth: 1.15,          // Kostensteigerung je Gebäudestufe
  levelMilestones: [10, 25, 50, 100, 200], // ab diesen Stufen verdoppelt sich die Leistung eines Gebäudes
  teamLevelBonus: 0.02,      // +2 % Leistung je Team-Level
  goalBonus: 0.10,           // +10 % Leistung je erreichtem Ziel
  cheerBoostSec: 4,
  dailyMinutes: 15,          // tägliche Belohnung: Minuten Teamleistung je Serientag (max. 7 Tage)
  charCostGrowth: 1.18,      // Kostensteigerung je Trainingsstufe eines Charakters
  sameRarityFactor: 3,       // jeder weitere Charakter derselben Seltenheit kostet so viel mal mehr
  prestigeBonus: 0.01        // +1 % Leistung je Prestigepunkt aus Wettkämpfen
};
