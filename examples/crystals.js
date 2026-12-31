const palette = [
  'k:#261444', 'd:#49217C', 'v:#7230B8', 'm:#9D51F4', 'l:#CB8BFF',
  'r:#F0C0FF', 'h:#FFF5FF', 'c:#8DCDFF', 'b:#6653DB'
];

function crystal(name, rows) {
  return { name, palette, outline: 'k', mx: false, commands: [{ op: 'grid', args: [2, 2], rows }] };
}

export const crystals = [
  crystal('Осколок', [
    '.......rr...',
    '.....rhhlm..',
    '....rhlmlmv.',
    '...lhllmlmd.',
    '...rmlmllvd.',
    '..lhlvmrvbd.',
    '..rmmvlmvbd.',
    '..lmvlmvvb..',
    '..mvmmvdbc..',
    '..vllvdbb...',
    '.lrmvdb.....',
    '.cmvb.......'
  ]),
  crystal('Друза', [
    '.....r......',
    '....rhl.....',
    '...rhlmv....',
    '...lllmv....',
    '.r.lmmvd..rl',
    'rhlmvmvd.rlm',
    'llmvvlvdrhmv',
    '.lmvdlvrlmvd',
    '.mmvdvllmvb.',
    '..mvvmvmvb..',
    '..vbdvdbbc..',
    '...cbbbd....'
  ]),
  crystal('Звезда', [
    '.....rr.....',
    '....rhlm....',
    '...rhllmv...',
    '..lhllmmvv..',
    '.llmrrrlmvd.',
    'rhmrlhrlmvbd',
    'llmlrrlmvdbb',
    '.mmvllmvdbb.',
    '..vvmmvdbb..',
    '...vvvdbc...',
    '....vdbb....',
    '.....bc.....'
  ])
];
