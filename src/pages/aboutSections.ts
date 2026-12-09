export const ABOUT_SECTIONS = [
  { id: 'purpose', title: 'Purpose' },
  { id: 'files', title: 'How Files Are Handled' },
  { id: 'limitations', title: 'Limitations' },
  { id: 'developer', title: 'About the Developer' },
  { id: 'maintenance', title: 'Maintenance and Support' },
  { id: 'contributing', title: 'Contributing' },
  { id: 'plans', title: 'Feature Plans' },
] as const;

export type AboutSectionId = (typeof ABOUT_SECTIONS)[number]['id'];
