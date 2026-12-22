// O motor do cercado: QuickJS compilado para WebAssembly (quickjs-emscripten, licença MIT).
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core';
import variante from '@jitl/quickjs-singlefile-mjs-release-sync';

let motor = null;
export const novoMotor = () => (motor ??= newQuickJSWASMModuleFromVariant(variante).catch((e) => { motor = null; throw e; }));
