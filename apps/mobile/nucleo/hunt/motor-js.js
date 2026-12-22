// O motor do cercado: QuickJS compilado para WebAssembly (quickjs-emscripten, licença MIT).
// Na www/ do app, montar-web.mjs troca estes nomes pelos arquivos de www/vendor/quickjs/ (a WebView não acha pacotes).
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core';
import variante from '@jitl/quickjs-singlefile-mjs-release-sync';

let motor = null;
export const novoMotor = () => (motor ??= newQuickJSWASMModuleFromVariant(variante).catch((e) => { motor = null; throw e; }));
