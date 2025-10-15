const fs = require('fs');

// Helper: Convert large value from string in given base to BigInt
function parseValueBigInt(base, value) {
  const digits = '0123456789abcdefghijklmnopqrstuvwxyz';
  if (typeof base !== 'number' || base < 2 || base > digits.length) {
    throw new Error(`Invalid base: ${base}`);
  }
  let result = 0n;
  let bigBase = BigInt(base);
  value = String(value).toLowerCase();

  for (let char of value) {
    let digit = BigInt(digits.indexOf(char));
    if (digit < 0n || digit >= bigBase) {
      throw new Error(`Invalid digit '${char}' for base ${base}`);
    }
    result = result * bigBase + digit;
  }
  return result;
}

// Extended Euclidean Algorithm for modular inverse (BigInt only)
function modInverse(a, m) {
  let m0 = m, x0 = 0n, x1 = 1n;
  if (m === 1n) return 0n;
  while (a > 1n) {
    let q = a / m;
    [a, m] = [m, a % m];
    [x0, x1] = [x1 - q * x0, x0];
  }
  if (x1 < 0n) x1 += m0;
  return x1;
}

// Secure Lagrange interpolation with all x, y as BigInt
function lagrangeInterpolateBigInt(xPoints, yPoints, targetX, primeMod) {
  let total = 0n;
  const n = xPoints.length;
  for (let i = 0; i < n; i++) {
    let xi = xPoints[i]; // BigInt
    let yi = yPoints[i]; // BigInt
    let term = yi;
    for (let j = 0; j < n; j++) {
      if (i !== j) {
        let xj = xPoints[j];
        let num = (BigInt(targetX) - xj + primeMod) % primeMod;
        let den = (xi - xj + primeMod) % primeMod;
        term = (term * num % primeMod) * modInverse(den, primeMod) % primeMod;
      }
    }
    total = (total + term) % primeMod;
  }
  return total;
}

// Main: Load JSON, prepare points as BigInt, recover secret
function recoverSecretFromFile(filename) {
  const data = JSON.parse(fs.readFileSync(filename, 'utf8'));
  if (!data.keys) throw new Error('Missing keys in JSON');
  const n = BigInt(data.keys.n);
  const k = BigInt(data.keys.k);

  const indices = Object.keys(data)
    .filter(key => key !== 'keys')
    .sort((a, b) => {
      const bigA = BigInt(a);
      const bigB = BigInt(b);
      if (bigA < bigB) return -1;
      if (bigA > bigB) return 1;
      return 0;
    })
    .slice(0, Number(k)); // slice requires Number, not BigInt

  const xPoints = [];
  const yPoints = [];

  indices.forEach(key => {
    const base = parseInt(data[key].base, 10);
    const value = data[key].value;
    xPoints.push(BigInt(key)); // all indices as BigInt
    yPoints.push(parseValueBigInt(base, value));
  });

  // Use a strong, safely-large prime modulus (as BigInt)
  const PRIME = 2n ** 521n - 1n;

  const recoveredC = lagrangeInterpolateBigInt(xPoints, yPoints, 0n, PRIME);

  console.log('Used share indices (BigInt):', xPoints.map(v => v.toString()));
  console.log('Decoded shares (BigInt):', yPoints.map(v => v.toString()));
  console.log('Recovered secret (constant term c):', recoveredC.toString());
}

// Usage: node recoverSecret.js test.json
const filename = process.argv[2] || 'test.json';
recoverSecretFromFile(filename);
