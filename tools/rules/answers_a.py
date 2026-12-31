# Answers for Ask the Rulebook. Each: id, topic, question, answer (MLB rule), USSSA answer or '', other ways people ask it, sources.
# A source is (book, rule, short exact words from that book). build.py finds the page by those words and stops if they aren't there.
A = []
def q(id, topic, ask, mlb, usssa, also, *src): A.append(dict(id=id, t=topic, q=ask, a=mlb, u=usssa, k=also, c=[list(s) for s in src]))

# ---------------------------------------------------------------- balks and pickoffs
q('balk-pen', 'Balks', 'What happens when a balk is called?',
  'Every runner moves up one base. If the batter still reaches first on the pitch and every other runner moves up at least one base, the play stands and the balk is ignored.', '',
  'balk penalty|what is the penalty for a balk|how many bases on a balk|does the batter get first on a balk|pitch hit after a balk|runner on third balk run scores',
  ('M', '6.02(a) Penalty', 'each runner shall advance one base without liability to be put out'), ('T', '#61, Penalty for a Balk', 'The ball is dead (when play stops)'))
q('balk-what', 'Balks', 'What counts as a balk?',
  'With a runner on, the common ones are: starting the pitch and not finishing it, faking a throw to first or third while on the rubber, not stepping toward the base before throwing, dropping the ball while on the rubber, not coming to a complete stop from the set, and standing on or over the rubber without the ball.', '',
  'is that a balk|list of balks|what is a balk|balk rules|pitcher flinched|pitcher started his motion and stopped|pitcher moved and stopped|flinched|started his motion and stopped|jerked his shoulder',
  ('M', '6.02(a)', 'If there is a runner, or runners, it is a balk when'), ('M', '6.02(a)(1)', 'naturally associated with his pitch and fails to make such delivery'))
q('balk-first', 'Balks', 'Can the pitcher fake a throw to first?',
  'No. While he is touching the rubber, faking to first and not throwing is a balk. If he steps back off the rubber with his pivot foot first, he can fake anywhere.', '',
  'fake to first|feint to first base|pitcher faked pickoff to first didnt throw|bluff throw first',
  ('M', '6.02(a)(2)', 'feints a throw to first or third base and fails to complete the throw'), ('T', '#60(h)', 'may properly disengage the rubber and then fake to any base'))
q('balk-third', 'Balks', 'Can the pitcher fake to third, then throw to first?',
  'No. That is the old third-to-first move, and it is a balk. While on the rubber he can only fake to second base.', '',
  'third to first move|31 move|fake to third|feint to third base|fake third throw first',
  ('M', '6.02(a)(3) Comment', 'It is legal for a pitcher to feint a throw to second base'), ('T', '#60(h)', 'may no longer fake a throw to third base'))
q('balk-second', 'Balks', 'Can the pitcher fake a throw to second?',
  'Yes, as long as he steps toward second. He does not have to throw, and he does not need any arm motion.', '',
  'fake to second|feint to second base|inside move|spin move to second no throw|pitcher turned to second and didnt throw',
  ('M', '6.02(a)(3) Comment', 'It is legal for a pitcher to feint a throw to second base'), ('T', '#60(h)', 'is still allowed to fake a throw to second base'))
q('balk-stop', 'Balks', 'Does the pitcher have to come to a complete stop?',
  'Yes, from the set position with a runner on. No stop is a balk. With nobody on base he does not have to stop, but he cannot quick pitch the batter.', '',
  'come set|didnt come set|no pause|pitcher didnt stop at his belt|rolling through the stop|full stop set position|did not pause|never stopped|didnt come to a stop|didnt pause|stop his hands before pitching',
  ('M', '6.02(a)(13)', 'delivers the pitch from Set Position without coming to a stop'), ('M', '5.07(a)(2) Comment', 'With no runners on base, the pitcher is not required to come to a complete stop'))
q('balk-lefty', 'Balks', 'When does a lefty have to go home instead of to first?',
  'Once his free foot swings past the back edge of the rubber, he has to pitch or throw to second on a pickoff. Throwing to first after that is a balk. Only the foot matters, not the knee.', '',
  'left handed pitcher pickoff|lefty move to first|leg crosses the rubber|foot behind rubber|knee behind the rubber|45 degree',
  ('M', '6.02(a)(1) Comment', 'swings his free foot past the back edge of the pitcher’s rubber'), ('T', '#60(c)', 'he may legally throw to first base with no violation'))
q('balk-step', 'Balks', 'Does the pitcher have to step toward the base on a pickoff?',
  'Yes. While on the rubber he must step directly toward the base before he throws. Throwing first and then stepping, or spinning without a step, is a balk.', '',
  'step to first|didnt step toward the base|snap throw|step balk|jump turn|jump pivot pickoff|jab step',
  ('M', '6.02(a)(3)', 'fails to step directly toward a base before throwing to that base'), ('T', '#62, Stepping to a Base', 'must lift his entire non-pivot foot off the ground'), ('T', '#60(g)', 'he has made a legal move'))
q('balk-drop', 'Balks', 'Is it a balk if the pitcher drops the ball?',
  'Yes, if he is touching the rubber with a runner on, even by accident. If the ball slips out during a pitch and crosses the foul line, it is just a ball.', '',
  'dropped ball on the mound|ball slipped out of his hand|ball fell out of glove|pitcher drops ball on rubber|dropped the ball during his windup|dropped the ball nobody on',
  ('M', '6.02(a)(11)', 'has the ball slip or fall out of his hand or glove'), ('T', '#60(k)', 'slips out of the pitcher’s hand and crosses the foul line shall be called a ball'))
q('balk-empty', 'Balks', 'Can the pitcher throw to a base with no runner on it?',
  'Only to make a play, such as when a runner really breaks for that base, or to make an appeal. Otherwise it is a balk.', '',
  'throw to unoccupied base|throw to empty base|runner stealing third pitcher throws to third|step and throw to third nobody there|threw to first and nobody was covering|no one covering the base|nobody on throw to third',
  ('M', '6.02(a)(4)', 'throw to an unoccupied base, except for the purpose of making a play'), ('T', '#63, Throwing to an Unoccupied Base', 'IF it is for the purpose of making an appeal play'))
q('balk-behind', 'Balks', 'Can the pitcher throw to the first baseman if he is playing off the bag?',
  'It is a balk if he throws to a fielder in front of or behind first or third who clearly is not trying to get the runner. A throw straight to the base is fine.', '',
  'first baseman not on the bag pickoff|throw to fielder not at the base|first baseman playing behind the runner throw over',
  ('T', '#60(a)', 'obviously not making an attempt at retiring the runner at that base'))
q('balk-trick', 'Balks', 'Can the other team yell to make our pitcher balk?',
  'No. Nobody on their team may call "Time" or do anything while the ball is live just to cause a balk. The person is removed from the game and the balk does not count.', '',
  'yelling at pitcher|trying to make the pitcher balk|dugout yelling time|distract the pitcher|chanting balk',
  ('M', '6.04(a)(3)', 'for the obvious purpose of trying to make the pitcher commit a balk'), ('M', '6.04 Penalty', 'if a balk is made, it shall be nullified'))
q('hidden-ball', 'Balks', 'Is the hidden ball trick legal?',
  'Yes, unless the pitcher is on or straddling the rubber without the ball, which is a balk. A fielder also cannot hide the ball inside his uniform.', '',
  'hidden ball trick|fielder hides the ball|pitcher on the mound without the ball|straddling rubber without ball|hid the ball|first baseman kept the ball and tagged the runner',
  ('M', '6.02(a)(9)', 'without having the ball, stands on or astride'), ('M', '5.06(c)(7) Comment', 'If a ball is intentionally placed inside a player’s uniform'))
q('illegal-pitch', 'Balks', 'What if a pitcher balks with nobody on base?',
  'There is no balk with the bases empty. An illegal pitch, such as a quick pitch or pitching off the rubber, is called a ball unless the batter reaches first.', '',
  'illegal pitch bases empty|balk no runners|quick pitch|quick pitched the batter|batter wasnt ready',
  ('M', '6.02(b)', 'illegal pitch with the bases unoccupied, it shall be called a ball'), ('M', '6.02(a)(5) Comment', 'A quick pitch is an illegal pitch'))
q('ptc-mouth', 'Pitching', 'Can the pitcher lick his fingers?',
  'Not while touching the rubber. On the mound he has to wipe his hand dry before he touches the ball or the rubber. First time is a warning and a new ball. After that it is a ball each time.', '',
  'pitcher going to his mouth|licks fingers|blow on his hand|spit on hand|saliva',
  ('M', '6.02(c)(1)', 'must clearly wipe the fingers of his pitching hand dry'), ('T', '#64, Pitcher Going to His Mouth', 'he should wipe off before contacting the ball'))
q('ptc-wrist', 'Pitching', 'Can the pitcher wear a wristband, bracelet or bandage?',
  'Not on either hand, a finger or a wrist. The book names tape, bandages and bracelets.',
  'USSSA adds one thing: any player, pitchers included, may wear a one-way electronic device for signs. For other items on the hand or wrist it follows the MLB rule.',
  'bandaid on finger|tape on pitching hand|pitcher sweatband|sleeve|jewelry pitcher|pitchcom|electronic signs wristband',
  ('M', '6.02(c)(7) Comment', 'may not attach anything to either hand, any finger or either wrist'), ('U', '7.01.M', 'one way Electronic Signaling devices are permitted'))
q('ptc-hit', 'Pitching', 'Is there a limit on how many batters a pitcher can hit?',
  'No set number. The umpire can throw a pitcher out, or warn both teams, if he believes the pitcher threw at a batter on purpose.', '',
  'how many hit batters before removed|pitcher hit three batters|hbp limit|throwing at batter|intentionally hit batter|hit two batters|hit three batters removed|hit too many batters come out|pitcher hit our kid does he have to leave|pitcher hit a batter come out',
  ('M', '6.02(c)(9)', 'Expel the pitcher, or the manager and the pitcher'))
q('ptc-warm', 'Pitching', 'How many warm-up pitches does a pitcher get?',
  'The MLB book leaves the number to each league. A pitcher rushed in by an emergency gets as many as the umpire thinks he needs.',
  'A new pitcher gets 8. A pitcher back from the inning before gets 5, or 1 minute, whichever comes first.',
  'warmup pitches|warm up throws between innings|how many warmups new pitcher|8 pitches|5 pitches',
  ('U', '7.05.E', 'A new Pitcher shall be allowed 8 warmup pitches'), ('M', '5.07(b)', 'may limit the number of preparatory pitches'))
q('ptc-innings', 'Pitching', 'How many innings can a pitcher throw in a day or weekend?',
  'The MLB book has no innings limit. Your league or tournament sets it.',
  'Ages 7U to 12U: at most 6 innings in one day, 3 in a day if he will pitch the next day, and 8 in three days. Ages 13U and 14U: 7 in one day, 3 to pitch the next day, and 8 in three days. One out over the limit is a violation.',
  'pitching limits|innings limit|max innings|pitch count|how much can he pitch saturday and sunday|three day max|how many innings can my pitcher throw',
  ('U', '7.05.B.1 and chart', 'If the player pitches three and one-third (3 1/3) or more innings in one (1) day, the player cannot legally pitch the next day'), ('U', '7.05.B.2', 'may legally pitch a maximum of six (6) innings in one (1) day'), ('U', '7.05.B.7', 'if he records any out above the legal pitching limits'))
q('ptc-rest', 'Pitching', 'When does a pitcher have to rest?',
  'The MLB book has no rest days. Your league or tournament sets them.',
  'He must rest the next day after more than 3 innings in one day, after 8 innings over two days in a row, or after pitching three days in a row.',
  'rest days|days of rest|pitch again tomorrow|pitched yesterday can he pitch today|back to back days|pitched three innings today|pitched saturday can he pitch sunday|threw 4 innings yesterday|pitch the next day',
  ('U', '7.05.B.4(a)', 'more than three (3) innings in one day MUST rest the next day'), ('U', '7.05.B.4(b)', 'eight (8) innings in two (2) consecutive days MUST rest'), ('U', '7.05.B.4(c)', 'three (3) consecutive days (regardless of total quantity'))
q('ptc-over', 'Pitching', 'What is the penalty if a pitcher goes over his innings limit?',
  'The MLB book has no innings limit, so there is no penalty in it.',
  'The game is forfeited. The other team has to tell the umpire and file a protest while that pitcher is still in. The pitcher cannot pitch again in the event and the manager has to leave for the rest of it.',
  'pitching violation penalty|pitched too many innings forfeit|other team over pitch limit|report illegal pitcher|protest pitcher innings',
  ('U', '7.05.B Penalty', 'Any violation shall result in immediate forfeiture of the game'), ('U', '7.05.B.8', 'It shall be the responsibility of each team to challenge pitching violations'), ('U', '7.01.N.2', 'The violating pitcher will not be allowed to pitch for the remainder of the event'))
q('ptc-back', 'Pitching', 'Can a pitcher come back in to pitch after he was taken off the mound?',
  'Yes, if he stayed in the game at another position, but not more than once in the same inning. If he left the game he is done.',
  'No. Once he is taken off the mound he cannot pitch again in that game. The defense can fix it with no penalty, unless he is also over his innings limit.',
  're-enter as pitcher|return to mound|pitcher moved to shortstop can he pitch again|put pitcher back in|reenter pitching',
  ('U', '7.05.A', 'may not return to the pitching position for the remainder of the game'), ('T', '#42, Pitcher Changing Defensive Positions', 'he may not return to the pitching position more than once in the same inning'))
q('mound-visit', 'Pitching', 'How many mound visits do I get?',
  'A second trip to the same pitcher in the same inning takes him off the mound. You also cannot go twice while the same batter is up. The MLB limit on total visits in a game is for the major leagues.',
  'Two coach visits per inning. The second visit to the same pitcher in the same inning means a pitching change.',
  'trips to the mound|coach visits|second visit|how many times can coach go to the mound|mound conference|talk to my pitcher',
  ('U', '7.05.C', 'second coaches visit to the same pitcher in the same inning resulting in a pitching change'), ('M', '5.10(l)(2)', 'will cause this pitcher’s automatic removal from the game'))
q('mound-count', 'Pitching', 'When does a mound visit start and end?',
  'It starts when the coach crosses the foul line and ends when he leaves the 18-foot circle around the rubber. Sending the catcher or an infielder out for you counts as your trip. Checking on an injury, with the umpire\'s OK, does not.', '',
  'does this count as a visit|crossed the foul line|send the catcher to the mound|injury visit|coach on the grass',
  ('M', '5.10(l)', 'when he leaves the 18-foot circle surrounding the pitcher’s rubber'), ('T', '#44, Trips to the Mound', 'begins when the manager or coach crosses the foul line'))
q('ptc-first-batter', 'Pitching', 'Does a new pitcher have to face a batter?',
  'Yes. The MLB book also has a three-batter minimum for its own games. An injured pitcher can come out.',
  'Yes. He pitches until the batter is out, reaches first, or the inning ends. USSSA does not use the three-batter minimum.',
  'three batter minimum|pull the pitcher mid batter|take pitcher out before facing batter|change pitcher during at bat|only faced one batter',
  ('U', '7.05.D', 'A Pitcher shall pitch to one batter, until the batter is put out'), ('M', '5.10(g)(2)', 'is required to pitch to at least the first batter of the inning'))
q('ptc-clock', 'Pitching', 'Is there a pitch clock?',
  'With nobody on, the book gives the pitcher 12 seconds once he has the ball and the batter is ready. The penalty is a ball.',
  'No. USSSA does not use the MLB pitch clock or the limit on pickoff throws.',
  'pitch clock|time between pitches|pitcher taking too long|disengagement limit|how many pickoffs allowed|step offs limit|too many pickoff throws',
  ('U', '7.05.F', 'USSSA will not be adopting the MLB pitch clock rule'), ('U', '7.05.G', 'USSSA will not be adopting the Pitchers Disengagement rule'), ('M', '5.07(c)', 'within 12 seconds after he receives the ball'))
q('ptc-stepoff', 'Pitching', 'How does a pitcher legally step off the rubber?',
  'He steps back with his pivot foot, the one on the rubber, and drops his hands to his sides. Then he is just another infielder and can throw or fake anywhere.', '',
  'step off|disengage|step off with wrong foot|which foot steps off|back foot off the rubber|pickoff without stepping off|windup to a pickoff',
  ('M', '5.07(e)', 'by stepping backward with that foot, he thereby becomes an infielder'), ('M', '5.07(a) Comment', 'he must drop his hands to his sides'))
q('ptc-bounce', 'Pitching', 'What if a pitch bounces before the plate?',
  'It is a ball if the batter does not swing, even if it bounces through the strike zone. The batter can still swing at it. If it hits him he gets first. On a third-strike swing at a bounced pitch, the catcher has not "caught" it.', '',
  'pitch in the dirt|bounced pitch|ball hit the ground first|batter hits a ball that bounced|swing at a bounced pitch|ball ricocheted off the plate into the batter',
  ('M', '5.05(a)(3)', 'If such a pitch touches the batter, he shall be awarded first base'), ('M', 'Definitions: Ball', 'If the pitch touches the ground and bounces through the strike zone'))

# ---------------------------------------------------------------- batting
q('d3k', 'Batting', 'When can the batter run on a dropped third strike?',
  'When the catcher does not catch strike three and first base is empty, or when there are two outs, even with a runner on first. With a runner on first and fewer than two outs, the batter is out.',
  'Same as the MLB rule for 9U and up. In 7U and 8U kid pitch, a dropped third strike is an automatic out.',
  'dropped third strike|drop 3rd strike|drop third|uncaught third strike|passed ball on strike three|strike out ball in the dirt can he run|bases loaded two outs dropped third strike|struck out ball got away|strike three got by the catcher|third strike first base occupied|catcher didnt catch strike three|man on first dropped strike',
  ('M', '5.05(a)(2)', 'providing (1) first base is unoccupied, or (2) first base is occupied with two out'), ('M', '5.09(a)(3)', 'when first base is occupied before two are out'), ('U', '11.03', 'automatically out on a dropped / missed third (3rd) strike'))
q('d3k-leave', 'Batting', 'Is the batter out if he walks away on a dropped third strike?',
  'Yes. He is out once he leaves the dirt circle around home without heading for first. He can also be called out for waiting around too long.', '',
  'batter walked to the dugout dropped third strike|leaves the dirt circle|batter didnt know to run|give up on dropped third|late running to first on dropped third|walked to the dugout after dropped third strike|gave up and walked away dropped strike',
  ('M', '5.05(a)(2) Comment', 'shall be declared out once he leaves the dirt circle surrounding home plate'), ('T', '#10, Abandoning Base Path', 'makes no effort to advance to first base within'))
q('d3k-hit', 'Batting', 'What if the dropped third strike ball hits the batter running to first?',
  'The batter is out only if he clearly gets in the way of the catcher trying to field it. If a ball lying near the plate is bumped by accident by the batter, the ball is dead, the batter is out and runners go back.', '',
  'batter kicks the ball dropped third strike|batter interferes with catcher after strike three|ball hits batters foot after strikeout',
  ('M', '6.01(a)(1)', 'clearly hinders the catcher in his attempt to field the ball'), ('T', '#51', 'it no longer matters if the batter is in the vicinity of home plate'))
q('foul-tip', 'Batting', 'What is a foul tip, and is it live?',
  'It is a ball that goes sharply from the bat straight to the catcher and is caught. It is a strike, and it can be strike three. The ball is live, so runners can steal. If it is not caught, it is just a foul ball.', '',
  'foul tip strike three|foul tip caught by catcher|can runners steal on a foul tip|tipped ball third strike|nicked it into the glove',
  ('M', 'Definitions: Foul Tip', 'goes sharp and direct from the bat to the catcher and is legally caught'), ('M', '5.09(b)(5) Comment', 'They may steal on a foul tip'))
q('foul-bunt', 'Batting', 'What if you bunt foul with two strikes?',
  'The batter is out. If he was pulling the bat back and the pitch hit it by accident, it is just a foul ball.', '',
  'two strike bunt|bunt foul third strike|foul bunt|bunts foul strike three|pulled bat back ball hit bat',
  ('M', '5.09(a)(4)', 'He bunts foul on third strike'), ('T', '#28, Bunt/Foul Ball', 'as the bat is being pulled back after initially squaring to bunt'))
q('slash', 'Batting', 'Can a batter fake a bunt and swing?',
  'The MLB book does not ban it.',
  'Yes for ages 9 and up. It is not allowed in machine pitch, where the batter is out.',
  'slash bunt|fake bunt and swing|butcher boy|show bunt pull back and hit|slug bunt',
  ('U', '7.04.F', 'Feinting/Faking a bunt and swinging away is allowed in all ages 9 and up'), ('U', '9.13.A Penalty', 'A batter who swings after “showing” bunt shall be called out'))
q('hbp', 'Batting', 'Does the batter have to try to get out of the way of a pitch?',
  'Yes. If he makes no attempt to avoid it, it is just a ball and he stays at bat. If the pitch is in the strike zone when it hits him, it is a strike no matter what.', '',
  'hit by pitch|didnt move hit by pitch|leaned into the pitch|hbp take your base|stood there and got hit|ball hits batter in strike zone|nicked his jersey|pitch hit his shirt|brushed his uniform|does he get first|grazed his elbow guard|got plunked',
  ('M', '5.05(b)(2)', 'The batter makes no attempt to avoid being touched by the ball'), ('M', '5.05(b)(2)', 'it shall be called a strike, whether or not the batter tries to avoid the ball'))
q('hbp-swing', 'Batting', 'What if the batter swings and the pitch hits him?',
  'It is a strike and the ball is dead. He does not get first, and if it was strike three he is out. Runners do not move.', '',
  'swung and got hit by pitch|swing hit by pitch|check swing hit in hand|third strike hits batter',
  ('M', 'Definitions: Strike', 'Touches the batter as he strikes at it'), ('M', '5.09(a)(6)', 'He attempts to hit a third strike and the ball touches him'))
q('hbp-hands', 'Batting', 'Are the hands part of the bat?',
  'No. A player\'s person is his body, clothes and equipment. If a pitch hits his hands and he did not swing, treat it as hit by pitch. If he swung, it is a strike. A pitch that only touches jewelry does not count.', '',
  'hands are part of the bat|hit on the hands foul ball|pitch hit his fingers|hit his jersey|pitch hits necklace',
  ('M', 'Definitions: Person', 'is any part of his body, his clothing or his equipment'), ('M', '5.05(b)(2) Comment', 'if the ball only touches any jewelry'))
q('out-box', 'Batting', 'Is the batter out if he hits the ball with a foot out of the box?',
  'Only if a foot is on the ground entirely outside the box when he hits it. The lines are part of the box, so touching a line is fine. He is out on a fair or foul ball.', '',
  'stepped out of the box|foot on the plate when hitting|batter stepped on home plate|foot outside the batters box|batting out of the box|one foot out of the box|way in front of the box|up in the box',
  ('M', '6.03(a)(1)', 'with one or both feet on the ground entirely outside the batter’s box'), ('M', '5.04(b)(5)', 'The lines defining the box are within the batter’s box'))
q('switch-box', 'Batting', 'Can a batter switch sides of the plate during an at-bat?',
  'Yes, but not while the pitcher is in position and ready to pitch. If he switches then, he is out.', '',
  'switch hitter change sides|switch batters box mid at bat|move from right to left side|change from left to right',
  ('M', '6.03(a)(2)', 'steps from one batter’s box to the other while the pitcher is in position ready to pitch'))
q('boo', 'Batting', 'What happens when a team bats out of order?',
  'The defense has to appeal before the next pitch or play. Then the batter who should have been up is out, and anything the wrong batter caused comes off. If they catch it during the at-bat, the right batter steps in and takes the count. If nobody appeals before the next pitch, it all stands.', '',
  'batting out of order|batted out of turn|wrong batter|skipped a batter|wrong kid batted|lineup mistake batting order|number 5 batted in the 6 spot|batted in the wrong spot|skipped a hitter',
  ('M', '6.03(b)(1)', 'shall be called out, on appeal, when he fails to bat in his proper turn'), ('M', '6.03(b)(3)', 'declare the proper batter out'), ('M', '6.03(b)(5)', 'the improper batter thereby becomes the proper batter'))
q('boo-ump', 'Batting', 'Will the umpire tell us a team is batting out of order?',
  'No. The umpire is not supposed to say anything. It is up to the teams to notice.', '',
  'umpire notice wrong batter|does the ump have to say batting out of order|umpire tell lineup error',
  ('M', '6.03(b)(7) Comment', 'shall not direct the attention of any person to the presence in the batter’s box of an improper batter'))
q('check-swing', 'Batting', 'Can we ask for help on a check swing?',
  'Yes, but only when it was called a ball, and only before the next pitch or play. The manager or catcher asks the plate umpire, and he has to ask his partner. The ball stays live.', '',
  'check swing appeal|did he go|half swing|ask first base umpire swing|checked swing|checked his swing who decides',
  ('M', '8.02(c) Comment', 'Appeals on a half swing may be made only on the call of ball'), ('T', '#76, Check-Swing Appeals', 'has an obligation to ask for help'))
q('ci', 'Batting', 'What is catcher\'s interference?',
  'The catcher or another fielder gets in the way of the batter hitting a pitch, such as the bat touching the catcher\'s glove. The batter gets first. If the play turned out better, the offense can take the play instead. If everyone moved up a base safely, the play just stands.', '',
  'catcher interference|bat hit the catchers glove|catcher reached in front|hit the mitt on swing|interference on the catcher|glove got hit by the swing',
  ('M', '5.05(b)(3)', 'The catcher or any fielder interferes with him'), ('T', '#11, Catcher’s Interference', 'the runner is awarded the base on the interference'))
q('bi', 'Batting', 'What if the batter gets in the way of the catcher\'s throw?',
  'If he steps out of the box or makes some other move that hinders the catcher, he is out and runners go back. If the catcher\'s throw still gets the runner, that out stands and the batter stays up. If it was strike three, the runner is out too.', '',
  'batter interference on steal|batter in the way of catcher throwing to second|batter stepped over the plate steal|does batter have to move for throw|interfere with catchers throw|batter blocked the catcher|batter in the way on a steal|batter wont move',
  ('M', '6.03(a)(3)', 'interferes with the catcher’s fielding or throwing by stepping out of the batter’s box'), ('T', '#66, Batter Interferes with Catcher', 'the runner is declared out for the batter’s interference'))
q('backswing', 'Batting', 'What if the batter\'s backswing hits the catcher?',
  'If it was an accident, it is only a strike. The ball is dead and runners go back, unless the catcher\'s first throw gets a runner out.', '',
  'backswing hits catcher|follow through hit the catcher|bat hit catcher after swing',
  ('M', '6.03(a)(3) and (4) Comment', 'it shall be called a strike only'), ('T', '#67, Backswing Hits Catcher', 'the play stands the same as if no violation had occurred'))
q('bat-twice', 'Batting', 'What if the bat hits the ball twice?',
  'If the bat hits a fair ball a second time in fair territory, the batter is out. If he is still in the box and did not mean to, it is a foul ball. If he drops the bat and the ball rolls into it, play on.', '',
  'double hit|hit the ball twice|ball rolled into the bat|bat hits ball second time|bunt hits bat again',
  ('M', '5.09(a)(8)', 'his bat hits the ball a second time in fair territory'))
q('ball-foot', 'Batting', 'What if a batted ball hits the batter?',
  'In the box, by accident, it is a foul ball. If he is out of the box and his fair ball touches him before a fielder does, he is out.', '',
  'ball hit batters foot|fouled off his foot|batted ball hits batter|hit by own batted ball|ball hits batter running to first|hit off his own foot|fouled it off his foot|hits his foot in the box',
  ('M', '5.09(a)(7)', 'His fair ball touches him before touching a fielder'))
q('thrown-bat', 'Batting', 'Is a batter out for throwing his bat?',
  'The MLB book has no automatic out for just letting go of the bat. If the whole bat flies into a fielder trying to make a play, that is interference, on purpose or not. Many local leagues add their own rule, so ask before the game.', '',
  'threw the bat|slinging the bat|bat slipped out of hands|thrown bat hits catcher|throw bat out warning',
  ('M', '5.09(a)(8) Comment', 'interferes with a defensive player attempting to make a play, interference shall be called, whether intentional or not'))
q('iw', 'Batting', 'Do we have to throw four pitches to walk a batter on purpose?',
  'No. The manager tells the umpire and the batter goes to first.',
  'No. The pitcher or catcher can just announce it. In coach pitch, machine pitch and T-ball a player can only be walked on purpose once a game.',
  'intentional walk|intentionally walk|put him on|walk a batter on purpose',
  ('U', '7.04.A', 'may be issued upon announcement from either the pitcher or catcher without throwing pitches'), ('M', 'Definitions: Base on Balls', 'as if the batter had received four pitches outside the strike zone'))
q('zone', 'Batting', 'What is the strike zone?',
  'Over the plate, from the hollow below the kneecap up to halfway between the top of the shoulders and the top of the pants. It is judged from his stance when he is ready to swing. Any part of the ball touching any part of the zone is a strike.', '',
  'strike zone|how high is a strike|is that a strike|high strike|top of the zone|nick the corner',
  ('M', 'Definitions: Strike Zone', 'the hollow beneath the kneecap'), ('M', 'Definitions: Strike', 'if any part of the ball passes through any part of the strike zone'))
q('time-batter', 'Batting', 'Can the batter call time?',
  'He can ask, but only the umpire can give it. The umpire will not give it once the pitcher has started his windup or come set. If the batter steps out without time, the pitch still counts.', '',
  'batter steps out|call timeout batter|batter asks for time|stepped out during the windup',
  ('M', '5.04(b)(2) Comment', 'Umpires will not call “Time” at the request of the batter'))
