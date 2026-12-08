# Simuladores CLP S7-300

Simulações em HTML para o curso de CLP Siemens STEP 7 (CPU 312C).
Cada caso estudado tem a sua pasta, com o nome do problema:

- `desafio.html`: o aluno monta o próprio Ladder e testa
- `demonstracao.html`: Ladder de referência em modo monitor
- `planta.html`: só a máquina, usada pela Planta Virtual S7 (lê o CLP real)
- `caso.js`: enunciado, símbolos, painel, máquina e testes
- `solucao.js`: Ladder de referência (usado só na demonstração)

O motor comum fica em `sim/` (`clp.js` e `clp.css`). `index.html` lista os casos.
`aula02/partida-reversao.html` redireciona o endereço antigo.

Para acrescentar um caso: crie a pasta com o nome do problema, escreva `caso.js` e
`solucao.js`, gere os três .html e adicione o cartão em `index.html`.
