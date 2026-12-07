(function () {
  const SMA = window.SMA;

  const STORAGE_KEY = 'cookbook_recipes_v3';
  const CHECKS_KEY = 'cookbook_checks_v1';
  const LEGACY_KEYS = ['cookbook_recipes_v2', 'cookbook_recipes', 'user_recipes'];
  const LEGACY_DEFAULT_IDS = [
    'leite-quente', 'moon-milk', 'golden-milk', 'chocolate-noturno',
    'waffles', 'carrot-cake', 'pancakes', 'sausage-risotto', 'carbonara-sauce'
  ];

  const DEFAULTS = [
    {
      id: 'leite-dos-sonhos',
      title: 'leite dos sonhos',
      tag: 'bebida',
      intro: 'o leite quentinho que a minha vó fazia quando eu não conseguia dormir. mel, canela e baunilha — simples, doce e do tamanho exato de um abraço.',
      image: 'assets/recips/leite_dos_sonhos.webp',
      caption: 'leite dos sonhos ‧ canela & mel',
      ingredients: [
        'leite integral ou de aveia: 250 ml',
        'mel: 1 colher de chá',
        'canela em pó: 1 pitada',
        'essência de baunilha: 2 gotinhas'
      ],
      steps: [
        'Aqueça o leite em fogo bem baixinho, sem deixar ferver.',
        'Desligue o fogo e misture o mel e a baunilha.',
        'Despeje na caneca favorita e polvilhe a canela por cima.',
        'Beba em goles pequenos, sentindo o corpo relaxar.'
      ]
    },
    {
      id: 'waffles',
      title: 'waffles crocantes',
      tag: 'café',
      intro: 'waffles douradinhos por fora e macios por dentro. a massa é rápida e o cheiro toma conta da cozinha inteira.',
      image: 'assets/recips/waffles.webp',
      caption: 'waffles ‧ crocantes & quentinhos',
      ingredients: [
        'farinha de trigo: 2 xícaras de chá',
        'sal: 1 colher de chá',
        'fermento em pó: 4 colheres de chá',
        'açúcar: 2 colheres de sopa',
        'ovos: 2 unidades',
        'leite morno: 1 e 1/2 xícara de chá',
        'manteiga derretida: 1/3 de xícara de chá',
        'extrato de baunilha: 1 colher de chá'
      ],
      steps: [
        'Em uma tigela grande, misture a farinha, o sal, o fermento e o açúcar. Reserve.',
        'Pré-aqueça a máquina de waffle na temperatura desejada (eu deixo no máximo).',
        'Em outra tigela, bata os ovos. Acrescente o leite, a manteiga e a baunilha. Despeje a mistura de leite na mistura de farinha e bata com um fouet até incorporar.',
        'Coloque a massa na máquina pré-aquecida. Cozinhe até dourar e ficar crocante. Sirva imediatamente.'
      ]
    },
    {
      id: 'cookies',
      title: 'cookies americanos',
      tag: 'doce',
      intro: 'borda crocante, centro macio e gotas de chocolate derretendo. a dica da geladeira faz toda a diferença.',
      image: 'assets/recips/cookies.webp',
      caption: 'cookies ‧ gotas de chocolate',
      ingredients: [
        'manteiga sem sal: 200 g, em ponto de pomada',
        'açúcar mascavo: 200 g',
        'açúcar branco: 100 g',
        'ovo: 1',
        'essência de baunilha: 1 colher de chá',
        'farinha de trigo: 450 g',
        'bicarbonato de sódio: 5 g',
        'fermento: 5 g',
        'sal: 5 g',
        'gotas de chocolate: 350 g'
      ],
      steps: [
        'Amoleça a manteiga até o ponto de pomada.',
        'Misture em um recipiente a farinha, o bicarbonato, o fermento e o sal. Reserve.',
        'Na batedeira, com o batedor plano, bata a manteiga, o açúcar branco e o mascavo em velocidade média até misturar bem e começar a clarear.',
        'Adicione o ovo e a essência de baunilha. Bata em velocidade média até ficar claro e leve.',
        'Adicione a mistura de farinha em duas partes, batendo devagar entre cada adição.',
        'Quando estiver bem incorporado, adicione as gotas de chocolate.',
        'Se quiser, acrescente nozes, castanhas ou outras oleaginosas.',
        'Dica: guarde a massa na geladeira por 12 a 24 horas para deixar os cookies ainda mais gostosos.',
        'Retire a massa da geladeira, espere voltar à temperatura ambiente e faça bolinhas de 60 g cada.',
        'Congele as bolinhas ou asse imediatamente.',
        'Pré-aqueça o forno a 160 °C (elétrico) ou 180 °C (a gás).',
        'Asse em assadeira forrada com papel-manteiga por 8 a 10 minutos, até as bordas dourarem e o centro ainda parecer mais claro.'
      ]
    },
    {
      id: 'bolinho-air-fryer',
      title: 'brownie na air fryer',
      tag: 'air fryer',
      intro: 'um brownie pequeno, com casquinha firme e interior cremoso, pra matar a vontade de doce sem ligar o forno.',
      image: 'assets/recips/brownie_na_air_fryer.webp',
      caption: 'brownie ‧ air fryer',
      ingredients: [
        'ovo: 1',
        'açúcar: 4 colheres de sopa',
        'manteiga derretida: 2 colheres de sopa',
        'chocolate em pó 50%: 4 colheres de sopa',
        'farinha de trigo: 3 a 4 colheres de sopa',
        'chocolate meio amargo: pedaços, opcional'
      ],
      steps: [
        'Bata o ovo com o açúcar até formar uma espuma clara.',
        'Acrescente a manteiga derretida e misture novamente.',
        'Adicione o chocolate em pó e mexa. Depois, incorpore a farinha aos poucos até a massa ficar pesada e homogênea.',
        'Despeje em uma forminha de 15 a 18 cm untada com manteiga e chocolate em pó. Espalhe pedaços de chocolate meio amargo por cima.',
        'Asse na air fryer pré-aquecida a 180 °C por cerca de 10 minutos. O ponto ideal é quando a casquinha estiver firme, mas o interior ainda cremoso.',
        'Retire com cuidado e espere esfriar antes de cortar.'
      ]
    },
    {
      id: 'cupcakes',
      title: 'cupcakes de micro-ondas',
      tag: 'doce',
      intro: 'cupcakes fofinhos em poucos minutos, direto no micro-ondas. perfeitos pra emergência de vontade de bolo.',
      image: 'assets/recips/cupcake.webp',
      caption: 'cupcakes ‧ micro-ondas',
      ingredients: [
        'farinha de trigo: 1/2 xícara',
        'açúcar: 1/2 xícara',
        'fermento em pó: 1 colher de chá',
        'leite: 1/3 de xícara',
        'óleo: 1/3 de xícara',
        'ovo: 1',
        'chocolate: 1 barrinha de 25 g, opcional'
      ],
      steps: [
        'Em um recipiente, passe pela peneira a farinha, o açúcar e o fermento. Acrescente o ovo, o leite e o óleo.',
        'Corte o chocolate em pedaços pequenos e coloque na massa.',
        'Misture muito bem e coloque em forminhas de papel.',
        'Leve ao micro-ondas por 2 minutos.',
        'Decore como preferir.'
      ]
    },
    {
      id: 'cheesecake-morango-potinho', title: 'cheesecake de morango no potinho', tag: 'doce',
      intro: 'camadas delicadas de biscoito, creme de cheesecake e geleia de morango fresquinha.',
      image: 'https://platefullyjoy.com/assets/images/1773612260634-aj12p46z.webp', caption: 'cheesecake de morango ‧ cremoso & fresquinho',
      ingredients: ['biscoito maisena: 150 g','manteiga derretida: 50 g','cream cheese: 200 g','leite condensado: 1/2 lata (aprox. 195 g)','creme de leite: 100 ml','essência de baunilha: 1 colher de chá','morangos: 150 g','açúcar: 3 colheres de sopa'],
      steps: ['Triture os biscoitos até formar uma farofinha e misture com a manteiga derretida.','Divida a farofinha entre 4 potinhos e pressione levemente para formar a base.','Bata o cream cheese, o leite condensado, o creme de leite e a baunilha até obter um creme liso.','Pique os morangos e leve ao fogo com o açúcar, mexendo até formar uma geleia. Deixe esfriar completamente.','Distribua o creme sobre a base de biscoito e finalize com a geleia fria.','Leve à geladeira por pelo menos 3 horas antes de servir.'],
      translations: {
        en: {title:'Strawberry cheesecake jars',tag:'dessert',intro:'Delicate layers of biscuit crumbs, creamy cheesecake filling and fresh strawberry jam.',caption:'strawberry cheesecake ‧ creamy & fresh',ingredients:['digestive biscuits: 150 g','melted butter: 50 g','cream cheese: 200 g','sweetened condensed milk: 1/2 can (about 195 g)','heavy cream: 100 ml','vanilla extract: 1 tsp','strawberries: 150 g','sugar: 3 tbsp'],steps:['Crush the biscuits into fine crumbs and mix with the melted butter.','Divide the crumbs between 4 jars and press gently to make the bases.','Beat the cream cheese, condensed milk, cream and vanilla until smooth.','Chop the strawberries and cook with the sugar, stirring until jammy. Let cool completely.','Spoon the cream over the biscuit bases and finish with the cooled strawberry jam.','Refrigerate for at least 3 hours before serving.']},
        es: {title:'Cheesecake de fresa en vasitos',tag:'postre',intro:'Capas delicadas de galleta, crema de cheesecake y mermelada fresca de fresa.',caption:'cheesecake de fresa ‧ cremoso y fresco',ingredients:['galletas tipo María: 150 g','mantequilla derretida: 50 g','queso crema: 200 g','leche condensada: 1/2 lata (aprox. 195 g)','nata para montar: 100 ml','esencia de vainilla: 1 cucharadita','fresas: 150 g','azúcar: 3 cucharadas'],steps:['Tritura las galletas hasta obtener migas finas y mézclalas con la mantequilla derretida.','Reparte las migas en 4 vasitos y presiónalas suavemente para formar la base.','Bate el queso crema, la leche condensada, la nata y la vainilla hasta lograr una crema lisa.','Trocea las fresas y cocínalas con el azúcar, removiendo hasta obtener una mermelada. Deja enfriar por completo.','Reparte la crema sobre la base de galleta y termina con la mermelada fría.','Refrigera durante al menos 3 horas antes de servir.']}
      }
    },
    {
      id: 'pudim-morango', title: 'pudim de morango', tag: 'doce',
      intro: 'um pudim rosadinho, macio e geladinho, com uma caldinha brilhante de morango.',
      image: 'https://imagens.ne10.uol.com.br/veiculos/_midias/jpg/2023/07/19/strawberry_pudding_2023_05_23_16_08_18_utc-23553365.jpg', caption: 'pudim de morango ‧ delicado & geladinho',
      ingredients: ['gelatina sabor morango: 1 pacote (20–25 g)','água quente: 250 ml','leite condensado: 1 lata (395 g)','creme de leite: 1 caixa (200 g)','leite integral: 300 ml','morangos frescos: para decorar'],
      steps: ['Dissolva completamente a gelatina na água quente.','No liquidificador, bata a gelatina dissolvida com o leite condensado, o creme de leite e o leite por cerca de 2 minutos.','Despeje em uma forma levemente untada com óleo e retire o excesso com papel-toalha.','Leve à geladeira por pelo menos 4 horas, ou até ficar firme.','Desenforme com cuidado e decore com morangos frescos. Mantenha refrigerado até servir.'],
      translations: {
        en:{title:'Strawberry pudding',tag:'dessert',intro:'A soft, rosy and chilled pudding, finished with a glossy strawberry sauce.',caption:'strawberry pudding ‧ delicate & chilled',ingredients:['strawberry gelatin: 1 packet (20–25 g)','hot water: 250 ml','sweetened condensed milk: 1 can (395 g)','heavy cream: 1 carton (200 g)','whole milk: 300 ml','fresh strawberries: for garnish'],steps:['Dissolve the gelatin completely in the hot water.','Blend the dissolved gelatin with the condensed milk, cream and milk for about 2 minutes.','Pour into a lightly oiled pudding mold and wipe away any excess oil with a paper towel.','Refrigerate for at least 4 hours, or until set.','Unmold carefully and decorate with fresh strawberries. Keep chilled until serving.']},
        es:{title:'Flan de fresa',tag:'postre',intro:'Un flan rosado, suave y bien frío, terminado con una brillante salsa de fresa.',caption:'flan de fresa ‧ delicado y frío',ingredients:['gelatina de fresa: 1 sobre (20–25 g)','agua caliente: 250 ml','leche condensada: 1 lata (395 g)','nata para cocinar: 1 envase (200 g)','leche entera: 300 ml','fresas frescas: para decorar'],steps:['Disuelve por completo la gelatina en el agua caliente.','Licúa la gelatina disuelta con la leche condensada, la nata y la leche durante unos 2 minutos.','Vierte en un molde ligeramente engrasado con aceite y retira el exceso con papel de cocina.','Refrigera durante al menos 4 horas o hasta que cuaje.','Desmolda con cuidado y decora con fresas frescas. Mantén frío hasta servir.']}
      }
    },
    {
      id: 'mini-pizza', title: 'mini pizzas', tag: 'salgado',
      intro: 'mini pizzas fofinhas, com molho de tomate, queijo derretido e orégano.',
      image: 'https://snapcalorie-webflow-website.s3.us-east-2.amazonaws.com/media/food_pics_v2/medium/mini_pizza.jpg', caption: 'mini pizzas ‧ queijo & orégano',
      ingredients: ['farinha de trigo: 250 g','fermento biológico seco: 5 g','água morna: 150 ml','azeite: 1 colher de sopa','açúcar: 1 colher de chá','sal: 1/2 colher de chá','molho de tomate: 150 g','muçarela ralada: 200 g','tomate, azeitonas e orégano: a gosto'],
      steps: ['Misture a água morna, o fermento e o açúcar. Aguarde 5 minutos.','Acrescente a farinha, o azeite e o sal. Misture e sove por cerca de 8 minutos, até obter uma massa lisa.','Cubra e deixe descansar por aproximadamente 1 hora, ou até dobrar de volume.','Abra a massa em uma superfície enfarinhada e corte 10 discos pequenos.','Coloque os discos em uma assadeira, espalhe o molho e distribua a muçarela e os recheios.','Finalize com orégano e asse em forno preaquecido a 200 °C por 15 a 20 minutos, até dourar.'],
      translations:{
        en:{title:'Mini pizzas',tag:'savory',intro:'Fluffy mini pizzas topped with tomato sauce, melted cheese and oregano.',caption:'mini pizzas ‧ cheese & oregano',ingredients:['all-purpose flour: 250 g','active dry yeast: 5 g','warm water: 150 ml','olive oil: 1 tbsp','sugar: 1 tsp','salt: 1/2 tsp','tomato sauce: 150 g','shredded mozzarella: 200 g','tomato, olives and oregano: to taste'],steps:['Mix the warm water, yeast and sugar. Let stand for 5 minutes.','Add the flour, olive oil and salt. Mix and knead for about 8 minutes, until smooth.','Cover and let rise for about 1 hour, or until doubled in size.','Roll out the dough on a floured surface and cut 10 small rounds.','Place the rounds on a baking tray, spread with tomato sauce and add mozzarella and toppings.','Sprinkle with oregano and bake in a preheated 200 °C (400 °F) oven for 15–20 minutes, until golden.']},
        es:{title:'Mini pizzas',tag:'salado',intro:'Mini pizzas esponjosas con salsa de tomate, queso fundido y orégano.',caption:'mini pizzas ‧ queso y orégano',ingredients:['harina de trigo: 250 g','levadura seca de panadería: 5 g','agua tibia: 150 ml','aceite de oliva: 1 cucharada','azúcar: 1 cucharadita','sal: 1/2 cucharadita','salsa de tomate: 150 g','mozzarella rallada: 200 g','tomate, aceitunas y orégano: al gusto'],steps:['Mezcla el agua tibia, la levadura y el azúcar. Deja reposar 5 minutos.','Añade la harina, el aceite de oliva y la sal. Mezcla y amasa unos 8 minutos, hasta obtener una masa lisa.','Tapa y deja levar aproximadamente 1 hora, o hasta que duplique su volumen.','Estira la masa sobre una superficie enharinada y corta 10 discos pequeños.','Coloca los discos en una bandeja, añade la salsa de tomate, la mozzarella y los ingredientes elegidos.','Espolvorea orégano y hornea en horno precalentado a 200 °C durante 15–20 minutos, hasta dorar.']}
      }
    },
    {
      id: 'mini-pavlova', title: 'mini pavlova', tag: 'doce',
      intro: 'suspiros delicados e crocantes por fora, macios por dentro, com chantilly e frutas frescas.',
      image: 'https://cupofyum.com/uploads/images/000/056/247/56247-pavlova-9a031f2ee8c2ebf9d6d4f38c477c140f.jpg', caption: 'mini pavlova ‧ frutas & chantilly',
      ingredients: ['claras de ovo: 3 unidades','açúcar refinado: 180 g','amido de milho: 1 colher de chá','vinagre branco: 1 colher de chá','creme de leite fresco bem gelado: 200 ml','açúcar para o chantilly: 2 colheres de sopa','morangos e outras frutas: para decorar'],
      steps: ['Aqueça o forno a 120 °C e forre uma assadeira com papel-manteiga.','Bata as claras até começarem a formar picos. Acrescente o açúcar aos poucos, batendo até obter um merengue firme e brilhante.','Incorpore delicadamente o amido de milho e o vinagre.','Modele 6 discos com uma pequena cavidade no centro, deixando espaço entre eles.','Asse por aproximadamente 1 hora. Desligue o forno e deixe as pavlovas esfriarem lá dentro com a porta entreaberta.','Bata o creme de leite fresco com o açúcar até formar chantilly.','Recheie as pavlovas somente depois de frias e finalize com as frutas. Sirva logo após montar.'],
      translations:{
        en:{title:'Mini pavlovas',tag:'dessert',intro:'Delicate meringue nests, crisp outside and soft inside, topped with whipped cream and fresh fruit.',caption:'mini pavlovas ‧ fruit & cream',ingredients:['egg whites: 3','caster sugar: 180 g','cornstarch: 1 tsp','white vinegar: 1 tsp','very cold heavy cream: 200 ml','sugar for the whipped cream: 2 tbsp','strawberries and other fruit: for topping'],steps:['Heat the oven to 120 °C (250 °F) and line a baking tray with parchment paper.','Beat the egg whites until soft peaks form. Gradually add the sugar, beating until the meringue is firm and glossy.','Gently fold in the cornstarch and vinegar.','Shape 6 nests with a small hollow in the center, leaving space between them.','Bake for about 1 hour. Turn off the oven and let the pavlovas cool inside with the door slightly open.','Whip the cold heavy cream with the sugar until soft peaks form.','Fill the pavlovas only once cool and top with fruit. Serve soon after assembling.']},
        es:{title:'Mini pavlovas',tag:'postre',intro:'Merengues delicados, crujientes por fuera y suaves por dentro, con nata montada y fruta fresca.',caption:'mini pavlovas ‧ fruta y nata',ingredients:['claras de huevo: 3','azúcar blanco: 180 g','maicena: 1 cucharadita','vinagre blanco: 1 cucharadita','nata para montar muy fría: 200 ml','azúcar para la nata: 2 cucharadas','fresas y otras frutas: para decorar'],steps:['Precalienta el horno a 120 °C y cubre una bandeja con papel de horno.','Bate las claras hasta que formen picos suaves. Añade el azúcar poco a poco y bate hasta obtener un merengue firme y brillante.','Incorpora suavemente la maicena y el vinagre.','Forma 6 nidos con un pequeño hueco en el centro, dejando espacio entre ellos.','Hornea aproximadamente 1 hora. Apaga el horno y deja que se enfríen dentro con la puerta entreabierta.','Monta la nata fría con el azúcar hasta que forme picos suaves.','Rellena las pavlovas solo cuando estén frías y termina con la fruta. Sirve poco después de montarlas.']}
      }
    },
    {
      id: 'leite-morango', title: 'leite de morango', tag: 'bebida',
      intro: 'uma bebida rosinha, refrescante e frutada, feita com morangos de verdade.',
      image: 'https://assets.usfoods.com/Product/Image/90037075/6df6899cc94efbf2777e874566adb344.jpg', caption: 'leite de morango ‧ geladinho & cremoso',
      ingredients: ['morangos maduros: 200 g','leite gelado: 400 ml','açúcar ou mel: 2 colheres de sopa (ou a gosto)','essência de baunilha: 1/2 colher de chá, opcional','gelo: a gosto'],
      steps: ['Lave os morangos, retire as folhas e corte em pedaços.','Bata os morangos com o açúcar ou mel até formar um purê.','Acrescente o leite gelado e a baunilha, se desejar. Bata até ficar homogêneo.','Sirva imediatamente em copos com gelo.'],
      translations:{
        en:{title:'Strawberry milk',tag:'drink',intro:'A rosy, refreshing and fruity drink made with real strawberries.',caption:'strawberry milk ‧ chilled & creamy',ingredients:['ripe strawberries: 200 g','cold milk: 400 ml','sugar or honey: 2 tbsp, or to taste','vanilla extract: 1/2 tsp, optional','ice: as desired'],steps:['Wash the strawberries, remove the leaves and cut them into pieces.','Blend the strawberries with the sugar or honey until puréed.','Add the cold milk and vanilla, if using. Blend until smooth.','Serve immediately in glasses with ice.']},
        es:{title:'Leche de fresa',tag:'bebida',intro:'Una bebida rosada, refrescante y afrutada, preparada con fresas naturales.',caption:'leche de fresa ‧ fría y cremosa',ingredients:['fresas maduras: 200 g','leche fría: 400 ml','azúcar o miel: 2 cucharadas, o al gusto','esencia de vainilla: 1/2 cucharadita, opcional','hielo: al gusto'],steps:['Lava las fresas, retira las hojas y córtalas en trozos.','Tritura las fresas con el azúcar o la miel hasta obtener un puré.','Añade la leche fría y la vainilla, si la utilizas. Bate hasta integrar.','Sirve inmediatamente en vasos con hielo.']}
      }
    },
    {
      id: 'pao-de-queijo', title: 'pão de queijo caseiro', tag: 'salgado',
      intro: 'pãezinhos dourados por fora, macios por dentro e cheios de queijo.',
      image: 'https://recipyx.app/images/recipes/pao-de-queijo.webp', caption: 'pão de queijo ‧ quentinho & caseiro',
      ingredients: ['polvilho doce: 250 g','polvilho azedo: 250 g','leite: 150 ml','água: 100 ml','óleo: 80 ml','sal: 1 colher de chá','ovos: 2 unidades','queijo meia-cura ou parmesão ralado: 200 g'],
      steps: ['Aqueça o leite, a água, o óleo e o sal até começar a ferver.','Coloque os polvilhos em uma tigela e despeje o líquido quente por cima, misturando até umedecer tudo.','Espere a massa amornar. Acrescente os ovos, um de cada vez, misturando bem.','Adicione o queijo e misture até formar uma massa uniforme e levemente pegajosa.','Com as mãos untadas, modele cerca de 20 bolinhas e coloque em uma assadeira, deixando espaço entre elas.','Asse em forno preaquecido a 180 °C por aproximadamente 25 minutos, até crescerem e dourarem.'],
      translations:{
        en:{title:'Brazilian cheese bread',tag:'savory',intro:'Golden little cheese breads, crisp outside, soft inside and full of cheesy flavor.',caption:'Brazilian cheese bread ‧ warm & homemade',ingredients:['sweet tapioca starch: 250 g','sour tapioca starch: 250 g','milk: 150 ml','water: 100 ml','vegetable oil: 80 ml','salt: 1 tsp','eggs: 2','semi-aged Brazilian cheese or Parmesan, grated: 200 g'],steps:['Heat the milk, water, oil and salt until just beginning to boil.','Place both tapioca starches in a bowl and pour the hot liquid over them, mixing until evenly moistened.','Let the mixture cool until lukewarm. Add the eggs one at a time, mixing well.','Add the cheese and mix until a uniform, slightly sticky dough forms.','With lightly oiled hands, shape about 20 balls and place them on a baking tray, leaving space between them.','Bake in a preheated 180 °C (350 °F) oven for about 25 minutes, until puffed and golden.']},
        es:{title:'Pan de queso brasileño',tag:'salado',intro:'Panecillos de queso dorados por fuera, tiernos por dentro y llenos de sabor.',caption:'pan de queso brasileño ‧ casero y calentito',ingredients:['fécula dulce de tapioca: 250 g','fécula agria de tapioca: 250 g','leche: 150 ml','agua: 100 ml','aceite vegetal: 80 ml','sal: 1 cucharadita','huevos: 2','queso brasileño semicurado o parmesano rallado: 200 g'],steps:['Calienta la leche, el agua, el aceite y la sal hasta que empiecen a hervir.','Pon las dos féculas en un bol y vierte encima el líquido caliente; mezcla hasta humedecerlas por completo.','Deja que la masa se temple. Añade los huevos de uno en uno y mezcla bien.','Incorpora el queso y mezcla hasta obtener una masa uniforme y ligeramente pegajosa.','Con las manos ligeramente engrasadas, forma unas 20 bolitas y colócalas en una bandeja dejando espacio entre ellas.','Hornea en horno precalentado a 180 °C durante unos 25 minutos, hasta que crezcan y se doren.']}
      }
    },
  ];

  const DEFAULT_IDS = new Set(DEFAULTS.map(function (recipe) { return recipe.id; }));

  let recipes = [];
  let checks = {};
  let root = null;
  let editingId = null;
  let editingImage = '';
  let editingCaption = '';
  let editingFromDetail = false;
  let activeRecipeId = null;
  let filter = 'all';
  let search = '';
  let lastSearch = '';

  const el = {};

  function uniqueId() {
    return 'recipe-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
  }

  function cleanText(value) {
    return String(value == null ? '' : value).trim();
  }

  function normalizeForSearch(value) {
    return String(value == null ? '' : value)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function splitIngredients(value) {
    const source = Array.isArray(value)
      ? value
      : String(value || '').split(/\r?\n|;/);
    return source
      .map(function (item) {
        return String(item).replace(/^[-–•*]\s*/, '').replace(/^\d+[.)]\s*/, '').trim();
      })
      .filter(Boolean);
  }

  function splitSteps(value) {
    let source;
    if (Array.isArray(value)) {
      source = value.slice();
    } else {
      source = String(value || '').split(/\r?\n+/);
      if (source.length === 1) {
        const single = source[0].trim();
        if (single.length > 260) {
          source = single.split(/(?<=[.!?])\s+/);
        }
      }
    }
    return source
      .map(function (item) {
        return String(item)
          .replace(/^\s*[-–•*]\s*/, '')
          .replace(/^\s*\d+[.)]\s*/, '')
          .trim();
      })
      .filter(Boolean);
  }

  function normalize(recipe) {
    recipe = recipe && typeof recipe === 'object' ? recipe : {};
    const title = cleanText(recipe.title) || 'receita sem nome';
    const steps = splitSteps(recipe.steps != null ? recipe.steps : recipe.prep);
    return {
      id: String(recipe.id || uniqueId()),
      title: title,
      tag: cleanText(recipe.tag) || 'da noite',
      intro: cleanText(recipe.intro || recipe.description || ''),
      image: cleanText(recipe.image),
      caption: cleanText(recipe.caption) || title,
      ingredients: splitIngredients(recipe.ingredients),
      steps: steps,
      prep: steps.join('\n'),
      createdAt: Number(recipe.createdAt) || Date.now(),
      translations: recipe.translations && typeof recipe.translations === 'object' ? recipe.translations : null
    };
  }

  function load() {
    const saved = SMA.readJSON(STORAGE_KEY, null);
    if (Array.isArray(saved)) {
      const loaded = saved.map(function (item) {
        const recipe = normalize(item);
        if (recipe.id === 'bolinho-air-fryer' && /^(?:bolinho de chocolate na air fryer|brownie de chocolate na air fryer|brownie na air fryer)$/i.test(recipe.title)) {
          const current = DEFAULTS.find(function (entry) { return entry.id === 'bolinho-air-fryer'; });
          if (current) {
            recipe.title = current.title;
            recipe.intro = current.intro;
            recipe.caption = current.caption;
            recipe.image = current.image;
          }
        }
        return recipe;
      });
      // beta.27: migrate every built-in cookbook photo for installs from beta.24–beta.26.
      // Preserve user-selected photos; only replace URLs known to have shipped as defaults.
      const photoFixes = {
        'cheesecake-morango-potinho': { next: 'https://platefullyjoy.com/assets/images/1773612260634-aj12p46z.webp', old: ['https://platefullyjoy.com/assets/images/1773612260634-aj12p46z.webp'] },
        'pudim-morango': { next: 'https://imagens.ne10.uol.com.br/veiculos/_midias/jpg/2023/07/19/strawberry_pudding_2023_05_23_16_08_18_utc-23553365.jpg', old: ['https://morinaga.id/source/puding-buah-saus-mel.jpg','https://morinaga.id/source/puding-buah-saus-madu.jpg','https://imagens.ne10.uol.com.br/veiculos/_midias/jpg/2023/07/19/strawberry_pudding_2023_05_23_16_08_18_utc-23553365.jpg'] },
        'mini-pizza': { next: 'https://snapcalorie-webflow-website.s3.us-east-2.amazonaws.com/media/food_pics_v2/medium/mini_pizza.jpg', old: ['https://snapcalorie-webflow-website.s3.us-east-2.amazonaws.com/media/food_pics_v2/medium/mini_pizza.jpg'] },
        'mini-pavlova': { next: 'https://cupofyum.com/uploads/images/000/056/247/56247-pavlova-9a031f2ee8c2ebf9d6d4f38c477c140f.jpg', old: ['https://cupofyum.com/uploads/images/000/056/247/56247-pavlova-9a031f2ee8c2ebf9d6d4f38c477c140f.jpg'] },
        'leite-morango': { next: 'https://assets.usfoods.com/Product/Image/90037075/6df6899cc94efbf2777e874566adb344.jpg', old: [] },
        'pao-de-queijo': { next: 'https://recipyx.app/images/recipes/pao-de-queijo.webp', old: [] }
      };
      let photosMigrated = false;
      loaded.forEach(function (item) {
        const fix = photoFixes[item.id];
        if (!fix) return;
        const defaultImage = fix.old.indexOf(item.image) !== -1
          || DEFAULTS.some(function (entry) { return entry.id === item.id && entry.image === item.image; });
        if ((defaultImage || !item.image) && item.image !== fix.next) {
          item.image = fix.next;
          photosMigrated = true;
        }
      });
      if (photosMigrated) SMA.writeJSON(STORAGE_KEY, loaded);

      const existingIds = new Set(loaded.map(function (item) { return item.id; }));
      DEFAULTS.forEach(function (item) { if (!existingIds.has(item.id)) loaded.push(normalize(item)); });
      return loaded;
    }

    const custom = [];
    const seen = new Set();
    LEGACY_KEYS.forEach(function (key) {
      const previous = SMA.readJSON(key, null);
      if (!Array.isArray(previous)) return;
      previous.forEach(function (recipe) {
        const rawId = String(recipe && recipe.id ? recipe.id : '');
        if (rawId && (LEGACY_DEFAULT_IDS.indexOf(rawId) !== -1 || DEFAULT_IDS.has(rawId))) return;
        const normalized = normalize(recipe);
        if (seen.has(normalized.id)) return;
        seen.add(normalized.id);
        custom.push(normalized);
      });
    });
    return DEFAULTS.map(normalize).concat(custom);
  }

  function persist() {
    if (!SMA.writeJSON(STORAGE_KEY, recipes)) {
      SMA.toast('as receitas estão grandes demais para guardar neste navegador');
    }
  }

  function localizedRecipe(recipe) {
    const lang = SMA.I18n && typeof SMA.I18n.language === 'function' ? SMA.I18n.language() : 'pt-BR';
    const translated = recipe && recipe.translations && recipe.translations[lang];
    if (!translated) return recipe;
    return Object.assign({}, recipe, translated, { id: recipe.id, image: recipe.image, translations: recipe.translations });
  }

  function findRecipe(id) {
    return recipes.find(function (recipe) { return recipe.id === id; }) || null;
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = text;
    return element;
  }

  function ingredientParts(line) {
    const separator = line.indexOf(':');
    if (separator === -1) return { name: '', note: line };
    return {
      name: line.slice(0, separator).trim(),
      note: line.slice(separator + 1).trim()
    };
  }

  function checkedSet(recipeId, kind) {
    const entry = checks[recipeId] || {};
    const source = Array.isArray(entry[kind]) ? entry[kind] : [];
    return new Set(source.map(Number).filter(function (index) { return Number.isInteger(index) && index >= 0; }));
  }

  function validCount(recipeId, kind, length) {
    const set = checkedSet(recipeId, kind);
    let total = 0;
    set.forEach(function (index) {
      if (index < length) total += 1;
    });
    return total;
  }

  function totalItems(recipe) {
    return recipe.ingredients.length + recipe.steps.length;
  }

  function doneCount(recipe) {
    return validCount(recipe.id, 'ingredients', recipe.ingredients.length)
      + validCount(recipe.id, 'steps', recipe.steps.length);
  }

  function progressText(recipe) {
    const done = doneCount(recipe);
    const total = totalItems(recipe);
    if (total === 0) return 'sem itens';
    if (done === total && total > 0) return 'tudo pronto ✧';
    if (done > 0) return done + '/' + total + ' feitos';
    return recipe.ingredients.length + (recipe.ingredients.length === 1 ? ' ingrediente' : ' ingredientes');
  }

  function pruneChecks() {
    const known = new Set(recipes.map(function (recipe) { return recipe.id; }));
    Object.keys(checks).forEach(function (id) {
      if (!known.has(id)) {
        delete checks[id];
        return;
      }
      const recipe = findRecipe(id);
      const entry = checks[id];
      if (!recipe || !entry || typeof entry !== 'object') {
        delete checks[id];
        return;
      }
      ['ingredients', 'steps'].forEach(function (kind) {
        const max = kind === 'ingredients' ? recipe.ingredients.length : recipe.steps.length;
        if (!Array.isArray(entry[kind])) {
          entry[kind] = [];
          return;
        }
        entry[kind] = entry[kind]
          .map(Number)
          .filter(function (index) { return Number.isInteger(index) && index >= 0 && index < max; });
      });
    });
  }

  function saveChecks() {
    SMA.writeJSON(CHECKS_KEY, checks);
  }

  function recipeMatchesFilter(recipe) {
    if (filter === 'all') return true;
    const haystack = normalizeForSearch(recipe.title + ' ' + recipe.tag);
    if (filter === 'minhas') return !DEFAULT_IDS.has(recipe.id);
    if (filter === 'bebidas') return /bebida|leite|cha|quente|noite/.test(haystack);
    if (filter === 'doces') return /doce|cookie|bolo|cupcake|waffle|chocolate|sobremesa/.test(haystack);
    if (filter === 'salgados') return /salgado|salgados/.test(haystack);
    if (filter === 'airfryer') return /air\s*fryer|airfryer/.test(haystack);
    return true;
  }

  function visibleRecipes() {
    const query = normalizeForSearch(search.trim());
    return recipes.filter(function (recipe) {
      if (!recipeMatchesFilter(recipe)) return false;
      if (!query) return true;
      const haystack = normalizeForSearch(
        recipe.title + ' ' + recipe.tag + ' ' + recipe.intro + ' '
        + recipe.ingredients.join(' ') + ' ' + recipe.steps.join(' ')
      );
      return haystack.indexOf(query) !== -1;
    });
  }

  function photoNode(recipe) {
    const media = createElement('div', 'recipe-card-media');
    if (recipe.image) {
      const image = document.createElement('img');
      image.src = recipe.image;
      image.alt = recipe.title;
      image.loading = 'lazy';
      image.decoding = 'async';
      media.appendChild(image);
    } else {
      const fallback = createElement('div', 'recipe-card-fallback');
      fallback.appendChild(createElement('span', 'recipe-card-moon', '☾'));
      fallback.appendChild(createElement('small', '', recipe.title));
      media.appendChild(fallback);
    }
    media.appendChild(createElement('span', 'recipe-card-tag', recipe.tag));
    return media;
  }

  function cardFor(recipe) {
    recipe = localizedRecipe(recipe);
    const card = createElement('article', 'recipe-card');
    card.dataset.id = recipe.id;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', 'abrir receita ' + recipe.title);
    card.appendChild(photoNode(recipe));

    const actions = createElement('div', 'recipe-card-actions');
    const edit = createElement('button', 'recipe-card-action', '✎');
    edit.type = 'button';
    edit.dataset.action = 'edit';
    edit.title = 'editar receita';
    edit.setAttribute('aria-label', 'editar ' + recipe.title);
    const remove = createElement('button', 'recipe-card-action recipe-card-action-remove', '×');
    remove.type = 'button';
    remove.dataset.action = 'delete';
    remove.title = 'apagar receita';
    remove.setAttribute('aria-label', 'apagar ' + recipe.title);
    actions.appendChild(edit);
    actions.appendChild(remove);
    card.appendChild(actions);

    const body = createElement('div', 'recipe-card-body');
    body.appendChild(createElement('h3', 'recipe-card-title', recipe.title));
    const sub = createElement('p', 'recipe-card-sub');
    sub.appendChild(createElement('span', 'recipe-card-sub-tag', recipe.tag));
    sub.appendChild(createElement('span', 'recipe-card-dot', '‧'));
    const progress = createElement('span', 'recipe-card-progress', progressText(recipe));
    progress.dataset.progress = recipe.id;
    sub.appendChild(progress);
    body.appendChild(sub);
    card.appendChild(body);
    return card;
  }

  function emptyCopy() {
    if (recipes.length === 0) {
      return {
        title: 'seu cookbook está vazinho',
        hint: 'toque em “nova receita” pra guardar a primeira'
      };
    }
    if (filter === 'minhas') {
      return {
        title: 'você ainda não criou nenhuma receita',
        hint: 'as receitas que você adicionar aparecem aqui'
      };
    }
    if (search.trim()) {
      return {
        title: 'nenhuma receita combina com essa busca',
        hint: 'tenta buscar por outro ingrediente ou volta pras receitas todas'
      };
    }
    return {
      title: 'nada por aqui nesse filtro',
      hint: 'volta pra “todas” pra ver o cookbook inteirinho'
    };
  }

  function renderGrid() {
    if (!el.grid) return;
    const visible = visibleRecipes();
    el.grid.textContent = '';
    if (el.count) {
      el.count.textContent = visible.length + (visible.length === 1 ? ' receita' : ' receitas');
    }
    if (visible.length === 0) {
      const copy = emptyCopy();
      const empty = createElement('div', 'cookbook-empty');
      empty.appendChild(createElement('span', 'cookbook-empty-icon', '☾'));
      empty.appendChild(createElement('p', '', copy.title));
      empty.appendChild(createElement('span', '', copy.hint));
      el.grid.appendChild(empty);
      return;
    }
    const fragment = document.createDocumentFragment();
    visible.forEach(function (recipe) {
      fragment.appendChild(cardFor(recipe));
    });
    el.grid.appendChild(fragment);
  }

  function updateCardProgress(recipe) {
    if (!el.grid) return;
    const target = el.grid.querySelector('[data-progress="' + recipe.id + '"]');
    if (target) target.textContent = progressText(recipe);
  }

  function checklistItem(recipe, kind, index) {
    const checked = checkedSet(recipe.id, kind).has(index);
    const row = createElement('label', 'recipe-check' + (checked ? ' is-done' : ''));
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.className = 'recipe-check-input';
    input.checked = checked;
    input.dataset.kind = kind;
    input.dataset.index = String(index);
    row.appendChild(input);

    const mark = createElement('span', 'recipe-check-mark');
    mark.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    row.appendChild(mark);

    const copy = createElement('span', 'recipe-check-copy');
    if (kind === 'ingredients') {
      const parts = ingredientParts(recipe.ingredients[index]);
      if (parts.name) {
        copy.appendChild(createElement('strong', '', parts.name));
        if (parts.note) copy.appendChild(createElement('span', 'recipe-check-note', parts.note));
      } else {
        copy.appendChild(createElement('span', 'recipe-check-text', parts.note));
      }
    } else {
      copy.appendChild(createElement('span', 'recipe-step-index', String(index + 1).padStart(2, '0')));
      copy.appendChild(createElement('span', 'recipe-check-text', recipe.steps[index]));
    }
    row.appendChild(copy);
    return row;
  }

  function renderChecklist(container, recipe, kind) {
    if (!container) return;
    container.textContent = '';
    const items = kind === 'ingredients' ? recipe.ingredients : recipe.steps;
    if (items.length === 0) {
      container.appendChild(createElement('p', 'recipe-check-empty', kind === 'ingredients'
        ? 'essa receita ainda não tem ingredientes anotados'
        : 'essa receita ainda não tem passos anotados'));
      return;
    }
    const fragment = document.createDocumentFragment();
    items.forEach(function (_, index) {
      fragment.appendChild(checklistItem(recipe, kind, index));
    });
    container.appendChild(fragment);
  }

  function updateDetailProgress(recipe) {
    const ingDone = validCount(recipe.id, 'ingredients', recipe.ingredients.length);
    const stepDone = validCount(recipe.id, 'steps', recipe.steps.length);
    const total = totalItems(recipe);
    const done = ingDone + stepDone;
    const ratio = total > 0 ? done / total : 0;
    if (el.progressFill) {
      el.progressFill.style.transform = 'scaleX(' + ratio + ')';
    }
    if (el.progressLabel) {
      el.progressLabel.textContent = done + ' de ' + total + ' marcados';
    }
    if (el.ingCount) {
      el.ingCount.textContent = ingDone + '/' + recipe.ingredients.length;
    }
    if (el.stepCount) {
      el.stepCount.textContent = stepDone + '/' + recipe.steps.length;
    }
  }

  function openDetail(recipeId) {
    const sourceRecipe = findRecipe(recipeId);
    if (!sourceRecipe) return;
    const recipe = localizedRecipe(sourceRecipe);
    activeRecipeId = recipe.id;
    if (el.viewTitle) el.viewTitle.textContent = recipe.title;
    if (el.viewTag) el.viewTag.textContent = recipe.tag;
    if (el.viewIntro) {
      el.viewIntro.textContent = recipe.intro;
      el.viewIntro.hidden = !recipe.intro;
    }
    if (el.viewImage) {
      if (recipe.image) {
        el.viewImage.src = recipe.image;
        el.viewImage.alt = recipe.title;
        el.viewImage.hidden = false;
        if (el.viewFallback) el.viewFallback.hidden = true;
      } else {
        el.viewImage.removeAttribute('src');
        el.viewImage.hidden = true;
        if (el.viewFallback) el.viewFallback.hidden = false;
      }
    }
    renderChecklist(el.viewIngredients, recipe, 'ingredients');
    renderChecklist(el.viewSteps, recipe, 'steps');
    updateDetailProgress(recipe);
    if (el.sheetScroll) el.sheetScroll.scrollTop = 0;
    el.sheetModal?.classList.add('open');
  }

  function closeDetail() {
    activeRecipeId = null;
    el.sheetModal?.classList.remove('open');
  }

  function toggleCheck(kind, index, checked) {
    const recipe = findRecipe(activeRecipeId);
    if (!recipe) return;
    const length = kind === 'ingredients' ? recipe.ingredients.length : recipe.steps.length;
    if (!Number.isInteger(index) || index < 0 || index >= length) return;
    if (!checks[recipe.id] || typeof checks[recipe.id] !== 'object') {
      checks[recipe.id] = { ingredients: [], steps: [] };
    }
    const entry = checks[recipe.id];
    if (!Array.isArray(entry[kind])) entry[kind] = [];
    const list = entry[kind];
    const position = list.indexOf(index);
    if (checked && position === -1) {
      list.push(index);
      list.sort(function (a, b) { return a - b; });
    } else if (!checked && position !== -1) {
      list.splice(position, 1);
    }
    saveChecks();
    const row = el.sheet?.querySelector(
      '.recipe-check-input[data-kind="' + kind + '"][data-index="' + index + '"]'
    );
    if (row) row.closest('.recipe-check')?.classList.toggle('is-done', checked);
    updateDetailProgress(recipe);
    updateCardProgress(recipe);
  }

  function resetChecks() {
    const recipe = findRecipe(activeRecipeId);
    if (!recipe) return;
    delete checks[recipe.id];
    saveChecks();
    renderChecklist(el.viewIngredients, recipe, 'ingredients');
    renderChecklist(el.viewSteps, recipe, 'steps');
    updateDetailProgress(recipe);
    updateCardProgress(recipe);
    SMA.toast('marcações zeradas ‧°');
  }

  function deleteRecipe(recipeId, fromDetail) {
    const recipe = findRecipe(recipeId);
    if (!recipe) return;
    if (!window.confirm('apagar a receita "' + recipe.title + '"?')) return;
    recipes = recipes.filter(function (item) { return item.id !== recipe.id; });
    delete checks[recipe.id];
    persist();
    saveChecks();
    if (fromDetail) closeDetail();
    renderGrid();
    SMA.toast('receita apagada');
  }

  function buildShell() {
    root.textContent = '';
    const page = createElement('div', 'cookbook');

    const header = createElement('header', 'cookbook-header');
    const titleGroup = createElement('div', 'cookbook-title-group');
    titleGroup.appendChild(createElement('h1', 'cookbook-title', 'Cookbook'));
    titleGroup.appendChild(createElement('p', 'cookbook-subtitle', 'receitinhas pequenas pra desacelerar, adoçar o dia e cuidar de você ‧°'));
    header.appendChild(titleGroup);

    const actions = createElement('div', 'cookbook-actions');
    const searchBox = createElement('label', 'search-box cookbook-search');
    searchBox.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>';
    el.searchInput = document.createElement('input');
    el.searchInput.type = 'search';
    el.searchInput.id = 'recipe-search';
    el.searchInput.placeholder = 'buscar receita ou ingrediente...';
    el.searchInput.setAttribute('aria-label', 'buscar receitas');
    searchBox.appendChild(el.searchInput);
    actions.appendChild(searchBox);

    el.addButton = createElement('button', 'recipe-add-btn', '＋ nova receita');
    el.addButton.type = 'button';
    el.addButton.id = 'btn-add-recipe';
    actions.appendChild(el.addButton);
    header.appendChild(actions);
    page.appendChild(header);

    const filtersRow = createElement('div', 'cookbook-filters');
    el.filters = createElement('div', 'pill-filters recipe-filters');
    [
      ['all', 'Todas'],
      ['bebidas', 'Bebidas'],
      ['doces', 'Doces'],
      ['salgados', 'Salgados'],
      ['airfryer', 'Air fryer'],
      ['minhas', 'Minhas']
    ].forEach(function (item, index) {
      const pill = createElement('button', 'filter-pill' + (index === 0 ? ' active' : ''), item[1]);
      pill.type = 'button';
      pill.dataset.filter = item[0];
      el.filters.appendChild(pill);
    });
    filtersRow.appendChild(el.filters);
    el.count = createElement('span', 'cookbook-count');
    filtersRow.appendChild(el.count);
    page.appendChild(filtersRow);

    el.grid = createElement('div', 'recipe-grid');
    el.grid.id = 'recipe-grid';
    page.appendChild(el.grid);
    root.appendChild(page);
  }

  function openRecipeModal(recipe, fromDetail) {
    editingId = recipe ? recipe.id : null;
    editingFromDetail = Boolean(fromDetail && recipe);
    editingImage = recipe ? recipe.image : '';
    editingCaption = recipe ? recipe.caption : '';
    if (editingFromDetail) closeDetail();

    const name = SMA.select('#recipe-name-input');
    const tag = SMA.select('#recipe-tag-input');
    const intro = SMA.select('#recipe-intro-input');
    const ingredients = SMA.select('#recipe-ingredients-input');
    const steps = SMA.select('#recipe-prep-input');
    const title = SMA.select('#recipe-modal-title');
    const preview = SMA.select('#recipe-photo-preview');
    const removePhoto = SMA.select('#btn-recipe-photo-remove');
    const restore = SMA.select('#btn-recipe-restore');

    if (title) title.textContent = recipe ? 'Editar Receitinha' : 'Nova Receitinha';
    if (name) name.value = recipe ? recipe.title : '';
    if (tag) tag.value = recipe ? recipe.tag : 'da noite';
    if (intro) intro.value = recipe ? recipe.intro : '';
    if (ingredients) ingredients.value = recipe ? recipe.ingredients.join('\n') : '';
    if (steps) steps.value = recipe ? recipe.steps.join('\n') : '';
    if (preview) {
      preview.src = editingImage || '';
      preview.hidden = !editingImage;
    }
    if (removePhoto) removePhoto.hidden = !editingImage;
    if (restore) restore.hidden = !recipe || !DEFAULT_IDS.has(recipe.id);

    SMA.select('#modal-recipe')?.classList.add('open');
    setTimeout(function () {
      if (name) name.focus();
    }, 60);
  }

  function readPhoto(file) {
    if (!file) return;
    SMA.readImageFile(file, 1200, 0.85).then(function (dataUrl) {
      editingImage = dataUrl;
      const preview = SMA.select('#recipe-photo-preview');
      if (preview) {
        preview.src = dataUrl;
        preview.hidden = false;
      }
      const removePhoto = SMA.select('#btn-recipe-photo-remove');
      if (removePhoto) removePhoto.hidden = false;
    }).catch(function () {
      SMA.toast('não consegui abrir essa foto');
    });
  }

  function saveRecipe() {
    const name = SMA.select('#recipe-name-input');
    const tag = SMA.select('#recipe-tag-input');
    const intro = SMA.select('#recipe-intro-input');
    const ingredients = SMA.select('#recipe-ingredients-input');
    const stepsInput = SMA.select('#recipe-prep-input');
    const title = name.value.trim();
    const items = splitIngredients(ingredients.value);
    const steps = splitSteps(stepsInput.value);
    if (!title) {
      SMA.toast('dá um nome pra receitinha primeiro');
      name.focus();
      return;
    }
    if (items.length === 0) {
      SMA.toast('escreve pelo menos um ingrediente');
      ingredients.focus();
      return;
    }
    const previous = editingId ? findRecipe(editingId) : null;
    const recipe = normalize({
      id: previous ? previous.id : uniqueId(),
      title: title,
      tag: tag.value,
      intro: intro.value,
      image: editingImage,
      caption: editingCaption || title,
      ingredients: items,
      steps: steps,
      createdAt: previous ? previous.createdAt : Date.now()
    });

    if (previous) {
      const changed = previous.ingredients.join('\n') !== recipe.ingredients.join('\n')
        || previous.steps.join('\n') !== recipe.steps.join('\n');
      if (changed) {
        delete checks[previous.id];
        saveChecks();
      }
      recipes = recipes.map(function (item) { return item.id === previous.id ? recipe : item; });
    } else {
      recipes.push(recipe);
    }
    persist();
    SMA.select('#modal-recipe')?.classList.remove('open');
    renderGrid();
    if (editingFromDetail) {
      openDetail(recipe.id);
    } else if (!previous) {
      const card = el.grid?.querySelector('[data-id="' + recipe.id + '"]');
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    editingFromDetail = false;
    SMA.toast(previous ? 'receitinha atualizada ‧°' : 'receitinha guardada ‧°');
  }

  function restoreOriginal() {
    const current = editingId ? findRecipe(editingId) : null;
    const original = current ? DEFAULTS.find(function (item) { return item.id === current.id; }) : null;
    if (!original) return;
    if (!window.confirm('voltar essa receita pro jeito original? as suas marcações também vão sumir.')) return;
    const restored = normalize(original);
    recipes = recipes.map(function (item) { return item.id === current.id ? restored : item; });
    delete checks[current.id];
    persist();
    saveChecks();
    SMA.select('#modal-recipe')?.classList.remove('open');
    renderGrid();
    openDetail(restored.id);
    editingFromDetail = false;
    SMA.toast('receitinha restaurada ‧°');
  }

  function bind() {
    el.addButton?.addEventListener('click', function () {
      openRecipeModal(null, false);
    });

    el.searchInput?.addEventListener('input', SMA.debounce(function () {
      const value = el.searchInput.value;
      if (value === lastSearch) return;
      lastSearch = value;
      search = value;
      renderGrid();
    }, 140));

    el.filters?.addEventListener('click', function (event) {
      const pill = event.target.closest('.filter-pill');
      if (!pill) return;
      SMA.selectAll('.filter-pill', el.filters).forEach(function (item) {
        item.classList.toggle('active', item === pill);
      });
      filter = pill.dataset.filter || 'all';
      renderGrid();
    });

    el.grid?.addEventListener('click', function (event) {
      const card = event.target.closest('.recipe-card');
      if (!card) return;
      const id = card.dataset.id;
      const action = event.target.closest('[data-action]');
      if (action) {
        event.stopPropagation();
        if (action.dataset.action === 'edit') openRecipeModal(findRecipe(id), false);
        if (action.dataset.action === 'delete') deleteRecipe(id, false);
        return;
      }
      openDetail(id);
    });

    el.grid?.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const card = event.target.closest('.recipe-card');
      if (!card || event.target !== card) return;
      event.preventDefault();
      openDetail(card.dataset.id);
    });

    el.sheet?.addEventListener('change', function (event) {
      const input = event.target.closest('.recipe-check-input');
      if (!input) return;
      toggleCheck(input.dataset.kind, Number(input.dataset.index), input.checked);
    });

    SMA.select('#recipe-view-close')?.addEventListener('click', closeDetail);
    SMA.select('#recipe-view-reset')?.addEventListener('click', resetChecks);
    SMA.select('#recipe-view-edit')?.addEventListener('click', function () {
      openRecipeModal(findRecipe(activeRecipeId), true);
    });
    SMA.select('#recipe-view-delete')?.addEventListener('click', function () {
      deleteRecipe(activeRecipeId, true);
    });
    el.sheetModal?.addEventListener('click', function (event) {
      if (event.target === el.sheetModal) closeDetail();
    });

    const photoInput = SMA.select('#recipe-photo-input');
    SMA.select('#btn-recipe-photo')?.addEventListener('click', function () {
      photoInput?.click();
    });
    photoInput?.addEventListener('change', function (event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      readPhoto(file);
    });
    SMA.select('#btn-recipe-photo-remove')?.addEventListener('click', function () {
      editingImage = '';
      const preview = SMA.select('#recipe-photo-preview');
      if (preview) {
        preview.removeAttribute('src');
        preview.hidden = true;
      }
      const removePhoto = SMA.select('#btn-recipe-photo-remove');
      if (removePhoto) removePhoto.hidden = true;
    });
    SMA.select('#modal-cancel-recipe')?.addEventListener('click', function () {
      SMA.select('#modal-recipe')?.classList.remove('open');
      editingFromDetail = false;
    });
    SMA.select('#modal-save-recipe')?.addEventListener('click', saveRecipe);
    SMA.select('#btn-recipe-restore')?.addEventListener('click', restoreOriginal);
    SMA.select('#modal-recipe')?.addEventListener('keydown', function (event) {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        saveRecipe();
      }
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && activeRecipeId) closeDetail();
    });
  }

  function init() {
    root = SMA.select('#cookbook-root');
    if (!root) return;

    el.sheetModal = SMA.select('#modal-recipe-view');
    el.sheet = el.sheetModal ? el.sheetModal.querySelector('.recipe-sheet') : null;
    el.sheetScroll = SMA.select('.recipe-sheet-scroll');
    el.viewTitle = SMA.select('#recipe-view-title');
    el.viewTag = SMA.select('#recipe-view-tag');
    el.viewIntro = SMA.select('#recipe-view-intro');
    el.viewImage = SMA.select('#recipe-view-image');
    el.viewFallback = SMA.select('#recipe-view-fallback');
    el.viewIngredients = SMA.select('#recipe-view-ingredients');
    el.viewSteps = SMA.select('#recipe-view-steps');
    el.progressFill = SMA.select('#recipe-view-progress-fill');
    el.progressLabel = SMA.select('#recipe-view-progress-label');
    el.ingCount = SMA.select('#recipe-view-ing-count');
    el.stepCount = SMA.select('#recipe-view-step-count');

    checks = SMA.readJSON(CHECKS_KEY, {});
    if (!checks || typeof checks !== 'object' || Array.isArray(checks)) checks = {};

    recipes = load();
    pruneChecks();
    persist();
    saveChecks();

    buildShell();
    renderGrid();
    bind();
  }

  SMA.Recipes = { init: init };
})();
