export type ReportStatus = 'em_andamento' | 'finalizado';

export interface ReportDados {
  data: string;
  origemCronograma: string;
  local: string;
  tiposIlicitos: string;
  locaisIlicitos: string;
  principaisProvidencias: string;
}

export interface ReportOpm {
  nome: string;
  endereco: string;
  municipio: string;
  referencia: string;
  cnpjCpf: string;
  telefone: string;
}

export interface ReportHistorico {
  introducao: string;
  objetivoGeral: string;
  objetivosEspecificos: string;
  composicaoEquipes: string;
  obs1: string;
  obs2: string;
  acoesDesenvolvidas: string;
}

export interface ReportResumoOperacao {
  abordagens: string;
  visitasComunitarias: string;
  autosInfracao: string;
  autosInfracaoReais: string;
  embargos: string;
  areaEmbargada: string;
  notificacoes: string;
  termosApreensao: string;
  vistorias: string;
  tcos: string;
  bos: string;
}

export interface ReportEquipamentos {
  listaEquipamentos: string;
  veiculoPlaca: string;
  comandanteNome: string;
  comandanteFuncao: string;
}

export interface EquipeGrupo {
  id: string;
  orgao: string;
  integrantes: string;
}

export interface AnexoMeta {
  id: string;
  name: string;
  title?: string;
  mimeType: string;
  sizeBytes: number;
}

export interface PhotoMeta {
  id: string;
  caption: string;
  width: number;
  height: number;
}

export interface MissionDay {
  id: string;
  reportId: string;
  orderIndex: number;
  dataStr: string;
  diaSemana: string;
  acoesDesenvolvidas: string;
  veiculoHi: string;
  veiculoHf: string;
  photosMeta: PhotoMeta[];
  createdAt: string;
  updatedAt: string;
}

export interface MissionReport {
  id: string;
  status: ReportStatus;
  title: string;
  dados: ReportDados;
  opm: ReportOpm;
  historico: ReportHistorico;
  consideracoesFinais: string;
  resumoOperacao: ReportResumoOperacao;
  equipamentos: ReportEquipamentos;
  equipes: EquipeGrupo[];
  anexosMeta: AnexoMeta[];
  daysCount: number;
  photosCount: number;
  createdAt: string;
  updatedAt: string;
  finalizedAt?: string;
}

export function createDefaultReportTemplate(): Omit<MissionReport, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    status: 'em_andamento',
    title: 'RELATÓRIO DA OPERAÇÃO CURUPIRA — NOVA MISSÃO',
    dados: {
      data: '19/02/2024 a 26/02/2024.',
      origemCronograma: 'Ordem de Serviço nº 011/BPA, Operação CURUPIRA IX/2024 ACURAUÁ – TARAUACÁ.',
      local: 'Município de TARAUACÁ',
      tiposIlicitos: 'Ilícitos ambientais.',
      locaisIlicitos: 'Na extensão da BR 364 de Tarauacá ao Rio Liberdade.',
      principaisProvidencias:
        'Policiamento ostensivo, fiscalizando juntamente com a equipes do IMAC e SEMA de Rio Branco, os possíveis polígonos de desmate que foram elencados pelo setor de Geoprocessamento do BPA, além dos demais crimes ambientais.',
    },
    opm: {
      nome: 'Batalhão de Policiamento Ambiental - BPA',
      endereco: 'BR 364 km 02, Alameda Hungria–s/n– Complexo Cieps.',
      municipio: 'Rio Branco',
      referencia: 'Rotatória da Uninorte.',
      cnpjCpf: '04.033.205/0001-03',
      telefone: '3227-5095',
    },
    historico: {
      introducao:
        'Cumprindo o cronograma do setor de Geoprocessamento BPA/PMAC, conforme Ordem de Serviço nº 011/2024, esta guarnição se deslocou ao município de Tarauacá para realizar a fiscalização de polígonos de desmate que foram previamente constatados naquela região.',
      objetivoGeral:
        '- Realizar ações preventivas e repressivas aos ilícitos ambientais, com foco no combate aos incêndios florestais e devastações criminosas, em locais alvos de denúncias e áreas prioritárias elencadas através dos dados de desmatamento e de análise criminal, análise de imagens de satélite ou apontadas por alertas do setor de Geoprocessamento do BPA;\n- Apoiar as ações do estado coordenada pela SEPLAG, através de ações planejadas pelo Grupo Operacional de Comando e Controle, com a finalidade de promover integração das ações nas áreas de VISTO DO CPO-I e 2, meio ambiente, segurança, infraestrutura e planejamento para o combate ao desmatamento e demais ilícitos ambientais;',
      objetivosEspecificos:
        '- Reduzir os índices de queimadas e incêndios florestais do Acre;\n- Realizar ações de pronto emprego de efetivo e recursos frente a operação de combate ao desmatamento e incêndios florestais;\n- Identificar e responsabilizar os financiadores e mandantes do crime de desmatamento e incêndios florestais;\n- Combater invasões de terras públicas e privadas que são fomentadas do desmatamento, grandes causadores de incêndios no Estado do Acre;\n- Realizar incursões a pé e aéreas, utilizando RPA, identificando áreas desmatadas ou com sinais de invasão em terras públicas e privadas bem como outras atividades criminosas em área de fronteira;\n- Realizar ações de prevenção e combate a retirada ilegal e furto de madeira, caça ilegal, mineração e outros ilícitos;\n- Cumprir demandas do Ministério Público Estadual, Federal, PGE, Poder Judiciárias, particulares, recebidas pela Polícia Militar;\n- Realizar palestra focada na educação ambiental, visando sensibilizar os moradores locais para as alternativas legais, restrições, papel dos órgãos, prevenção a queimadas e outros crimes;',
      composicaoEquipes: '- 04 (quatro) Policiais Militares do BPA;',
      obs1: 'Todas as Coordenadas Geográficas marcadas no GPS da equipe do BPA estão em WGS84.',
      obs2: 'Todo o registro fotográfico deste Relatório foi realizado pelo 2º sargento J. Natalino, por aparelho do tipo Smartphone com sistema Android, e de uso pessoal, assim como pela SD Maria com a utilização do RPA.',
      acoesDesenvolvidas:
        'Descreva aqui a síntese geral das ações desenvolvidas ao longo da operação (ou utilize o botão para compilar a partir dos dias registrados no Cronograma da Missão).',
    },
    consideracoesFinais:
      'Recomendações: As próximas equipes de levantamentos quando deslocarem a UGAI para proceder com levantamentos para uma possível entrada na Floresta da CEFERG para continuar com os cadastramentos dos moradores e invasores da fundiária da floresta, onde é um trajeto muito longo adentrando na mata fechada onde não há acesso de ramais ou estradas até os locais, prepararem-se melhor na questão da logística para irem aos locais, pois é muito longo o trajeto, muito chuvosa a região nessa época e de difícil acesso em virtude das inúmeras montanhas da localidade.',
    resumoOperacao: {
      abordagens: '00',
      visitasComunitarias: '00',
      autosInfracao: '00',
      autosInfracaoReais: '00',
      embargos: '00',
      areaEmbargada: '00',
      notificacoes: '00',
      termosApreensao: '00',
      vistorias: '00',
      tcos: '00',
      bos: '00',
    },
    equipamentos: {
      listaEquipamentos:
        '- 01 (um) GPS Garmin GPS MAPS 68sc;\n- 02 (duas) Carabinas IA 2- calibre 556;\n- 04 (quatro) Pistolas Bereta 9mm APX.\n- 03 (três) Algemas.\n- 01 (uma) viatura da marca/modelo L 200 Triton de Placas: SGX 4H77.\n- 01 (Um) Drone de marca Mavic pro da DJI.',
      veiculoPlaca: 'L-200 Triton de Placa: SGX 4H77',
      comandanteNome: '',
      comandanteFuncao: 'Comandante da Guarnição',
    },
    equipes: [
      {
        id: 'eq-bpa',
        orgao: 'BPA',
        integrantes: '',
      },
      {
        id: 'eq-sema',
        orgao: 'SEMA',
        integrantes:
          'Quelyson Souza de Lima – Chefe da equipe\nManoel Pereira de Lima – técnico\nBenicio Marques Neto - Motorista',
      },
      {
        id: 'eq-imac',
        orgao: 'IMAC',
        integrantes:
          'Jackson domingos de Oliveira – fiscal do IMAC e Chefe da equipe\nAntônio Carlos Souza da Silva – Fiscal do IMAC\nRogerio de Jesus canizo - Motorista',
      },
      {
        id: 'eq-reservado',
        orgao: 'RESERVADO',
        integrantes:
          '3° SGT PMAC Messias Junior Dantas de Souza – RG 3722\n3° SGT PMAC Evercly Nogueira Borges Lima – RG 4048\n3° SGT PMAC Alisson Souza Silva - RG 3789\n3° SGT PMAC Joel Pisco da Silva RG - 3794',
      },
    ],
    anexosMeta: [],
    daysCount: 0,
    photosCount: 0,
  };
}
