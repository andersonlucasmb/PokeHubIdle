#!/usr/bin/env python3
"""Varredura de segredos no histórico Git inteiro (todas as revisões e o índice atual).
Padrões de credenciais comuns. Mostra só onde achou e o tipo, nunca o valor.
Achados conhecidos e conferidos (valores falsos de teste) ficam em tools/segredos-permitidos.txt.
Uso: python3 tools/varrer-segredos.py <repositório> [--falhar]   (--falhar: sai com 1 se houver achado novo)"""
import os, re, subprocess, sys
PADROES = {
  'chave privada': r'-----BEGIN (RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----',
  'token GitHub': r'\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b|github_pat_[A-Za-z0-9_]{60,}',
  'webhook Discord': r'discord(app)?\.com/api/webhooks/\d{6,}/[A-Za-z0-9_\-]{30,}',
  'token bot Telegram': r'\b\d{8,10}:AA[A-Za-z0-9_\-]{33}\b',
  'chave AWS': r'\bAKIA[0-9A-Z]{16}\b',
  'chave Google API': r'\bAIza[0-9A-Za-z_\-]{35}\b',
  'token Slack': r'\bxox[baprs]-[A-Za-z0-9-]{10,}',
  'chave OpenAI/Anthropic': r'\bsk-(ant-)?[A-Za-z0-9_\-]{30,}',
  'JWT': r'\beyJ[A-Za-z0-9_\-]{10,}\.eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}',
  'senha em texto': r'(?i)\b(password|senha|passwd|secret)\s*[:=]\s*["\'][^"\'\s]{6,}["\']',
  'keystore/assinatura': r'(?i)storePassword\s*[=:]\s*["\']?[^"\'\s$]{4,}',
}
ARQ_SENSIVEL = re.compile(r'(^|/)(\.env(\..*)?|.*\.(jks|keystore|p12|pfx|pem|key)|id_rsa.*|credentials\.json|dados/.*)$')
def permitidos():
  arq = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'segredos-permitidos.txt')
  if not os.path.exists(arq): return set()
  return {tuple(l.strip().split(' | ')[:2]) for l in open(arq, encoding='utf-8') if l.strip() and not l.startswith('#')}

def main(repo, falhar=False):
  ok = permitidos()
  achados = 0
  novos = 0
  revs = subprocess.run(['git','-C',repo,'rev-list','--all'],capture_output=True,text=True).stdout.split()
  nomes = set(subprocess.run(['git','-C',repo,'log','--all','--name-only','--format='],capture_output=True,text=True).stdout.split('\n'))
  for n in sorted(x for x in nomes if x and ARQ_SENSIVEL.search(x)):
    conhecido = ('arquivo sensível', n) in ok
    print(f'ARQUIVO SENSÍVEL NO HISTÓRICO: {n}{" · conhecido" if conhecido else " · NOVO"}'); achados += 1
    if not conhecido: novos += 1
  vistos = set()
  for rev in revs:
    diff = subprocess.run(['git','-C',repo,'show','--format=','-U0','--no-color',rev],capture_output=True,text=True,errors='replace').stdout
    arq = None
    for linha in diff.split('\n'):
      if linha.startswith('+++ b/'): arq = linha[6:]; continue
      if not linha.startswith('+') or linha.startswith('+++'): continue
      for tipo, pad in PADROES.items():
        if re.search(pad, linha):
          chave = (tipo, arq)
          if chave in vistos: continue
          vistos.add(chave); achados += 1
          conhecido = any(chave == (t, a) or (t == tipo and a.endswith('/' + chave[1].split('/')[-1]) and chave[1].endswith(a)) for t, a in ok)
          if not conhecido: novos += 1
          print(f'{tipo}: {arq} (commit {rev[:8]}){" · conhecido (valor falso de teste)" if conhecido else " · NOVO"}')
  print(f'revisões: {len(revs)} · achados: {achados} · novos: {novos}')
  if falhar and novos: sys.exit(1)
if __name__ == '__main__': main(sys.argv[1], '--falhar' in sys.argv)
