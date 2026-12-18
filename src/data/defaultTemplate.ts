import type { WorkoutTemplate } from '../types.ts';

export const DEFAULT_TEMPLATE_ID = 'routine-200-make';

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
