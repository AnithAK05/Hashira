const fs = require('fs');

// Helper: Convert very large value from given base string to BigInt decimal
function parseValueBigInt(base, value) {
  const digits = '0123456789abcdefghijklmnopqrstuvwxyz';
  let result = 0n;
  let bigBase = BigInt(base);
  value = value.toLowerCase();

  for (let char of value) {
    let digit = BigInt(digits.indexOf(char));
    if (digit < 0n) throw new Error(`Invalid digit '${char}' for base ${base}`);
    result = result * bigBase + digit;
  }
  return result;
}

// Extended Euclidean Algorithm to compute modular inverse
function modInverse(a, m) {
  let m0 = m;
  let [x0, x1] = [0n, 1n];
  if (m === 1n) return 0n;

  while (a > 1n) {
    let q = a / m;
    [a, m] = [m, a % m];
    [x0, x1] = [x1 - q * x0, x0];
  }

  if (x1 < 0n) x1 += m0;
  return x1;
}

// Lagrange interpolation in BigInt
function lagrangeInterpolateBigInt(xPoints, yPoints, targetX, primeMod) {
  let total = 0n;
  const n = xPoints.length;

  for (let i = 0; i < n; i++) {
    let xi = BigInt(xPoints[i]);
    let yi = yPoints[i];
    let term = yi;

    for (let j = 0; j < n; j++) {
      if (i !== j) {
        let xj = BigInt(xPoints[j]);
        let num = (BigInt(targetX) - xj + primeMod) % primeMod;
        let den = (xi - xj + primeMod) % primeMod;
        term = (term * num % primeMod) * modInverse(den, primeMod) % primeMod;
      }
    }
    total = (total + term) % primeMod;
  }
  return total;
}

// Main: Load JSON, prepare points, recover secret
function recoverSecretFromFile(filename) {
  const data = JSON.parse(fs.readFileSync(filename, 'utf8'));
  const n = data.keys.n;
  const k = data.keys.k;

  const indices = Object.keys(data)
    .filter(key => key !== 'keys')
    .sort((a, b) => parseInt(a) - parseInt(b))
    .slice(0, k);

  const xPoints = [];
  const yPoints = [];

  indices.forEach(key => {
    const base = parseInt(data[key].base, 10);
    const value = data[key].value;
    xPoints.push(parseInt(key));
    yPoints.push(parseValueBigInt(base, value));
  });

  // Use a very large prime modulus (bigger than any yPoint)
  const PRIME = 2n ** 521n - 1n; // a safe prime (huge!)

  const recoveredC = lagrangeInterpolateBigInt(xPoints, yPoints, 0, PRIME);

  console.log('Used share indices:', xPoints);
  console.log('Decoded shares:', yPoints.map(v => v.toString()));
  console.log('Recovered secret (constant term c):', recoveredC.toString());
}

// Usage: node recoverSecret.js test.json
const filename = process.argv[2] || 'test.json';
recoverSecretFromFile(filename);
