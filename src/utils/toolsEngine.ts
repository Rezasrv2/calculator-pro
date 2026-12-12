// Deterministic engines for all specialized tools:
// Unit Converter, Finance, Statistics, Primes/Bases, Geometry, Physics/Engineering, Date/Jalali, BMI

export type UnitCategory =
  | 'length'
  | 'mass'
  | 'volume'
  | 'temperature'
  | 'speed'
  | 'pressure'
  | 'energy'
  | 'power'
  | 'area';

export interface UnitDefinition {
  id: string;
  label: string;
  toBase: (v: number) => number;
  fromBase: (v: number) => number;
}

export const UNIT_CATALOG: Record<UnitCategory, UnitDefinition[]> = {
  length: [
    { id: 'm', label: 'Meter (m)', toBase: (v) => v, fromBase: (v) => v },
    { id: 'km', label: 'Kilometer (km)', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    { id: 'cm', label: 'Centimeter (cm)', toBase: (v) => v / 100, fromBase: (v) => v * 100 },
    { id: 'mm', label: 'Millimeter (mm)', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
    { id: 'mi', label: 'Mile (mi)', toBase: (v) => v * 1609.344, fromBase: (v) => v / 1609.344 },
    { id: 'ft', label: 'Foot (ft)', toBase: (v) => v * 0.3048, fromBase: (v) => v / 0.3048 },
    { id: 'in', label: 'Inch (in)', toBase: (v) => v * 0.0254, fromBase: (v) => v / 0.0254 },
  ],
  mass: [
    { id: 'kg', label: 'Kilogram (kg)', toBase: (v) => v, fromBase: (v) => v },
    { id: 'g', label: 'Gram (g)', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
    { id: 'mg', label: 'Milligram (mg)', toBase: (v) => v / 1e6, fromBase: (v) => v * 1e6 },
    { id: 't', label: 'Metric Ton (t)', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    { id: 'lb', label: 'Pound (lb)', toBase: (v) => v * 0.45359237, fromBase: (v) => v / 0.45359237 },
    { id: 'oz', label: 'Ounce (oz)', toBase: (v) => v * 0.0283495231, fromBase: (v) => v / 0.0283495231 },
  ],
  volume: [
    { id: 'L', label: 'Liter (L)', toBase: (v) => v, fromBase: (v) => v },
    { id: 'mL', label: 'Milliliter (mL)', toBase: (v) => v / 1000, fromBase: (v) => v * 1000 },
    { id: 'm3', label: 'Cubic Meter (m³)', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    { id: 'gal', label: 'US Gallon (gal)', toBase: (v) => v * 3.785411784, fromBase: (v) => v / 3.785411784 },
  ],
  temperature: [
    { id: 'C', label: 'Celsius (°C)', toBase: (v) => v, fromBase: (v) => v },
    { id: 'F', label: 'Fahrenheit (°F)', toBase: (v) => (v - 32) * (5 / 9), fromBase: (v) => v * (9 / 5) + 32 },
    { id: 'K', label: 'Kelvin (K)', toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
  ],
  speed: [
    { id: 'm/s', label: 'm/s', toBase: (v) => v, fromBase: (v) => v },
    { id: 'km/h', label: 'km/h', toBase: (v) => v / 3.6, fromBase: (v) => v * 3.6 },
    { id: 'mph', label: 'mph', toBase: (v) => v * 0.44704, fromBase: (v) => v / 0.44704 },
    { id: 'kn', label: 'Knot (kn)', toBase: (v) => v * 0.514444, fromBase: (v) => v / 0.514444 },
  ],
  pressure: [
    { id: 'Pa', label: 'Pascal (Pa)', toBase: (v) => v, fromBase: (v) => v },
    { id: 'kPa', label: 'Kilopascal (kPa)', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    { id: 'bar', label: 'Bar', toBase: (v) => v * 1e5, fromBase: (v) => v / 1e5 },
    { id: 'atm', label: 'Atmosphere (atm)', toBase: (v) => v * 101325, fromBase: (v) => v / 101325 },
    { id: 'psi', label: 'PSI', toBase: (v) => v * 6894.757, fromBase: (v) => v / 6894.757 },
  ],
  energy: [
    { id: 'J', label: 'Joule (J)', toBase: (v) => v, fromBase: (v) => v },
    { id: 'kJ', label: 'Kilojoule (kJ)', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    { id: 'cal', label: 'Calorie (cal)', toBase: (v) => v * 4.184, fromBase: (v) => v / 4.184 },
    { id: 'kWh', label: 'Kilowatt-hour (kWh)', toBase: (v) => v * 3.6e6, fromBase: (v) => v / 3.6e6 },
    { id: 'eV', label: 'Electronvolt (eV)', toBase: (v) => v * 1.602176634e-19, fromBase: (v) => v / 1.602176634e-19 },
  ],
  power: [
    { id: 'W', label: 'Watt (W)', toBase: (v) => v, fromBase: (v) => v },
    { id: 'kW', label: 'Kilowatt (kW)', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
    { id: 'hp', label: 'Horsepower (hp)', toBase: (v) => v * 745.7, fromBase: (v) => v / 745.7 },
  ],
  area: [
    { id: 'm2', label: 'Square Meter (m²)', toBase: (v) => v, fromBase: (v) => v },
    { id: 'km2', label: 'Square Km (km²)', toBase: (v) => v * 1e6, fromBase: (v) => v / 1e6 },
    { id: 'ha', label: 'Hectare (ha)', toBase: (v) => v * 1e4, fromBase: (v) => v / 1e4 },
    { id: 'ft2', label: 'Square Foot (ft²)', toBase: (v) => v * 0.09290304, fromBase: (v) => v / 0.09290304 },
  ],
};

export function convertUnit(
  category: UnitCategory,
  value: number,
  fromId: string,
  toId: string
): number {
  const list = UNIT_CATALOG[category];
  const fromUnit = list.find((u) => u.id === fromId);
  const toUnit = list.find((u) => u.id === toId);
  if (!fromUnit || !toUnit) throw new Error('Invalid unit');
  const baseVal = fromUnit.toBase(value);
  return Number(toUnit.fromBase(baseVal).toPrecision(12));
}

// ---------- FINANCE ----------

export function computeCompoundInterest(
  principal: number,
  annualRatePct: number,
  years: number,
  compoundsPerYear = 12
) {
  const r = annualRatePct / 100;
  const amount = principal * Math.pow(1 + r / compoundsPerYear, compoundsPerYear * years);
  const interest = amount - principal;
  return {
    finalAmount: Number(amount.toFixed(2)),
    totalInterest: Number(interest.toFixed(2)),
  };
}

export function computeLoanInstallment(
  principal: number,
  annualRatePct: number,
  months: number
) {
  if (months <= 0) throw new Error('Months must be > 0');
  const monthlyRate = annualRatePct / 100 / 12;
  if (monthlyRate === 0) {
    return {
      monthlyPayment: Number((principal / months).toFixed(2)),
      totalPayment: Number(principal.toFixed(2)),
      totalInterest: 0,
    };
  }
  const factor = Math.pow(1 + monthlyRate, months);
  const payment = (principal * monthlyRate * factor) / (factor - 1);
  const totalPayment = payment * months;
  return {
    monthlyPayment: Number(payment.toFixed(2)),
    totalPayment: Number(totalPayment.toFixed(2)),
    totalInterest: Number((totalPayment - principal).toFixed(2)),
  };
}

// ---------- STATISTICS & REGRESSION ----------

export function computeStatistics(data: number[]) {
  if (data.length === 0) throw new Error('Dataset cannot be empty');
  const sorted = [...data].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const median = n % 2 === 1 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;

  const freq = new Map<number, number>();
  let maxFreq = 0;
  for (const v of sorted) {
    const f = (freq.get(v) ?? 0) + 1;
    freq.set(v, f);
    if (f > maxFreq) maxFreq = f;
  }
  const modes = maxFreq > 1 ? [...freq.entries()].filter(([, f]) => f === maxFreq).map(([v]) => v) : [];

  const sqDiff = sorted.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0);
  const popVar = sqDiff / n;
  const sampleVar = n > 1 ? sqDiff / (n - 1) : 0;

  return {
    count: n,
    sum: Number(sum.toFixed(6)),
    min: sorted[0],
    max: sorted[n - 1],
    mean: Number(mean.toFixed(6)),
    median: Number(median.toFixed(6)),
    modes,
    popStdDev: Number(Math.sqrt(popVar).toFixed(6)),
    sampleStdDev: Number(Math.sqrt(sampleVar).toFixed(6)),
    variance: Number(sampleVar.toFixed(6)),
  };
}

export function computeLinearRegression(points: Array<{ x: number; y: number }>) {
  const n = points.length;
  if (n < 2) throw new Error('At least 2 (x, y) points are required');
  let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
    sxx += p.x * p.x;
    sxy += p.x * p.y;
    syy += p.y * p.y;
  }
  const denom = n * sxx - sx * sx;
  if (Math.abs(denom) < 1e-12) throw new Error('Vertical line (undefined slope)');
  const slope = (n * sxy - sx * sy) / denom;
  const intercept = (sy - slope * sx) / n;
  const rDenom = Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
  const r = rDenom === 0 ? 1 : (n * sxy - sx * sy) / rDenom;
  return {
    slope: Number(slope.toFixed(6)),
    intercept: Number(intercept.toFixed(6)),
    rSquared: Number((r * r).toFixed(6)),
    equation: `y = ${Number(slope.toFixed(4))}x ${intercept >= 0 ? '+' : '-'} ${Math.abs(Number(intercept.toFixed(4)))}`,
  };
}

// ---------- NUMBER THEORY & BASE CONVERSION ----------

export function isPrime(n: number): boolean {
  const num = Math.floor(n);
  if (num < 2) return false;
  if (num === 2 || num === 3) return true;
  if (num % 2 === 0 || num % 3 === 0) return false;
  for (let i = 5; i * i <= num; i += 6) {
    if (num % i === 0 || num % (i + 2) === 0) return false;
  }
  return true;
}

export function primeFactorization(n: number): number[] {
  let num = Math.floor(Math.abs(n));
  if (num < 2) return [];
  const factors: number[] = [];
  while (num % 2 === 0) {
    factors.push(2);
    num /= 2;
  }
  let d = 3;
  while (d * d <= num) {
    while (num % d === 0) {
      factors.push(d);
      num /= d;
    }
    d += 2;
  }
  if (num > 1) factors.push(num);
  return factors;
}

export function gcdNumber(a: number, b: number): number {
  let x = Math.abs(Math.floor(a));
  let y = Math.abs(Math.floor(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export function lcmNumber(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs(Math.floor(a) * Math.floor(b)) / gcdNumber(a, b);
}

export function convertBase(value: string, fromBase: 2 | 8 | 10 | 16) {
  const clean = value.trim();
  const parsed = parseInt(clean, fromBase);
  if (Number.isNaN(parsed)) throw new Error('Invalid number for selected base');
  return {
    bin: parsed.toString(2),
    oct: parsed.toString(8),
    dec: parsed.toString(10),
    hex: parsed.toString(16).toUpperCase(),
  };
}

// ---------- GEOMETRY & TRIGONOMETRY ----------

export function computeCircle(radius: number) {
  return {
    area: Number((Math.PI * radius * radius).toFixed(6)),
    circumference: Number((2 * Math.PI * radius).toFixed(6)),
    diameter: Number((2 * radius).toFixed(6)),
  };
}

export function computeSphere(radius: number) {
  return {
    volume: Number(((4 / 3) * Math.PI * Math.pow(radius, 3)).toFixed(6)),
    surfaceArea: Number((4 * Math.PI * radius * radius).toFixed(6)),
  };
}

export function computeCylinder(radius: number, height: number) {
  return {
    volume: Number((Math.PI * radius * radius * height).toFixed(6)),
    surfaceArea: Number((2 * Math.PI * radius * (radius + height)).toFixed(6)),
  };
}

export function computeCone(radius: number, height: number) {
  const slant = Math.sqrt(radius * radius + height * height);
  return {
    volume: Number(((1 / 3) * Math.PI * radius * radius * height).toFixed(6)),
    surfaceArea: Number((Math.PI * radius * (radius + slant)).toFixed(6)),
    slantHeight: Number(slant.toFixed(6)),
  };
}

export function computePythagorean(a: number, b: number) {
  const c = Math.sqrt(a * a + b * b);
  const angleA = (Math.atan2(a, b) * 180) / Math.PI;
  const angleB = 90 - angleA;
  return {
    hypotenuse: Number(c.toFixed(6)),
    area: Number((0.5 * a * b).toFixed(6)),
    angleADeg: Number(angleA.toFixed(4)),
    angleBDeg: Number(angleB.toFixed(4)),
  };
}

export function computeVector3D(a: [number, number, number], b: [number, number, number]) {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross: [number, number, number] = [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const magA = Math.hypot(...a);
  const magB = Math.hypot(...b);
  const angleDeg =
    magA > 0 && magB > 0
      ? (Math.acos(Math.max(-1, Math.min(1, dot / (magA * magB)))) * 180) / Math.PI
      : 0;
  return {
    dot: Number(dot.toFixed(6)),
    cross: cross.map((v) => Number(v.toFixed(6))) as [number, number, number],
    magA: Number(magA.toFixed(6)),
    magB: Number(magB.toFixed(6)),
    angleDeg: Number(angleDeg.toFixed(4)),
  };
}

// ---------- BMI ----------

export function computeBMI(weightKg: number, heightCm: number) {
  if (heightCm <= 0 || weightKg <= 0) throw new Error('Weight and height must be positive');
  const hM = heightCm / 100;
  const bmi = weightKg / (hM * hM);
  let category = 'Normal';
  if (bmi < 18.5) category = 'Underweight';
  else if (bmi < 25) category = 'Normal';
  else if (bmi < 30) category = 'Overweight';
  else category = 'Obese';

  return {
    bmi: Number(bmi.toFixed(2)),
    category,
    idealMinKg: Number((18.5 * hM * hM).toFixed(1)),
    idealMaxKg: Number((24.9 * hM * hM).toFixed(1)),
  };
}

// ---------- PHYSICS & ENGINEERING ----------

export function computePhysicsMechanics(massKg: number, velocityMs: number, accelMs2: number, heightM: number) {
  const g = 9.80665;
  return {
    forceN: Number((massKg * accelMs2).toFixed(4)),
    kineticEnergyJ: Number((0.5 * massKg * velocityMs * velocityMs).toFixed(4)),
    potentialEnergyJ: Number((massKg * g * heightM).toFixed(4)),
    momentumKgMs: Number((massKg * velocityMs).toFixed(4)),
  };
}

export function computeOhmsLaw(voltageV: number, currentA: number) {
  if (currentA === 0) throw new Error('Current cannot be zero for resistance');
  return {
    resistanceOhm: Number((voltageV / currentA).toFixed(6)),
    powerWatt: Number((voltageV * currentA).toFixed(6)),
  };
}

export function computeIdealGasPressure(molesN: number, tempKelvin: number, volumeM3: number) {
  if (volumeM3 <= 0) throw new Error('Volume must be > 0');
  const R = 8.314462618;
  const pressurePa = (molesN * R * tempKelvin) / volumeM3;
  return {
    pressurePa: Number(pressurePa.toFixed(2)),
    pressureAtm: Number((pressurePa / 101325).toFixed(5)),
  };
}

// ---------- DATE & JALALI CONVERSION ----------

export function gregorianToJalali(gy: number, gm: number, gd: number): [number, number, number] {
  const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) +
    gd +
    gdm[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return [jy, jm, jd];
}
