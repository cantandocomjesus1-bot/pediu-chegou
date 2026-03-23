import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const rows = []
function add(name, desc, price, cat, order) {
  rows.push({ name, desc, price, cat, order })
}

let o = 10
;[
  [
    'Feijoada completa (individual)',
    'Arroz, feijão preto, carnes, couve, farofa e laranja',
    42.9,
  ],
  [
    'PF bife acebolado',
    'Arroz, feijão, bife grelhado, batata frita e salada',
    36.9,
  ],
  [
    'Strogonoff de frango',
    'Arroz branco, batata palha e salada',
    34.9,
  ],
  ['Parmegiana de frango', 'Arroz, fritas ou purê e salada', 38.9],
  [
    'Escondidinho de carne seca',
    'Purê de mandioca gratinado',
    39.9,
  ],
  [
    'Galinhada caipira',
    'Arroz com frango e legumes — versão tradicional',
    35.9,
  ],
  [
    'Moqueca de peixe + pirão',
    'Peixe, dendê, leite de coco e arroz branco',
    44.9,
  ],
  ['Lasanha à bolonhesa', 'Porção individual gratinada', 32.9],
  [
    'Salpicão com arroz',
    'Salada de frango com maionese e legumes',
    29.9,
  ],
  [
    'Baião de dois com queijo coalho',
    'Feijão verde, arroz e carne seca',
    33.9,
  ],
].forEach(([n, d, p]) => {
  add(n, d, p, 'pratos_do_dia', o)
  o += 10
})

o = 10
const salgados = [
  ['Coxinha de frango', 'Massa cremosa com frango desfiado', 6.5],
  ['Coxinha de calabresa', 'Recheio de calabresa com requeijão', 6.8],
  ['Bolinha de queijo', 'Empanada crocante', 5.9],
  ['Pastel de carne moída', 'Massa fina e recheio temperado', 7.5],
  ['Pastel de frango com catupiry', 'Clássico da padaria', 8.2],
  ['Pastel de queijo', 'Muçarela derretida', 6.9],
  ['Risole de presunto e queijo', 'Cremoso e dourado', 6.5],
  ['Kibe', 'Trigo, carne e hortelã — frito', 7.0],
  ['Esfiha de carne aberta', 'Carne moída com limão', 5.5],
  ['Esfiha de calabresa', 'Com cebola', 5.5],
  ['Croquete de carne', 'Formato alongado', 6.8],
  ['Enroladinho de salsicha', 'Massa macia', 5.2],
  ['Pão de batata com catupiry', 'Assado', 6.0],
  ['Empada de frango', 'Massa amanteigada', 6.5],
  ['Empada de palmito', 'Recheio cremoso', 6.8],
  ['Folhado de frango', 'Massa folhada', 7.2],
  ['Quiche de alho-poró', 'Torta salgada', 8.5],
  ['Torta fria de frango', 'Fatia generosa', 9.9],
  ['Mini pizza calabresa', 'Massa fina', 8.0],
  ['Bolinho de bacalhau', 'Tradicional', 9.5],
  ['Bolinho de aipim com carne seca', 'Nordestino', 7.8],
  ['Acarajé mini (forno)', 'Versão assada com vatapá', 8.5],
  ['Hamburguinho mini', 'Blend 80g com queijo', 10.9],
  ['Sanduíche de mortadela', 'Pão francês', 12.0],
  ['Tapioca recheada mini', 'Carne seca ou frango', 9.0],
  ['Pão de queijo — tradicional', 'Sem glúten (tapioca)', 5.5],
  ['Pão de queijo recheado', 'Catupiry ou calabresa', 7.0],
  ['Risole de camarão', 'Especial', 9.9],
  ['Pastel de vento', 'Queijo com goiabada', 6.5],
  ['Enrolado de presunto e queijo', 'Rápido e crocante', 5.8],
]
salgados.forEach(([n, d, p], i) => add(n, d, p, 'salgados', 10 + i * 10))

;[
  ['Brigadeiro (un)', 'Chocolate granulado', 3.5],
  ['Beijinho', 'Coco ralado', 3.5],
  ['Cajuzinho', 'Amendoim', 3.5],
  ['Bolo de pote — chocolate', 'Fatia no pote', 14.9],
  ['Bolo de pote — red velvet', 'Com cream cheese', 16.9],
  ['Brownie', 'Com nozes', 12.0],
  ['Alfajor', 'Doce de leite entre bolachas', 6.5],
  ['Cocada', 'Cremosa ou queimada', 4.0],
  ['Doce de leite (potinho)', 'Caseiro', 8.9],
  ['Sonho de padaria', 'Recheado com creme', 7.5],
].forEach(([n, d, p], i) => add(n, d, p, 'doces', 10 + i * 10))

;[
  ['Pudim de leite — fatia', 'Calda de caramelo', 10.9],
  ['Mousse de maracujá', 'Leve e refrescante', 12.9],
  ['Petit gateau', 'Com sorvete de creme', 24.9],
  ['Torta de limão — fatia', 'Merengue', 14.9],
  ['Pavê de chocolate', 'Camadas de biscoito', 13.9],
  ['Gelatina colorida', 'Frutas', 6.0],
  ['Romeu e Julieta', 'Queijo com goiabada', 11.9],
  ['Açaí na tigela 300ml', 'Granola e banana', 18.9],
  ['Sorvete — 2 bolas', 'Sabores da casa', 12.0],
  ['Banana flambada', 'Com sorvete e canela', 19.9],
].forEach(([n, d, p], i) => add(n, d, p, 'sobremesas', 10 + i * 10))

;[
  ['Refrigerante lata 350ml', 'Cola, guaraná, limão', 6.5],
  ['Água mineral 500ml', 'Sem gás', 4.0],
  ['Água com gás 500ml', '', 5.0],
  ['Suco natural — laranja 300ml', 'Espremido na hora', 9.9],
  ['Suco natural — maracujá 300ml', '', 10.9],
  ['Suco natural — limão 300ml', 'Com açúcar à parte', 8.9],
  ['Guaraná Antarctica 1L', '', 12.0],
  ['Coca-Cola 600ml', '', 9.5],
  ['Chá gelado mate 500ml', 'Natural', 7.5],
  ['Energético lata', '', 12.9],
].forEach(([n, d, p], i) => add(n, d, p, 'bebidas', 10 + i * 10))

;[
  [
    'X-salada',
    'Hambúrguer, queijo, alface, tomate e maionese',
    28.9,
  ],
  ['X-bacon', 'Com bacon crocante', 31.9],
  ['X-egg', 'Com ovo', 29.9],
  ['X-tudo', 'Completo da casa', 36.9],
  ['Misto quente', 'Presunto e muçarela na chapa', 18.9],
  ['Bauru', 'Presunto, queijo e tomate', 20.9],
  ['Sanduíche natural', 'Peito de peru e salada', 22.9],
  ['Pastel de feira — queijo', 'Bem recheado', 10.0],
  ['Hot dog completo', 'Molho, milho, ervilha e batata', 16.9],
  ['Wrap de frango', 'Com molho especial', 24.9],
].forEach(([n, d, p], i) => add(n, d, p, 'lanches', 10 + i * 10))

;[
  [
    'Combo família',
    '20 salgados mistos + 2 refrigerantes 350ml',
    89.9,
  ],
  ['Combo executivo', '1 lanche + batata + refri lata', 42.9],
  ['Combo café da manhã', '4 salgados + suco natural 300ml', 32.9],
  ['Combo almoço', '1 prato do dia + sobremesa + refri', 59.9],
  ['Combo happy hour', '10 salgados + 2 cervejas long neck', 64.9],
  ['Combo infantil', 'Mini lanche + suco + brigadeiro', 34.9],
  ['Combo marmita', 'Arroz, feijão, bife, salada e batata', 38.9],
  ['Combo churrasco', 'Pão de alho + carne + farofa + refri', 72.9],
  ['Combo fim de semana', 'Torta 1kg + 12 salgados mistos', 98.9],
  ['Combo escritório', '5 salgados + água + doce', 29.9],
].forEach(([n, d, p], i) => add(n, d, p, 'especiais', 10 + i * 10))

function esc(s) {
  return "'" + String(s).replace(/'/g, "''") + "'"
}

let sql = `-- Cardápio de exemplo (Brasil) — executar no SQL Editor do Supabase
-- Só insere se a tabela products estiver vazia (evita duplicar ao reexecutar).
-- Fotos: adicione image_url no Admin ou via UPDATE após subir ficheiros ao Storage.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.products LIMIT 1) THEN
    RAISE NOTICE 'Já existem produtos; seed ignorado. Apague os produtos se quiser reimportar.';
    RETURN;
  END IF;

  INSERT INTO public.products (name, description, price, category, sort_order) VALUES
`

sql +=
  rows
    .map(
      (r) =>
        `  (${esc(r.name)}, ${esc(r.desc)}, ${r.price.toFixed(2)}, ${esc(r.cat)}, ${r.order})`,
    )
    .join(',\n') +
  `;
END $$;
`

writeFileSync(join(root, 'supabase', 'seed_menu_brasil.sql'), sql, 'utf8')
console.log('Wrote', rows.length, 'products to supabase/seed_menu_brasil.sql')
