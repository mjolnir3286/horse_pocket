/**
 * Timeline events: eras in order, each with a few events. Dates are approximate, traditional labels; many are
 * debated, so they stay broad ("c."). References are checked against both translations in content.test.ts.
 */
import type { EmblemId } from './emblems.ts';

export interface TimelineEvent {
  id: string;
  title: string;
  /** Approximate date label. */
  date: string;
  summary: string;
  /** Key people, as plain names. */
  figures: readonly string[];
  refs: readonly string[];
  emblem: EmblemId;
}

export interface Era {
  id: string;
  title: string;
  span: string;
  testament: 'OT' | 'NT';
  emblem: EmblemId;
  events: readonly TimelineEvent[];
}

const E = (id: string, title: string, date: string, emblem: EmblemId, figures: string[], refs: string[], summary: string): TimelineEvent => ({
  id,
  title,
  date,
  emblem,
  figures,
  refs,
  summary,
});

export const ERAS: readonly Era[] = [
  {
    id: 'creation',
    title: 'Creation and Patriarchs',
    span: 'Beginning – c. 1800 BC',
    testament: 'OT',
    emblem: 'sun',
    events: [
      E('creation', 'Creation', 'In the beginning', 'sun', [], ['Gen 1:1–31', 'Gen 2:1–3'], 'God creates the heavens and the earth in six days and rests on the seventh.'),
      E('fall', 'The Fall', 'Beginning', 'tree', ['Adam', 'Eve'], ['Gen 3:1–24'], 'Adam and Eve eat from the forbidden tree and are sent out of Eden, with a promise that evil will be crushed.'),
      E('flood', 'The Flood', 'Before Abraham', 'ark', ['Noah'], ['Gen 6:13–22', 'Gen 8:1–22', 'Gen 9:8–17'], 'Noah builds the ark; after the Flood God sets the rainbow as a sign of his covenant.'),
      E('babel', 'Tower of Babel', 'After the Flood', 'tower', [], ['Gen 11:1–9'], 'People build a tower to make a name for themselves; God confuses their language and scatters them.'),
      E('abraham-call', 'Call of Abraham', 'c. 2000 BC', 'stars', ['Abraham', 'Sarah'], ['Gen 12:1–9', 'Gen 15:5–6'], 'God calls Abram to a new land and promises descendants as many as the stars.'),
      E('isaac-offered', 'Abraham Offers Isaac', 'c. 1900s BC', 'altar', ['Abraham', 'Isaac'], ['Gen 22:1–19'], 'Abraham is tested on Mount Moriah, and God provides a ram in Isaac\'s place.'),
      E('jacob-bethel', "Jacob's Ladder", 'c. 1900s BC', 'ladder', ['Jacob'], ['Gen 28:10–22'], 'Jacob dreams of a stairway to heaven, and God renews the promise to him.'),
      E('joseph-egypt', 'Joseph in Egypt', 'c. 1800s BC', 'sheaf', ['Joseph', 'Jacob'], ['Gen 37:23–28', 'Gen 41:37–57', 'Gen 45:1–15'], "Sold by his brothers, Joseph rises to rule Egypt and saves his family from famine."),
    ],
  },
  {
    id: 'exodus',
    title: 'Exodus and Wilderness',
    span: 'c. 1400s BC',
    testament: 'OT',
    emblem: 'waves',
    events: [
      E('burning-bush', 'The Burning Bush', 'c. 1400s BC', 'flame', ['Moses'], ['Exod 3:1–15'], 'God speaks to Moses from a bush that burns but is not consumed, and sends him to Pharaoh.'),
      E('passover', 'The Passover', 'c. 1400s BC', 'door', ['Moses', 'Aaron'], ['Exod 12:1–42'], "Lamb's blood on the doorposts marks the homes the plague passes over; Israel leaves Egypt."),
      E('red-sea', 'Crossing the Red Sea', 'c. 1400s BC', 'waves', ['Moses', 'Miriam'], ['Exod 14:21–31', 'Exod 15:1–21'], 'The sea parts and Israel crosses on dry ground.'),
      E('sinai', 'The Law at Sinai', 'c. 1400s BC', 'tablets', ['Moses'], ['Exod 19:16–25', 'Exod 20:1–17'], 'God gives the Ten Commandments on Mount Sinai.'),
      E('tabernacle', 'The Tabernacle', 'c. 1400s BC', 'tent', ['Moses', 'Aaron'], ['Exod 40:17–38'], "The tent of meeting is set up, and the LORD's glory fills it."),
      E('wilderness', 'Forty Years in the Wilderness', 'c. 1400s BC', 'path', ['Moses', 'Joshua', 'Caleb'], ['Num 14:26–35', 'Deut 8:2–4'], 'Israel wanders forty years, fed with manna, until a new generation is ready.'),
    ],
  },
  {
    id: 'judges',
    title: 'Judges',
    span: 'c. 1400 – 1050 BC',
    testament: 'OT',
    emblem: 'sword',
    events: [
      E('jordan', 'Crossing the Jordan', 'c. 1400 BC', 'river', ['Joshua'], ['Josh 3:14–17'], 'The Jordan stops flowing and Israel enters the promised land.'),
      E('jericho', 'The Walls of Jericho', 'c. 1400 BC', 'walls', ['Joshua', 'Rahab'], ['Josh 6:1–21', 'Josh 6:25'], 'After seven days of marching, the walls fall; Rahab and her family are spared.'),
      E('deborah', 'Deborah and Barak', 'c. 1200s BC', 'tree', ['Deborah', 'Barak'], ['Judg 4:4–16'], 'The prophetess Deborah leads Israel to victory over Sisera.'),
      E('gideon', "Gideon's Three Hundred", 'c. 1100s BC', 'lamp', ['Gideon'], ['Judg 7:15–22'], 'With trumpets, jars, and torches, Gideon\'s small band routs Midian.'),
      E('samson', 'Samson', 'c. 1100s BC', 'pillars', ['Samson'], ['Judg 16:23–30'], 'Samson pulls down the pillars of the Philistine temple.'),
      E('ruth', 'Ruth and Boaz', 'c. 1100s BC', 'sheaf', ['Ruth', 'Naomi', 'Boaz'], ['Ruth 1:16–18', 'Ruth 4:13–17'], 'Ruth stays with Naomi, marries Boaz, and becomes the great-grandmother of David.'),
    ],
  },
  {
    id: 'kingdom',
    title: 'United Kingdom',
    span: 'c. 1050 – 930 BC',
    testament: 'OT',
    emblem: 'crown',
    events: [
      E('saul', 'Saul Anointed King', 'c. 1050 BC', 'oil', ['Samuel', 'Saul'], ['1 Sam 8:4–7', '1 Sam 10:1'], "Israel asks for a king, and Samuel anoints Saul."),
      E('goliath', 'David and Goliath', 'c. 1020s BC', 'sling', ['David', 'Goliath'], ['1 Sam 17:45–50'], 'The young David defeats the Philistine champion with a sling and a stone.'),
      E('david-king', 'David Becomes King', 'c. 1010 BC', 'crown', ['David'], ['2 Sam 5:1–5'], 'David is anointed king over all Israel and makes Jerusalem his city.'),
      E('davids-covenant', "God's Promise to David", 'c. 1000 BC', 'scroll', ['David', 'Nathan'], ['2 Sam 7:12–16'], 'God promises David a house and a throne that will last forever.'),
      E('temple', 'Solomon Builds the Temple', 'c. 960 BC', 'temple', ['Solomon'], ['1 Kgs 6:1', '1 Kgs 8:10–11'], "Solomon builds the temple in Jerusalem, and the LORD's glory fills it."),
    ],
  },
  {
    id: 'divided',
    title: 'Divided Kingdom and Exile',
    span: 'c. 930 – 538 BC',
    testament: 'OT',
    emblem: 'chains',
    events: [
      E('split', 'The Kingdom Divides', 'c. 930 BC', 'split', ['Rehoboam', 'Jeroboam'], ['1 Kgs 12:16–20'], 'Ten tribes break away as Israel in the north; Judah stays with David\'s line.'),
      E('carmel', 'Elijah on Mount Carmel', 'c. 860s BC', 'flame', ['Elijah', 'Ahab'], ['1 Kgs 18:30–39'], 'Fire falls on Elijah\'s altar, and the people cry, "The LORD, he is God."'),
      E('jonah', 'Jonah and Nineveh', 'c. 780s BC', 'fish', ['Jonah'], ['Jonah 1:17', 'Jonah 3:1–10'], 'After the great fish, Jonah preaches and Nineveh repents.'),
      E('isaiah', "Isaiah's Vision", 'c. 740 BC', 'flame', ['Isaiah'], ['Isa 6:1–8'], 'Isaiah sees the LORD on his throne and answers, "Here I am. Send me!"'),
      E('samaria', 'Israel Falls to Assyria', 'c. 722 BC', 'chains', ['Hoshea'], ['2 Kgs 17:5–7'], 'Samaria falls and the northern tribes are carried away.'),
      E('hezekiah', 'Jerusalem Spared', 'c. 701 BC', 'shield', ['Hezekiah', 'Isaiah'], ['2 Kgs 19:32–36'], "Hezekiah prays, and Assyria's army never takes Jerusalem."),
      E('josiah', 'The Book of the Law Found', 'c. 622 BC', 'scroll', ['Josiah', 'Hilkiah'], ['2 Kgs 22:8–13', '2 Kgs 23:1–3'], 'The Law is found in the temple, and Josiah leads the people back to it.'),
      E('jerusalem-falls', 'Jerusalem Falls to Babylon', 'c. 586 BC', 'chains', ['Zedekiah', 'Jeremiah'], ['2 Kgs 25:8–12', 'Lam 1:1'], 'Babylon burns the temple and takes Judah into exile.'),
      E('lions', "Daniel in the Lions' Den", 'c. 539 BC', 'den', ['Daniel'], ['Dan 6:16–23'], 'Daniel keeps praying and God shuts the lions\' mouths.'),
    ],
  },
  {
    id: 'return',
    title: 'Return',
    span: 'c. 538 – 430 BC',
    testament: 'OT',
    emblem: 'walls',
    events: [
      E('cyrus', 'The Exiles Return', 'c. 538 BC', 'path', ['Cyrus', 'Zerubbabel'], ['Ezra 1:1–4', 'Ezra 2:1'], 'Cyrus of Persia lets the exiles go home to rebuild the temple.'),
      E('second-temple', 'The Temple Rebuilt', 'c. 516 BC', 'temple', ['Zerubbabel', 'Haggai', 'Zechariah'], ['Ezra 6:14–16'], 'Encouraged by the prophets, the people finish the house of God.'),
      E('esther', 'Esther Saves Her People', 'c. 470s BC', 'crown', ['Esther', 'Mordecai'], ['Esth 4:13–16', 'Esth 7:1–6'], 'Queen Esther risks her life before the king to stop a plot against the Jews.'),
      E('walls', "Nehemiah Rebuilds the Walls", 'c. 445 BC', 'walls', ['Nehemiah'], ['Neh 2:17–18', 'Neh 6:15–16'], "Jerusalem's walls are rebuilt in fifty-two days."),
      E('ezra-reads', 'Ezra Reads the Law', 'c. 445 BC', 'scroll', ['Ezra', 'Nehemiah'], ['Neh 8:1–10'], 'Ezra reads the Law to the people, and Nehemiah tells them, "The joy of the LORD is your strength."'),
    ],
  },
  {
    id: 'jesus',
    title: 'Life of Jesus',
    span: 'c. 6 BC – AD 30',
    testament: 'NT',
    emblem: 'star',
    events: [
      E('birth', 'Birth of Jesus', 'c. 6–4 BC', 'star', ['Mary', 'Joseph'], ['Luke 2:1–20', 'Matt 2:1–12'], 'Jesus is born in Bethlehem; shepherds and wise men come to worship.'),
      E('baptism', 'Jesus Is Baptized', 'c. AD 27', 'dove', ['Jesus', 'John the Baptist'], ['Matt 3:13–17'], 'The Spirit descends like a dove, and a voice says, "This is my beloved Son."'),
      E('sermon', 'Sermon on the Mount', 'c. AD 28', 'mountain', ['Jesus'], ['Matt 5:1–12', 'Matt 6:9–13'], 'Jesus teaches the Beatitudes and the Lord\'s Prayer.'),
      E('five-thousand', 'Feeding the Five Thousand', 'c. AD 29', 'fish', ['Jesus', 'Andrew'], ['John 6:1–14'], 'Five loaves and two fish feed a crowd, with twelve baskets left over.'),
      E('transfiguration', 'The Transfiguration', 'c. AD 29', 'mountain', ['Jesus', 'Peter', 'James', 'John'], ['Matt 17:1–8'], 'On a high mountain Jesus shines like the sun, with Moses and Elijah beside him.'),
      E('last-supper', 'The Last Supper', 'c. AD 30', 'cup', ['Jesus', 'The Twelve'], ['Luke 22:14–20'], 'Jesus shares the bread and cup with his disciples: "Do this in memory of me."'),
      E('crucifixion', 'The Crucifixion', 'c. AD 30', 'cross', ['Jesus', 'Mary', 'John'], ['John 19:16–30'], 'Jesus is crucified outside Jerusalem and says, "It is finished."'),
      E('resurrection', 'The Resurrection', 'c. AD 30', 'tomb', ['Jesus', 'Mary Magdalene', 'Peter'], ['Matt 28:1–10', 'John 20:1–18'], 'On the third day the tomb is empty, and the risen Jesus appears to his followers.'),
    ],
  },
  {
    id: 'church',
    title: 'Early Church',
    span: 'c. AD 30 – 95',
    testament: 'NT',
    emblem: 'flame',
    events: [
      E('ascension', 'The Ascension', 'c. AD 30', 'cloud', ['Jesus', 'The apostles'], ['Acts 1:6–11'], 'Jesus is taken up into a cloud after telling his followers to be his witnesses.'),
      E('pentecost', 'Pentecost', 'c. AD 30', 'flame', ['Peter'], ['Acts 2:1–41'], 'The Holy Spirit comes like tongues of fire, and about three thousand are baptized.'),
      E('stephen', 'Stephen', 'c. AD 34', 'stones', ['Stephen', 'Saul'], ['Acts 7:54–60'], 'Stephen is stoned for his faith and prays for those who kill him.'),
      E('damascus', 'The Road to Damascus', 'c. AD 34', 'road', ['Saul (Paul)', 'Ananias'], ['Acts 9:1–19'], 'A light from heaven stops Saul, and he becomes a follower of Jesus.'),
      E('journeys', "Paul's Journeys", 'c. AD 46 – 57', 'ship', ['Paul', 'Barnabas', 'Silas'], ['Acts 13:1–4', 'Acts 16:6–10'], 'Paul carries the good news across Asia Minor and into Greece, planting churches.'),
      E('council', 'The Council at Jerusalem', 'c. AD 49', 'scroll', ['Peter', 'Paul', 'James'], ['Acts 15:1–29'], 'The church agrees that Gentile believers need not keep the Law of Moses to be saved.'),
      E('rome', 'Paul in Rome', 'c. AD 60 – 62', 'letter', ['Paul'], ['Acts 28:16–31'], 'Under guard in Rome, Paul keeps preaching and writing letters.'),
      E('patmos', 'Revelation on Patmos', 'c. AD 95', 'lamp', ['John'], ['Rev 1:9–11'], 'John, exiled on Patmos, receives the visions of Revelation.'),
    ],
  },
];
