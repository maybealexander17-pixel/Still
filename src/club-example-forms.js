// Some archived examples omit an inflected or personalized form. Match both
// fields so edits and unrelated cards keep their own wording, even after import.
export function clubExampleForm({front, context}) {
  let key = 2166136261;
  for (const char of front + "\n" + context) key = Math.imul(key ^ char.codePointAt(0), 16777619);
  return forms.get(key >>> 0);
}

const forms = new Map([
  [1596659075, "pass the cuts off as"], // builtin-thanksgiving-02
  [1529420528, "cap the evening off with"], // builtin-thanksgiving-03
  [551047870, "pull you through"], // builtin-thanksgiving-04
  [2052804447, "avert their eyes from"], // builtin-thanksgiving-14
  [74233784, "send him packing"], // builtin-thanksgiving-15
  [504635639, "brought very little to the table"], // builtin-survive-night-01
  [3909545917, "fend for myself"], // builtin-survive-night-02
  [1463424539, "stretches the imagination"], // builtin-survive-night-03
  [2503702036, "lost a step"], // builtin-survive-night-05
  [1710187781, "strip away"], // builtin-survive-night-07
  [53585954, "tapered off"], // builtin-survive-night-08
  [3841689337, "dipped into"], // builtin-survive-night-09
  [3815183134, "tapped out"], // builtin-survive-night-10
  [655954115, "comes into play"], // builtin-survive-night-12
  [2895315571, "joined forces"], // builtin-survive-night-14
  [3239051638, "grew up on"], // builtin-survive-night-18
  [2700528084, "stuck with"], // builtin-survive-night-19
  [340922767, "battling against the elements"], // builtin-survive-night-20
  [3358935682, "left me hanging"], // builtin-bad-texter-01
  [764949868, "flaked on"], // builtin-bad-texter-02
  [4198773801, "showed up for"], // builtin-bad-texter-03
  [2934744469, "dropped the ball on the reservation"], // builtin-bad-texter-04
  [244670321, "carve out"], // builtin-bad-texter-05
  [3342821516, "to the table"], // builtin-bad-texter-06
  [1274510797, "cop-out"], // builtin-bad-texter-07
  [2987875644, "has me figured out"], // builtin-bad-texter-10
  [1577420704, "fan our insecurities"], // builtin-bad-texter-11
  [1292329408, "haphazard approach to"], // builtin-bad-texter-12
  [2583342892, "tax our attention"], // builtin-bad-texter-13
  [2866231910, "hanging over my head"], // builtin-bad-texter-14
  [1673368605, "had a dustup"], // builtin-bad-texter-16
  [3560666451, "is out of step with"], // builtin-childs-play-01
  [3253131823, "crops up"], // builtin-childs-play-05
  [2065145627, "putting himself out there"], // builtin-childs-play-06
  [160692537, "struck up a conversation with"], // builtin-childs-play-07
  [2714349459, "cornered the market"], // builtin-childs-play-08
  [224423020, "threw money at"], // builtin-childs-play-09
  [4096597026, "conjured dinner out of thin air"], // builtin-childs-play-10
  [3743092256, "did the trick"], // builtin-childs-play-11
  [1402071031, "tripping over themselves to"], // builtin-childs-play-12
  [3170274758, "was of a piece with"], // builtin-childs-play-13
  [2139562743, "crashed and burned"], // builtin-childs-play-15
  [3967875120, "done away with"], // builtin-childs-play-17
  [2176668113, "was inundated with"], // builtin-childs-play-18
  [934393553, "got carried away"], // builtin-dolly-01
  [1062248054, "wrap my head around"], // builtin-dolly-02
  [3274701889, "made do with"], // builtin-dolly-03
  [253302914, "came into his own"], // builtin-dolly-04
  [3528508631, "ahead of its time"], // builtin-dolly-06
  [3851993503, "came from nothing"], // builtin-dolly-07
  [3783628772, "did right by"], // builtin-dolly-08
  [1240967077, "slip through our fingers"], // builtin-dolly-09
  [1110546668, "skirted"], // builtin-dolly-10
  [2732346857, "gave voice to"], // builtin-dolly-11
  [1147352964, "harks back to"], // builtin-dolly-15
  [1186039883, "struck up a friendship"], // builtin-hot-springs-10
  [1089844978, "muscled their way into"], // builtin-hot-springs-11
  [404356715, "went bust"], // builtin-hot-springs-15
  [2748026903, "has a stubborn streak"], // builtin-hot-springs-19
  [3683549177, "had the beach on the brain"], // builtin-ice-ages-01
  [1248097076, "horsing around"], // builtin-ice-ages-02
  [632706243, "went over my head"], // builtin-ice-ages-03
  [3987054485, "touched off"], // builtin-ice-ages-04
  [92843946, "was rife with"], // builtin-ice-ages-05
  [2349998103, "out of"], // builtin-ice-ages-07
  [1197691770, "shies away from"], // builtin-ice-ages-08
  [3374662025, "given way to"], // builtin-ice-ages-09
  [637830446, "keeping up with the Joneses"], // builtin-ice-ages-10
  [3433948613, "dug in"], // builtin-ice-ages-11
  [2114124389, "was cowed by"], // builtin-ice-ages-12
  [443465620, "weeds out the faint of heart"], // builtin-ice-ages-13
  [3118489268, "are attuned to"], // builtin-ice-ages-14
  [3506483099, "all hell broke loose"], // builtin-ice-ages-15
  [623433780, "bore the brunt of"], // builtin-ice-ages-17
  [1831470402, "endeared him to"], // builtin-ice-ages-18
  [3955057759, "scapegoated for"], // builtin-manosphere-07
  [2277544352, "gone down the rabbit hole"], // builtin-manosphere-09
  [3916077038, "resonates with"], // builtin-manosphere-14
  [1243206790, "absolve companies of"], // builtin-manosphere-16
  [3161951527, "get it over with"], // builtin-parting-shot-03
  [3275370068, "dragged on"], // builtin-parting-shot-04
  [295769037, "clung to"], // builtin-parting-shot-05
  [1012878087, "tapped into"], // builtin-parting-shot-06
  [1151162338, "has a bearing on"], // builtin-parting-shot-07
  [3682616, "are entitled to"], // builtin-parting-shot-08
  [818175117, "was adamant about"], // builtin-parting-shot-09
  [150199826, "was consumed by"], // builtin-parting-shot-10
  [3495594364, "respite from"], // builtin-parting-shot-11
  [724996812, "found solace in"], // builtin-parting-shot-12
  [2419615328, "kept to"], // builtin-parting-shot-13
  [872001690, "pooled their resources"], // builtin-parting-shot-14
  [577188878, "breach of"], // builtin-parting-shot-15
  [1600113146, "played up"], // builtin-parting-shot-16
  [1731775874, "doubled down"], // builtin-romance-slump-01
  [3211099636, "the odds were stacked against"], // builtin-romance-slump-02
  [1612651380, "brushed off"], // builtin-romance-slump-04
  [1021440735, "are ingrained in"], // builtin-romance-slump-06
  [2164303370, "a prerequisite for"], // builtin-romance-slump-07
  [2375686055, "tuck their phones away"], // builtin-romance-slump-08
  [2004544567, "scrounging for"], // builtin-romance-slump-09
  [330395468, "dishing about"], // builtin-romance-slump-10
  [1778927210, "carves out"], // builtin-romance-slump-14
  [3175382239, "backlash"], // builtin-romance-slump-15
  [3902979034, "slump"], // builtin-romance-slump-16
  [849909738, "rebuff"], // builtin-romance-slump-17
  [2110160423, "spoke to"], // builtin-simon-04
  [3443479273, "found its way into"], // builtin-simon-05
  [88284668, "was lost in the woods"], // builtin-simon-07
  [3137644404, "racked my brain"], // builtin-simon-09
  [1176409615, "are off limits"], // builtin-simon-11
  [1001897377, "drew the meeting to a close"], // builtin-simon-13
  [3736303175, "amounts to"], // builtin-simon-14
  [575011879, "track down"], // builtin-simon-15
  [1947733316, "feel him out"], // builtin-simon-16
  [2758725492, "drilled down into"], // builtin-simon-17
  [2956877546, "pieced together"], // builtin-simon-18
  [2313936591, "picked up on"], // builtin-simon-19
  [2571315778, "took the bait"], // builtin-small-talk-01
  [2865802954, "turn-off"], // builtin-small-talk-02
  [57518753, "shut him down"], // builtin-small-talk-04
  [125888464, "entered dangerous territory"], // builtin-small-talk-05
  [3788307959, "bailed out"], // builtin-small-talk-06
  [3772429222, "get off my chest"], // builtin-small-talk-08
  [2716655335, "vent her problems with her"], // builtin-small-talk-09
  [1790937833, "swept up in"], // builtin-small-talk-11
  [3090803320, "felt out of place"], // builtin-small-talk-12
  [879187715, "is in his element"], // builtin-small-talk-13
  [66263792, "had a beef with"], // builtin-small-talk-14
  [1036660200, "on her own terms"], // builtin-small-talk-16
  [2725483227, "treat himself to"], // builtin-small-talk-18
  [575208488, "fell through"], // builtin-small-talk-19
  [1112207277, "pin it down"], // builtin-small-talk-20
  [300081893, "makes a killing"], // builtin-spirit-halloween-01
  [1004419867, "took the plunge"], // builtin-spirit-halloween-03
  [1472859463, "creep me out"], // builtin-spirit-halloween-04
  [1872343365, "won me over"], // builtin-spirit-halloween-06
  [2959174079, "bent over backwards"], // builtin-spirit-halloween-07
  [3557708765, "finally pulled the trigger"], // builtin-spirit-halloween-08
  [3580647557, "losing out to"], // builtin-spirit-halloween-11
  [3525256025, "pitches in"], // builtin-spirit-halloween-12
  [2441820790, "unnerves"], // builtin-spirit-halloween-15
  [1544189994, "blown out of proportion"], // builtin-stuck-in-questions-01
  [1830766619, "fanned the flames"], // builtin-stuck-in-questions-02
  [2636760481, "had a knack for"], // builtin-stuck-in-questions-03
  [371546120, "sees eye to eye"], // builtin-stuck-in-questions-04
  [1413176661, "basking in"], // builtin-stuck-in-questions-05
  [2719000292, "grasping at straws"], // builtin-stuck-in-questions-11
  [2805872919, "ribbed"], // builtin-stuck-in-questions-15
  [533191435, "held firm to"], // builtin-stuck-in-questions-19
  [2690712955, "offload"], // builtin-the-twenty-atlantic-04
  [850880630, "came at the expense of"], // builtin-the-twenty-atlantic-07
  [899037095, "crowded out"], // builtin-the-twenty-atlantic-08
  [575001758, "lugging around"], // builtin-the-twenty-atlantic-12
  [1760400949, "passed down to"], // builtin-the-twenty-atlantic-14
  [2187836691, "aspires to"], // builtin-the-twenty-atlantic-15
  [873100341, "succumbed to"], // builtin-the-twenty-atlantic-16
  [1110879930, "went cold turkey"], // builtin-touch-grass-02
  [103698276, "got sucked into"], // builtin-touch-grass-05
  [65516473, "has an ax to grind"], // builtin-touch-grass-06
  [4273891964, "reaping the benefits"], // builtin-touch-grass-08
  [3853696911, "bounced back"], // builtin-touch-grass-09
  [1300946436, "wound up"], // builtin-touch-grass-11
  [3522109219, "feel the itch to"], // builtin-touch-grass-12
  [3943352946, "was off the charts"], // builtin-touch-grass-14
  [328873118, "sent her into a spiral"], // builtin-touch-grass-15
  [2306540868, "landed on"], // builtin-touch-grass-17
  [2522082610, "got off"], // builtin-touch-grass-18
  [1107538591, "scolds"], // builtin-lottery-07
  [3936207382, "rattled off"], // builtin-lottery-10
  [1135560340, "disengaged"], // builtin-lottery-14
]);
