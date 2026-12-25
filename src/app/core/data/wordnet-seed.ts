import { DictionaryEntry } from '../models';

const ATTRIBUTION = 'WordNet 3.0, Princeton University. Curated subset for the prototype.';
const LICENSE = 'WordNet 3.0 license (permissive academic use; see About).';

let ordinal = 0;

function sense(
  gloss: string,
  examples: string[] = [],
  synonyms: string[] = [],
  antonyms: string[] = [],
  extra: { register?: string; domain?: string; frequencyRank?: number } = {},
) {
  ordinal += 1;
  return {
    id: `wn-sense-${ordinal}`,
    gloss,
    examples,
    synonyms,
    antonyms,
    frequencyRank: extra.frequencyRank ?? ordinal,
    ...(extra.register ? { register: extra.register } : {}),
    ...(extra.domain ? { domain: extra.domain } : {}),
  };
}

function entry(
  lemma: string,
  partOfSpeech: string,
  senses: DictionaryEntry['senses'],
  pronunciation?: string,
): DictionaryEntry {
  const slug = lemma.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return {
    id: `wn-${slug}-${partOfSpeech}-${senses[0]?.id ?? 'x'}`,
    lemma,
    normalizedLemma: lemma.toLowerCase(),
    partOfSpeech,
    ...(pronunciation ? { pronunciation } : {}),
    senses,
    source: 'wordnet',
    license: LICENSE,
    attribution: ATTRIBUTION,
    sourceUrl: `https://wordnet.princeton.edu/`,
  };
}

export const WORDNET_SEED: DictionaryEntry[] = [
  entry('bank', 'noun', [
    sense('A financial institution that accepts deposits and channels the money into lending activities.', ['He deposited the check at the bank.'], ['depository financial institution', 'banking concern'], [], { frequencyRank: 1 }),
    sense('Sloping land, especially the land alongside a river or lake.', ['They sat on the river bank and watched the current.'], ['embankment', 'waterside'], [], { frequencyRank: 2 }),
    sense('A long ridge or pile, as of earth, clouds, or snow.', ['A bank of fog rolled across the road.'], ['ridge', 'mound', 'mass'], [], { frequencyRank: 3 }),
    sense('A supply or stock held in reserve for future use.', ['The hospital keeps a bank of blood plasma.'], ['reserve', 'stockpile'], [], { frequencyRank: 4 }),
  ], '/bæŋk/'),
  entry('bank', 'verb', [
    sense('To tilt or cause to tilt sideways in a turn.', ['The plane banked sharply to the left.'], ['tilt', 'lean', 'incline'], [], { frequencyRank: 5 }),
    sense('To deposit money in a bank.', ['She banked the proceeds from the sale.'], ['deposit', 'save'], ['withdraw'], { frequencyRank: 6 }),
  ]),
  entry('run', 'verb', [
    sense('To move quickly on foot, faster than walking.', ['She ran to catch the train.'], ['sprint', 'dash', 'jog'], ['walk'], { frequencyRank: 1 }),
    sense('To operate or cause to operate.', ['He runs a small bookshop.'], ['operate', 'manage', 'direct'], [], { frequencyRank: 2 }),
    sense('To flow, as a liquid.', ['The river runs through the valley.'], ['flow', 'stream'], [], { frequencyRank: 3 }),
    sense('To continue or extend in space or time.', ['The road runs along the coast.'], ['extend', 'stretch'], [], { frequencyRank: 4 }),
  ], '/rʌn/'),
  entry('run', 'noun', [
    sense('An act or instance of running.', ['She went for a run before breakfast.'], ['jog', 'sprint'], [], { frequencyRank: 5 }),
    sense('A continuous sequence or series.', ['The play had a long run on Broadway.'], ['series', 'sequence', 'streak'], [], { frequencyRank: 6 }),
  ]),
  entry('light', 'noun', [
    sense('The natural agent that makes things visible and gives color to the world.', ['The morning light filled the kitchen.'], ['illumination', 'brightness'], ['darkness'], { frequencyRank: 1 }),
    sense('A source of illumination, such as a lamp.', ['Turn on the light in the hall.'], ['lamp', 'lantern'], [], { frequencyRank: 2 }),
    sense('A particular aspect or way of considering something.', ['The new evidence cast a different light on the case.'], ['perspective', 'angle', 'aspect'], [], { frequencyRank: 3 }),
  ], '/laɪt/'),
  entry('light', 'adjective', [
    sense('Having enough natural illumination; not dark.', ['The room was bright and light.'], ['bright', 'well-lit'], ['dark'], { frequencyRank: 4 }),
    sense('Of little weight; easy to lift or carry.', ['The suitcase was surprisingly light.'], ['lightweight', 'portable'], ['heavy'], { frequencyRank: 5 }),
    sense('Not serious; intended to entertain.', ['We watched a light comedy after dinner.'], ['entertaining', 'amusing'], ['serious'], { frequencyRank: 6 }),
  ]),
  entry('set', 'verb', [
    sense('To put or place something in a specified position.', ['She set the vase on the table.'], ['place', 'put', 'position'], ['remove'], { frequencyRank: 1 }),
    sense('To adjust or arrange a device to a particular setting.', ['He set the alarm for six.'], ['adjust', 'regulate'], [], { frequencyRank: 2 }),
    sense('To establish or fix something definitely.', ['The committee set a new deadline.'], ['establish', 'fix', 'determine'], [], { frequencyRank: 3 }),
    sense('To go down below the horizon.', ['The sun set behind the hills.'], ['descend', 'sink'], ['rise'], { frequencyRank: 4 }),
  ], '/sɛt/'),
  entry('set', 'noun', [
    sense('A group or collection of things that belong together.', ['She bought a set of matching glasses.'], ['collection', 'group', 'kit'], [], { frequencyRank: 5 }),
    sense('A collection of scenery and properties for a stage or film production.', ['The actors waited on the set.'], ['stage set', 'scenery'], [], { frequencyRank: 6 }),
  ]),
  entry('spring', 'noun', [
    sense('The season between winter and summer, when plants begin to grow.', ['The garden comes alive in spring.'], ['springtime'], [], { frequencyRank: 1 }),
    sense('A coiled piece of metal that returns to its shape after being pressed or stretched.', ['The old sofa has a broken spring.'], ['coil'], [], { frequencyRank: 2 }),
    sense('A natural source where water rises from the ground.', ['We filled our bottles at a mountain spring.'], ['fountain', 'source', 'well'], [], { frequencyRank: 3 }),
    sense('An elastic quality or the ability to recover quickly.', ['There was a spring in her step.'], ['bounce', 'elasticity'], [], { frequencyRank: 4 }),
  ], '/sprɪŋ/'),
  entry('spring', 'verb', [
    sense('To move suddenly and rapidly upward or forward.', ['The cat sprang onto the windowsill.'], ['leap', 'jump', 'bound'], [], { frequencyRank: 5 }),
    sense('To arise or develop unexpectedly.', ['New businesses sprang up along the road.'], ['arise', 'emerge', 'develop'], [], { frequencyRank: 6 }),
  ]),
  entry('charge', 'noun', [
    sense('A price asked for goods or services.', ['There is a small charge for delivery.'], ['fee', 'cost', 'price'], [], { frequencyRank: 1 }),
    sense('A formal accusation of a crime.', ['He was arrested on a charge of fraud.'], ['accusation', 'allegation'], [], { frequencyRank: 2 }),
    sense('The amount of electricity stored in a battery or carried by a body.', ['The phone needs a charge.'], ['power', 'energy'], [], { frequencyRank: 3 }),
    sense('A person or thing entrusted to someone’s care.', ['The nurse took charge of the ward.'], ['care', 'custody', 'responsibility'], [], { frequencyRank: 4 }),
  ], '/tʃɑːrdʒ/'),
  entry('charge', 'verb', [
    sense('To demand an amount as a price.', ['The hotel charges extra for parking.'], ['bill', 'levy'], [], { frequencyRank: 5 }),
    sense('To accuse someone formally of a crime.', ['The prosecutor charged him with theft.'], ['accuse', 'indict'], [], { frequencyRank: 6 }),
    sense('To supply a battery with electricity.', ['She charged her phone at the café.'], ['recharge', 'power'], ['discharge'], { frequencyRank: 7 }),
  ]),
  entry('novel', 'noun', [
    sense('A long fictional prose narrative that usually explores characters and events in a connected plot.', ['She is writing a novel set in nineteenth-century Vienna.'], ['book', 'fiction', 'narrative'], [], { frequencyRank: 1 }),
  ], '/ˈnɒvəl/'),
  entry('novel', 'adjective', [
    sense('New, original, and unlike anything previously known.', ['The team proposed a novel approach to the problem.'], ['original', 'innovative', 'fresh'], ['familiar', 'conventional'], { frequencyRank: 2 }),
  ]),
  entry('context', 'noun', [
    sense('The circumstances that form the setting for an event, statement, or idea and in terms of which it can be fully understood.', ['The remark makes more sense in context.'], ['setting', 'background', 'circumstances'], [], { frequencyRank: 1 }),
    sense('The parts of a written or spoken statement that precede or follow a word or passage and influence its meaning.', ['You can often guess a word’s meaning from context.'], ['surrounding text', 'frame'], [], { frequencyRank: 2 }),
    sense('The social, historical, or cultural environment in which something exists.', ['The novel reflects the political context of its time.'], ['environment', 'milieu'], [], { frequencyRank: 3 }),
  ], '/ˈkɒntɛkst/'),
  entry('book', 'noun', [
    sense('A written or printed work consisting of pages bound together.', ['She opened the book at the first chapter.'], ['volume', 'text'], [], { frequencyRank: 1 }),
    sense('A set of records or accounts.', ['The accountant checked the books.'], ['ledger', 'records'], [], { frequencyRank: 2 }),
  ], '/bʊk/'),
  entry('book', 'verb', [
    sense('To reserve accommodation, a ticket, or a place in advance.', ['We booked a table for two.'], ['reserve', 'schedule'], ['cancel'], { frequencyRank: 3 }),
  ]),
  entry('break', 'verb', [
    sense('To separate into pieces as a result of force.', ['The glass broke on the floor.'], ['shatter', 'fracture', 'split'], ['mend'], { frequencyRank: 1 }),
    sense('To interrupt or bring an activity to a temporary stop.', ['The referee broke the silence with a whistle.'], ['interrupt', 'suspend'], ['continue'], { frequencyRank: 2 }),
    sense('To surpass or beat a record.', ['She broke the world record.'], ['surpass', 'beat'], [], { frequencyRank: 3 }),
  ], '/breɪk/'),
  entry('break', 'noun', [
    sense('A pause from work or activity.', ['They took a short break after lunch.'], ['pause', 'rest', 'interval'], [], { frequencyRank: 4 }),
    sense('A sudden change or interruption in continuity.', ['A break in the weather let us walk home.'], ['interruption', 'gap'], [], { frequencyRank: 5 }),
  ]),
  entry('fair', 'adjective', [
    sense('Treating people equally and without bias.', ['The judge made a fair decision.'], ['just', 'impartial', 'equitable'], ['unfair', 'biased'], { frequencyRank: 1 }),
    sense('Reasonably good but not excellent.', ['The performance was fair, though uneven.'], ['adequate', 'passable'], ['excellent'], { frequencyRank: 2 }),
    sense('Pale or light in complexion.', ['She had fair hair and green eyes.'], ['pale', 'light'], ['dark'], { frequencyRank: 3 }),
  ]),
  entry('fine', 'adjective', [
    sense('Of high quality; excellent.', ['They served a fine bottle of wine.'], ['excellent', 'superb', 'choice'], ['poor'], { frequencyRank: 1 }),
    sense('In good health or satisfactory condition.', ['I feel fine now, thank you.'], ['well', 'healthy', 'okay'], ['unwell'], { frequencyRank: 2 }),
    sense('Very thin or delicate in texture.', ['A fine layer of dust covered the shelf.'], ['thin', 'delicate'], ['coarse'], { frequencyRank: 3 }),
  ]),
  entry('kind', 'noun', [
    sense('A group of people or things sharing characteristics; a type.', ['What kind of music do you like?'], ['type', 'sort', 'variety'], [], { frequencyRank: 1 }),
  ]),
  entry('kind', 'adjective', [
    sense('Having a gentle, caring, or generous nature.', ['It was kind of you to wait.'], ['considerate', 'gentle', 'generous'], ['cruel', 'unkind'], { frequencyRank: 2 }),
  ]),
  entry('place', 'noun', [
    sense('A particular position, point, or area in space.', ['This is a good place for a picnic.'], ['location', 'spot', 'site'], [], { frequencyRank: 1 }),
    sense('A role or position within a group or system.', ['She earned her place on the team.'], ['position', 'role', 'standing'], [], { frequencyRank: 2 }),
  ]),
  entry('point', 'noun', [
    sense('An idea, opinion, or fact being discussed.', ['That is a fair point.'], ['argument', 'idea', 'observation'], [], { frequencyRank: 1 }),
    sense('A particular moment in time.', ['At that point, the lights went out.'], ['moment', 'juncture'], [], { frequencyRank: 2 }),
    sense('The tapered end of a sharp object.', ['The pencil has a sharp point.'], ['tip', 'spike'], [], { frequencyRank: 3 }),
  ]),
  entry('right', 'adjective', [
    sense('Correct or true according to fact or reason.', ['You gave the right answer.'], ['correct', 'accurate'], ['wrong'], { frequencyRank: 1 }),
    sense('Morally good or justified.', ['They fought for the right cause.'], ['just', 'proper', 'ethical'], ['wrong'], { frequencyRank: 2 }),
    sense('On or toward the side of the body that is east when facing north.', ['He injured his right hand.'], ['starboard'], ['left'], { frequencyRank: 3 }),
  ]),
  entry('sound', 'noun', [
    sense('Vibrations that travel through air or another medium and can be heard.', ['The sound of rain on the roof was soothing.'], ['noise', 'tone'], ['silence'], { frequencyRank: 1 }),
    sense('A narrow body of water connecting two larger bodies.', ['The ship sailed through the sound.'], ['strait', 'channel'], [], { frequencyRank: 2 }),
  ]),
  entry('state', 'noun', [
    sense('The condition of someone or something at a particular time.', ['The building was in a poor state of repair.'], ['condition', 'shape', 'situation'], [], { frequencyRank: 1 }),
    sense('A politically organized territory with its own government.', ['She studied the history of the state.'], ['nation', 'country', 'polity'], [], { frequencyRank: 2 }),
  ]),
  entry('state', 'verb', [
    sense('To express something clearly in speech or writing.', ['The report states that sales have risen.'], ['declare', 'assert', 'say'], [], { frequencyRank: 3 }),
  ]),
  entry('time', 'noun', [
    sense('The indefinite continued progress of existence and events.', ['Time passes more slowly when you are waiting.'], ['duration', 'passage'], [], { frequencyRank: 1 }),
    sense('A particular point or period in time.', ['At the time, I did not understand.'], ['moment', 'period', 'occasion'], [], { frequencyRank: 2 }),
    sense('An occasion or instance.', ['I have seen that film three times.'], ['occasion', 'instance'], [], { frequencyRank: 3 }),
  ]),
  entry('watch', 'verb', [
    sense('To look at something attentively for a period of time.', ['We watched the birds from the window.'], ['observe', 'view', 'study'], ['ignore'], { frequencyRank: 1 }),
    sense('To be careful or vigilant about something.', ['Watch your step on the wet floor.'], ['mind', 'heed'], [], { frequencyRank: 2 }),
  ]),
  entry('well', 'adverb', [
    sense('In a good, satisfactory, or skillful way.', ['She sings well.'], ['skillfully', 'properly'], ['badly'], { frequencyRank: 1 }),
    sense('Thoroughly or completely.', ['The mixture should be well stirred.'], ['thoroughly', 'fully'], [], { frequencyRank: 2 }),
  ]),
  entry('mind', 'noun', [
    sense('The faculty of consciousness, thought, and reasoning.', ['A troubling idea crossed her mind.'], ['intellect', 'psyche', 'understanding'], ['body'], { frequencyRank: 1 }),
    sense('A person’s attention or thoughts.', ['Keep your mind on the task.'], ['attention', 'focus'], [], { frequencyRank: 2 }),
  ]),
  entry('matter', 'noun', [
    sense('A subject or situation under consideration.', ['This is a private matter.'], ['affair', 'issue', 'subject'], [], { frequencyRank: 1 }),
    sense('Physical substance that occupies space and has mass.', ['Matter can exist as a solid, liquid, or gas.'], ['substance', 'material'], ['energy'], { frequencyRank: 2 }),
  ]),
  entry('order', 'noun', [
    sense('A state in which everything is arranged properly.', ['She put her papers in order.'], ['arrangement', 'organization'], ['disorder'], { frequencyRank: 1 }),
    sense('An authoritative instruction or command.', ['The general gave the order to advance.'], ['command', 'instruction', 'directive'], [], { frequencyRank: 2 }),
    sense('A request for goods or food.', ['The waiter took our order.'], ['request', 'purchase'], [], { frequencyRank: 3 }),
  ]),
  entry('play', 'verb', [
    sense('To engage in activity for enjoyment rather than a serious purpose.', ['The children played in the garden.'], ['frolic', 'amuse oneself'], ['work'], { frequencyRank: 1 }),
    sense('To perform a musical instrument or a piece of music.', ['She plays the violin beautifully.'], ['perform', 'execute'], [], { frequencyRank: 2 }),
    sense('To take part in a game or sport.', ['He plays football on weekends.'], ['compete', 'participate'], [], { frequencyRank: 3 }),
  ]),
  entry('stand', 'verb', [
    sense('To be in an upright position supported by the feet.', ['She stood by the window.'], ['rise', 'be upright'], ['sit', 'lie'], { frequencyRank: 1 }),
    sense('To endure or tolerate something.', ['I cannot stand this noise.'], ['tolerate', 'bear', 'endure'], [], { frequencyRank: 2 }),
    sense('To remain valid or in effect.', ['The original agreement still stands.'], ['remain', 'hold'], [], { frequencyRank: 3 }),
  ]),
  entry('work', 'noun', [
    sense('Activity involving mental or physical effort done to achieve a purpose.', ['The restoration was hard work.'], ['labor', 'effort', 'toil'], ['rest'], { frequencyRank: 1 }),
    sense('A task or album, book, or other product of creative effort.', ['Her latest work was published in spring.'], ['creation', 'piece', 'composition'], [], { frequencyRank: 2 }),
  ]),
  entry('issue', 'noun', [
    sense('An important topic or problem for debate or discussion.', ['Climate change is a pressing issue.'], ['matter', 'problem', 'topic'], [], { frequencyRank: 1 }),
    sense('A particular edition of a magazine, newspaper, or journal.', ['The March issue features a long interview.'], ['edition', 'number'], [], { frequencyRank: 2 }),
  ]),
  entry('current', 'adjective', [
    sense('Belonging to the present time; happening now.', ['The current situation is stable.'], ['present', 'contemporary', 'existing'], ['past', 'future'], { frequencyRank: 1 }),
  ]),
  entry('current', 'noun', [
    sense('A continuous flow of water, air, or electricity in a particular direction.', ['The current was too strong for swimming.'], ['flow', 'stream', 'draft'], [], { frequencyRank: 2 }),
    sense('A general tendency or course of events.', ['The current of public opinion shifted.'], ['trend', 'drift', 'tendency'], [], { frequencyRank: 3 }),
  ]),
  entry('letter', 'noun', [
    sense('A written or printed communication addressed to a person or organization.', ['She wrote a long letter to her brother.'], ['missive', 'correspondence'], [], { frequencyRank: 1 }),
    sense('A character representing a speech sound in writing.', ['The word begins with the letter B.'], ['character', 'symbol'], [], { frequencyRank: 2 }),
  ]),
  entry('cell', 'noun', [
    sense('The smallest structural and functional unit of a living organism.', ['The microscope revealed a single cell.'], ['organism unit'], [], { frequencyRank: 1 }),
    sense('A small room for a prisoner or monk.', ['The prisoner returned to his cell.'], ['room', 'chamber'], [], { frequencyRank: 2 }),
    sense('A device that generates electricity by chemical reaction.', ['The torch needs a new cell.'], ['battery'], [], { frequencyRank: 3 }),
  ]),
  entry('table', 'noun', [
    sense('A piece of furniture with a flat top supported by legs.', ['We ate dinner at the kitchen table.'], ['desk', 'board'], [], { frequencyRank: 1 }),
    sense('An arrangement of data in rows and columns.', ['The results appear in the table below.'], ['chart', 'grid', 'matrix'], [], { frequencyRank: 2 }),
  ]),
  entry('power', 'noun', [
    sense('The ability or capacity to do something.', ['The medicine has the power to relieve pain.'], ['ability', 'capacity', 'capability'], ['weakness'], { frequencyRank: 1 }),
    sense('Political or social control or influence.', ['The party remained in power for a decade.'], ['authority', 'control', 'influence'], [], { frequencyRank: 2 }),
    sense('Energy supplied to operate a device.', ['The storm cut the power to the village.'], ['electricity', 'energy'], [], { frequencyRank: 3 }),
  ]),
  entry('field', 'noun', [
    sense('An area of open land, especially one used for farming.', ['The sheep grazed in the field.'], ['meadow', 'pasture', 'paddock'], [], { frequencyRank: 1 }),
    sense('A particular branch of study or activity.', ['She is an expert in her field.'], ['discipline', 'domain', 'area'], [], { frequencyRank: 2 }),
    sense('A region in which a force is exerted.', ['The magnetic field deflected the compass.'], ['force region'], [], { frequencyRank: 3 }),
  ]),
  entry('line', 'noun', [
    sense('A long, narrow mark or band.', ['Draw a straight line across the page.'], ['stroke', 'mark', 'streak'], [], { frequencyRank: 1 }),
    sense('A row of people or things waiting or arranged.', ['The line stretched around the corner.'], ['queue', 'row', 'file'], [], { frequencyRank: 2 }),
    sense('A remark or short passage of speech.', ['She forgot her next line.'], ['remark', 'sentence', 'utterance'], [], { frequencyRank: 3 }),
  ]),
  entry('key', 'noun', [
    sense('A small piece of shaped metal used to open a lock.', ['He turned the key in the door.'], ['latchkey'], [], { frequencyRank: 1 }),
    sense('Something that explains or solves a problem.', ['Patience is the key to learning.'], ['clue', 'solution', 'answer'], [], { frequencyRank: 2 }),
    sense('A button on a keyboard or a scale in music.', ['Press the Enter key.'], ['button', 'tonic'], [], { frequencyRank: 3 }),
  ]),
  entry('sentence', 'noun', [
    sense('A set of words that is complete in itself and expresses a statement, question, or command.', ['The sentence was clear and concise.'], ['statement', 'clause'], [], { frequencyRank: 1 }),
    sense('A judgment pronounced by a court of law.', ['The judge delivered the sentence.'], ['judgment', 'ruling', 'verdict'], [], { frequencyRank: 2 }),
  ]),
  entry('word', 'noun', [
    sense('A single distinct meaningful element of speech or writing.', ['She chose each word carefully.'], ['term', 'expression'], [], { frequencyRank: 1 }),
    sense('A command, promise, or piece of news.', ['He gave his word that he would return.'], ['promise', 'pledge', 'assurance'], [], { frequencyRank: 2 }),
    sense('A brief remark or conversation.', ['I would like a word with you.'], ['remark', 'chat'], [], { frequencyRank: 3 }),
  ]),
  entry('house', 'noun', [
    sense('A building for people to live in.', ['They bought a house near the park.'], ['home', 'residence', 'dwelling'], [], { frequencyRank: 1 }),
    sense('A legislative or deliberative assembly.', ['The bill passed the lower house.'], ['assembly', 'chamber'], [], { frequencyRank: 2 }),
  ]),
  entry('home', 'noun', [
    sense('The place where one lives and feels a sense of belonging.', ['She felt at home in the old library.'], ['residence', 'dwelling', 'abode'], [], { frequencyRank: 1 }),
    sense('An institution where people receive care.', ['He moved into a nursing home.'], ['institution', 'residence'], [], { frequencyRank: 2 }),
  ]),
];

export const SAMPLE_IDIOMS: Record<string, string> = {
  'bite the bullet': 'To endure a difficult or unpleasant situation with courage, often because it cannot be avoided.',
  'break the ice': 'To initiate conversation or ease social tension in an unfamiliar situation.',
  'under the weather': 'To feel slightly unwell or in low spirits.',
  'spill the beans': 'To reveal a secret, often unintentionally or prematurely.',
  'burn the midnight oil': 'To work late into the night.',
  'piece of cake': 'Something very easy to accomplish.',
};

export const WORDNET_STATS = {
  version: 'WordNet 3.0 (curated prototype subset)',
  license: LICENSE,
  attribution: ATTRIBUTION,
};
