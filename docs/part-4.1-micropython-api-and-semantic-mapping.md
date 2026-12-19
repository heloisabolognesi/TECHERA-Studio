# Parte 4.1 — API MicroPython oficial e mapeamento semântico

A Parte 4.1 adiciona um registro semântico separado do interpretador estrutural. O registro descreve o significado de blocos e a API oficial do editor Python do LEGO Education SPIKE Prime. Ele não gera código MicroPython e não altera o IR v1.0.

## Conclusão técnica

O ambiente oficial usa MicroPython no Hub SPIKE Prime. A documentação oficial confirma que o Hub tem memória e processamento limitados e que o editor evita `float` nas APIs de hardware, preferindo inteiros e unidades como milissegundos. [1]

O modelo de execução usa funções assíncronas, `await` e `runloop.run(...)`. Operações como `motor.run_for_degrees(...)`, `motor.run_for_time(...)`, movimentos temporizados de `motor_pair`, `sound.beep(...)` e `light_matrix.write(...)` são awaitable. `runloop.sleep_ms(...)` pausa apenas a coroutine atual, enquanto `time.sleep_ms(...)` bloqueia o programa inteiro. [1]

A página oficial consultada não informa um número semântico explícito para a versão da API Python. O protocolo BLE documentado separadamente é identificado como SPIKE Prime protocol 1.0 e expõe mensagens de programa, motores, sensores, matriz, IMU e notificações de dispositivos. [2]

## Registro implementado

O registro está em `server/services/semanticMappingRegistry.js`. Cada entrada contém:

- opcode original;
- categoria;
- entradas e campos obrigatórios;
- tipos esperados;
- módulo ou método da API;
- imports necessários;
- mapeamento de parâmetros;
- conversões de unidade;
- retorno esperado;
- comportamento assíncrono;
- contexto de execução;
- estado de verificação;
- fontes;
- limitações conhecidas.

Os estados permitidos são `verified`, `partially_verified`, `unverified` e `unsupported`. O registro não adiciona opcodes Flipper e não trata reconhecimento estrutural como prova de comportamento de hardware.

### Estados atuais

| Estado | Quantidade | Uso nesta etapa |
|---|---:|---|
| `verified` | 10 | Semântica confirmada pela linguagem Python ou por uma API oficial com assinatura e unidade identificadas. |
| `partially_verified` | 7 | A ideia geral é conhecida, mas coerção Scratch, escopo, timeout, assincronicidade ou opcode nativo ainda exigem confirmação. |
| `unverified` | 0 | Reservado para entradas futuras sem evidência suficiente. |
| `unsupported` | 0 | Reservado para entradas explicitamente não implementáveis. |

O registro só contém blocos padrão cuja semântica pode ser expressa sem inventar um opcode nativo. Hardware e extensões observados como `flipper*` permanecem fora dele e continuam preservados pelo IR estrutural como não verificados.

## Referência oficial da API

### Hub e execução

A documentação oficial confirma estes módulos e operações:

| Módulo | Operações verificadas | Dados, unidades e contexto |
|---|---|---|
| `hub.port` | `port.A` até `port.F` | Portas codificadas de 0 a 5. |
| `hub.button` | `button.pressed(button.LEFT/RIGHT)` | Retorna duração em milissegundos; os botões esquerdo e direito são documentados. |
| `hub.light` | `light.color(light.POWER, color.RED)` | Usa constantes do módulo `color`; controla a luz do Hub. |
| `hub.light_matrix` | `clear`, `get_pixel`, `set_pixel`, `show`, `show_image`, `write` | Matriz 5×5; intensidade de pixel; `write` recebe texto, intensidade e tempo por caractere e retorna awaitable. |
| `hub.motion_sensor` | `acceleration`, `angular_velocity`, `gesture`, `quaternion`, `tilt_angles`, `up_face`, `stable`, `set_yaw_face`, `reset_yaw` | Aceleração em mili-G; velocidade angular em décimos de grau por segundo; inclinação em décimos de grau; quaternion usa `float` na assinatura documentada. |
| `hub.sound` | `beep`, `stop`, `volume` | Frequência em Hz, duração em milissegundos, volume de 0 a 100; `beep` é awaitable. |
| `runloop` | `run`, `sleep_ms`, `until` | `sleep_ms` usa milissegundos; `until` recebe uma função sem argumentos e timeout em milissegundos; funções são awaitable quando indicado. |

A mesma documentação também apresenta um módulo `app.sound`, diferente de `hub.sound`. `app.sound.play(...)` reproduz sons do aplicativo e recebe nome, volume, pitch e pan. Isso não deve ser confundido com o alto-falante do Hub.

### Motores individuais

A API oficial documenta `motor.run(port, velocity)`, `motor.run_for_degrees(port, degrees, velocity)`, `motor.run_for_time(port, duration, velocity)`, `motor.run_to_absolute_position(...)`, `motor.run_to_relative_position(...)`, `motor.stop(...)`, `motor.velocity(...)`, `motor.absolute_position(...)` e `motor.relative_position(...)`. [1]

Velocidade e posição usam graus por segundo e graus. Duração usa milissegundos. As funções de movimento com duração, graus ou posição retornam awaitable e podem retornar estados como `READY`, `RUNNING`, `STALLED`, `CANCELED`, `ERROR` e `DISCONNECTED`. Os limites de velocidade dependem do tipo de motor. A documentação lista valores diferentes para motores pequenos, médios e grandes.

### Pares de motores

`motor_pair.pair(pair, left_motor, right_motor)` associa duas portas a um slot de par. A API documenta `move`, `move_for_degrees`, `move_for_time`, `move_tank`, `move_tank_for_degrees`, `move_tank_for_time`, `stop` e `unpair`. [1]

Movimentos direcionais usam steering de -100 a 100. Movimentos temporizados usam milissegundos. Velocidade e aceleração usam graus por segundo e graus por segundo ao quadrado. As funções com duração ou graus retornam awaitable.

### Sensores

A API oficial documenta os seguintes métodos:

| Módulo | Métodos | Retorno e unidade |
|---|---|---|
| `color_sensor` | `color`, `reflection`, `rgbi` | Cor por constante; reflexão de 0 a 100%; tupla de vermelho, verde, azul e intensidade. |
| `distance_sensor` | `distance`, `clear`, `get_pixel`, `set_pixel`, `show` | Distância em milímetros; `-1` quando não há leitura válida; matriz de luz do sensor usa intensidade. |
| `force_sensor` | `force`, `pressed`, `raw` | Força em decinewtons de 0 a 100; estado booleano de pressão; valor bruto não calibrado. |
| `device` | `data`, `id`, `ready`, `get_duty_cycle`, `set_duty_cycle` | Informações de dispositivos LPF-2 e duty cycle. |
| `color_matrix` | `clear`, `get_pixel`, `set_pixel`, `show` | Matriz 3×3 com tuplas de cor e intensidade. |

A página oficial lista as cores suportadas pelo sensor de cor, incluindo vermelho, verde, azul, magenta, amarelo, laranja, azure, preto e branco. [1]

## Mapeamentos semânticos confiáveis

Os mapeamentos mais diretos do registro são `control_wait` para `runloop.sleep_ms` com conversão de segundos para milissegundos, `control_repeat` para `for/range`, `control_forever` para `while True`, `control_if` e `control_if_else` para condicionais Python, além dos comparadores booleanos e lógicos. Esses mapeamentos descrevem semântica, não emitem código.

`control_wait_until` foi marcado como `partially_verified` porque `runloop.until` exige um callable e possui timeout explícito, enquanto o bloco padrão não expõe necessariamente esses mesmos dados no IR. `operator_add` e `operator_equals` também permanecem parciais por causa de tipos numéricos, `float` e regras de coerção do Scratch.

Variáveis e procedimentos foram marcados como parciais. O IR fornece nomes, escopos, mutações, argumentos e chamadas. Ainda falta decidir como propagar `async` por procedimentos que contêm operações awaitable e como tratar a mutação `warp` no ambiente SPIKE Prime.

## Blocos nativos e extensões

O código atual conhece a estrutura de blocos padrão e preserva namespaces de extensões sem atribuir comportamento. Os testes existentes usam namespaces `flipper*` como dados de regressão estrutural. Eles não são hardware alvo e não foram incluídos no registro semântico.

A pesquisa oficial confirmou os módulos Python do SPIKE Prime, mas não forneceu no material consultado uma lista pública dos opcodes exportados pelo modo de blocos do SPIKE App 3. O arquivo real `Bioglow Saída 5 NV.llsp3` também não está disponível no workspace. Por isso, nenhum opcode nativo de motor ou sensor foi marcado como `verified` apenas por semelhança textual. A validação específica de opcodes nativos permanece pendente até haver um export real ou uma fonte oficial que exponha esse contrato.

Quando um projeto trouxer um namespace Flipper, o comportamento correto continua sendo preservar o bloco no IR e classificá-lo como não verificado ou não suportado. O registro não deve convertê-lo para `motor`, `motor_pair` ou qualquer módulo oficial do SPIKE Prime.

## Arquitetura para a Parte 4.2

A Parte 4.2 deve consumir o IR e este registro em camadas separadas:

1. **Resolução:** localizar o opcode e validar entradas, campos, tipos e status semântico.
2. **Contexto:** determinar target, escopo de variável, procedimento, necessidade de coroutine e imports.
3. **Planejamento:** construir uma representação de emissão sem texto MicroPython misturado ao interpretador estrutural.
4. **Política de segurança:** recusar emissão executável para estados `unverified`, `unsupported` e mapeamentos parciais sem uma regra explícita.
5. **Emissão futura:** gerar código apenas depois de testes de snapshots, análise de ciclos, validação de unidades e confirmação dos opcodes nativos reais.

O interpretador estrutural existente permanece responsável por ler `targets`, `blocks`, `inputs`, `fields`, `mutation`, pilhas, procedimentos, variáveis, listas e extensões. O registro semântico apenas descreve o que esses dados significam no runtime oficial.

## Testes automatizados

Foi criado `tests/semanticMappingRegistry.test.js`. Os testes verificam os quatro estados de suporte, a conversão de unidades de espera, os campos obrigatórios, filtros por categoria e status, presença das fontes oficiais e exclusão explícita de mapeamentos Flipper ou de opcodes nativos inventados.

A validação final da Parte 4.1 deve executar `npm test`, `npm run build` e `git diff --check`. A validação com o projeto real continua pendente enquanto o arquivo `.llsp3` não estiver disponível.

## Fontes consultadas

[1]: https://spike.legoeducation.com/prime/help/lls-help-python "LEGO Education SPIKE — Python"
[2]: https://lego.github.io/spike-prime-docs/ "LEGO SPIKE Prime protocol 1.0 documentation"
[3]: https://education.lego.com/en-us/lessons/prime-python-communicating-ideas/importing-libraries/ "LEGO Education — Importing Libraries"
[4]: https://education.lego.com/en-us/product-resources/spike-prime/troubleshooting/spike-prime-faqs/ "LEGO Education — SPIKE Prime FAQs"
