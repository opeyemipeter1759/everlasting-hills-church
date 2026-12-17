import { sniffStatement } from './pledge-statement.storage';

describe('what a statement upload really is', () => {
  it('knows a PDF and photos by their first bytes', () => {
    expect(sniffStatement(Buffer.from('%PDF-1.7 rest'))?.type).toBe('application/pdf');
    expect(sniffStatement(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.type).toBe('image/png');
    expect(sniffStatement(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))?.type).toBe('image/jpeg');
    expect(sniffStatement(Buffer.from('RIFF0000WEBPVP8 '))?.type).toBe('image/webp');
  });

  it('refuses anything else, whatever it is called', () => {
    expect(sniffStatement(Buffer.from('<html><script>'))).toBeNull();
    expect(sniffStatement(Buffer.from('MZ executable'))).toBeNull();
  });
});
