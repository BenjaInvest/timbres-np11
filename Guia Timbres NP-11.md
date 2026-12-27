# Timbres NP-11

App que dá 83 timbres novos ao Yamaha Piaggero NP-11: 27 gravados, com marca e modelo, e 56 sintetizados. O teclado manda as notas por MIDI; o PC ou o celular gera o som.

> [!important] O som sai do PC ou do celular
> O NP-11 não tem entrada de áudio nem aceita timbres novos na memória. Ligue fone ou caixa **no aparelho que roda o app**, com cabo. Bluetooth atrasa demais.

## O que é preciso

- **Cabo USB-MIDI** com dois plugues DIN de 5 pinos. O NP-11 não tem USB.
- **Para o celular:** adaptador OTG (USB-C para USB-A), se o cabo for USB-A.
- **Navegador:** Chrome ou Edge, no Windows ou no Android. No iPhone o Safari não recebe MIDI; o app abre, mas só toca pela tela.

## Ligar

1. Plugue marcado **IN** no **MIDI OUT** do NP-11, e o marcado **OUT** no **MIDI IN**. Se não chegar nota, inverta: há cabos marcados pelo lado oposto.
2. Encaixe o USB no PC ou no celular.
3. Abra o app, aperte **Conectar** e permita o MIDI. A luz fica verde e pisca a cada nota.
4. Desligue o som interno do NP-11 (Local Control): segure **Demo**, depois **Metronome**, e com os dois presos aperte o último **Lá sustenido**, a tecla preta mais à direita. Repita para religar. Baixar o volume do teclado também resolve.

**No PC:** dê dois cliques em `Abrir no PC.bat` (usa o Python já instalado).
**No celular (e em qualquer PC):** abra <https://benjainvest.github.io/timbres-np11/app/> no Chrome e use “Adicionar à tela inicial”. Depois da primeira vez, funciona sem internet.

## Usar

| Quero | Como |
|---|---|
| Dois timbres juntos | Toque na camada B e escolha um timbre |
| Baixo na esquerda, piano na direita | Em Ajustar som, Teclas: Esquerda em uma camada e Direita na outra |
| Trocar timbre pelo NP-11 | Escolha o timbre, aperte “Usar botão do teclado” e depois um botão de timbre do NP-11 |
| Mexer nas barras do órgão | Em Ajustar som, puxe as barras para baixo |
| Instrumentos gravados, com marca e modelo | Aba Gravados. Cada um baixa na primeira vez que é aberto |
| Usar seus sons (.wav, .mp3 ou .sf2) | Ajustes, Importar sons. Escolha uma ou mais notas soltas, escreva marca e modelo e salve. Ficam só naquele aparelho |
| Som picotando no celular | Ajustes, Modo leve |

## Sobre os sons

**Gravados (27):** vêm de bibliotecas livres, com o nome do instrumento que foi gravado. Autores, licenças e o que ficou de fora: [[CREDITOS]]. Alguns foram gravados de um emulador do original (Hammond, DX7, Lately Bass), e o app avisa. Para tocar sem internet, abra antes cada timbre que vai usar.

**Importados:** o app acha a nota de cada arquivo e espalha o som pelo teclado. Se soar na oitava errada, corrija em Ajustes, Editar. Notas soltas funcionam; melodias e acordes prontos não viram timbre. Sons do [Sample Focus](https://samplefocus.com/license) só podem entrar assim: a licença proíbe redistribuir os arquivos, então eles não vão para o GitHub.

**Sintetizados (56):** síntese própria, inspirada em Yamaha, Korg, Nord e Roland. Não são amostras das marcas.

## Arquivos

Repositório: <https://github.com/BenjaInvest/timbres-np11>. Cada envio para a `main` atualiza o link em cerca de um minuto.

- `app/js/presets.js`: lista de timbres. Copie uma linha para criar outro.
- `app/js/engine.js`: motor, efeitos e vozes. `render-worker.js`: pianos, FM, cordas e sinos. `sf2.js`: SoundFont.
- `app/js/recorded.js`: lista dos timbres gravados. `app/sons/`: um arquivo por timbre.
- `_build/`: ícones, arquivo de teste e os scripts que baixam e montam os gravados (`baixar_gravados.py`, `extrair_sf2.py`, `montar_gravados.py`).

Fonte do MIDI: [NP-31/NP-11 MIDI Reference, Yamaha](https://th.yamaha.com/files/download/other_assets/9/323539/np31_en_mr_a0.pdf)
