/**
 * People for Lineage and Daily Bread. Pure data. Names follow common English spellings; a few differ in the
 * KJV (Enos, Cainan, Mahaleel, Arphaxad). Lifespans and reigns are the figures the text gives; the
 * references are checked against both translations in content.test.ts.
 */

export interface Figure {
  id: string;
  name: string;
  /** Parent ids, when they are in this list. */
  parents?: readonly string[];
  /** Short era label. */
  era: string;
  /** Lifespan or reign, only where the text states it. */
  life?: string;
  /** One or two plain sentences. */
  note: string;
  /** Key passages, as references ("Gen 5:3", "Ruth 4:18–22"). */
  refs: readonly string[];
}

const F = (
  id: string,
  name: string,
  era: string,
  note: string,
  refs: string[],
  extra: { parents?: string[]; life?: string } = {}
): Figure => ({ id, name, era, note, refs, ...extra });

export const FIGURES: readonly Figure[] = [
  // Adam to Noah (Genesis 4–5)
  F('adam', 'Adam', 'Creation', 'The first man, formed from the dust and placed in the garden of Eden.', ['Gen 2:7', 'Gen 5:1–5'], { life: 'Lived 930 years' }),
  F('eve', 'Eve', 'Creation', 'The first woman, "the mother of all the living."', ['Gen 2:22', 'Gen 3:20']),
  F('cain', 'Cain', 'Creation', "Adam and Eve's firstborn, a farmer who killed his brother Abel.", ['Gen 4:1–16'], { parents: ['adam', 'eve'] }),
  F('abel', 'Abel', 'Creation', 'A shepherd whose offering God accepted; killed by Cain.', ['Gen 4:2–8', 'Heb 11:4'], { parents: ['adam', 'eve'] }),
  F('seth', 'Seth', 'Before the Flood', 'Born to Adam and Eve after Abel died; the line to Noah runs through him.', ['Gen 4:25', 'Gen 5:3–8'], { parents: ['adam', 'eve'], life: 'Lived 912 years' }),
  F('enosh', 'Enosh', 'Before the Flood', 'In his day people began to call on the name of the LORD.', ['Gen 4:26', 'Gen 5:6–11'], { parents: ['seth'], life: 'Lived 905 years' }),
  F('kenan', 'Kenan', 'Before the Flood', 'Son of Enosh.', ['Gen 5:9–14'], { parents: ['enosh'], life: 'Lived 910 years' }),
  F('mahalalel', 'Mahalalel', 'Before the Flood', 'Son of Kenan.', ['Gen 5:12–17'], { parents: ['kenan'], life: 'Lived 895 years' }),
  F('jared', 'Jared', 'Before the Flood', 'Son of Mahalalel.', ['Gen 5:15–20'], { parents: ['mahalalel'], life: 'Lived 962 years' }),
  F('enoch', 'Enoch', 'Before the Flood', 'He walked with God, "and he was not, for God took him."', ['Gen 5:21–24', 'Heb 11:5'], { parents: ['jared'], life: '365 years on earth' }),
  F('methuselah', 'Methuselah', 'Before the Flood', 'The longest life recorded in the Bible.', ['Gen 5:21–27'], { parents: ['enoch'], life: 'Lived 969 years' }),
  F('lamech', 'Lamech', 'Before the Flood', 'Father of Noah, who named him hoping for comfort.', ['Gen 5:25–31'], { parents: ['methuselah'], life: 'Lived 777 years' }),
  F('noah', 'Noah', 'The Flood', 'A righteous man who built the ark and came through the Flood with his family.', ['Gen 6:9', 'Gen 9:28–29'], { parents: ['lamech'], life: 'Lived 950 years' }),

  // Noah to Abraham (Genesis 10–11)
  F('shem', 'Shem', 'After the Flood', "Noah's son; the line to Abraham runs through him.", ['Gen 9:18', 'Gen 11:10–11'], { parents: ['noah'], life: 'Lived 600 years' }),
  F('ham', 'Ham', 'After the Flood', "Noah's son, father of Cush, Mizraim, Put, and Canaan.", ['Gen 9:18', 'Gen 10:6'], { parents: ['noah'] }),
  F('japheth', 'Japheth', 'After the Flood', "Noah's son, whose descendants spread along the coastlands.", ['Gen 9:18', 'Gen 10:2–5'], { parents: ['noah'] }),
  F('arphaxad', 'Arphaxad', 'After the Flood', 'Born two years after the Flood.', ['Gen 11:10–13'], { parents: ['shem'], life: 'Lived 438 years' }),
  F('shelah', 'Shelah', 'After the Flood', 'Son of Arphaxad.', ['Gen 11:12–15'], { parents: ['arphaxad'], life: 'Lived 433 years' }),
  F('eber', 'Eber', 'After the Flood', 'Son of Shelah.', ['Gen 11:14–17'], { parents: ['shelah'], life: 'Lived 464 years' }),
  F('peleg', 'Peleg', 'After the Flood', 'His name recalls that "in his days the earth was divided."', ['Gen 10:25', 'Gen 11:16–19'], { parents: ['eber'], life: 'Lived 239 years' }),
  F('reu', 'Reu', 'After the Flood', 'Son of Peleg.', ['Gen 11:18–21'], { parents: ['peleg'], life: 'Lived 239 years' }),
  F('serug', 'Serug', 'After the Flood', 'Son of Reu.', ['Gen 11:20–23'], { parents: ['reu'], life: 'Lived 230 years' }),
  F('nahor', 'Nahor', 'After the Flood', "Son of Serug and Abraham's grandfather.", ['Gen 11:22–25'], { parents: ['serug'], life: 'Lived 148 years' }),
  F('terah', 'Terah', 'After the Flood', 'Father of Abram, Nahor, and Haran; he set out from Ur toward Canaan.', ['Gen 11:26–32'], { parents: ['nahor'], life: 'Lived 205 years' }),

  // Patriarchs and the Twelve Tribes
  F('abraham', 'Abraham', 'Patriarchs', 'Called by God to leave his homeland; promised a great nation and a blessing for all families of the earth.', ['Gen 12:1–3', 'Gen 15:6', 'Gen 25:7'], { parents: ['terah'], life: 'Lived 175 years' }),
  F('sarah', 'Sarah', 'Patriarchs', "Abraham's wife, who bore Isaac in her old age.", ['Gen 17:15–19', 'Gen 21:1–3', 'Gen 23:1'], { life: 'Lived 127 years' }),
  F('lot', 'Lot', 'Patriarchs', "Abraham's nephew, rescued from Sodom.", ['Gen 11:27', 'Gen 19:15–16']),
  F('ishmael', 'Ishmael', 'Patriarchs', 'Son of Abraham and Hagar; God promised to make him a great nation.', ['Gen 16:15', 'Gen 21:17–18', 'Gen 25:17'], { parents: ['abraham'], life: 'Lived 137 years' }),
  F('isaac', 'Isaac', 'Patriarchs', 'The son of promise, born to Abraham and Sarah.', ['Gen 21:1–3', 'Gen 22:1–14', 'Gen 35:28'], { parents: ['abraham', 'sarah'], life: 'Lived 180 years' }),
  F('rebekah', 'Rebekah', 'Patriarchs', "Isaac's wife and mother of the twins Esau and Jacob.", ['Gen 24:67', 'Gen 25:21–26']),
  F('esau', 'Esau', 'Patriarchs', 'Jacob\'s twin, who sold his birthright for a meal; father of Edom.', ['Gen 25:25–34', 'Gen 36:1'], { parents: ['isaac', 'rebekah'] }),
  F('jacob', 'Jacob (Israel)', 'Patriarchs', 'Renamed Israel after wrestling with God; father of the twelve tribes.', ['Gen 28:10–15', 'Gen 32:28', 'Gen 47:28'], { parents: ['isaac', 'rebekah'], life: 'Lived 147 years' }),
  F('reuben', 'Reuben', 'Twelve Tribes', "Jacob's firstborn, by Leah.", ['Gen 29:32', 'Gen 49:3–4'], { parents: ['jacob'] }),
  F('simeon', 'Simeon', 'Twelve Tribes', 'Second son of Jacob and Leah.', ['Gen 29:33', 'Gen 49:5–7'], { parents: ['jacob'] }),
  F('levi', 'Levi', 'Twelve Tribes', "Third son of Jacob and Leah; his tribe became Israel's priests and Levites.", ['Gen 29:34', 'Exod 6:16'], { parents: ['jacob'], life: 'Lived 137 years' }),
  F('judah', 'Judah', 'Twelve Tribes', 'Fourth son of Jacob and Leah; the scepter would not depart from his line.', ['Gen 29:35', 'Gen 49:8–10'], { parents: ['jacob'] }),
  F('dan', 'Dan', 'Twelve Tribes', "Son of Jacob and Bilhah, Rachel's servant.", ['Gen 30:6', 'Gen 49:16–17'], { parents: ['jacob'] }),
  F('naphtali', 'Naphtali', 'Twelve Tribes', 'Son of Jacob and Bilhah.', ['Gen 30:8', 'Gen 49:21'], { parents: ['jacob'] }),
  F('gad', 'Gad', 'Twelve Tribes', "Son of Jacob and Zilpah, Leah's servant.", ['Gen 30:11', 'Gen 49:19'], { parents: ['jacob'] }),
  F('asher', 'Asher', 'Twelve Tribes', 'Son of Jacob and Zilpah.', ['Gen 30:13', 'Gen 49:20'], { parents: ['jacob'] }),
  F('issachar', 'Issachar', 'Twelve Tribes', 'Fifth son of Jacob and Leah.', ['Gen 30:18', 'Gen 49:14–15'], { parents: ['jacob'] }),
  F('zebulun', 'Zebulun', 'Twelve Tribes', 'Sixth son of Jacob and Leah.', ['Gen 30:20', 'Gen 49:13'], { parents: ['jacob'] }),
  F('joseph', 'Joseph', 'Twelve Tribes', "Rachel's son, sold into slavery by his brothers, who rose to rule Egypt and saved his family.", ['Gen 37:3–4', 'Gen 41:39–41', 'Gen 50:20–26'], { parents: ['jacob'], life: 'Lived 110 years' }),
  F('benjamin', 'Benjamin', 'Twelve Tribes', "Jacob's youngest son; Rachel died giving birth to him.", ['Gen 35:16–18', 'Gen 49:27'], { parents: ['jacob'] }),
  F('ephraim', 'Ephraim', 'Twelve Tribes', "Joseph's younger son, blessed ahead of his brother.", ['Gen 41:52', 'Gen 48:17–20'], { parents: ['joseph'] }),
  F('manasseh-tribe', 'Manasseh', 'Twelve Tribes', "Joseph's firstborn son.", ['Gen 41:51', 'Gen 48:13–14'], { parents: ['joseph'] }),
  F('kohath', 'Kohath', 'In Egypt', 'Son of Levi and grandfather of Moses.', ['Exod 6:16–18'], { parents: ['levi'], life: 'Lived 133 years' }),
  F('amram', 'Amram', 'In Egypt', 'Father of Aaron, Moses, and Miriam.', ['Exod 6:18–20'], { parents: ['kohath'], life: 'Lived 137 years' }),
  F('miriam', 'Miriam', 'Exodus', 'Prophetess and sister of Moses, who led Israel in song after the Red Sea.', ['Exod 15:20–21', 'Num 26:59'], { parents: ['amram'] }),
  F('aaron', 'Aaron', 'Exodus', "Moses' brother and Israel's first high priest.", ['Exod 4:14–16', 'Exod 28:1', 'Num 33:39'], { parents: ['amram'], life: 'Lived 123 years' }),
  F('moses', 'Moses', 'Exodus', 'Led Israel out of Egypt and received the Law at Sinai.', ['Exod 3:1–10', 'Exod 20:1–17', 'Deut 34:7'], { parents: ['amram'], life: 'Lived 120 years' }),

  // Line of Judah to David (Ruth 4:18–22, Matthew 1:3–6)
  F('tamar', 'Tamar', 'Patriarchs', 'Mother of Perez and Zerah by Judah.', ['Gen 38:27–30', 'Matt 1:3']),
  F('perez', 'Perez', 'In Egypt', 'Son of Judah and Tamar.', ['Gen 38:29', 'Ruth 4:18'], { parents: ['judah', 'tamar'] }),
  F('hezron', 'Hezron', 'In Egypt', 'Son of Perez.', ['Ruth 4:18', 'Gen 46:12'], { parents: ['perez'] }),
  F('ram', 'Ram', 'In Egypt', 'Son of Hezron.', ['Ruth 4:19', '1 Chr 2:9–10'], { parents: ['hezron'] }),
  F('amminadab', 'Amminadab', 'Exodus', 'Son of Ram; his daughter Elisheba married Aaron.', ['Ruth 4:19', 'Exod 6:23'], { parents: ['ram'] }),
  F('nahshon', 'Nahshon', 'Exodus', "Leader of the tribe of Judah in the wilderness.", ['Num 1:7', 'Ruth 4:20'], { parents: ['amminadab'] }),
  F('salmon', 'Salmon', 'Conquest', 'Son of Nahshon and husband of Rahab.', ['Ruth 4:20–21', 'Matt 1:4–5'], { parents: ['nahshon'] }),
  F('rahab', 'Rahab', 'Conquest', 'A woman of Jericho who hid the spies and was spared.', ['Josh 2:1–21', 'Josh 6:25', 'Matt 1:5']),
  F('boaz', 'Boaz', 'Judges', 'A landowner of Bethlehem who redeemed and married Ruth.', ['Ruth 2:1', 'Ruth 4:13'], { parents: ['salmon', 'rahab'] }),
  F('ruth', 'Ruth', 'Judges', "A Moabite widow who stayed loyal to Naomi and to Naomi's God.", ['Ruth 1:16–17', 'Ruth 4:13–17']),
  F('obed', 'Obed', 'Judges', 'Son of Boaz and Ruth, and grandfather of David.', ['Ruth 4:17', 'Ruth 4:21–22'], { parents: ['boaz', 'ruth'] }),
  F('jesse', 'Jesse', 'Judges', 'A man of Bethlehem, father of David.', ['Ruth 4:22', '1 Sam 16:1', 'Isa 11:1'], { parents: ['obed'] }),
  F('david', 'David', 'United Kingdom', 'Shepherd, psalm writer, and king; God promised that his throne would last forever.', ['1 Sam 16:12–13', '2 Sam 7:12–16', '2 Sam 5:4'], { parents: ['jesse'], life: 'Lived 70 years; reigned 40' }),

  // Kings of Judah (1 Kings – 2 Kings, Matthew 1:6–11)
  F('bathsheba', 'Bathsheba', 'United Kingdom', "David's wife and Solomon's mother.", ['2 Sam 12:24', '1 Kgs 1:28–31', 'Matt 1:6']),
  F('solomon', 'Solomon', 'United Kingdom', 'Known for wisdom; built the temple in Jerusalem.', ['1 Kgs 3:9–12', '1 Kgs 6:1', '1 Kgs 11:42'], { parents: ['david', 'bathsheba'], life: 'Reigned 40 years' }),
  F('rehoboam', 'Rehoboam', 'Judah', 'His harsh answer split the kingdom; he kept Judah.', ['1 Kgs 12:12–17', '1 Kgs 14:21'], { parents: ['solomon'], life: 'Reigned 17 years' }),
  F('abijah', 'Abijah', 'Judah', 'Son of Rehoboam.', ['1 Kgs 15:1–2', '2 Chr 13:1–2'], { parents: ['rehoboam'], life: 'Reigned 3 years' }),
  F('asa', 'Asa', 'Judah', 'Did what was right in the eyes of the LORD and removed idols.', ['1 Kgs 15:9–11'], { parents: ['abijah'], life: 'Reigned 41 years' }),
  F('jehoshaphat', 'Jehoshaphat', 'Judah', 'A faithful king who sent teachers of the Law through Judah.', ['1 Kgs 22:41–43', '2 Chr 17:7–9'], { parents: ['asa'], life: 'Reigned 25 years' }),
  F('jehoram', 'Jehoram', 'Judah', 'Married a daughter of Ahab and followed the kings of Israel.', ['2 Kgs 8:16–18'], { parents: ['jehoshaphat'], life: 'Reigned 8 years' }),
  F('ahaziah', 'Ahaziah', 'Judah', 'Killed during Jehu\'s uprising.', ['2 Kgs 8:25–26', '2 Kgs 9:27'], { parents: ['jehoram'], life: 'Reigned 1 year' }),
  F('joash', 'Joash', 'Judah', 'Hidden as a baby, crowned at seven, and repaired the temple.', ['2 Kgs 11:2–3', '2 Kgs 12:1–2'], { parents: ['ahaziah'], life: 'Reigned 40 years' }),
  F('amaziah', 'Amaziah', 'Judah', 'Son of Joash.', ['2 Kgs 14:1–3'], { parents: ['joash'], life: 'Reigned 29 years' }),
  F('uzziah', 'Uzziah (Azariah)', 'Judah', 'A long, strong reign; Isaiah saw his vision the year Uzziah died.', ['2 Kgs 15:1–3', '2 Chr 26:3–5', 'Isa 6:1'], { parents: ['amaziah'], life: 'Reigned 52 years' }),
  F('jotham', 'Jotham', 'Judah', 'Son of Uzziah.', ['2 Kgs 15:32–34'], { parents: ['uzziah'], life: 'Reigned 16 years' }),
  F('ahaz', 'Ahaz', 'Judah', 'Turned to Assyria for help instead of trusting God, as Isaiah urged.', ['2 Kgs 16:1–3', 'Isa 7:10–14'], { parents: ['jotham'], life: 'Reigned 16 years' }),
  F('hezekiah', 'Hezekiah', 'Judah', 'Trusted the LORD when Assyria besieged Jerusalem.', ['2 Kgs 18:1–7', '2 Kgs 19:14–19'], { parents: ['ahaz'], life: 'Reigned 29 years' }),
  F('manasseh', 'Manasseh', 'Judah', "Judah's longest reign; he led the people into idolatry, later humbled himself.", ['2 Kgs 21:1–2', '2 Chr 33:12–13'], { parents: ['hezekiah'], life: 'Reigned 55 years' }),
  F('amon', 'Amon', 'Judah', 'Son of Manasseh.', ['2 Kgs 21:19–20'], { parents: ['manasseh'], life: 'Reigned 2 years' }),
  F('josiah', 'Josiah', 'Judah', 'Became king at eight; the Book of the Law was found in his reign and he renewed the covenant.', ['2 Kgs 22:1–2', '2 Kgs 23:1–3'], { parents: ['amon'], life: 'Reigned 31 years' }),
  F('jehoiakim', 'Jehoiakim', 'Judah', 'Son of Josiah; burned Jeremiah\'s scroll.', ['2 Kgs 23:36', 'Jer 36:22–23'], { parents: ['josiah'], life: 'Reigned 11 years' }),
  F('jehoiachin', 'Jehoiachin (Jeconiah)', 'Exile', 'Taken to Babylon after three months as king.', ['2 Kgs 24:8–15', 'Matt 1:11–12'], { parents: ['jehoiakim'], life: 'Reigned 3 months' }),
  F('zedekiah', 'Zedekiah', 'Exile', "Judah's last king; Jerusalem fell to Babylon in his eleventh year.", ['2 Kgs 24:18', '2 Kgs 25:1–7'], { parents: ['josiah'], life: 'Reigned 11 years' }),

  // Kings of Israel (the northern kingdom)
  F('saul', 'Saul', 'United Kingdom', "Israel's first king, anointed by Samuel.", ['1 Sam 10:1', '1 Sam 15:22–23', '1 Sam 31:4–6']),
  F('jonathan', 'Jonathan', 'United Kingdom', "Saul's son and David's loyal friend.", ['1 Sam 18:1–4', '2 Sam 1:26'], { parents: ['saul'] }),
  F('jeroboam', 'Jeroboam', 'Israel', 'First king of the northern kingdom; set up golden calves at Bethel and Dan.', ['1 Kgs 12:20', '1 Kgs 12:28–30', '1 Kgs 14:20'], { life: 'Reigned 22 years' }),
  F('omri', 'Omri', 'Israel', 'Army commander who became king and built Samaria.', ['1 Kgs 16:23–24']),
  F('ahab', 'Ahab', 'Israel', 'With Jezebel promoted Baal worship; opposed by Elijah.', ['1 Kgs 16:29–33', '1 Kgs 18:17–18'], { parents: ['omri'], life: 'Reigned 22 years' }),
  F('jehu', 'Jehu', 'Israel', 'Anointed to end the house of Ahab.', ['2 Kgs 9:1–6', '2 Kgs 10:36'], { life: 'Reigned 28 years' }),
  F('jeroboam2', 'Jeroboam II', 'Israel', 'A long reign that restored Israel\'s borders, as Jonah had said.', ['2 Kgs 14:23–25'], { life: 'Reigned 41 years' }),
  F('hoshea', 'Hoshea', 'Israel', 'The last king of Israel; Assyria took Samaria in his ninth year.', ['2 Kgs 17:1–6'], { life: 'Reigned 9 years' }),

  // Exile to Return, and the royal line to Jesus (Matthew 1:12–16)
  F('shealtiel', 'Shealtiel', 'Exile', 'Son of Jeconiah, born in exile.', ['Matt 1:12', '1 Chr 3:17'], { parents: ['jehoiachin'] }),
  F('zerubbabel', 'Zerubbabel', 'Return', 'Governor of Judah who led the return and rebuilt the temple.', ['Ezra 3:8', 'Hag 1:1', 'Zech 4:9'], { parents: ['shealtiel'] }),
  F('abiud', 'Abiud', 'After the Return', 'Son of Zerubbabel in Matthew\'s genealogy.', ['Matt 1:13'], { parents: ['zerubbabel'] }),
  F('eliakim', 'Eliakim', 'After the Return', 'Son of Abiud.', ['Matt 1:13'], { parents: ['abiud'] }),
  F('azor', 'Azor', 'After the Return', 'Son of Eliakim.', ['Matt 1:13–14'], { parents: ['eliakim'] }),
  F('zadok', 'Zadok', 'After the Return', 'Son of Azor.', ['Matt 1:14'], { parents: ['azor'] }),
  F('achim', 'Achim', 'After the Return', 'Son of Zadok.', ['Matt 1:14'], { parents: ['zadok'] }),
  F('eliud', 'Eliud', 'After the Return', 'Son of Achim.', ['Matt 1:14–15'], { parents: ['achim'] }),
  F('eleazar', 'Eleazar', 'After the Return', 'Son of Eliud.', ['Matt 1:15'], { parents: ['eliud'] }),
  F('matthan', 'Matthan', 'After the Return', 'Son of Eleazar.', ['Matt 1:15'], { parents: ['eleazar'] }),
  F('jacob-nt', 'Jacob', 'After the Return', "Son of Matthan and father of Joseph, Mary's husband.", ['Matt 1:15–16'], { parents: ['matthan'] }),
  F('joseph-nt', 'Joseph of Nazareth', 'Life of Jesus', "Mary's husband, a righteous man of David's line.", ['Matt 1:16', 'Matt 1:19–24', 'Luke 3:23'], { parents: ['jacob-nt'] }),
  F('mary', 'Mary', 'Life of Jesus', 'The mother of Jesus, who answered the angel, "Let it be done to me according to your word."', ['Luke 1:26–38', 'Luke 1:46–55', 'John 19:25–27']),
  F('jesus', 'Jesus', 'Life of Jesus', 'Born in Bethlehem, called the Son of David; crucified, risen, and proclaimed Lord and Christ.', ['Matt 1:1', 'Luke 2:4–7', 'Luke 3:23', 'John 20:30–31'], { parents: ['joseph-nt', 'mary'], life: 'About 30 when he began his ministry' }),

  // Prophets and other key figures
  F('joshua', 'Joshua', 'Conquest', "Moses' successor, who led Israel into Canaan.", ['Josh 1:1–9', 'Josh 24:15', 'Josh 24:29'], { life: 'Lived 110 years' }),
  F('deborah', 'Deborah', 'Judges', 'Prophetess and judge who led Israel to victory with Barak.', ['Judg 4:4–9', 'Judg 5:1–3']),
  F('gideon', 'Gideon', 'Judges', 'Delivered Israel from Midian with three hundred men.', ['Judg 6:11–14', 'Judg 7:7']),
  F('samson', 'Samson', 'Judges', 'A Nazirite of great strength who fought the Philistines.', ['Judg 13:24–25', 'Judg 16:28–30']),
  F('hannah', 'Hannah', 'Judges', 'Prayed for a son and gave Samuel back to the LORD.', ['1 Sam 1:10–11', '1 Sam 1:27–28', '1 Sam 2:1–2']),
  F('samuel', 'Samuel', 'Judges', "The last judge and a prophet; anointed Saul and David.", ['1 Sam 3:10', '1 Sam 16:13'], { parents: ['hannah'] }),
  F('asaph', 'Asaph', 'United Kingdom', "A leader of David's temple singers; twelve psalms bear his name.", ['1 Chr 16:4–7', 'Ps 73:1', 'Ps 73:26']),
  F('elijah', 'Elijah', 'Israel', 'Prophet who confronted Ahab and the prophets of Baal at Mount Carmel.', ['1 Kgs 17:1', '1 Kgs 18:36–39', '2 Kgs 2:11']),
  F('elisha', 'Elisha', 'Israel', "Elijah's successor, asked for a double share of his spirit.", ['2 Kgs 2:9–15']),
  F('jonah', 'Jonah', 'Israel', 'Sent to Nineveh; ran, was swallowed by a great fish, and preached repentance.', ['Jonah 1:1–3', 'Jonah 1:17', 'Jonah 3:4–5']),
  F('isaiah', 'Isaiah', 'Judah', 'Prophet son of Amoz, who saw the LORD high and lifted up and spoke of the coming servant.', ['Isa 1:1', 'Isa 6:1–8', 'Isa 53:5']),
  F('micah', 'Micah', 'Judah', 'Prophet of Moresheth who foretold a ruler from Bethlehem.', ['Mic 1:1', 'Mic 5:2', 'Mic 6:8']),
  F('jeremiah', 'Jeremiah', 'Exile', 'The prophet who warned Jerusalem before its fall and promised a new covenant.', ['Jer 1:4–10', 'Jer 31:31–33', 'Lam 3:22–23']),
  F('habakkuk', 'Habakkuk', 'Judah', 'Questioned God about injustice and ended in trust.', ['Hab 1:2', 'Hab 2:4', 'Hab 3:17–19']),
  F('zephaniah', 'Zephaniah', 'Judah', 'Prophet in the days of Josiah.', ['Zeph 1:1', 'Zeph 3:17']),
  F('ezekiel', 'Ezekiel', 'Exile', 'Priest and prophet among the exiles; saw the valley of dry bones.', ['Ezek 1:1–3', 'Ezek 37:1–14']),
  F('daniel', 'Daniel', 'Exile', 'Served in Babylon and Persia, and was kept safe in the lions\' den.', ['Dan 1:6–8', 'Dan 6:10', 'Dan 6:22']),
  F('mordecai', 'Mordecai', 'Return', "Esther's cousin, who urged her to speak for her people.", ['Esth 2:5–7', 'Esth 4:13–14']),
  F('esther', 'Esther', 'Return', 'A Jewish queen of Persia who risked her life to save her people.', ['Esth 4:15–16', 'Esth 7:3–4']),
  F('ezra', 'Ezra', 'Return', 'A scribe who taught the Law to those who came back from Babylon.', ['Ezra 7:6–10', 'Neh 8:1–3']),
  F('nehemiah', 'Nehemiah', 'Return', "The Persian king's cupbearer who led the rebuilding of Jerusalem's walls.", ['Neh 1:1–4', 'Neh 6:15', 'Neh 8:10']),
  F('job', 'Job', 'Patriarchs', 'A blameless man who lost everything and held on to God through his questions.', ['Job 1:1', 'Job 19:25', 'Job 42:10']),
  F('john-baptist', 'John the Baptist', 'Life of Jesus', 'Prepared the way for Jesus and baptized him in the Jordan.', ['Luke 1:13', 'Matt 3:1–6', 'John 1:29']),
  F('peter', 'Peter', 'Early Church', 'A fisherman called by Jesus; confessed him as the Christ and preached at Pentecost.', ['Matt 4:18–20', 'Matt 16:16', 'Acts 2:14']),
  F('john', 'John', 'Early Church', 'Son of Zebedee, the disciple Jesus loved; wrote of love and of the Word made flesh.', ['Mark 1:19–20', 'John 21:20–24', '1 John 4:7–8']),
  F('james', 'James', 'Early Church', "The Lord's brother and a leader of the church in Jerusalem.", ['Gal 1:19', 'Acts 15:13', 'Jas 1:1']),
  F('thomas', 'Thomas', 'Life of Jesus', 'Doubted until he saw the risen Jesus, then confessed him as Lord and God.', ['John 20:24–29']),
  F('jude', 'Jude', 'Early Church', 'Brother of James, who urged believers to contend for the faith.', ['Jude 1:1–3', 'Jude 1:24–25']),
  F('stephen', 'Stephen', 'Early Church', 'One of the seven; the first to die for his faith in Jesus.', ['Acts 6:5–8', 'Acts 7:59–60']),
  F('paul', 'Paul', 'Early Church', 'Once a persecutor, called on the Damascus road; apostle to the Gentiles and writer of many letters.', ['Acts 9:1–6', 'Acts 13:2–3', 'Phil 3:4–8']),
];

const BY_ID = new Map(FIGURES.map((f) => [f.id, f]));

export function figureById(id: string): Figure | undefined {
  return BY_ID.get(id);
}

/** Children listed in this file, in list order. */
export function childrenOf(id: string): Figure[] {
  return FIGURES.filter((f) => f.parents?.includes(id));
}
