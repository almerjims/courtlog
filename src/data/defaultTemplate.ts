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
        },
      ],
    },
  ],
};
