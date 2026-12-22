export const FOTO_BYTES = 150000, FOTO_LADO = 512;
// Só JPEG de verdade, pequeno. Devolve a imagem sem os dados escondidos (local, aparelho, comentários) ou null.
export function limparFoto(b, bytes = FOTO_BYTES, lado = FOTO_LADO) {
  if (b.length > bytes || b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8 || b.at(-2) !== 0xff || b.at(-1) !== 0xd9) return null;
  const partes = [b.subarray(0, 2)];
  let i = 2, medida = false;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1], n = b.readUInt16BE(i + 2), fim = i + 2 + n;
    if (m < 0xc0 || (m >= 0xd0 && m <= 0xd9) || n < 2 || fim > b.length) return null;
    if (m === 0xda) { if (!medida) return null; partes.push(b.subarray(i)); return Buffer.concat(partes); }
    if (m === 0xc0 || m === 0xc1 || m === 0xc2) {
      if (n < 8 || medida) return null;
      const alto = b.readUInt16BE(i + 5), largo = b.readUInt16BE(i + 7);
      if (!alto || !largo || alto > lado || largo > lado) return null;
      medida = true;
    }
    if (!((m >= 0xe0 && m <= 0xef) || m === 0xfe)) partes.push(b.subarray(i, fim));
    i = fim;
  }
  return null;
}
