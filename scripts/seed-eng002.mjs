#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const isRemote = process.argv.includes('--remote');
const esc = (s) => String(s).replace(/'/g, "''");

const start = new Date().toISOString();
const end = '2026-12-20T17:59:59.000Z';

const passages = [
  ['Passage 1 — An Honest Man: An honest man abstains (a) ____ corruption. He does not associate (b) ____ corrupt people. He derives pleasure (c) ____ good activities. He does not aspire (d) ____ wealth and always keeps himself aloof (e) ____ greedy people.', ['from', 'with', 'from', 'after', 'from']],
  ['Passage 2 — Corruption: Corruption is a curse (a) ____ a nation. It is a great hindrance (b) ____ development. For corrupt people, a nation will surely sink (c) ____ oblivion. Corrupt people are hated by all. The common people have no respect (d) ____ them. They are devoid (e) ____ honesty.', ['for', 'to', 'into', 'for', 'of']],
  ['Passage 3 — Usefulness of Trees: Trees are very useful (a) ____ man. They are highly essential (b) ____ our existence. They protect the rich top soil (c) ____ getting washed away by rain water and floods. They add beauty (d) ____ our lives. They provide us (e) ____ food, wood, shade, shelter and so on.', ['to', 'for', 'from', 'to', 'with']],
  ['Passage 4 — Reading Books: Some people get pleasure (a) ____ reading books. Reading books is a good habit. The pleasure (b) ____ reading books is different (c) ____ the pleasure of hearing songs. Books are our best companion (d) ____ life. Reading books keeps us free (e) ____ tension and anxiety.', ['from', 'of', 'from', 'in', 'from']],
  ['Passage 5 — A Disciplined Life: A disciplined cadet conforms (a) ____ rules because he is convinced (b) ____ their value. He does not succumb (c) ____ temptation, nor does he grumble at hardship. When he is entrusted (d) ____ a duty, he discharges it without waiting to be reminded. Such a person is fit to be placed in command (e) ____ others.', ['to', 'of', 'to', 'with', 'of']],
  ['Passage 6 — The Vanishing Rivers: The rivers of Bengal, which once teemed (a) ____ fish, are now choked with silt and filth. Industries discharge untreated waste into them in flagrant disregard (b) ____ the law. Encroachers, intent (c) ____ private gain, fill up their banks. The communities that subsist (d) ____ fishing are thus deprived (e) ____ their livelihood.', ['with', 'of', 'on', 'on', 'of']],
  ['Passage 7 — Habit and Character: Character is the outcome of habits to which we have grown accustomed (a) ____ many years. A child who is indulged (b) ____ every whim may later chafe (c) ____ the slightest restraint. On the other hand, one who has been inured (d) ____ difficulty in youth is seldom dismayed by misfortune. Parents should therefore beware (e) ____ mistaking indulgence for affection.', ['over', 'in', 'at', 'to', 'of']],
  ['Passage 8 — The Digital Age: The internet has placed the accumulated knowledge of centuries (a) ____ our disposal. However, access to information is not tantamount (b) ____ understanding. Many users, engrossed (c) ____ their screens, accept rumours without question. A prudent reader distinguishes opinion (d) ____ fact. Slaves to technology forfeit the freedom that it promised to confer (e) ____ them.', ['at', 'to', 'in', 'from', 'upon']],
  ['Passage 9 — Courage in Adversity: A man of mettle does not give way (a) ____ despair when fortune frowns (b) ____ him. He takes stock (c) ____ his resources, profits (d) ____ his mistakes and begins afresh. The coward, by contrast, lays the blame (e) ____ the door of fate and expects others to rescue him.', ['to', 'upon', 'of', 'by', 'at']],
  ['Passage 10 — The Language Movement: The people of East Bengal could not reconcile themselves (a) ____ a decision that denied their mother tongue its rightful place. Students rose in protest (b) ____ it and marched in defiance (c) ____ a ban on assembly on 21 February 1952. Several of them fell (d) ____ police bullets. Their sacrifice imbued the nation (e) ____ a new sense of identity.', ['to', 'against', 'of', 'to', 'with']],
];

const cqs = [
  ['Rearranging Q11 (8 marks):\n(a) One day, Nasiruddin Hojja was mending a hole on the roof of his two-storey house.\n(b) Being greatly annoyed, the man asked why Hojja had made him climb the stairs only to say that he had no money.\n(c) Suddenly, he saw a man calling from below and the man was asking him to get down and listen to him.\n(d) Being furious, Hojja decided to teach him a good lesson.\n(e) Hojja immediately replied, "Why have you made me climb all the way downstairs to ask for money instead of shouting from below?"\n(f) When Hojja came near climbing from the roof down the stairs, the man wanted some financial help from him.\n(g) When they both got to the rooftop, Hojja said to the man, "Sorry, I have no money."\n(h) Therefore, he told the man to climb the stairs with him.', 8],
  ['Rearranging Q12 (8 marks):\n(a) He rose to high position in the army by his good work and courage.\n(b) In 1804, he proclaimed himself to be emperor and France under him was very powerful.\n(c) More than 170 years ago, there lived in France one of the greatest soldiers called Napoleon Bonaparte.\n(d) When he was young, he joined the French Army as an ordinary soldier.\n(e) He fought several wars with the neighbouring countries and won victories over them.\n(f) Yet the Frenchmen remember him with due respect.\n(g) He was born in 1769.\n(h) He died in 1821.', 8],
  ['Rearranging Q13 (8 marks):\n(a) "But I can assure you that I have greatly enjoyed the walk," said Einstein.\n(b) Understandably, they failed to find him out because he was shabby in his dress.\n(c) Being invited by the queen of Belgium, Einstein, the great scientist, travelled to Brussels by train and got down at the station.\n(d) "I did not think that anybody would send a car for me," replied the great scientist with a smile.\n(e) When he reached the destination, the queen said to him, "I sent a car for you, Dr. Einstein."\n(f) So, they went back to the queen and informed her that Einstein had not come by train.\n(g) Many gorgeously dressed officials were sent to receive him at the station.\n(h) Einstein, however, walked the whole way with a suitcase in one hand and a violin in the other hand.', 8],
  ['Rearranging Q14 (8 marks):\n(a) He suspected that doctors were carrying harmful particles on their hands from dead bodies to mothers.\n(b) There he noticed that far more mothers died in the ward run by doctors than in the one run by midwives.\n(c) Years after his death, the germ theory showed that he had been right.\n(d) In 1846, a young Hungarian doctor named Ignaz Semmelweis began work at a maternity clinic in Vienna.\n(e) He therefore ordered the doctors to wash their hands in a chlorine solution.\n(f) The clue came in 1847, when a colleague, cut by a scalpel during an autopsy, died with similar symptoms.\n(g) Yet many doctors rejected his idea, and he died in an asylum in 1865.\n(h) As a result, the death rate in the ward fell dramatically.', 8],
  ['Rearranging Q15 (8 marks):\n(a) They were aliens in their own country and were subjected to all sorts of indignities.\n(b) The blacks were treated cruelly.\n(c) The great leader vowed to put an end to the inhuman practice.\n(d) They were denied all basic human rights.\n(e) Even dogs received a much better treatment than the blacks.\n(f) Eventually, the great leader realized the goal of liberating his own people.\n(g) He was thrown behind the prison bar but the oppressive rulers could not break the spirit.\n(h) Nelson Mandela was one of the greatest leaders of the world who struggled against apartheid throughout his life.', 8],
  ['Story 1 (15 marks):\nOnce there lived a King in an island. There were green trees everywhere in the island. The King decided to build a magnificent palace in the island. So, he ordered his men to cut down all the trees. Some opposed the King\'s idea but he did not pay ................', 15],
  ['Story 2 (15 marks):\nGias Uddin Azam Shah was a great ruler of Bengal. He was very kind and just. He was fond of hunting. One day, he went a hunting in a nearby jungle. Unfortunately ................', 15],
  ['Story 3 (15 marks):\nOnce upon a time a greedy dog stole a piece of meat from a nearby house, and holding it in its mouth, he began to cross a river over a narrow bridge ................', 15],
  ['Story 4 (15 marks):\nThe crows are ugly to look at. So, they are unhappy. They want to be beautiful. But how! Once a crow got a chance to be beautiful. One day, the crow found some beautiful feathers of a peacock in a jungle. ................', 15],
];

let sql = `INSERT INTO exams (subject, chapter_name, exam_type, exam_mode, total_marks, group_id, start_time, end_time, duration_mins)
VALUES ('English', 'eng002 (Prepositions): 10 Passages (50 Blanks)', 'MIXED', 'FORM', 50, NULL, '${start}', '${end}', 50);\n`;

const letters = ['a', 'b', 'c', 'd', 'e'];
for (const [text, answers] of passages) {
  for (let i = 0; i < 5; i++) {
    sql += `INSERT INTO questions (exam_no, q_type, question_text, correct_answer, marks)
VALUES ((SELECT MAX(exam_no) FROM exams), 'SHORT', '${esc(`${text}\n\nBlank (${letters[i]}):`)}', '${esc(answers[i])}', 1);\n`;
  }
}

sql += `INSERT INTO exams (subject, chapter_name, exam_type, exam_mode, total_marks, group_id, start_time, end_time, duration_mins)
VALUES ('English', 'eng002 (Rearrange & Story): Paper-Based', 'CQ', 'FORM', 100, NULL, '${start}', '${end}', 120);\n`;

for (const [text, marks] of cqs) {
  sql += `INSERT INTO questions (exam_no, q_type, question_text, correct_answer, marks)
VALUES ((SELECT MAX(exam_no) FROM exams), 'CQ', '${esc(text)}', 'Teacher manual grading', ${marks});\n`;
}

const tmpFile = join(tmpdir(), `seed-eng002-${Date.now()}.sql`);
writeFileSync(tmpFile, sql, 'utf8');

try {
  execFileSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['wrangler', 'd1', 'execute', 'exam-platform-db', isRemote ? '--remote' : '--local', '--file', tmpFile],
    { stdio: 'inherit', shell: process.platform === 'win32' }
  );
  console.log(`eng002 seeded (${isRemote ? 'remote' : 'local'} D1): Prepositions (50m, 40 min) + Rearrange & Story (100m, 120 min).`);
} finally {
  try { unlinkSync(tmpFile); } catch {}
}
