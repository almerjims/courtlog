import type { TemplateDrill, WorkoutTemplate } from '../types.ts';

export const DEFAULT_TEMPLATE_ID = 'routine-200-make';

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

export const BUILTIN_TEMPLATES: WorkoutTemplate[] = [
  DEFAULT_TEMPLATE,
  THREE_PT_150_TEMPLATE,
  PRO_FINISHING_TEMPLATE,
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

/**
 * Returns the custom description on a drill if set, or falls back to the built-in
 * coaching guide by drill ID (or drill name, for duplicated routines).
 */
export function getDrillDescription(
  drill: Pick<TemplateDrill, 'id' | 'name' | 'description'>,
): string | undefined {
  const custom = drill.description?.trim();
  if (custom) return custom;
  return BUILTIN_DRILL_GUIDES[drill.id] ?? BUILTIN_GUIDE_BY_NAME[drill.name.trim().toLowerCase()];
}
