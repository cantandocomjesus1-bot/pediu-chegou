-- Cardápio de exemplo (Brasil) — executar DEPOIS de migration_multitenant.sql
-- Associa produtos ao establishment slug loja-principal.
-- Fotos: adicione image_url no Admin ou via UPDATE após subir ficheiros ao Storage.
DO $$
DECLARE
  est_id uuid;
BEGIN
  SELECT id INTO est_id FROM public.establishments WHERE slug = 'loja-principal' LIMIT 1;
  IF est_id IS NULL THEN
    RAISE NOTICE 'Nenhum establishment loja-principal. Rode migration_multitenant.sql antes.';
    RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM public.products WHERE establishment_id = est_id LIMIT 1) THEN
    RAISE NOTICE 'Já existem produtos nesta loja; seed ignorado.';
    RETURN;
  END IF;

  INSERT INTO public.products (name, description, price, category, sort_order, establishment_id)
  SELECT v.name, v.description, v.price, v.category, v.sort_order, est_id
  FROM (
  VALUES
  ('Feijoada completa (individual)', 'Arroz, feijão preto, carnes, couve, farofa e laranja', 42.90, 'pratos_do_dia', 10),
  ('PF bife acebolado', 'Arroz, feijão, bife grelhado, batata frita e salada', 36.90, 'pratos_do_dia', 20),
  ('Strogonoff de frango', 'Arroz branco, batata palha e salada', 34.90, 'pratos_do_dia', 30),
  ('Parmegiana de frango', 'Arroz, fritas ou purê e salada', 38.90, 'pratos_do_dia', 40),
  ('Escondidinho de carne seca', 'Purê de mandioca gratinado', 39.90, 'pratos_do_dia', 50),
  ('Galinhada caipira', 'Arroz com frango e legumes — versão tradicional', 35.90, 'pratos_do_dia', 60),
  ('Moqueca de peixe + pirão', 'Peixe, dendê, leite de coco e arroz branco', 44.90, 'pratos_do_dia', 70),
  ('Lasanha à bolonhesa', 'Porção individual gratinada', 32.90, 'pratos_do_dia', 80),
  ('Salpicão com arroz', 'Salada de frango com maionese e legumes', 29.90, 'pratos_do_dia', 90),
  ('Baião de dois com queijo coalho', 'Feijão verde, arroz e carne seca', 33.90, 'pratos_do_dia', 100),
  ('Coxinha de frango', 'Massa cremosa com frango desfiado', 6.50, 'salgados', 10),
  ('Coxinha de calabresa', 'Recheio de calabresa com requeijão', 6.80, 'salgados', 20),
  ('Bolinha de queijo', 'Empanada crocante', 5.90, 'salgados', 30),
  ('Pastel de carne moída', 'Massa fina e recheio temperado', 7.50, 'salgados', 40),
  ('Pastel de frango com catupiry', 'Clássico da padaria', 8.20, 'salgados', 50),
  ('Pastel de queijo', 'Muçarela derretida', 6.90, 'salgados', 60),
  ('Risole de presunto e queijo', 'Cremoso e dourado', 6.50, 'salgados', 70),
  ('Kibe', 'Trigo, carne e hortelã — frito', 7.00, 'salgados', 80),
  ('Esfiha de carne aberta', 'Carne moída com limão', 5.50, 'salgados', 90),
  ('Esfiha de calabresa', 'Com cebola', 5.50, 'salgados', 100),
  ('Croquete de carne', 'Formato alongado', 6.80, 'salgados', 110),
  ('Enroladinho de salsicha', 'Massa macia', 5.20, 'salgados', 120),
  ('Pão de batata com catupiry', 'Assado', 6.00, 'salgados', 130),
  ('Empada de frango', 'Massa amanteigada', 6.50, 'salgados', 140),
  ('Empada de palmito', 'Recheio cremoso', 6.80, 'salgados', 150),
  ('Folhado de frango', 'Massa folhada', 7.20, 'salgados', 160),
  ('Quiche de alho-poró', 'Torta salgada', 8.50, 'salgados', 170),
  ('Torta fria de frango', 'Fatia generosa', 9.90, 'salgados', 180),
  ('Mini pizza calabresa', 'Massa fina', 8.00, 'salgados', 190),
  ('Bolinho de bacalhau', 'Tradicional', 9.50, 'salgados', 200),
  ('Bolinho de aipim com carne seca', 'Nordestino', 7.80, 'salgados', 210),
  ('Acarajé mini (forno)', 'Versão assada com vatapá', 8.50, 'salgados', 220),
  ('Hamburguinho mini', 'Blend 80g com queijo', 10.90, 'salgados', 230),
  ('Sanduíche de mortadela', 'Pão francês', 12.00, 'salgados', 240),
  ('Tapioca recheada mini', 'Carne seca ou frango', 9.00, 'salgados', 250),
  ('Pão de queijo — tradicional', 'Sem glúten (tapioca)', 5.50, 'salgados', 260),
  ('Pão de queijo recheado', 'Catupiry ou calabresa', 7.00, 'salgados', 270),
  ('Risole de camarão', 'Especial', 9.90, 'salgados', 280),
  ('Pastel de vento', 'Queijo com goiabada', 6.50, 'salgados', 290),
  ('Enrolado de presunto e queijo', 'Rápido e crocante', 5.80, 'salgados', 300),
  ('Brigadeiro (un)', 'Chocolate granulado', 3.50, 'doces', 10),
  ('Beijinho', 'Coco ralado', 3.50, 'doces', 20),
  ('Cajuzinho', 'Amendoim', 3.50, 'doces', 30),
  ('Bolo de pote — chocolate', 'Fatia no pote', 14.90, 'doces', 40),
  ('Bolo de pote — red velvet', 'Com cream cheese', 16.90, 'doces', 50),
  ('Brownie', 'Com nozes', 12.00, 'doces', 60),
  ('Alfajor', 'Doce de leite entre bolachas', 6.50, 'doces', 70),
  ('Cocada', 'Cremosa ou queimada', 4.00, 'doces', 80),
  ('Doce de leite (potinho)', 'Caseiro', 8.90, 'doces', 90),
  ('Sonho de padaria', 'Recheado com creme', 7.50, 'doces', 100),
  ('Pudim de leite — fatia', 'Calda de caramelo', 10.90, 'sobremesas', 10),
  ('Mousse de maracujá', 'Leve e refrescante', 12.90, 'sobremesas', 20),
  ('Petit gateau', 'Com sorvete de creme', 24.90, 'sobremesas', 30),
  ('Torta de limão — fatia', 'Merengue', 14.90, 'sobremesas', 40),
  ('Pavê de chocolate', 'Camadas de biscoito', 13.90, 'sobremesas', 50),
  ('Gelatina colorida', 'Frutas', 6.00, 'sobremesas', 60),
  ('Romeu e Julieta', 'Queijo com goiabada', 11.90, 'sobremesas', 70),
  ('Açaí na tigela 300ml', 'Granola e banana', 18.90, 'sobremesas', 80),
  ('Sorvete — 2 bolas', 'Sabores da casa', 12.00, 'sobremesas', 90),
  ('Banana flambada', 'Com sorvete e canela', 19.90, 'sobremesas', 100),
  ('Refrigerante lata 350ml', 'Cola, guaraná, limão', 6.50, 'bebidas', 10),
  ('Água mineral 500ml', 'Sem gás', 4.00, 'bebidas', 20),
  ('Água com gás 500ml', '', 5.00, 'bebidas', 30),
  ('Suco natural — laranja 300ml', 'Espremido na hora', 9.90, 'bebidas', 40),
  ('Suco natural — maracujá 300ml', '', 10.90, 'bebidas', 50),
  ('Suco natural — limão 300ml', 'Com açúcar à parte', 8.90, 'bebidas', 60),
  ('Guaraná Antarctica 1L', '', 12.00, 'bebidas', 70),
  ('Coca-Cola 600ml', '', 9.50, 'bebidas', 80),
  ('Chá gelado mate 500ml', 'Natural', 7.50, 'bebidas', 90),
  ('Energético lata', '', 12.90, 'bebidas', 100),
  ('X-salada', 'Hambúrguer, queijo, alface, tomate e maionese', 28.90, 'lanches', 10),
  ('X-bacon', 'Com bacon crocante', 31.90, 'lanches', 20),
  ('X-egg', 'Com ovo', 29.90, 'lanches', 30),
  ('X-tudo', 'Completo da casa', 36.90, 'lanches', 40),
  ('Misto quente', 'Presunto e muçarela na chapa', 18.90, 'lanches', 50),
  ('Bauru', 'Presunto, queijo e tomate', 20.90, 'lanches', 60),
  ('Sanduíche natural', 'Peito de peru e salada', 22.90, 'lanches', 70),
  ('Pastel de feira — queijo', 'Bem recheado', 10.00, 'lanches', 80),
  ('Hot dog completo', 'Molho, milho, ervilha e batata', 16.90, 'lanches', 90),
  ('Wrap de frango', 'Com molho especial', 24.90, 'lanches', 100),
  ('Combo família', '20 salgados mistos + 2 refrigerantes 350ml', 89.90, 'especiais', 10),
  ('Combo executivo', '1 lanche + batata + refri lata', 42.90, 'especiais', 20),
  ('Combo café da manhã', '4 salgados + suco natural 300ml', 32.90, 'especiais', 30),
  ('Combo almoço', '1 prato do dia + sobremesa + refri', 59.90, 'especiais', 40),
  ('Combo happy hour', '10 salgados + 2 cervejas long neck', 64.90, 'especiais', 50),
  ('Combo infantil', 'Mini lanche + suco + brigadeiro', 34.90, 'especiais', 60),
  ('Combo marmita', 'Arroz, feijão, bife, salada e batata', 38.90, 'especiais', 70),
  ('Combo churrasco', 'Pão de alho + carne + farofa + refri', 72.90, 'especiais', 80),
  ('Combo fim de semana', 'Torta 1kg + 12 salgados mistos', 98.90, 'especiais', 90),
  ('Combo escritório', '5 salgados + água + doce', 29.90, 'especiais', 100)
  ) AS v(name, description, price, category, sort_order);
END $$;
