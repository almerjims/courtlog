import type {
  TemplateDrill,
  TrainingPartnerMode,
  WeeklyPlanDay,
  WorkoutTemplate,
} from '../types.ts';

export const DEFAULT_TEMPLATE_ID = 'routine-200-make';
export const ALJIM_WORKOUT_ID = 'routine-aljim-workout';

/**
 * Plain-English coaching guides for every built-in drill so anyone running the
 * workout (not just the person who built it) knows where to start and what move to do.
 */
export const BUILTIN_DRILL_GUIDES: Record<string, string> = {
  // 200-Make Routine
  'form-shooting':
    'Stand 3–5 ft in front of the rim. Shoot slow form shots with high arc, elbow under the ball, and hold your follow-through.',
  'rw-going-left':
    'Start at the right wing 3PT line. Take 1–2 hard dribbles left toward the middle/elbow, square up, and shoot a mid-range pull-up.',
  'lw-going-right':
    'Start at the left wing 3PT line. Take 1–2 hard dribbles right toward the middle/elbow, square up, and shoot a mid-range pull-up.',
  'rw-going-right':
    'Start at the right wing 3PT line. Take 1–2 hard dribbles right toward the baseline/short corner, stop on balance, and pull up.',
  'lw-going-left':
    'Start at the left wing 3PT line. Take 1–2 hard dribbles left toward the baseline/short corner, stop on balance, and pull up.',
  'retreat-btl-right':
    'Start near the elbow with the ball in your right hand. Take 1 retreat dribble back, snap it between your legs (right → left), and pull up.',
  'retreat-btl-left':
    'Start near the elbow with the ball in your left hand. Take 1 retreat dribble back, snap it between your legs (left → right), and pull up.',
  'turnaround-right':
    'Start in the mid-post/elbow with your back to the rim. Pivot over your right shoulder, square to the hoop, and shoot a turnaround jumper.',
  'turnaround-left':
    'Start in the mid-post/elbow with your back to the rim. Pivot over your left shoulder, square to the hoop, and shoot a turnaround jumper.',
  'shot-fake-left':
    'Catch in mid-range/3PT, sell a sharp pump fake (eyes up), take 1 quick dribble left past the closeout, and rise into a pull-up.',
  'shot-fake-right':
    'Catch in mid-range/3PT, sell a sharp pump fake (eyes up), take 1 quick dribble right past the closeout, and rise into a pull-up.',
  'thru-left-leg':
    'Start at the wing/top. Put the ball through your left leg to shift the defender, take 1 quick dribble into space, and pull up for mid-range.',
  'thru-right-leg':
    'Start at the wing/top. Put the ball through your right leg to shift the defender, take 1 quick dribble into space, and pull up for mid-range.',
  '3pt-left-corner':
    'Stand in the left corner behind the 3PT line. Catch low with feet already set and shoot in one smooth rhythm.',
  '3pt-left-wing':
    'Stand on the left wing (45°) behind the 3PT line. Step cleanly into the pass and shoot on the catch.',
  '3pt-top-of-key':
    'Stand straight on at the top of the 3PT arc. Catch ready with knees bent and shoot in rhythm.',
  '3pt-right-wing':
    'Stand on the right wing (45°) behind the 3PT line. Step cleanly into the pass and shoot on the catch.',
  '3pt-right-corner':
    'Stand in the right corner behind the 3PT line. Stay wide of the sideline, catch ready, and shoot in rhythm.',
  'free-throws':
    'Stand at the free-throw line. Repeat the exact same pre-shot routine every rep, exhale, and hold your follow-through.',

  // 150-Make 3PT Workout
  '3pt150-cs-lc':
    'Catch & shoot 3s from the left corner. Keep your feet set and knees loaded before the pass arrives.',
  '3pt150-cs-lw':
    'Catch & shoot 3s from the left wing (45°). Step into the catch and rise straight up.',
  '3pt150-cs-top':
    'Catch & shoot 3s from the top of the key. Square your shoulders and shoot smoothly on the catch.',
  '3pt150-cs-rw':
    'Catch & shoot 3s from the right wing (45°). Step into the catch and rise straight up.',
  '3pt150-cs-rc':
    'Catch & shoot 3s from the right corner. Keep feet behind the line and hold your follow-through.',
  '3pt150-tr-lw-l':
    'Jog/sprint from near half-court to the left wing 3PT line dribbling with your left hand, gather cleanly, and pull up for 3.',
  '3pt150-tr-lw-r':
    'Push from near half-court to the left wing 3PT line dribbling with your right hand, plant behind the arc, and pull up for 3.',
  '3pt150-tr-rw-r':
    'Push from near half-court to the right wing 3PT line dribbling with your right hand, gather cleanly, and pull up for 3.',
  '3pt150-tr-rw-l':
    'Push from near half-court to the right wing 3PT line dribbling with your left hand, plant behind the arc, and pull up for 3.',
  '3pt150-lc-drift':
    'Start near the left wing and drift backward along the 3PT line toward the left corner as the pass arrives, then shoot the corner 3.',
  '3pt150-lw-lift':
    'Start in the left corner and relocate up to the left wing 3PT line as the pass arrives, catch in rhythm, and shoot the 3.',
  '3pt150-rc-drift':
    'Start near the right wing and drift backward along the 3PT line toward the right corner as the pass arrives, then shoot the corner 3.',
  '3pt150-rw-lift':
    'Start in the right corner and relocate up to the right wing 3PT line as the pass arrives, catch in rhythm, and shoot the 3.',
  '3pt150-pf-left':
    'Catch at the 3PT line, sell a pump fake, take 1 sideways escape dribble left along the arc (staying behind 3PT), set feet, and shoot.',
  '3pt150-pf-right':
    'Catch at the 3PT line, sell a pump fake, take 1 sideways escape dribble right along the arc (staying behind 3PT), set feet, and shoot.',

  // Pro Level Finishing
  'fin-glide-l':
    'Drive left, gather early, take a long smooth gliding stride toward the rim, and lay it high off the glass with your left hand.',
  'fin-glide-r':
    'Drive right, gather early, take a long smooth gliding stride toward the rim, and lay it high off the glass with your right hand.',
  'fin-sf-r':
    'Drive right and jump off your right foot while finishing with your right hand (quick 1-step finish to beat shot-blockers).',
  'fin-sf-l':
    'Drive left and jump off your left foot while finishing with your left hand (quick 1-step finish to beat shot-blockers).',
  'fin-rev-l':
    'Drive the left baseline under the rim (using the rim for protection) and spin the layup off the far side with your left (outside) hand.',
  'fin-rev-in-l':
    'Drive the left baseline under the hoop, shield the ball, and finish on the far side of the glass using your right (inside) hand.',
  'fin-rev-r':
    'Drive the right baseline under the rim (using the rim for protection) and spin the layup off the far side with your right (outside) hand.',
  'fin-rev-in-r':
    'Drive the right baseline under the hoop, shield the ball, and finish on the far side of the glass using your left (inside) hand.',
  'fin-st-l':
    'Drive left into the paint, land on a 2-foot jump stop, pump fake, then keep your pivot foot down and step through for a left-side layup.',
  'fin-st-r':
    'Drive right into the paint, land on a 2-foot jump stop, pump fake, then keep your pivot foot down and step through for a right-side layup.',
  'fin-flow-l':
    'Attack downhill from the left wing at game speed into the paint and finish smoothly (floater, high glass, or euro) on the left side.',
  'fin-flow-r':
    'Attack downhill from the right wing at game speed into the paint and finish smoothly (floater, high glass, or euro) on the right side.',
  'fin-free-throws':
    'Shoot free throws on tired legs with the same routine every time. Aim for 10 in a row and log your best streak.',

  // Aljim Workout (Solo guides)
  'aljim-mikan-2ft':
    'First do 5 min dynamic warmup + 2x8 two-foot snap-down landings. Then run regular Mikan layups jumping strictly off TWO feet every rep—keep the ball high above your shoulders.',
  'aljim-mikan-rev-2ft':
    'Run reverse Mikan layups jumping off TWO feet every rep. Absorb your landing softly on both feet before exploding back up to protect your knees and ankles.',
  'aljim-form-shooting':
    'Stand 3–5 ft in front of the rim: 10 one-hand makes, 10 with guide hand (no thumb flick), and 5 pause-at-set-point makes. Elbow under the ball, high arc, hips and ball rising as one motion.',
  'aljim-range-ladder':
    'Start straight on at 6 ft. Make 3 clean shots in a row to step back 2 ft (6 → 9 → 12 → 15 → 18 → 3PT). Stop stepping back the moment you push from your chest—groove clean leg power there.',
  'aljim-pace-stop-r':
    'Start with 3 min stationary heavy pounds & float dribbles. From the right wing, jog at 50% speed → drop hips & explode at 100% for 2 dribbles → slam brakes onto a balanced 2-foot jump stop and finish.',
  'aljim-pace-stop-l':
    'From the left wing, dribble at 50% pace → drop low and burst left at 100% for 2 hard dribbles → slam brakes onto two feet in the paint and finish strong with your left hand.',
  'aljim-hesi-burst-r':
    'From the top/right wing, float a hesitation dribble (eyes up, ball hangs at hip without carrying) or wide inside-out fake, then drop your inside shoulder to attack the top foot into a 2-foot finish.',
  'aljim-hesi-burst-l':
    'Mirror on the left side: sell the float hesitation or inside-out fake toward the middle, then burst wide left past the lane line into a balanced 2-foot finish (zero 1-foot takeoffs).',
  'aljim-stride-stop-r':
    'Drive downhill right, decelerate with a strong left-right (1-2) two-foot plant just outside the restricted area, absorb momentum in your hips/glutes, and finish strong off the glass.',
  'aljim-stride-stop-l':
    'Drive downhill left, decelerate with a clean right-left (1-2) two-foot plant outside the restricted area, square your shoulders, and finish strong off the backboard with your left hand.',
  'aljim-jumpstop-fake-r':
    'Drive right into the lane, land on two feet simultaneously (wide base, ball chinned), hold a realistic 1-second ball-and-eyes pump fake, then pivot and step through cleanly.',
  'aljim-jumpstop-fake-l':
    'Drive left into the lane, land on both feet together, hold a realistic 1-second shot fake (count "one-thousand"), keep your pivot foot anchored, and step through for a left-side finish.',
  'aljim-prohop-bump-r':
    'Place a cone or bag in the lane. Drive middle-right, gather into a lateral pro hop onto two feet away from the obstacle (alternate with shoulder-veer bump finishes off two feet).',
  'aljim-prohop-bump-l':
    'Drive middle-left toward a cone or bag, gather into a lateral pro hop onto both feet (or veer shoulder-bump finish), stay low and balanced, and finish off the left glass.',
  'aljim-elbow-faceup':
    'Alternate elbows: 10 jab-step face-up jumpers + 10 shot-fake 1-dribble pull-ups (5 right, 5 left). Transfer horizontal drive speed cleanly into a vertical balanced 1-2 stop.',
  'aljim-3pt-lc':
    'Self-toss with backspin from 2 steps inside the arc, step out behind the left corner line with knees already loaded before catching, and shoot in one smooth rhythm.',
  'aljim-3pt-lw':
    'Self-toss to the left wing (45°). Alternate 1-2 step-in footwork and a small two-foot hop to groove whichever gives you effortless power without pushing from your chest.',
  'aljim-3pt-top':
    'Start near the free-throw line or half-court, pop or sprint to the top of the key 3PT arc, self-toss, set your feet on balance, and shoot the stretch-4 trail 3.',
  'aljim-3pt-rw':
    'Self-toss to the right wing (45°). Load your hips before the ball arrives, hold your follow-through until it hits the rim, and check short misses (dip earlier) or side misses (no guide thumb).',
  'aljim-3pt-rc':
    'Self-toss to the right corner. Stay wide of the sideline, keep your shooting elbow aligned with the rim, and prioritize smooth high arc over rushing.',
  'aljim-3pt-pop-drift':
    'Start in the paint/dunker spot, sprint out to a 3PT spot (4 makes per spot across all 5 spots), self-toss, gather your momentum cleanly behind the arc, and shoot.',
  'aljim-live-wing-read':
    'Alternate wings at 95% speed: odd reps = catch & shoot 3; even reps = shot-fake closeout → 1-dribble middle → float hesi → pro-hop 2-foot finish.',
  'aljim-live-elbow-read':
    'Catch at the elbow or top of key: odd reps = jab & pull-up/3; even reps = 2-dribble downhill attack into stride stop + pump fake + step-through 2-foot finish.',
  'aljim-free-throws':
    'Shoot free throws on tired legs with the exact same routine every rep (deep breath out, bend knees, hold follow-through). Aim for 5+ in a row and log your best streak.',
};

/**
 * Partner coaching guides (e.g., "With Brother") for built-in drills that adapt
 * when a rebounder, passer, or live closeout defender is on court with you.
 */
export const BUILTIN_PARTNER_DRILL_GUIDES: Record<string, string> = {
  'aljim-mikan-2ft':
    'With Brother: After 5 min dynamic warmup & 2x8 snap-downs, have your brother stand beside the block with a light hand contest or shoulder bump while you finish 20 two-foot Mikans high off the glass.',
  'aljim-mikan-rev-2ft':
    'With Brother: Brother stands under the rim with arms straight up as a vertical shot-blocker. Use the rim to shield the ball and finish 20 reverse Mikans strictly off two feet.',
  'aljim-form-shooting':
    'With Brother: Run the same 3–5 ft progression (10 one-hand, 10 guide hand, 5 one-motion) while your brother rebounds and feeds crisp passes right to your shooting pocket so you stay locked in rhythm.',
  'aljim-range-ladder':
    'With Brother: Brother rebounds and passes rapidly on each spot as you climb 6 ft → 3PT (3 clean makes in a row to step back). Ask him to call out if your elbow flares or you start pushing.',
  'aljim-pace-stop-r':
    'With Brother: After 3 min pounds & float dribbles, brother backpedals on your right hip at 60% defense. Walk him up slow, drop your inside shoulder to burst past his hip, then brake onto two feet to finish.',
  'aljim-pace-stop-l':
    'With Brother: Brother shadows your left hip at 60% defense. Shift from slow walk-up to explosive 2-dribble burst, protect the ball with your off arm/shoulder, and gather on two feet under control.',
  'aljim-hesi-burst-r':
    'With Brother: Brother plays on-ball defense at 70% from the right wing/top. Freeze him with the float hesi or wide inside-out, attack his top foot at an angle, and finish off two feet.',
  'aljim-hesi-burst-l':
    'With Brother: Brother guards you at 70% from the left wing/top. Read his stance—use the float hesi or inside-out to shift his weight, burst left past his hip, and rise off two feet.',
  'aljim-stride-stop-r':
    'With Brother: Brother waits near the paint as help defense with arms straight up. Drive downhill right, slam into a balanced 1-2 stride stop before his chest, absorb light contact, and finish off two feet.',
  'aljim-stride-stop-l':
    'With Brother: Brother plays vertical help defense in the lane. Decelerate cleanly onto two feet instead of jumping into him off one foot, stay balanced, and finish high off the glass.',
  'aljim-jumpstop-fake-r':
    'With Brother: Brother rotates over to contest your drive right. Land on two feet, make him jump with a sharp ball-and-eyes pump fake, then pivot and step through smoothly around him.',
  'aljim-jumpstop-fake-l':
    'With Brother: Brother rotates from the help side on your left drive. Land wide on two feet, freeze or fly him by with a patient shot fake, and finish calmly on the step-through.',
  'aljim-prohop-bump-r':
    'With Brother: Brother rides your hip or meets you in the lane. Initiate shoulder-to-chest contact on the gather (bump first, then finish) OR pro-hop laterally into space and rise off two feet.',
  'aljim-prohop-bump-l':
    'With Brother: Brother applies controlled body contact on your left drive. Absorb or initiate the bump with your inside shoulder, land wide on two feet, and finish without fading away.',
  'aljim-elbow-faceup':
    'With Brother: Brother passes to you at the elbow and closes out with a hand up. Read his closeout: if he stays back, jab & shoot; if he closes hard, take 1 hard dribble into a balanced 1-2 pull-up.',
  'aljim-3pt-lc':
    'With Brother: Brother rebounds and fires crisp kickout passes from the paint/wing to the left corner. Catch low with knees already loaded, feet behind the line, and shoot in rhythm.',
  'aljim-3pt-lw':
    'With Brother: Brother rebounds and feeds live passes to the left wing (add a light late hand contest on the last 5 reps so you keep your eyes locked on the rim).',
  'aljim-3pt-top':
    'With Brother: Set an imaginary screen near the wing/elbow, pop out to the top of the key while your brother hits you on the move, square your hips, and knock down the stretch-4 3.',
  'aljim-3pt-rw':
    'With Brother: Brother passes to the right wing and runs out with a controlled closeout contest. Stay tall on your release, hold your follow-through, and land cleanly on balance.',
  'aljim-3pt-rc':
    'With Brother: Brother drives into the lane and kicks out to you in the right corner. Relocate along the baseline as he drives, catch ready, and shoot in one smooth motion.',
  'aljim-3pt-pop-drift':
    'With Brother: Brother drives into the paint while you pop or drift to an open 3PT window (4 makes per spot across all 5 spots). Catch his game-speed kickout pass in your pocket and shoot.',
  'aljim-live-wing-read':
    'With Brother: Brother passes to you on the wing and plays LIVE closeouts (mixes hard closeouts vs sagging off). Read him live: sag = shoot the 3; hard closeout = rip & attack into a 2-foot finish or 1-dribble pull-up.',
  'aljim-live-elbow-read':
    'With Brother: Brother passes to you at the elbow/top and plays live 1-on-1 (3-dribble limit). Punish space with the jumper, or attack his top foot and finish strictly off TWO feet.',
  'aljim-free-throws':
    'With Brother: Brother rebounds and adds verbal game pressure ("down 1, 2 seconds left — hit 2 in a row"). Keep your pre-shot routine identical every rep and log your best streak.',
};

export const DEFAULT_TEMPLATE: WorkoutTemplate = {
  id: DEFAULT_TEMPLATE_ID,
  name: '200-Make Routine',
  isDefault: true,
  blocks: [
    {
      id: 'warmup',
      name: 'Warmup',
      drills: [
        {
          id: 'form-shooting',
          name: 'Form Shooting',
          targetMakes: 25,
          category: 'warmup',
          direction: 'neutral',
        },
      ],
    },
    {
      id: 'wing-pull-ups',
      name: 'Wing Pull-Ups',
      drills: [
        {
          id: 'rw-going-left',
          name: 'Right Wing Going Left',
          targetMakes: 10,
          category: 'midrange',
          direction: 'left',
        },
        {
          id: 'lw-going-right',
          name: 'Left Wing Going Right',
          targetMakes: 10,
          category: 'midrange',
          direction: 'right',
        },
        {
          id: 'rw-going-right',
          name: 'Right Wing Going Right',
          targetMakes: 10,
          category: 'midrange',
          direction: 'right',
        },
        {
          id: 'lw-going-left',
          name: 'Left Wing Going Left',
          targetMakes: 10,
          category: 'midrange',
          direction: 'left',
        },
      ],
    },
    {
      id: 'retreats-turnarounds',
      name: 'Retreats & Turnarounds',
      drills: [
        {
          id: 'retreat-btl-right',
          name: 'Retreat Between-the-Legs: Right Hand First',
          targetMakes: 10,
          category: 'midrange',
          direction: 'right',
        },
        {
          id: 'retreat-btl-left',
          name: 'Retreat Between-the-Legs: Left Hand First',
          targetMakes: 10,
          category: 'midrange',
          direction: 'left',
        },
        {
          id: 'turnaround-right',
          name: 'Turnaround: Right Turn',
          targetMakes: 10,
          category: 'midrange',
          direction: 'right',
        },
        {
          id: 'turnaround-left',
          name: 'Turnaround: Left Turn',
          targetMakes: 10,
          category: 'midrange',
          direction: 'left',
        },
      ],
    },
    {
      id: 'shot-fakes-thru-leg',
      name: 'Shot-Fakes & Thru-Leg Pull-Ups',
      drills: [
        {
          id: 'shot-fake-left',
          name: 'Shot-Fake Pull-Up: Going Left',
          targetMakes: 10,
          category: 'midrange',
          direction: 'left',
        },
        {
          id: 'shot-fake-right',
          name: 'Shot-Fake Pull-Up: Going Right',
          targetMakes: 10,
          category: 'midrange',
          direction: 'right',
        },
        {
          id: 'thru-left-leg',
          name: 'Thru Left Leg Pull-Up',
          targetMakes: 10,
          category: 'midrange',
          direction: 'left',
        },
        {
          id: 'thru-right-leg',
          name: 'Thru Right Leg Pull-Up',
          targetMakes: 10,
          category: 'midrange',
          direction: 'right',
        },
      ],
    },
    {
      id: 'three-pointers',
      name: '3-Pointers',
      drills: [
        {
          id: '3pt-left-corner',
          name: 'Left Corner',
          targetMakes: 10,
          category: 'three',
          direction: 'left',
        },
        {
          id: '3pt-left-wing',
          name: 'Left Wing',
          targetMakes: 10,
          category: 'three',
          direction: 'left',
        },
        {
          id: '3pt-top-of-key',
          name: 'Top of Key',
          targetMakes: 10,
          category: 'three',
          direction: 'neutral',
        },
        {
          id: '3pt-right-wing',
          name: 'Right Wing',
          targetMakes: 10,
          category: 'three',
          direction: 'right',
        },
        {
          id: '3pt-right-corner',
          name: 'Right Corner',
          targetMakes: 10,
          category: 'three',
          direction: 'right',
        },
      ],
    },
    {
      id: 'finisher',
      name: 'Finisher',
      drills: [
        {
          id: 'free-throws',
          name: 'Free Throws',
          targetMakes: 5,
          category: 'freethrow',
          direction: 'neutral',
          editableTarget: true,
          trackStreak: true,
        },
      ],
    },
  ],
};

export const THREE_PT_150_TEMPLATE: WorkoutTemplate = {
  id: 'routine-150-3pt',
  name: '150-Make 3PT Workout',
  isDefault: true,
  blocks: [
    {
      id: '3pt150-catch-shoot',
      name: 'Catch & Shoot (5 Spots)',
      drills: [
        { id: '3pt150-cs-lc', name: 'Left Corner', targetMakes: 10, category: 'three', direction: 'left' },
        { id: '3pt150-cs-lw', name: 'Left Wing', targetMakes: 10, category: 'three', direction: 'left' },
        { id: '3pt150-cs-top', name: 'Top of Key', targetMakes: 10, category: 'three', direction: 'neutral' },
        { id: '3pt150-cs-rw', name: 'Right Wing', targetMakes: 10, category: 'three', direction: 'right' },
        { id: '3pt150-cs-rc', name: 'Right Corner', targetMakes: 10, category: 'three', direction: 'right' },
      ],
    },
    {
      id: '3pt150-transition',
      name: 'Transition 3s',
      drills: [
        { id: '3pt150-tr-lw-l', name: 'Left Wing: Left Hand', targetMakes: 10, category: 'three', direction: 'left' },
        { id: '3pt150-tr-lw-r', name: 'Left Wing: Right Hand', targetMakes: 10, category: 'three', direction: 'left' },
        { id: '3pt150-tr-rw-r', name: 'Right Wing: Right Hand', targetMakes: 10, category: 'three', direction: 'right' },
        { id: '3pt150-tr-rw-l', name: 'Right Wing: Left Hand', targetMakes: 10, category: 'three', direction: 'right' },
      ],
    },
    {
      id: '3pt150-drifts-lifts',
      name: 'Drifts & Lifts',
      drills: [
        { id: '3pt150-lc-drift', name: 'Left Corner Drifts', targetMakes: 10, category: 'three', direction: 'left' },
        { id: '3pt150-lw-lift', name: 'Left Wing Lifts', targetMakes: 10, category: 'three', direction: 'left' },
        { id: '3pt150-rc-drift', name: 'Right Corner Drifts', targetMakes: 10, category: 'three', direction: 'right' },
        { id: '3pt150-rw-lift', name: 'Right Wing Lifts', targetMakes: 10, category: 'three', direction: 'right' },
      ],
    },
    {
      id: '3pt150-pump-escape',
      name: 'Pump Fake + Escape',
      drills: [
        { id: '3pt150-pf-left', name: 'Pump Fake + Escape: Left', targetMakes: 10, category: 'three', direction: 'left' },
        { id: '3pt150-pf-right', name: 'Pump Fake + Escape: Right', targetMakes: 10, category: 'three', direction: 'right' },
      ],
    },
  ],
};

export const PRO_FINISHING_TEMPLATE: WorkoutTemplate = {
  id: 'routine-pro-finishing',
  name: 'Pro Level Finishing (60 + 10 FT)',
  isDefault: true,
  blocks: [
    {
      id: 'fin-glide',
      name: 'Glide Layups',
      drills: [
        { id: 'fin-glide-l', name: 'Glide Layups (Left)', targetMakes: 5, category: 'warmup', direction: 'left' },
        { id: 'fin-glide-r', name: 'Glide Layups (Right)', targetMakes: 5, category: 'warmup', direction: 'right' },
      ],
    },
    {
      id: 'fin-same-foot',
      name: 'Same Foot / Same Hand',
      drills: [
        { id: 'fin-sf-r', name: 'Same Foot / Same Hand (Right)', targetMakes: 5, category: 'warmup', direction: 'right' },
        { id: 'fin-sf-l', name: 'Same Foot / Same Hand (Left)', targetMakes: 5, category: 'warmup', direction: 'left' },
      ],
    },
    {
      id: 'fin-reverse',
      name: 'Reverse Layups',
      drills: [
        { id: 'fin-rev-l', name: 'Reverse Layups (Left)', targetMakes: 5, category: 'warmup', direction: 'left' },
        { id: 'fin-rev-in-l', name: 'Reverse Layups — Inside Hand (Left)', targetMakes: 5, category: 'warmup', direction: 'left' },
        { id: 'fin-rev-r', name: 'Reverse Layups (Right)', targetMakes: 5, category: 'warmup', direction: 'right' },
        { id: 'fin-rev-in-r', name: 'Reverse Layups — Inside Hand (Right)', targetMakes: 5, category: 'warmup', direction: 'right' },
      ],
    },
    {
      id: 'fin-step-through',
      name: 'Step Throughs',
      drills: [
        { id: 'fin-st-l', name: 'Step Through (Left)', targetMakes: 5, category: 'warmup', direction: 'left' },
        { id: 'fin-st-r', name: 'Step Through (Right)', targetMakes: 5, category: 'warmup', direction: 'right' },
      ],
    },
    {
      id: 'fin-wing-flow',
      name: 'Wing Flow Finishes',
      drills: [
        { id: 'fin-flow-l', name: 'Left Wing Flow', targetMakes: 5, category: 'warmup', direction: 'left' },
        { id: 'fin-flow-r', name: 'Right Wing Flow', targetMakes: 5, category: 'warmup', direction: 'right' },
      ],
    },
    {
      id: 'fin-ft',
      name: 'Finisher',
      drills: [
        {
          id: 'fin-free-throws',
          name: 'Free Throws (10 in a row)',
          targetMakes: 10,
          category: 'freethrow',
          direction: 'neutral',
          editableTarget: true,
          trackStreak: true,
        },
      ],
    },
  ],
};

export const ALJIM_WEEKLY_PLAN: WeeklyPlanDay[] = [
  {
    dayIndex: 1,
    shortDay: 'Mon',
    label: 'Full Aljim Workout',
    intensity: 'full',
    duration: '2–2.5 hr',
    focus: 'All 7 blocks. Prioritize clean 2-foot landings & range ladder. Go With Brother if free for live closeouts.',
  },
  {
    dayIndex: 2,
    shortDay: 'Tue',
    label: 'Light Shooting + Handles',
    intensity: 'light',
    duration: '45–60 min',
    focus: 'Light Day mode (skips heavy paint jumping): 2-Foot Mikans, Form & Ladder, Mid-Range, 3PT & FTs + 15m stationary pace dribbles.',
  },
  {
    dayIndex: 3,
    shortDay: 'Wed',
    label: 'Full Aljim Workout',
    intensity: 'full',
    duration: '2–2.5 hr',
    focus: 'Full session. Emphasize weak-hand 2-foot finishes (stride stops & pro hops) and 5-spot 3PT rhythm.',
  },
  {
    dayIndex: 4,
    shortDay: 'Thu',
    label: 'Recovery / Pickup Rule',
    intensity: 'recovery',
    duration: '30–45 min',
    focus: 'Mobility, stretching, or light pickup. Strict game rule: ZERO 1-foot paint takeoffs in traffic.',
  },
  {
    dayIndex: 5,
    shortDay: 'Fri',
    label: 'Full Aljim Workout',
    intensity: 'full',
    duration: '2–2.5 hr',
    focus: 'Game-speed session. Push Live-Read Combos (With Brother live closeouts if available) & pressure Free Throws.',
  },
  {
    dayIndex: 6,
    shortDay: 'Sat',
    label: 'Light Day or 5-on-5 Run',
    intensity: 'light',
    duration: '45–60 min',
    focus: 'Run Light Day shooting tune-up OR test your 2-foot finishes & stretch-4 catch-and-shoot 3s in live runs.',
  },
  {
    dayIndex: 0,
    shortDay: 'Sun',
    label: 'Full Rest & Recovery',
    intensity: 'rest',
    duration: 'Off',
    focus: 'Stay off your feet, recover knees/ankles, hydrate, and review your CourtLog weekly shooting splits.',
  },
];

export const ALJIM_WORKOUT_TEMPLATE: WorkoutTemplate = {
  id: ALJIM_WORKOUT_ID,
  name: 'Aljim Workout',
  subtitle: '2–3 hr Wing / 4-5 Shooting, Pace & 2-Foot Finishing',
  partnerLabel: 'With Brother',
  weeklyPlan: ALJIM_WEEKLY_PLAN,
  weeklyRule:
    '3-Week Pickup Rule: No 1-foot takeoffs in the paint unless it is a wide-open fast break. Land on 2 feet every time.',
  isDefault: true,
  blocks: [
    {
      id: 'aljim-warmup',
      name: '1. Warm-Up & 2-Foot Base (~15m)',
      drills: [
        {
          id: 'aljim-mikan-2ft',
          name: '2-Foot Mikan (Regular)',
          targetMakes: 20,
          category: 'warmup',
          direction: 'neutral',
        },
        {
          id: 'aljim-mikan-rev-2ft',
          name: '2-Foot Reverse Mikan',
          targetMakes: 20,
          category: 'warmup',
          direction: 'neutral',
        },
      ],
    },
    {
      id: 'aljim-mechanics',
      name: '2. Form & Range Ladder (~20m)',
      drills: [
        {
          id: 'aljim-form-shooting',
          name: 'Form Shooting (3–5 ft)',
          targetMakes: 25,
          category: 'warmup',
          direction: 'neutral',
        },
        {
          id: 'aljim-range-ladder',
          name: 'Swish Range Ladder (6 ft → 3PT)',
          targetMakes: 20,
          category: 'midrange',
          direction: 'neutral',
        },
      ],
    },
    {
      id: 'aljim-handles-pace',
      name: '3. Handles & Pace Attacks (~25m)',
      drills: [
        {
          id: 'aljim-pace-stop-r',
          name: 'Slow-to-Fast → 2-Foot Finish (Right)',
          targetMakes: 10,
          category: 'warmup',
          direction: 'right',
          highImpact: true,
        },
        {
          id: 'aljim-pace-stop-l',
          name: 'Slow-to-Fast → 2-Foot Finish (Left)',
          targetMakes: 10,
          category: 'warmup',
          direction: 'left',
          highImpact: true,
        },
        {
          id: 'aljim-hesi-burst-r',
          name: 'Float Hesi / Inside-Out → Right Attack',
          targetMakes: 10,
          category: 'warmup',
          direction: 'right',
          highImpact: true,
        },
        {
          id: 'aljim-hesi-burst-l',
          name: 'Float Hesi / Inside-Out → Left Attack',
          targetMakes: 10,
          category: 'warmup',
          direction: 'left',
          highImpact: true,
        },
      ],
    },
    {
      id: 'aljim-two-foot-lab',
      name: '4. Two-Foot Finishing Lab (~30m)',
      drills: [
        {
          id: 'aljim-stride-stop-r',
          name: 'Stride Stop (1-2) Power Finish (Right)',
          targetMakes: 10,
          category: 'warmup',
          direction: 'right',
          highImpact: true,
        },
        {
          id: 'aljim-stride-stop-l',
          name: 'Stride Stop (1-2) Power Finish (Left)',
          targetMakes: 10,
          category: 'warmup',
          direction: 'left',
          highImpact: true,
        },
        {
          id: 'aljim-jumpstop-fake-r',
          name: 'Jump Stop + Pump Fake + Step-Through (Right)',
          targetMakes: 10,
          category: 'warmup',
          direction: 'right',
          highImpact: true,
        },
        {
          id: 'aljim-jumpstop-fake-l',
          name: 'Jump Stop + Pump Fake + Step-Through (Left)',
          targetMakes: 10,
          category: 'warmup',
          direction: 'left',
          highImpact: true,
        },
        {
          id: 'aljim-prohop-bump-r',
          name: 'Pro Hop / Bump & Finish (Right)',
          targetMakes: 10,
          category: 'warmup',
          direction: 'right',
          highImpact: true,
        },
        {
          id: 'aljim-prohop-bump-l',
          name: 'Pro Hop / Bump & Finish (Left)',
          targetMakes: 10,
          category: 'warmup',
          direction: 'left',
          highImpact: true,
        },
      ],
    },
    {
      id: 'aljim-perimeter-shooting',
      name: '5. Mid-Range & 3PT Shooting (~35m)',
      drills: [
        {
          id: 'aljim-elbow-faceup',
          name: 'Elbow Face-Up & 1-Dribble Pull-Up',
          targetMakes: 20,
          category: 'midrange',
          direction: 'neutral',
        },
        {
          id: 'aljim-3pt-lc',
          name: 'Catch & Shoot 3s — Left Corner',
          targetMakes: 10,
          category: 'three',
          direction: 'left',
        },
        {
          id: 'aljim-3pt-lw',
          name: 'Catch & Shoot 3s — Left Wing',
          targetMakes: 10,
          category: 'three',
          direction: 'left',
        },
        {
          id: 'aljim-3pt-top',
          name: 'Trail / Pick-and-Pop 3s — Top of Key',
          targetMakes: 10,
          category: 'three',
          direction: 'neutral',
        },
        {
          id: 'aljim-3pt-rw',
          name: 'Catch & Shoot 3s — Right Wing',
          targetMakes: 10,
          category: 'three',
          direction: 'right',
        },
        {
          id: 'aljim-3pt-rc',
          name: 'Catch & Shoot 3s — Right Corner',
          targetMakes: 10,
          category: 'three',
          direction: 'right',
        },
        {
          id: 'aljim-3pt-pop-drift',
          name: 'Pick-and-Pop & Corner Drift 3s (5 Spots)',
          targetMakes: 20,
          category: 'three',
          direction: 'neutral',
        },
      ],
    },
    {
      id: 'aljim-live-reads',
      name: '6. Live-Read Hybrid Combos (~20m)',
      drills: [
        {
          id: 'aljim-live-wing-read',
          name: 'Wing Closeout Read (3PT vs 2-Foot Finish)',
          targetMakes: 10,
          category: 'three',
          direction: 'neutral',
          highImpact: true,
        },
        {
          id: 'aljim-live-elbow-read',
          name: 'High-Post / Trail-4 Live Read',
          targetMakes: 10,
          category: 'midrange',
          direction: 'neutral',
          highImpact: true,
        },
      ],
    },
    {
      id: 'aljim-finisher',
      name: '7. Fatigued Free Throws (~10m)',
      drills: [
        {
          id: 'aljim-free-throws',
          name: 'Pressure Free Throws (Tired Legs)',
          targetMakes: 10,
          category: 'freethrow',
          direction: 'neutral',
          editableTarget: true,
          trackStreak: true,
        },
      ],
    },
  ],
};

export const BUILTIN_TEMPLATES: WorkoutTemplate[] = [
  DEFAULT_TEMPLATE,
  THREE_PT_150_TEMPLATE,
  PRO_FINISHING_TEMPLATE,
  ALJIM_WORKOUT_TEMPLATE,
];

const BUILTIN_GUIDE_BY_NAME: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const tpl of BUILTIN_TEMPLATES) {
    for (const block of tpl.blocks) {
      for (const drill of block.drills) {
        const guide = BUILTIN_DRILL_GUIDES[drill.id];
        if (guide) {
          map[drill.name.trim().toLowerCase()] = guide;
        }
      }
    }
  }
  return map;
})();

const BUILTIN_PARTNER_GUIDE_BY_NAME: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const tpl of BUILTIN_TEMPLATES) {
    for (const block of tpl.blocks) {
      for (const drill of block.drills) {
        const guide = BUILTIN_PARTNER_DRILL_GUIDES[drill.id];
        if (guide) {
          map[drill.name.trim().toLowerCase()] = guide;
        }
      }
    }
  }
  return map;
})();

/**
 * Returns the custom description on a drill if set, or falls back to the built-in
 * coaching guide by drill ID (or drill name, for duplicated routines).
 * When partnerMode === 'partner', prefers the partner guide and falls back to the solo guide.
 */
export function getDrillDescription(
  drill: Pick<TemplateDrill, 'id' | 'name' | 'description' | 'partnerDescription'>,
  partnerMode: TrainingPartnerMode = 'solo',
): string | undefined {
  const nameKey = drill.name.trim().toLowerCase();
  if (partnerMode === 'partner') {
    const customPartner = drill.partnerDescription?.trim();
    if (customPartner) return customPartner;
    const builtinPartner =
      BUILTIN_PARTNER_DRILL_GUIDES[drill.id] ?? BUILTIN_PARTNER_GUIDE_BY_NAME[nameKey];
    if (builtinPartner) return builtinPartner;
  }
  const custom = drill.description?.trim();
  if (custom) return custom;
  return BUILTIN_DRILL_GUIDES[drill.id] ?? BUILTIN_GUIDE_BY_NAME[nameKey];
}

export function templateSupportsPartnerMode(template: WorkoutTemplate): boolean {
  if (template.partnerLabel) return true;
  return template.blocks.some((b) =>
    b.drills.some(
      (d) =>
        Boolean(d.partnerDescription?.trim()) ||
        Boolean(BUILTIN_PARTNER_DRILL_GUIDES[d.id]) ||
        Boolean(BUILTIN_PARTNER_GUIDE_BY_NAME[d.name.trim().toLowerCase()]),
    ),
  );
}

export function getLightDaySkipIds(template: WorkoutTemplate): string[] {
  return template.blocks.flatMap((b) => b.drills.filter((d) => d.highImpact).map((d) => d.id));
}

export function getTodayWeeklyPlanDay(
  template: WorkoutTemplate,
  isoDate?: string,
): WeeklyPlanDay | null {
  if (!template.weeklyPlan || template.weeklyPlan.length === 0) return null;
  const dateObj = isoDate ? new Date(`${isoDate}T12:00:00`) : new Date();
  const dayIdx = Number.isNaN(dateObj.getTime()) ? new Date().getDay() : dateObj.getDay();
  return template.weeklyPlan.find((d) => d.dayIndex === dayIdx) ?? null;
}
