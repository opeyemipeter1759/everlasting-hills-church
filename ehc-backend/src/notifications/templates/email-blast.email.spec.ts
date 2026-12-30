import { buildEmailBlast } from './email-blast.email';

const build = (body: string) => buildEmailBlast({ email: 'ada@x.com', firstName: 'Ada', subject: 'Hi', body });

describe('buildEmailBlast — links', () => {
  it('styles composer links and writes their address out in the plain-text copy', () => {
    const { html, text } = build('<p>Please <a target="_blank" href="https://ehc.org/form">register here</a>.</p>');
    expect(html).toContain('<a style="color:#87102C;text-decoration:underline" target="_blank" href="https://ehc.org/form">');
    expect(text).toContain('register here (https://ehc.org/form)');
  });

  it('keeps an existing style and does not repeat a bare address', () => {
    const { html, text } = build('<p><a href="https://ehc.org" style="font-weight:700">https://ehc.org</a></p>');
    expect(html).toContain('<a href="https://ehc.org" style="font-weight:700">');
    expect(text).not.toContain('(https://ehc.org)');
  });
});
