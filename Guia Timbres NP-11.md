# Timbres NP-11

App que dá 56 timbres novos ao Yamaha Piaggero NP-11. O teclado manda as notas por MIDI; o PC ou o celular gera o som.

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
| Instrumentos gravados de verdade | Ajustes, Importar .sf2 |
| Som picotando no celular | Ajustes, Modo leve |

## Sobre os sons

Os timbres são síntese própria, inspirada em Yamaha, Korg, Nord e Roland. Não são as amostras originais das marcas, que têm direitos autorais. Órgãos, pianos elétricos, pads e sintetizadores se prestam bem à síntese; o piano acústico é o que mais ganha com um SoundFont gravado.

## Arquivos

Repositório: <https://github.com/BenjaInvest/timbres-np11>. Cada envio para a `main` atualiza o link em cerca de um minuto.

- `app/js/presets.js`: lista de timbres. Copie uma linha para criar outro.
- `app/js/engine.js`: motor, efeitos e vozes. `render-worker.js`: pianos, FM, cordas e sinos. `sf2.js`: SoundFont.
- `_build/`: ícones e arquivo de teste.

Fonte do MIDI: [NP-31/NP-11 MIDI Reference, Yamaha](https://th.yamaha.com/files/download/other_assets/9/323539/np31_en_mr_a0.pdf)
