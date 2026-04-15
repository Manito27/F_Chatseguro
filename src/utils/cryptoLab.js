// Pequeno laboratório criptográfico para o protótipo.
// Implementa RSA 1024, Diffie-Hellman (prime 2048, expoente 128 bits),
// hash SHA-256 / SHA-512 / SHA3-512 (implementação mínima),
// cifragem híbrida estilo PGP (AES-GCM + RSA-OAEP) e PKI simulada.

const encoder = new TextEncoder();
const DECODER = new TextDecoder();
const WORD_MASK = 0xffffffffffffffffn;

// ------------------------- Helpers -------------------------
const toHex = buffer =>
  Array.from(new Uint8Array(buffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');

const toBase64 = buffer => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
};

const fromHex = hex => {
  const clean = hex.replace(/[^0-9a-f]/gi, '');
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
  }
  return bytes;
};

const randomBigInt = bits => {
  const bytes = new Uint8Array(Math.ceil(bits / 8));
  crypto.getRandomValues(bytes);
  // força bit mais significativo para evitar expoente zero
  bytes[0] |= 0x80;
  return bytes.reduce((acc, b) => (acc << 8n) + BigInt(b), 0n);
};

const powMod = (base, exp, mod) => {
  let result = 1n;
  let b = base % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return result;
};

// ------------------------- SHA3-512 (Keccak-f[1600]) -------------------------
// Pequena implementação baseada em especificação FIPS 202.
const ROT = (x, n) => ((x << BigInt(n)) | (x >> BigInt(64 - n))) & WORD_MASK;

const R_OFFSETS = [
  [0, 36, 3, 41, 18],
  [1, 44, 10, 45, 2],
  [62, 6, 43, 15, 61],
  [28, 55, 25, 21, 56],
  [27, 20, 39, 8, 14],
];

const RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];

const keccakF = state => {
  const B = new Array(25).fill(0n);
  for (let round = 0; round < 24; round++) {
    // Theta
    const C = new Array(5).fill(0n);
    for (let x = 0; x < 5; x++) {
      C[x] = state[x] ^ state[x + 5] ^ state[x + 10] ^ state[x + 15] ^ state[x + 20];
    }
    const D = new Array(5).fill(0n);
    for (let x = 0; x < 5; x++) {
      D[x] = C[(x + 4) % 5] ^ ROT(C[(x + 1) % 5], 1);
    }
    for (let i = 0; i < 25; i++) state[i] ^= D[i % 5];

    // Rho & Pi
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        const offset = R_OFFSETS[y][x];
        B[y + 5 * ((2 * x + 3 * y) % 5)] = ROT(state[x + 5 * y], offset);
      }
    }

    // Chi
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        state[x + 5 * y] =
          B[x + 5 * y] ^ ((~B[(x + 1) % 5 + 5 * y]) & B[(x + 2) % 5 + 5 * y]);
      }
    }

    // Iota
    state[0] ^= RC[round];
  }
};

const sha3_512 = input => {
  const rate = 72; // bytes
  const state = new Array(25).fill(0n);
  const message = typeof input === 'string' ? encoder.encode(input) : new Uint8Array(input);

  const absorbBlock = block => {
    for (let i = 0; i < rate / 8; i++) {
      let lane = 0n;
      for (let j = 0; j < 8; j++) {
        lane |= BigInt(block[i * 8 + j] || 0) << (8n * BigInt(j));
      }
      state[i] ^= lane;
    }
    keccakF(state);
  };

  let offset = 0;
  while (offset + rate <= message.length) {
    absorbBlock(message.subarray(offset, offset + rate));
    offset += rate;
  }

  const block = new Uint8Array(rate).fill(0);
  block.set(message.subarray(offset));
  block[message.length - offset] = 0x06;
  block[rate - 1] |= 0x80;
  absorbBlock(block);

  const out = new Uint8Array(64);
  let outIdx = 0;
  while (outIdx < 64) {
    for (let i = 0; i < rate / 8 && outIdx < 64; i++) {
      const lane = state[i];
      for (let j = 0; j < 8 && outIdx < 64; j++) {
        out[outIdx++] = Number((lane >> (8n * BigInt(j))) & 0xffn);
      }
    }
    if (outIdx < 64) keccakF(state);
  }
  return out;
};

// ------------------------- High level ops -------------------------
export const generateRSA1024 = async () => {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 1024,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt', 'wrapKey', 'unwrapKey']
  );

  const publicKeySpki = await crypto.subtle.exportKey('spki', keyPair.publicKey);
  const privateKeyPkcs8 = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey);

  return {
    keyPair,
    publicKeyBase64: toBase64(publicKeySpki),
    privateKeyBase64: toBase64(privateKeyPkcs8),
  };
};

export const signWithRSA = async (privateKeyPkcs8Base64, data) => {
  const key = await crypto.subtle.importKey(
    'pkcs8',
    Uint8Array.from(atob(privateKeyPkcs8Base64), c => c.charCodeAt(0)),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    true,
    ['sign']
  );
  const signature = await crypto.subtle.sign({ name: 'RSASSA-PKCS1-v1_5' }, key, encoder.encode(data));
  return toBase64(signature);
};

export const computeHashes = async text => {
  const data = encoder.encode(text);
  const [sha256, sha512] = await Promise.all([
    crypto.subtle.digest('SHA-256', data),
    crypto.subtle.digest('SHA-512', data),
  ]);

  const sha3 = sha3_512(data);

  return {
    sha256: toHex(sha256),
    sha512: toHex(sha512),
    sha3_512: toHex(sha3),
  };
};

// RFC 3526 grupo 14 (2048 bits)
const DH_P_HEX =
  'FFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD129024E088A67CC74020BBEA63B139B22514A08798E3404DD' +
  'EF9519B3CD3A431B302B0A6DF25F14374FE1356D6D51C245E485B576625E7EC6F44C42E9A63A3620FFFFFFFFFFFFFFFF';
const DH_P = BigInt('0x' + DH_P_HEX);
const DH_G = 2n;

export const runDiffieHellman = async () => {
  const a = randomBigInt(128);
  const b = randomBigInt(128);
  const A = powMod(DH_G, a, DH_P);
  const B = powMod(DH_G, b, DH_P);
  const secretA = powMod(B, a, DH_P);
  const secretB = powMod(A, b, DH_P);
  if (secretA !== secretB) {
    throw new Error('DH shared secret mismatch');
  }

  const secretHex = secretA.toString(16);
  const secretBytes = fromHex(secretHex.length % 2 ? '0' + secretHex : secretHex);
  const sharedHash = await crypto.subtle.digest('SHA-256', secretBytes);

  return {
    a: '0x' + a.toString(16),
    b: '0x' + b.toString(16),
    A: '0x' + A.toString(16),
    B: '0x' + B.toString(16),
    shared: '0x' + secretA.toString(16),
    sharedHash: toHex(sharedHash),
  };
};

export const hybridEncrypt = async (plaintext, rsaPublicKey) => {
  const { publicKeyBase64 } = rsaPublicKey
    ? {}
    : await generateRSA1024();
  const publicKey = rsaPublicKey || (await crypto.subtle.importKey(
    'spki',
    Uint8Array.from(atob(publicKeyBase64), c => c.charCodeAt(0)),
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    true,
    ['encrypt', 'wrapKey']
  ));

  const aesKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, [
    'encrypt',
    'decrypt',
    'wrapKey',
  ]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encoder.encode(plaintext)
  );
  const wrapped = await crypto.subtle.wrapKey('raw', aesKey, publicKey, { name: 'RSA-OAEP' });

  return {
    cipherHex: toHex(cipher).slice(0, 96) + '...',
    ivHex: toHex(iv),
    wrappedKeyBase64: toBase64(wrapped),
    rsaPublicKeyBase64: rsaPublicKey ? undefined : publicKeyBase64,
  };
};

// ------------------------- PKI -------------------------
export const createRootCA = async (commonName = 'ChatSeguro Root CA') => {
  const caKeyPair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify']
  );

  const publicKey = await crypto.subtle.exportKey('spki', caKeyPair.publicKey);
  const privateKey = await crypto.subtle.exportKey('pkcs8', caKeyPair.privateKey);

  const cert = {
    subject: commonName,
    issuer: commonName,
    serial: Math.floor(Math.random() * 1e9).toString(16),
    validFrom: new Date().toISOString().slice(0, 10),
    validTo: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().slice(0, 10),
    alg: 'RSASSA-PKCS1-v1_5/SHA-256',
    publicKey: toBase64(publicKey),
  };
  const signature = await crypto.subtle.sign(
    { name: 'RSASSA-PKCS1-v1_5' },
    caKeyPair.privateKey,
    encoder.encode(JSON.stringify(cert))
  );
  cert.signature = toBase64(signature);

  return { cert, caKeyPair, privateKey, publicKey };
};

export const issueCertificate = async (caKeyPair, subjectCN) => {
  const eeKeyPair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 1024,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify']
  );

  const publicKey = await crypto.subtle.exportKey('spki', eeKeyPair.publicKey);

  const cert = {
    subject: subjectCN,
    issuer: 'ChatSeguro Root CA',
    serial: Math.floor(Math.random() * 1e6).toString(16),
    validFrom: new Date().toISOString().slice(0, 10),
    validTo: new Date(Date.now() + 180 * 24 * 3600 * 1000).toISOString().slice(0, 10),
    alg: 'RSASSA-PKCS1-v1_5/SHA-256',
    publicKey: toBase64(publicKey),
  };

  const signature = await crypto.subtle.sign(
    { name: 'RSASSA-PKCS1-v1_5' },
    caKeyPair.privateKey,
    encoder.encode(JSON.stringify(cert))
  );
  cert.signature = toBase64(signature);

  return { cert, eeKeyPair };
};

export const verifyCertificate = async (cert, caPublicKeySpki) => {
  const caPublicKey = await crypto.subtle.importKey(
    'spki',
    Uint8Array.from(atob(caPublicKeySpki), c => c.charCodeAt(0)),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    true,
    ['verify']
  );

  const ok = await crypto.subtle.verify(
    { name: 'RSASSA-PKCS1-v1_5' },
    caPublicKey,
    Uint8Array.from(atob(cert.signature), c => c.charCodeAt(0)),
    encoder.encode(JSON.stringify({ ...cert, signature: undefined }))
  );

  return {
    ok,
    subject: cert.subject,
    issuer: cert.issuer,
    publicKeyHex: toHex(Uint8Array.from(atob(cert.publicKey), c => c.charCodeAt(0)).buffer).slice(0, 40) + '...',
  };
};

export const hashForSignature = data =>
  crypto.subtle.digest('SHA-256', encoder.encode(data)).then(toHex);

// export helpers
export const helpers = { toHex, toBase64 };
