from answers_a import q, A
# ---------------------------------------------------------------- infield fly
q('iff', 'Fly balls', 'When is the infield fly rule in effect?',
  'Runners on first and second, or bases loaded, with fewer than two outs. The batter hits a fair fly ball an infielder can catch with ordinary effort. Line drives and bunt attempts do not count. The batter is out even if the ball drops.',
  'Same as the MLB rule for kid pitch. There is no infield fly in coach pitch, machine pitch or T-ball.',
  'infield fly|infield fly rule explained|pop up runners on first and second|is that an infield fly|infield fly first and third|infield fly two outs|popup dropped by shortstop bases loaded|infield fly nobody caught it',
  ('M', 'Definitions: Infield Fly', 'when first and second, or first, second and third bases are occupied, before two are out'), ('M', '5.09(a)(5)', 'An Infield Fly is declared'), ('U', '8.10', 'The Infield Fly Rule shall not be in effect at any time'))
q('iff-run', 'Fly balls', 'Can runners advance on an infield fly?',
  'Yes, at their own risk. The ball is live. If it is caught they have to tag up first. If it drops, nobody is forced because the batter is already out, so runners have to be tagged.', '',
  'infield fly dropped do runners have to run|tag up on infield fly|infield fly ball lands runners|is the ball dead on infield fly',
  ('M', 'Definitions: Infield Fly', 'The ball is alive and runners may advance at the risk of the ball being caught'), ('M', 'Definitions: Force Play', 'by reason of the batter becoming a runner'))
q('iff-of', 'Fly balls', 'Can it be an infield fly if an outfielder catches it, or if it lands on the grass?',
  'Yes. What matters is whether an infielder could have caught it with ordinary effort. The grass line does not matter, and neither does who ends up catching it.', '',
  'infield fly in the outfield|outfielder catches infield fly|infield fly outfield grass|how far out is infield fly|shortstop called for it in shallow left|shallow outfield popup',
  ('M', 'Definitions: Infield Fly Comment', 'even if handled by an outfielder'))
q('iff-foul', 'Fly balls', 'What if an infield fly lands and rolls foul?',
  'If it lands untouched and goes foul before it passes first or third, it is a foul ball and the batter is not out. If it lands foul and bounces fair before the bag, it is an infield fly.', '',
  'infield fly if fair|infield fly rolls foul|infield fly near the line',
  ('M', 'Definitions: Infield Fly', 'bounces foul before passing first or third base, it is a foul ball'))
q('iff-hit', 'Fly balls', 'What if an infield fly hits a runner?',
  'On his base, the runner is safe and only the batter is out. Off his base, both the runner and the batter are out. The ball is dead either way.', '',
  'infield fly hits runner on base|runner touched by infield fly',
  ('M', '5.09(b)(7)', 'If a runner is touching his base when touched by an Infield Fly, he is not out'), ('T', '#35, Runner Touched by Infield Fly', 'both the runner and the batter are out'))
q('drop-dp', 'Fly balls', 'Can an infielder drop a pop-up or line drive on purpose to get a double play?',
  'No. With a runner on first and fewer than two outs, if he touches a fair fly or liner and drops it on purpose, the batter is out, the ball is dead and runners stay. Letting it fall untouched is legal unless it is an infield fly.', '',
  'intentionally dropped ball|drop on purpose|dropped line drive on purpose|let the ball drop double play',
  ('M', '5.09(a)(12)', 'An infielder intentionally drops a fair fly ball or line drive'), ('T', '#30', 'Runners cannot advance under this rule'))
q('catch', 'Fly balls', 'What counts as a catch?',
  'The fielder needs firm control of the ball in his hand or glove, and he has to let go of it on purpose. If he drops it while moving it to his throwing hand, it is still a catch. If he falls or runs into something and the ball comes out because of that, it is not.', '',
  'is that a catch|dropped on the transfer|caught then dropped|hit the ground and ball came out|ball popped out when he fell|snow cone catch|dropped it taking it out of his glove|caught it then dropped it',
  ('M', 'Definitions: Catch', 'hold the ball long enough to prove that he has complete control'), ('T', '#83, Legal Catch', 'drops the ball after intentionally opening his glove'))
q('catch-hat', 'Fly balls', 'What if a fielder uses his hat or throws his glove at the ball?',
  'If it touches a fair batted ball, every runner gets three bases. If it touches a thrown ball, two bases. The ball stays live. If the hat or glove misses, there is no penalty.', '',
  'threw his glove at the ball|caught it in his hat|glove thrown at ball|detached equipment|mask used to stop ball|catcher uses mask to get the ball',
  ('M', '5.06(b)(4)(B)', 'Three bases, if a fielder deliberately touches a fair ball with his cap'), ('M', '5.06(b)(4)(E)', 'Two bases, if a fielder deliberately throws his glove at and touches a thrown ball'), ('M', '5.06(b)(4) Comment', 'There is no penalty if the ball is not touched'))
q('catch-out', 'Fly balls', 'What if a fielder catches a ball and falls out of play?',
  'The catch counts if he had a foot on or over the field and no foot on the ground out of play. If he then steps or falls into the dugout or out of play, the ball is dead and every runner gets one base.', '',
  'catch and fall into the dugout|catch in the dugout|falls over the fence with the ball|carries ball out of play|foul ball caught by the dugout',
  ('M', '5.06(b)(3)(C)', 'after catching a fly ball, steps or falls into any out-of-play area'), ('T', '#27', 'must have one or both feet on or over the playing surface'))
q('fair-foul', 'Fly balls', 'Is it fair or foul?',
  'A ball that stops between home and first or third is judged by where it stops or is first touched. A ball that goes past the bag is judged by where it was when it passed. A fly past the bag is judged by where it lands. The lines, the bases and the foul pole are all fair.', '',
  'fair or foul|ball hits the base|ball hit third base|landed on the line|ball rolls foul|rolled back fair|hits the foul pole|ball over the bag|landed foul rolled fair|landed fair rolled foul|landed foul then came back fair',
  ('M', 'Definitions: Fair Ball', 'or that touches first, second or third base'), ('M', 'Definitions: Fair Territory', 'All foul lines are in fair territory'))
q('fair-feet', 'Fly balls', 'Does it matter where the fielder is standing when he touches the ball?',
  'No. Fair or foul depends on where the ball is, not the player\'s feet. A ball on the ground has to be touching fair ground, not just hanging over it.', '',
  'fielder standing in foul territory|touched the ball in foul territory|feet in fair territory',
  ('M', 'Definitions: Fair Ball', 'and not as to whether the fielder is on fair or foul territory'), ('T', '#80, Fair Ball', 'not merely over fair territory'))
q('tag-up', 'Fly balls', 'When can a runner leave on a fly ball?',
  'The moment the first fielder touches it. He does not have to wait for a clean catch. He cannot take a running start from behind the base.', '',
  'tag up|tagging up|leave early on fly ball|left too soon|juggled ball tag up|when can i tag|sacrifice fly leaving base|go before the ball is caught|leave before the catch|bobbled ball first touch|outfielder bobbled it',
  ('M', 'Definitions: Catch', 'Runners may leave their bases the instant the first fielder touches the ball'), ('M', '5.09(c)(1) Comment', 'not permitted to take a flying start'))
q('foul-caught', 'Fly balls', 'Can runners advance on a caught foul ball?',
  'Yes. A caught foul fly is live, just like a fair one. Runners tag up and go. If it is not caught, the ball is dead and runners go back.', '',
  'foul fly caught tag up|foul pop up runner advance|caught foul ball live|tag on a foul ball',
  ('M', '5.09(b)(5)', 'after a fair or foul ball is legally caught'), ('M', '5.06(c)(5)', 'A foul ball is not caught, in which case runners return'))

# ---------------------------------------------------------------- running the bases
q('overrun1', 'Baserunning', 'Can a runner be tagged out after running through first base?',
  'Not if he comes right back. Turning toward foul or fair ground does not matter by itself. If he makes a try for second, he can be tagged.', '',
  'overrun first base|run through first|turned left at first|turned toward second|ran past first tagged|rounding first',
  ('M', '5.09(b)(4)', 'cannot be tagged out after overrunning or oversliding first base if he returns immediately'), ('M', '5.09(b)(11)', 'If he attempts to run to second he is out when tagged'))
q('walk-overrun', 'Baserunning', 'Can a batter who walked be tagged out if he runs past first?',
  'The book says a batter on a walk who goes past the base may be tagged out if he slides past it, and the ball is live on ball four. The first-base overrun rule still protects him if he comes straight back. This one gets argued, so coach him to stop on the bag.', '',
  'walk overrun first|ball four runs past first|tag runner after walk|walked and rounded first',
  ('M', '5.05(b)(1) Comment', 'slides past the base before or after touching it he may be put out'), ('M', '5.09(b)(4)', 'cannot be tagged out after overrunning or oversliding first base if he returns immediately'))
q('basepath', 'Baserunning', 'When is a runner out of the baseline?',
  'Only when a fielder is trying to tag him. His path is a straight line from where he is to the base when the tag try starts. More than three feet off that line to dodge the tag is an out. Going around a fielder who is fielding a hit ball is fine.', '',
  'out of the baseline|out of the basepath|ran out of the base line|three feet|3 feet|runner went around the tag|dodged the tag|running onto the grass to avoid the tag|ran wide around the fielder',
  ('M', '5.09(b)(1)', 'runs more than three feet away from his base path to avoid being tagged'), ('T', '#31, Out of the Basepath', 'no physical tag attempt is required'))
q('lane', 'Baserunning', 'When is the batter out for running outside the lane to first?',
  'On the last half of the way to first, he is out if he runs outside the three-foot lane and gets in the way of the fielder taking the throw. He may be in the lane, on its lines, or on the dirt just inside the foul line. Running on the infield grass is what gets him. No interference, no out.', '',
  'running lane|three foot lane|runners lane interference|ran on the grass to first|hit by the throw running to first|running inside the line bunt',
  ('M', '5.09(a)(11)', 'in the umpire’s judgment in so doing interferes with the fielder taking the throw at first base'), ('M', '5.09(a)(11) Comment', 'or on the dirt inside (to the left of) the foul line'))
q('two-one', 'Baserunning', 'Who is out when two runners are on the same base?',
  'The trailing runner is out when he is tagged. The lead runner owns the base. It flips on a force: if the lead runner was forced to go, the base belongs to the trailing runner and the lead runner is out when tagged.', '',
  'two runners on one base|both runners on second|two on the same bag|two runners standing on third',
  ('M', '5.06(a)(2)', 'the following runner shall be out when tagged and the preceding runner is entitled to the base'), ('M', '5.06(b)(2)', 'the following runner is entitled to the base'))
q('pass', 'Baserunning', 'What if one runner passes another?',
  'The runner who passes is out right away. The other runner is not. It still counts when the ball is dead, such as on a home run.', '',
  'passed a runner|runner passes teammate|passing the runner ahead|home run passed runner',
  ('M', '5.09(b)(9)', 'He passes a preceding runner before such runner is out'), ('T', '#36, Runners Passing', 'not protected from being called out'))
q('miss-base', 'Baserunning', 'What happens if a runner misses a base?',
  'Nothing, unless the defense appeals. They touch him or the missed base with the ball and tell the umpire, before the next pitch or play. He can go back and touch it, but not after a runner behind him has scored.', '',
  'missed second base|didnt touch the base|missed the bag|skipped a base|didnt touch third|cut the corner|never touched the base|missed the bag',
  ('M', '5.09(c)(2)', 'he fails to touch each base in order before he, or a missed base, is tagged'), ('M', '5.09(c)(2) Approved Ruling', 'No runner may return to touch a missed base after a following runner has scored'))
q('miss-home', 'Baserunning', 'What if a runner misses home plate?',
  'If he is heading to the dugout, the catcher can touch the plate and appeal. If he is scrambling right back to the plate, he has to be tagged. Once he is in the dugout he cannot come back.', '',
  'missed the plate|didnt touch home|slid past home|no touch no tag|catcher missed the tag runner missed plate',
  ('M', '5.09(b)(12)', 'he fails to touch home base and makes no attempt to return'), ('T', '#34, Runner Misses Home Plate', 'after having entered the dugout'))
q('appeal', 'Baserunning', 'How do we appeal a missed base or a runner leaving early?',
  'With the ball live, touch the runner or the base with the ball and tell the umpire what you are appealing. Do it before the next pitch or play. On the last out, do it before the pitcher and infielders leave fair ground. Throw it out of play and you lose the appeal. A balk loses it too.',
  'USSSA also lets you appeal to the umpire while the ball is dead, without throwing to the base. You get one dead ball appeal per play.',
  'how to appeal|appeal play|dead ball appeal|appeal left early|runner left early on fly ball appeal|step off and throw to second appeal|didnt go back to touch first after the catch|left before the catch',
  ('U', '7.04.E', 'A dead ball appeal can be appealed directly to the umpire'), ('M', '5.09(c)', 'must be made before the next pitch, or any play or attempted play'), ('M', '5.09(c)', 'a request for a second appeal on the same runner at the same base shall not be allowed'))
q('force', 'Baserunning', 'When is it a force out?',
  'A runner is forced only when the batter becoming a runner makes him leave his base. If the batter or a runner behind him is put out first, the force is gone and he must be tagged. Tagging up on a fly ball is not a force.', '',
  'force out|force play|force removed|does he have to tag him|tag or force|is it still a force after first base out|reverse force',
  ('M', '5.09(b)(6)', 'if a following runner is put out on a force play, the force is removed'), ('M', 'Definitions: Force Play', 'by reason of the batter becoming a runner'))
q('run-count', 'Baserunning', 'Does the run count when the third out is made?',
  'No run counts if the third out is a force, or is the batter before he reaches first. On any other third out, such as a tag or a runner caught leaving early, the run counts if he touched home before the out.', '',
  'does the run score|run count third out|time play|crossed the plate before the third out|run score on tag out|two outs runner scores before out|batter thrown out at first for the third out|third out at first run count|run scores before the out at first|runner scored before the double play|batter thrown out at first does the run count',
  ('M', '5.08(a)', 'during a play in which the third out is made (1) by the batter-runner before he touches first base'), ('M', '5.08(b) Approved Ruling', 'hence Jones’ run counts. It was not a force play'))
q('fourth-out', 'Baserunning', 'Can there be a fourth out?',
  'Yes. If the third out is made and another runner missed a base or left early, the defense can appeal that and use it as the third out instead. It can wipe out a run. Appeal before leaving the field.', '',
  '4th out|fourth out|extra out appeal|appeal after third out',
  ('M', '5.09(c)', 'may require an umpire to recognize an apparent “fourth out.”'))
q('hit-runner', 'Baserunning', 'What if a batted ball hits a runner?',
  'He is out and the ball is dead if a fair ball hits him before it passes an infielder. He is not out if an infielder already touched it, or if it went right past an infielder and nobody else had a play. Being on the base does not save him, except on an infield fly.', '',
  'runner hit by batted ball|ball hits runner|ground ball hits the runner|line drive hit runner|runner hit while on base|deflected ball hits runner|liner hit our runner|line drive hit him off the base|runner got hit by a grounder|hit by a ground ball|runner drilled by a ground ball',
  ('M', '5.09(b)(7)', 'He is touched by a fair ball in fair territory before the ball has gone through, or by, an infielder'), ('T', '#21, Batted Ball Striking the Runner', 'the ball is alive and in play even if another infielder may be in position'), ('T', '#21, example 11', 'has no bearing on the play'))
q('steal-lead', 'Baserunning', 'Can runners lead off and steal?',
  'Yes. A runner may leave whenever the ball is live.',
  'Yes in 9U and up. In 7U and 8U kid pitch, no leads, and runners can go only once the pitch passes home plate, but nobody can steal home. In coach pitch, machine pitch and T-ball, no leads and no steals.',
  'leadoff|lead off|leading off|can we steal|stealing bases allowed|steal home|when can runner leave base',
  ('U', '11.06', 'Runners shall not lead-off but may advance at their own risk (steal) once a pitched ball has passed home plate'), ('U', '8.16', 'Runners shall not lead-off or steal bases'), ('M', '5.01(b)', 'the ball is alive and in play'))
q('slide', 'Baserunning', 'Does a runner have to slide?',
  'No rule says he must slide. But he cannot crash into a fielder. Sliding is the safe way to avoid that.',
  'Slide or avoid contact whenever there is a tag play. If he does not, he is out and can be ejected. Jumping over a player is an out too, even with no contact.',
  'must slide rule|slide or avoid|runner didnt slide|collision|ran over the catcher|malicious contact|jumped over catcher|hurdle|leap over fielder|truck the catcher|have to slide at home|does he have to slide|catcher got trucked at home|knocked the catcher over|lowered his shoulder|knock the ball out of his glove|crashed into the catcher',
  ('U', '7.04.C', 'a runner must slide or seek to avoid contact with the fielder'), ('U', '7.04.D', 'A runner who jumps over a player will be called out'), ('M', '6.01(i)(1)', 'may not deviate from his direct pathway to the plate in order to initiate contact'))
q('slide-head', 'Baserunning', 'Can a runner slide head first?',
  'Yes. The book talks about both feet-first and head-first slides as legal slides.',
  'USSSA has no rule against it in this book, so the MLB rule is used. Some tournaments and parks add their own rule. Ask before the game.',
  'headfirst slide|dive into home|head first slide allowed|dive back to first',
  ('M', '6.01(i)(1) Comment', 'In the case of a head first slide'), ('U', 'Foreword', 'Playing rules not specifically covered herein shall be governed by'))
q('dp-slide', 'Baserunning', 'What is a legal slide on a double play?',
  'He starts the slide before the base, can reach the base with a hand or foot, tries to stay on it, and does not change his path to hit the fielder. If he breaks these to break up a double play, he and the batter are both out.', '',
  'take out slide|break up double play|slide into second baseman|illegal slide at second|slid past the bag to hit shortstop',
  ('M', '6.01(j)', 'slides within reach of the base without changing his pathway'), ('M', '6.01(j)', 'the umpire shall declare both the runner and batter-runner out'))
q('coach-touch', 'Baserunning', 'Can a base coach touch a runner?',
  'High fives are fine. If a coach grabs, pushes or holds a runner to help him go to or stay on a base, the runner is out.', '',
  'coach grabbed runner|coach pushed the runner|third base coach held the runner|coach physically assisted|coach touched runner|coach gave him a shove|coach stopped the runner with his hands',
  ('M', '6.01(a)(8)', 'physically assists him in returning to or leaving third base or first base'))
q('coach-ball', 'Baserunning', 'What if a thrown ball hits the base coach?',
  'If it is an accident, the ball is live. If the coach gets in the way of the throw on purpose, the runner is out.', '',
  'ball hits base coach|throw hit the coach|overthrow hits third base coach',
  ('M', '6.01(f)', 'accidentally touches a base coach'))
q('abandon', 'Baserunning', 'Is a runner out if he thinks he is out and walks off?',
  'Yes, once he clearly gives up on the next base and heads for the dugout. The ball stays live for the other runners.', '',
  'runner left the base thinking he was out|walked off the field|gave himself up|abandoned the base',
  ('M', '5.09(b)(1) and (2) Comment', 'considered abandoning his efforts to run the bases'))
q('pushed', 'Baserunning', 'What if a fielder pushes a runner off the base and tags him?',
  'If the umpire thinks he was pushed or forced off, on purpose or not, the umpire can put him back on the base.', '',
  'pushed off the bag|tagged him off the base|knocked off the base|fielder lifted runner off base|forced off base with the glove',
  ('T', '#12, Runner Pushed Off Base', 'has the authority and discretion under the circumstances to return the runner to the base'))
q('base-loose', 'Baserunning', 'What if the base comes loose?',
  'If a runner was safe and his slide knocks the bag away, he cannot be tagged out there. The next runners just need to touch the spot where the bag was.', '',
  'bag came off|base moved|base popped out|dislodged base|slid and the base came with him',
  ('M', '5.09(b)(4) Approved Ruling', 'If the impact of a runner breaks a base loose from its position'))
q('crun', 'Baserunning', 'Can I use a courtesy runner?',
  'The MLB book has no courtesy runner. A pinch runner is a normal substitution.',
  'Yes, for the pitcher and catcher who played the inning before. Use a player who is not in the lineup. If you have none, use the player who made the last out. In the first inning with nobody out yet, use the hitter who is furthest from batting again. It does not count as a substitution.',
  'courtesy runner|run for the catcher|run for the pitcher|speed up runner|pinch run for catcher|last batted out runs|runner for the pitcher|runner for the catcher|put in a runner',
  ('U', '7.04.B.1', 'may use a courtesy runner for the pitcher and catcher of record from the previous inning'), ('U', '7.04.B.2', 'the courtesy runner is the last batted out'), ('M', '5.10(d)', 'A player once removed from a game shall not re-enter that game'))

# ---------------------------------------------------------------- interference and obstruction
q('int', 'Contact', 'What if a runner gets in the way of a fielder?',
  'On a hit ball, the fielder has the right of way. If the runner gets in his way he is out, on purpose or not, and the ball is dead. On a thrown ball, the runner is out only if he did it on purpose.', '',
  'runner interference|interference|runner ran into the shortstop fielding|collided with fielder|who has the right of way|runner bumps second baseman ground ball|our fielder got bumped making a play|got in the way of the fielder|runner stopped in front of the fielder|runner screened the shortstop|fielder missed the grounder because of the runner',
  ('M', '6.01(a) Penalty Comment', 'is out whether it was intentional or not'), ('M', '5.09(b)(3)', 'He intentionally interferes with a thrown ball; or hinders a fielder attempting to make a play on a batted ball'))
q('int-throw', 'Contact', 'What if a thrown ball hits a runner?',
  'Play on, unless he got in the way on purpose. The ball stays live. The one trap is the running lane to first, where he can be out for being in the wrong place.', '',
  'throw hits the runner|thrown ball hit runner in the back|runner hit by throw sliding|ball hits helmet|relay throw hit the runner in the helmet|throw nailed the runner',
  ('M', '6.01(a)(10)', 'or intentionally interferes with a thrown ball'), ('T', '#29, Thrown Ball Strikes Helmet or Bat', 'the ball remains in play the same as if it had not hit the helmet or bat'))
q('int-dp', 'Contact', 'What if a runner interferes to stop a double play?',
  'If the umpire says it was on purpose, the runner and the batter are both out. The ball is dead and nobody scores or moves up.', '',
  'interference double play two outs called|runner let ball hit him on purpose|break up double play on purpose',
  ('M', '6.01(a)(6)', 'with the obvious intent to break up a double play'))
q('int-retired', 'Contact', 'What if a player who is already out gets in the way?',
  'If he hinders a play on another runner, that other runner is out. Just continuing to run is not enough by itself.', '',
  'retired runner interference|runner already out gets in the way|out runner blocks throw|on deck batter in the way',
  ('M', '6.01(a)(5)', 'Any batter or runner who has just been put out'), ('M', '6.01(a)(5) Comment', 'shall not by that act alone be considered'))
q('obs', 'Contact', 'What is obstruction?',
  'A fielder without the ball, who is not fielding it, gets in a runner\'s way. If a play was being made on that runner, the ball is dead and he gets at least one base. If not, play goes on and the umpire fixes it afterward by giving him the base he would have reached.', '',
  'obstruction|fielder blocking the base|first baseman in the way|blocked the runner|fielder in the baseline|ran into the fielder without the ball|blocking the bag without the ball|standing in the baseline without the ball|got in our runners way',
  ('M', 'Definitions: Obstruction', 'while not in possession of the ball and not in the act of fielding the ball'), ('M', '6.01(h)(1)', 'shall be awarded at least one base beyond the base he had last legally touched'), ('M', '6.01(h)(2)', 'If no play is being made on the obstructed runner'))
q('plate', 'Contact', 'Can the catcher block the plate?',
  'Not without the ball, unless he has to move there to catch the throw. If he blocks it and hinders the runner, the runner is safe.',
  'Same as the MLB rule for the catcher. The runner still has to slide or avoid contact, and malicious contact is an out even if the catcher was blocking.',
  'block the plate|catcher blocking home|play at the plate|catcher in the way no ball|collision at home',
  ('M', '6.01(i)(2)', 'cannot block the pathway of the runner as he is attempting to score'), ('U', '7.04.C', 'Malicious contact shall supersede all obstruction penalties'))
q('spect', 'Contact', 'What if a fan or someone off the field touches the ball?',
  'If a fan reaches onto the field and interferes, the ball is dead and the umpire puts runners where he thinks they would have been. If it clearly stopped a catch, the batter is out. If the fielder reached into the stands, he does so at his own risk.', '',
  'spectator interference|fan touched the ball|parent touched the ball|kid on the field got the ball|dog on the field|little brother picked up the ball|someone picked up a live ball',
  ('M', '6.01(e)', 'the ball shall be dead at the moment of interference'), ('M', '6.01(e) Approved Ruling', 'clearly prevents a fielder from catching a fly ball'))
q('ump-hit', 'Contact', 'What if the ball hits the umpire?',
  'A thrown or pitched ball that hits an umpire is live. A fair ball that hits an umpire before a fielder touches it or it passes an infielder is dead, and the batter gets first.', '',
  'ball hits the umpire|umpire interference|umpire in the way of the throw|ground ball hit umpire|ump got hit by the throw',
  ('M', '6.01(f)', 'a pitched or thrown ball touches an umpire, the ball is alive and in play'), ('M', '5.05(b)(4)', 'A fair ball touches an umpire or a runner on fair territory before touching a fielder'))
q('ump-catcher', 'Contact', 'What if the umpire gets in the way of the catcher\'s throw?',
  'Runners go back. But if the throw gets the runner out anyway, the out counts.', '',
  'umpire bumps catcher throwing|catcher hits umpire on throw|umpire interferes with catcher steal',
  ('M', '5.06(c)(2)', 'The plate umpire interferes with the catcher’s throw'), ('M', '5.06(c)(2) Note', 'shall be disregarded if the catcher’s throw retires the runner'))

# ---------------------------------------------------------------- overthrows and awards
q('overthrow', 'Awards', 'How many bases on an overthrow out of play?',
  'Two bases. If it is the first play by an infielder, count from where runners were at the pitch. For any other throw, count from where they were when the ball left his hand. If everyone, batter included, had already moved up a base before an infielder\'s first throw, count from the throw.', '',
  'overthrow|overthrow into the dugout|ball thrown out of play|one plus one|wild throw into dugout|threw it over the fence|ball goes in the dugout how many bases|throw goes out of play|threw it over the fence|threw it out of play|infielder threw it into the dugout|catcher threw it into left field out of play|throw went out of play|bad throw into the parking lot|throw into the bleachers|throw went in the stands|airmailed first|sailed the throw',
  ('M', '5.06(b)(4)(G)', 'governed by the position of the runners at the time the ball was pitched'), ('T', '#19, Awarding Bases on Wild Throws', 'award all runners from their positions at the time of the throw'))
q('pick-out', 'Awards', 'What if the pitcher throws a pickoff out of play?',
  'One base if he was touching the rubber. Two bases if he had stepped off, because then he is an infielder.', '',
  'pickoff out of play|pitcher overthrows first|pickoff goes in dugout|pitch goes out of play|wild pitch in the dugout|passed ball out of play how many bases|wild pitch goes under the fence',
  ('M', '5.06(b)(4)(H)', 'One base, if a ball, pitched to the batter, or thrown by the pitcher from his position on the pitcher’s plate'), ('M', '5.07(e)', 'it shall be considered the same as a wild throw by any other infielder'))
q('grd', 'Awards', 'What is a ground rule double?',
  'A fair ball that bounces over or goes through or under the fence, or gets stuck in it. The batter and every runner get two bases from where they were at the pitch.', '',
  'ground rule double|ball bounces over the fence|ball stuck under the fence|ball lodged in fence|ball went under fence|bounced over|bounced over the fence|one hop over the fence|hopped over the fence|rolled under the fence',
  ('M', '5.05(a)(6)', 'shall be entitled to advance two bases'), ('M', '5.06(b)(4)(F)', 'if it goes through or under a field fence'), ('T', '#20, Balls Deflected Out of Play', 'the award is two bases from the time of the pitch'))
q('glove-hr', 'Awards', 'What if a fly ball hits a fielder and goes over the fence?',
  'Over the fence in fair ground, without bouncing, it is a home run. If it goes out in foul ground, the batter gets two bases.', '',
  'ball bounces off glove over the fence|off his head home run|deflected home run|fielder knocks ball over the fence',
  ('M', '5.05(a)(9)', 'deflected into the stands or over the fence in fair territory, the batter shall be entitled to a home run'), ('T', '#20', 'goes out of the playing field in flight over fair territory, it is a home run'))
q('stuck', 'Awards', 'What if a pitch gets stuck in the catcher\'s or umpire\'s gear?',
  'The ball is dead and runners move up one base. If it was strike three or ball four, the batter gets first too.', '',
  'ball stuck in catchers mask|ball lodged in umpire gear|pitch stuck in chest protector|ball stuck in equipment',
  ('M', '5.06(c)(7)', 'A pitched ball lodges in the catcher’s mask'), ('M', '5.06(c)(7) Comment', 'then the batter is entitled to first base and all runners advance one base'))
q('tag', 'Awards', 'What counts as a tag?',
  'The ball has to be held firmly in the hand or glove, and that hand or glove touches the runner. Touching him with an empty glove while the ball is in the other hand is not a tag. If the fielder drops the ball because of the tag, it is not a tag.', '',
  'is that a tag|tagged with empty glove|ball in the other hand|dropped the ball on the tag|ball came loose on tag|tag with glove no ball|juggled the tag',
  ('M', 'Definitions: Tag', 'with his hand or glove holding the ball'), ('M', 'Definitions: Tag', 'the fielder drops the ball'))
q('tie-runner', 'Baserunning', 'Does the tie go to the runner?',
  'The book does not use those words. It says a runner is out on a force if he or the base is tagged before he touches it. So the ball has to beat him. The umpire decides which came first.', '',
  'tie goes to the runner|ball and runner same time|tie at first|bang bang play',
  ('M', '5.09(b)(6)', 'He or the next base is tagged before he touches the next base'), ('M', '5.09(a)(10)', 'he or first base is tagged before he touches first base'))

# ---------------------------------------------------------------- equipment and field
q('bats', 'Equipment', 'Which bats are legal?',
  'The MLB book is wood only, up to 2.61 inches around the barrel. Youth leagues set their own bat rule.',
  '14U and under: the bat needs the USSSA 1.15 BPF stamp or the BBCOR .50 stamp, or be wood. Bats with the USA Baseball logo are legal too, except where BBCOR is required. 13U can go no lighter than drop 8. 14U is drop 3 or wood unless your state allows drop 5.',
  'legal bat|usssa bat|usa bat|bpf stamp|bbcor|drop 10|drop 5|drop 8|what bat can he use|is this bat legal|wood bat|minus 10',
  ('U', '7.01.C', 'All bats for age divisions 14U and younger must be permanently'), ('U', '7.01.D', 'USA Baseball logo is legal to use in any USSSA baseball event'), ('U', '7.01.C.1', 'must use a maximum drop 8 (-8) bat'))
q('bat-illegal', 'Equipment', 'What is the penalty for an illegal bat?',
  'For a bat that was tampered with, the batter is out and ejected.',
  'First time: if it is caught before the next pitch, the defense picks the result of the play or an out with runners going back. Second time: the manager is ejected as well. If nobody notices until later, the play stands.',
  'used an illegal bat|bat without stamp penalty|caught with illegal bat|non approved bat hit',
  ('U', '7.01.C Penalty', 'shall have the choice of the result of play or the batter being called out'), ('U', '7.01.C Penalty', 'If a team is found in violation of this rule a second time'), ('M', '6.03(a)(5)', 'uses or attempts to use a bat that, in the umpire’s judgment, has been altered'))
q('bat-worn', 'Equipment', 'Can we use a bat that is cracked, dented or worn?',
  'The MLB book does not cover worn youth bats.',
  'No. A bat is out if it is cracked or dented, has a loose knob or end cap, has worn off graphics, or has the paint worn down to the bat material. Pine tar or dirt that covers the stamp has to be cleaned off.',
  'cracked bat|dented bat|bat paint worn off|rattling bat|end cap loose|sticker worn off bat|pine tar on barrel',
  ('U', '14.02.C.9(a)', 'if it is damaged in any way'), ('U', '14.02.C.9(b)', 'if any of the graphics of the bat have worn off'))
q('cleats', 'Equipment', 'Are metal cleats allowed?',
  'The MLB book lets pros wear metal spikes, but not pointed golf or track spikes. Youth leagues set their own rule.',
  'Not in 12U and under. 13U and older can wear them.',
  'metal cleats|metal spikes|what cleats|molded cleats',
  ('U', '7.01.F', 'In age divisions 4U – 12U, non-metal cleats shall be worn'), ('M', '3.03', 'Shoes with pointed spikes similar to golf or track shoes shall not be worn'))
q('helmet', 'Equipment', 'Who has to wear a helmet?',
  'Players at bat and on the bases, and base coaches. Catchers wear a helmet and mask.',
  'Every offensive player outside the dugout while the ball is live wears a helmet with two ear flaps: at bat, on deck and on base. A base coach who is under 18 needs one too. In 14U and under the catcher\'s helmet covers both ears.',
  'helmet rule|batting helmet|base coach helmet|kid coaching first base|catcher helmet|on deck helmet|catcher gear|protective cup',
  ('U', '7.01.H', 'shall use a double ear-flap batting helmet whenever at bat, on deck, on base'), ('U', '7.02.J', 'must either be 18 years of age or wear a protective helmet'), ('M', '3.08(a)', 'shall use some type of protective helmet while at bat'))
q('batboy', 'Equipment', 'Can we have a bat boy or bat girl?',
  'Yes, with a double ear-flap helmet.',
  'Not if they are under 18.',
  'bat boy|bat girl|little brother in the dugout|kid getting bats|bat boy age|how old bat boy|be bat boy|8 year old bat boy',
  ('U', '7.01.J', 'under the age of eighteen (18) shall not be permitted'), ('M', '3.08(f)', 'bat/ball boys or girls shall wear a double ear-flap protective helmet'))
q('field', 'Equipment', 'How far are the bases and the mound?',
  'The MLB field is 90-foot bases and 60 feet 6 inches to the rubber.',
  '7U and 8U: 60-foot bases, 40-foot pitching. 9U and 10U: 65 and 46. 11U and 12U: 70 and 50. 13U is 80 and 54, or 90 and 60. 14U is 80 and 54, 85 and 57, or 90 and 60.',
  'base distance|bases 70 feet|pitching distance|mound distance|field dimensions|how far is the mound 12u|50/70|46/65|60/90|how long are the bases',
  ('U', 'Chart 7.01.A-1', '12U 70’ 50’ 230’ 275’'), ('M', '2.01', '90 feet'), ('M', '2.04', '24 inches by 6 inches'))
q('safety-base', 'Equipment', 'Are double first bases allowed?',
  'The MLB book only describes a single first base.',
  'Yes. Safety bases are allowed where the park has them.',
  'orange base|safety base|double bag at first|double first base',
  ('U', '7.01.B', 'allowed to be used when available'))

# ---------------------------------------------------------------- lineup and substitutions
q('lineup', 'Lineups', 'How many players can we bat?',
  'Nine, or nine with a DH for the pitcher.',
  'You choose before the game: nine, nine plus a DH, ten with an extra hitter, ten with both, or everyone who is there. You have to keep it the whole game.',
  'bat the roster|bat everyone|continuous batting order|extra hitter|eh|how many hitters|10 man lineup|bat 10|bat 12 kids|have to bat everybody|does everyone have to bat|roster batting|bat all the players',
  ('U', '7.02.D.1', 'Teams may bat a nine (9) player line-up'), ('U', '7.02.D.1', 'must be declared before the start of the game and used the entire game'), ('M', '5.04(a)(1)', 'shall bat in the order that his name appears'))
q('reentry', 'Lineups', 'Can a player come back in after being taken out?',
  'No. Once he is out he is done.',
  'A starter can come back once, in his same batting spot. A substitute who comes out cannot. If you bat everyone, all players can move in and out on defense, except at pitcher.',
  're-entry|reentry|reenter|re-enter the game|starter come back in|sub back in|free substitution|put him back in|came out can he go back in later',
  ('U', '7.02.D.1(a)', 're-enter the game once but must re-enter in their original position in the batting order'), ('U', '7.02.D.1(c)', 'may move freely in defensive positions with the exception of the pitching position'), ('M', '5.10(d)', 'A player once removed from a game shall not re-enter that game'))
q('leaves', 'Lineups', 'Is it an out if a player gets hurt or leaves and we are batting everyone?',
  'The MLB book does not have everyone-bats lineups. A hurt player is replaced by a substitute.',
  'Yes. With everyone batting, his spot is an out each time it comes up, whatever the reason he left.',
  'player leaves early|injured player spot in lineup|automatic out|kid got hurt batting order|player had to leave game|skip his spot|player got sick',
  ('U', '7.02.D.1(c)', 'that position in the line-up becomes an out when that at bat comes around'))
q('eight', 'Lineups', 'Can we play with eight players?',
  'The MLB book needs nine. A team that cannot put nine on the field forfeits.',
  'Yes. The ninth spot is an out each time. A ninth player can be added at the bottom when he gets there. With fewer than eight you cannot go on.',
  '8 players|eight players|short a player|only have 8 kids|not enough players|play with 7|missing players forfeit|start with 8|start the game with eight|down to 8',
  ('U', '7.02.G', 'Teams may play an official game with an eight (8) player line-up'), ('U', '7.02.H', 'with a minimum of eight (8) eligible players'), ('M', '7.03(b)', 'unable or refuses to place nine players on the field'))
q('late', 'Lineups', 'What if a player shows up late?',
  'Under the MLB book he has to be on the lineup card, and he comes in as a substitute.',
  'If you are batting everyone, he goes at the bottom of the order.',
  'late player|player arrives late|showed up in the second inning|add a player to lineup',
  ('U', '7.02.D.1(c)', 'shall be added to the bottom of the batting line-up'))
q('dh', 'Lineups', 'How does the DH work?',
  'He bats for the pitcher. If he goes in on defense, the team loses the DH.',
  'He can bat for any fielder, not just the pitcher, in 9U to 14U. The two share one batting spot. If the DH goes in on defense, the player he bats for comes out.',
  'designated hitter|dh rule|dh for someone other than pitcher|can the dh play the field',
  ('U', '7.02.E.1', 'The DH can bat for any defensive player'), ('U', '7.02.E.5', 'If the DH enters the game on defense'), ('M', '5.11(a)(12)', 'Once a Designated Hitter assumes a position on defense'))
q('sub-unannounced', 'Lineups', 'What if a coach forgets to tell the umpire about a substitute?',
  'The player is in the game as soon as he takes the spot, and every play counts. Tell the umpire as soon as you can.', '',
  'unannounced sub|unreported substitute|didnt report the substitution|forgot to announce sub',
  ('M', '5.10(j)', 'If no announcement of a substitution is made'))
q('shift', 'Lineups', 'Is the infield shift allowed?',
  'No. At the pitch you need two infielders on each side of second base, all with both feet on the infield dirt or closer.',
  'The USSSA book says it uses the MLB no-shift rule.',
  'shift|infield shift|three infielders on one side|defensive shift|where can fielders stand|four outfielders',
  ('U', '7.02.I', 'USSSA will be adopting the MLB no shift rule'), ('M', '5.02(c)(ii)', 'at least two of which must be positioned with both feet entirely on each side of second base'))
q('distract', 'Lineups', 'Can a fielder try to distract the batter?',
  'No. A fielder cannot stand in the batter\'s line of vision and try to distract him on purpose. He is ejected.', '',
  'distract the batter|fielder waving arms|shortstop jumping around|chatter to distract hitter|second baseman moving behind the pitcher',
  ('M', '6.04(c)', 'No fielder shall take a position in the batter’s line of vision'))

# ---------------------------------------------------------------- the game
q('innings', 'The game', 'How many innings is a game?',
  'Nine.',
  'Six for 12U and under. Seven for 13U and up. A time limit or the mercy rule can end it early.',
  'length of game|how long is a game|how many innings do we play|6 innings|7 innings|time limit|how long is a 13u game|innings in a 12u game',
  ('U', '7.03.A', 'A regulation game consists of six (6) innings for age divisions 4U – 12U'), ('U', '7.02.B', 'time limits may be used with approval'), ('M', '7.01(a)', 'A regulation game consists of nine innings'))
q('mercy', 'The game', 'What is the mercy rule?',
  'The MLB book has no mercy rule.',
  'Six-inning games: 15 runs after 3 innings or 8 after 4. Seven-inning games: 15 after 3, 12 after 4 or 8 after 5. If the home team is ahead by that much, it does not bat in the bottom of that inning.',
  'mercy rule|run rule|run rule runs ahead|up by 8|up by 15|10 run rule|game over by runs|run differential ends game',
  ('U', '7.03.B', 'An imposed Mercy (run) Rule shall be used'), ('U', 'Chart 7.03.B-1', '6 Innings 8 4th Inning'))
q('rain', 'The game', 'Is it a complete game if it gets rained out?',
  'After five innings, or four and a half if the home team is ahead.',
  'Six-inning game: after 3 innings, or two and a half if the home team is ahead. Seven-inning game: after 4, or three and a half. Before that it is a suspended game and picks up where it stopped.',
  'rain out|rainout|called for weather|game called early|official game rain|lightning delay|darkness|suspended game|how many innings for it to count|how long until the game is official|official game|complete game',
  ('U', '7.03.C.1', 'if three (3) innings have been played or if the home team has scored more runs after two and one half'), ('U', '7.03.D', 'shall resume from the exact point of suspension'), ('M', '7.01(d)(1)', 'five innings have been completed'))
q('tie', 'The game', 'What happens if the game is tied?',
  'Keep playing. In the MLB book each extra half inning starts with a runner on second.',
  'Keep playing until one team wins a full inning. Pool play games can end in a tie when time is up or the game is complete. The USSSA book does not say anything about a runner on second, so check your tournament\'s rules.',
  'extra innings|tie game|pool play tie|runner on second extra innings|international tiebreaker|california tiebreaker|ghost runner|can a game end in a tie|end in a tie',
  ('U', '7.03.A.6', 'Pool play games can end in a tie'), ('U', '7.03.A.1', 'Extended because the score is tied'), ('M', '7.01(b)(2)', 'will begin with a runner on second base'))
q('tiebreak', 'The game', 'How are pool play ties broken for seeding?',
  'The MLB book does not cover tournament seeding.',
  'In this order: winning percentage, wins, losses, head to head (skipped if more than two teams are tied), average runs allowed, average run difference up to 8 a game, USSSA points, date the team joined, coin flip.',
  'tie breaker|seeding|pool play seed|tiebreakers runs allowed|run differential|how do they seed bracket|head to head|how do tiebreakers work',
  ('U', '4.11', 'Once advanced to subsequent tie breaker criteria, do not return to a previous criterion'))
q('home', 'The game', 'Who is the home team?',
  'The team whose field it is. At a neutral park the teams agree.',
  'Pool play is a coin flip. In the bracket the higher seed is home. In a double elimination championship, the winner\'s bracket team is home, and a coin flip decides the "if" game.',
  'home team|coin flip|who bats first|who is home in bracket|visitor or home|who bats last|home team in the championship|if game home team',
  ('U', '7.02.A', 'A flip of a coin between the two teams shall determine the home team'), ('M', 'Definitions: Home Team', 'shall be designated by mutual agreement'))
q('protest', 'The game', 'How do I protest a call?',
  'The MLB book does not allow protests. You can ask the umpire who made the call to fix a rule he got wrong.',
  'Only for age, pitching or a wrong rule. Not judgment calls and not uniform numbers. Tell the plate umpire before the next pitch, then the tournament director. It costs $100 cash, and you get it back if you win. On the last out, do it before the umpires leave the field.',
  'protest|protest fee|umpire got the rule wrong|challenge the call|dispute a rule|how much is a protest|argue a rule|get a protest|umpire messed up the rule',
  ('U', '17.01', 'Protests shall be allowed for age and pitching violations or rule interpretations only'), ('U', '17.02', 'The Protest fee shall be $100.00 CASH'), ('M', '7.04', 'Protesting a game shall never be permitted'))
q('judgment', 'The game', 'Can I argue a judgment call?',
  'No. Balls and strikes, fair or foul, and safe or out are final. If you think he used the wrong rule, the manager can ask the umpire who made the call to correct it.', '',
  'argue balls and strikes|judgement call|umpire missed the call|bad call|ask umpire for help|appeal to other umpire|change the call|overrule umpire|the umpire is wrong|pitch was way outside|umpire called it a strike|blew the call|strike zone is bad',
  ('M', '8.02(a)', 'Any umpire’s decision which involves judgment'), ('M', '8.02(b)', 'Such appeal shall be made only to the umpire who made the protested decision'))
q('eject', 'The game', 'What happens when someone is ejected?',
  'He leaves the field and takes no more part in the game.',
  'Coaches and fans have to leave the area of the field right away. A player leaves too, or stays in the dugout if the director allows it. Anyone who leaves the bench or stands to join a fight is ejected.',
  'ejected|thrown out of the game|tossed|kicked out coach|parent ejected|fight|fan yelling at umpire|coach got thrown out|does an ejected coach have to leave|ejected player stay in dugout',
  ('U', '15.03', 'shall immediately remove themselves from the vicinity of the playing field'), ('U', '15.02', 'to participate in a fight, brawl or altercation shall be immediately ejected'), ('M', '6.04(d)', 'he shall leave the field immediately and take no further part in that game'))
q('concuss', 'The game', 'Can a player stay in after a hit to the head?',
  'The MLB book leaves injuries to the team and medical staff.',
  'No. If a concussion is suspected, or he took a hard hit to the head, take him out. He cannot come back to any USSSA event until a licensed medical doctor clears him in writing.',
  'concussion|hit in the head|head injury|return after concussion|hit in helmet by pitch keep playing|got hit in the head|hit his head|hit in the head can he keep playing|dizzy after getting hit|kid got hit in the head',
  ('U', '14.01', 'Without a written medical written clearance from a licensed medical doctor'), ('U', '14.01', 'the Team Manager will not allow that person to participate'))
q('injury-time', 'The game', 'Will the umpire stop play when a player is hurt?',
  'Not during the play. He calls time when the play is over. If a hurt runner was awarded a base, a substitute can finish running for him.', '',
  'player injured during play|timeout for injury|runner hurt on home run|kid got hurt mid play',
  ('M', '5.12(b)(8)', 'no umpire shall call “Time” while a play is in progress'), ('M', '5.12(b)(3)(A)', 'a substitute runner shall be permitted to complete the play'))
q('smoke', 'The game', 'Can coaches or parents use tobacco or vape?',
  'The MLB book has no tobacco rule for youth games.',
  'No tobacco or vaping by players, coaches or umpires on the field or in the dugout. The park may ban it everywhere.',
  'tobacco|smoking|vape|chew|dip|cigar|vaping in the dugout|sunflower seeds or chew|smoke in the dugout',
  ('U', '18.01', 'ANY tobacco or any electronic smoking devices'))

# ---------------------------------------------------------------- who can play
q('age', 'Who can play', 'What is the age cutoff?',
  'The MLB book has no youth ages.',
  'It is his age before May 1 of the season. For 12U, he cannot turn 13 before May 1, unless he is in 6th grade and does not turn 14 before August 1. Each age works the same way. A team can have at most 3 players on the grade exception. From August 11, 2027 the grade exception is only for 14U and up.',
  'age cutoff|how old|birthday cutoff|may 1|turns 13|can a 13 year old play 12u|grade exception|grade rule|too old|turns 12 in march|birthday in april|stay 11u|old enough|age limit',
  ('U', '3.01, 12U Division', 'Players who turn 13 prior to May 1 of the current season are not eligible unless they are in the 6'), ('U', '3.01.D', 'there is a limit of 3 Grade Based Exception players per team'))
q('birthcert', 'Who can play', 'Do we need birth certificates at the game?',
  'The MLB book does not cover this.',
  'Yes. The manager has to have a paper or digital copy for every player at all times. If there is a protest and you cannot show it, you lose the game and are out of the tournament.',
  'birth certificate|proof of age|paperwork|what do i need at the tournament|team book',
  ('U', '3.01.A', 'in the possession of their team manager at all times'))
q('guest', 'Who can play', 'How many guest players can we use?',
  'The MLB book does not cover this.',
  'No limit through December 31. From January 1 to the end of the season, 3 per weekend, or 6 in Majors. He must already be on a USSSA roster and can only guest for one team at a time.',
  'guest player|pick up player|pickup player|borrow a player|sub from another team|fill in player',
  ('U', '3.06.I', 'Guest players will be limited to 3 per weekend'), ('U', '3.06.D', 'only eligible to participate as a Guest Player for one team at a time'))
q('two-teams', 'Who can play', 'Can a kid play for two teams?',
  'The MLB book does not cover this.',
  'Not on the same weekend. Both teams are disqualified and the player, parents and managers can be suspended. He can only be on one roster.',
  'two teams same weekend|play on multiple teams|double roster|play for another team',
  ('U', '3.05.B', 'Players shall only physically play for one (1) team per day'), ('U', '3.04.B', 'both teams WILL be disqualified'))
q('play-up', 'Who can play', 'Can a kid play up in an older age group?',
  'The MLB book does not cover this.',
  'Yes, up to two years older.',
  'play up|playing up|10 year old on 12u|younger kid on older team',
  ('U', '3.08', 'can only participate on a team up to 2 years older'))
q('illegal-player', 'Who can play', 'What happens if a team uses a player who is not allowed?',
  'Under the MLB book he is removed when someone notices, and the plays before that count.',
  'For the wrong age, grade or class, the team is disqualified and placed last, and the manager can be suspended. For a roster mistake, the state director decides.',
  'illegal player|ineligible player|not on the roster|roster violation|fake age|player too old penalty|played but isnt on the roster|kid not on roster',
  ('U', '3.04.A', 'The team WILL be disqualified and put in last place'), ('U', '3.04.C', 'any player not listed on the official online roster'), ('M', '5.10(h) Comment', 'cannot be legalized by subsequent play'))
q('no-rule', 'The game', 'What if the USSSA book does not cover something?',
  'The MLB book lets umpires rule on anything the rules do not cover.',
  'Then the MLB rules decide. If the two books disagree, the USSSA book wins. If neither covers it, the state director decides.',
  'which rules do we use|usssa or mlb rules|rule not in the book|not covered',
  ('U', 'Foreword', 'Playing rules not specifically covered herein shall be governed by The Official MLB Rules'), ('U', '19.01', 'Items not specifically covered shall be referred to the USSSA Baseball State Director'), ('M', '8.01(c)', 'authority to rule on any point not specifically covered in these rules'))
