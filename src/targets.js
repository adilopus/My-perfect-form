const ACTIVITY = { low: 1.2, light: 1.375, moderate: 1.55, high: 1.725 };

export function calculateTargets(profile) {
  const weight = Number(profile.weight);
  const height = Number(profile.height);
  const age = Number(profile.age);
  const sex = profile.sex;
  const activity = ACTIVITY[profile.activity];
  const pace = Number(profile.pace || 0.005);
  if (!Number.isFinite(weight) || weight < 35 || weight > 300) throw new RangeError("Вес должен быть от 35 до 300 кг.");
  if (!Number.isFinite(height) || height < 130 || height > 230) throw new RangeError("Рост должен быть от 130 до 230 см.");
  if (!Number.isInteger(age) || age < 18 || age > 100) throw new RangeError("Возраст должен быть от 18 до 100 лет.");
  if (!["male", "female"].includes(sex)) throw new TypeError("Выбери пол для расчёта формулы.");
  if (!activity) throw new TypeError("Выбери уровень активности.");
  if (![0.0025, 0.005, 0.0075].includes(pace)) throw new TypeError("Некорректный темп снижения веса.");

  // Mifflin–St Jeor: starting estimate, not a medical measurement.
  const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === "male" ? 5 : -161);
  const maintenance = bmr * activity;
  // Limit the planned deficit to 20% of estimated maintenance.
  const requestedDeficit = weight * pace * 7700 / 7;
  const deficit = Math.min(requestedDeficit, maintenance * 0.2);
  const calories = Math.round(maintenance - deficit);
  // Avoid scaling macro suggestions without limit at higher body weights.
  const macroReferenceWeight = Math.min(weight, 25 * (height / 100) ** 2);
  const protein = Math.round(macroReferenceWeight * 1.6);
  const fat = Math.round(macroReferenceWeight * 0.8);
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  return {
    bmr: Math.round(bmr),
    maintenance: Math.round(maintenance),
    calories,
    deficit: Math.round(deficit),
    protein,
    fat,
    macroReferenceWeight: Math.round(macroReferenceWeight * 10) / 10,
    carbs,
    weeklyRateKg: Math.round((deficit * 7 / 7700) * 100) / 100,
    paceCapped: requestedDeficit > maintenance * 0.2
  };
}
