// Génère la paire de clés VAPID du relais (à lancer une fois : node vapid.mjs). Ne jamais publier la clé privée.
const k = await crypto.subtle.generateKey({name:'ECDSA', namedCurve:'P-256'}, true, ['sign']);
const b64u = b => Buffer.from(b).toString('base64url');
const pub = await crypto.subtle.exportKey('raw', k.publicKey), jwk = await crypto.subtle.exportKey('jwk', k.privateKey);
console.log('VAPID_PUBLIC  =', b64u(pub), '  (à copier aussi dans js/push.js)');
console.log('VAPID_PRIVATE =', jwk.d, '  (secret du relais uniquement)');
