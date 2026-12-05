export function parseWorkoutEntry(text, date = new Date().toISOString()) {
  const title = String(text || "").trim();
  if (!title) throw new Error("Описание тренировки не может быть пустым.");
  const normalized = title.toLowerCase().replace(/ё/g, "е");
  const durationMatch = normalized.match(/(\d+(?:[.,]\d+)?)\s*(?:мин(?:ут(?:ы|у)?)?|час(?:а|ов)?|ч\b)/i);
  let duration = null;
  if (durationMatch) {
    const value = Number(durationMatch[1].replace(",", "."));
    duration = /час|\bч\b/.test(durationMatch[0]) ? Math.round(value * 60) : Math.round(value);
    if (!Number.isFinite(duration) || duration <= 0 || duration > 1440) duration = null;
  }
  const sets = [...normalized.matchAll(/(\d+)\s*(?:подход(?:а|ов)?|сет(?:а|ов)?)\D{0,35}?(?:по\s*)?(\d+)\s*(?:раз(?:а)?|повтор(?:ений|а|ов)?)?/gi)];
  const exercises = sets.map(match => {
    const before = normalized.slice(Math.max(0, match.index - 55), match.index).trim();
    const weightMatch = (normalized.slice(match.index, match.index + 100) + " " + before).match(/(\d+(?:[.,]\d+)?)\s*кг/i);
    return { sets: Number(match[1]), reps: Number(match[2]), weightKg: weightMatch ? Number(weightMatch[1].replace(",", ".")) : null };
  }).filter(x => x.sets > 0 && x.sets <= 100 && x.reps > 0 && x.reps <= 500);
  let kind = "Другая активность";
  if (/прогул|ходьб|пешком/.test(normalized)) kind = "Прогулка";
  else if (/гантел|штанг|силов|отжиман|приседан|тяг[аи]/.test(normalized)) kind = "Силовая тренировка";
  else if (/бег|пробеж/.test(normalized)) kind = "Бег";
  else if (/велосипед|велотрен/.test(normalized)) kind = "Велотренировка";
  return { id: String(Date.now()) + "-" + Math.random().toString(36).slice(2, 7), date, title, kind, duration, exercises };
}
