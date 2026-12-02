import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navegadorDeApp, avisoDeApp, mensagemDeCompartilhar } from '../js/ui/compartilhar.js';

test('reconhece os navegadores internos de apps', () => {
  const casos = [
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.0', 'Instagram'],
    ['Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/470.0.0.0;]', 'Facebook'],
    ['Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 musical_ly_2023 BytedanceWebview/d8a21c6', 'TikTok'],
  ];
  for (const [ua, app] of casos) assert.equal(navegadorDeApp(ua), app);
});

test('navegador comum não é app', () => {
  assert.equal(navegadorDeApp('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'), '');
  assert.equal(navegadorDeApp(''), '');
});

test('aviso e mensagem de compartilhar', () => {
  assert.match(avisoDeApp('Instagram'), /navegador do Instagram.*Abrir no navegador/);
  assert.equal(mensagemDeCompartilhar('https://x/'), 'Meu ranking dos maiores clubes do Brasil. Monte o seu: https://x/');
});
