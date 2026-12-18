/** Story panels (DESIGN.md, "Story"): a few lines before each boss and one after The Collector. */
export interface StoryPanel { id: string; title: string; lines: string[] }

export const STORY: Record<string, StoryPanel> = {
  'd1-boss': { id: 'd1-boss', title: 'Big Tuan', lines: [
    'One parcel. One address: the top of the Tower.',
    "Tuan's crew took it before you reached the corner.",
    'You never learned to fight. They are about to teach you.'] },
  'd2-boss': { id: 'd2-boss', title: 'The Twins', lines: [
    'Tuan talked. The parcel went up, over the roofs.',
    'The Twins carry things for someone who never comes down.',
    'You hit like Tuan now. They noticed.'] },
  'd3-boss': { id: 'd3-boss', title: 'The Conductor', lines: [
    'The last train to the old quarter. The parcel is on board.',
    'The Conductor checks every passenger.',
    'You have no ticket. You have his bombs.'] },
  'd4-boss': { id: 'd4-boss', title: 'The Old Master', lines: [
    'Every style in this city started in this room.',
    'He sold them, one by one, to the man in the Tower.',
    'He wants to see if you learned anything, or only borrowed it.'] },
  'd5-boss': { id: 'd5-boss', title: 'The Collector', lines: [
    'He owns every style in the city. They hang on his walls.',
    'Your parcel is on his desk, still closed.',
    'He looks at your hands. "Those," he says, "are mine."'] },
  ending: { id: 'ending', title: 'Borrowed Fists', lines: [
    'The parcel holds a notebook: every move, and the name of whoever made it.',
    'You go back down. The dojo first. Then the train, the roofs, the alley.',
    'You give each one back.',
    'Your hands are empty. You know how to fight.'] },
};

/** The panel shown before a boss room, if there is one. */
export const storyFor = (levelId: string): StoryPanel | null => STORY[levelId] ?? null;
